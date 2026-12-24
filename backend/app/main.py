import os
from typing import Optional
from fastapi import FastAPI, Query, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import StreamingResponse
import json
import re
from pydantic import BaseModel
from app.search_sklearn import SklearnTFIDFSearch
from app.text_cleaner import TextCleaner
from app.NER_extractor import LegalNERExtractor
from app.naive_bayes_classifier import MultinomialNaiveBayesScratch
from app.rag_engine import LegalRAGEngine

app = FastAPI(
    title="Moteur de Recherche Juridique (Python)",
    description="API FastAPI de recherche pour la Cour de Cassation",
    version="3.1.0"
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

CORPUS_PATH = os.path.join(os.path.dirname(__file__), "..", "corpus")

# Deux index en mémoire : mots bruts et racines (ISRIStemmer)
raw_engine = SklearnTFIDFSearch(CORPUS_PATH, use_stemming=False)
stem_engine = SklearnTFIDFSearch(CORPUS_PATH, use_stemming=True)

# Pré-extraction NER en mémoire au démarrage (730 arrêts)
NER_CACHE = {}
for doc_id, category, content in zip(raw_engine.doc_ids, raw_engine.categories, raw_engine.raw_contents):
    ner_res = LegalNERExtractor.extract_and_tag(doc_id, category, content)
    NER_CACHE[(category, doc_id)] = ner_res["summary_fiche"]

print(f">>> Corpus chargé : {len(raw_engine.doc_ids)} documents, "
      f"catégories : { {c: raw_engine.categories.count(c) for c in set(raw_engine.categories)} }")
print(f">>> NER pré-extrait : {len(NER_CACHE)} fiches structurées en mémoire")

# Entraînement rapide du classifieur Naive Bayes (from scratch) en mémoire
nb_classifier = MultinomialNaiveBayesScratch(alpha=1.0)
nb_cleaned_texts = [TextCleaner.clean(c) for c in raw_engine.raw_contents]
nb_classifier.fit(nb_cleaned_texts, raw_engine.categories)
print(f">>> Naive Bayes entraîné : {len(nb_classifier.classes)} classes, {len(nb_classifier.vocab)} mots")

# Chargement de l'index NER par type (pour les facettes et filtres rapides)
NER_INDEX_PATH = os.path.join(os.path.dirname(__file__), "..", "data", "ner_index_by_type.json")
NER_INDEX_BY_TYPE = {}
if os.path.exists(NER_INDEX_PATH):
    with open(NER_INDEX_PATH, "r", encoding="utf-8") as f:
        data = json.load(f)
        NER_INDEX_BY_TYPE = data.get("entities", {})
    print(f">>> Index NER chargé : {sum(len(v) for v in NER_INDEX_BY_TYPE.values())} entités")
else:
    print(f">>> ATTENTION : {NER_INDEX_PATH} introuvable")

# Initialisation du moteur RAG (charge l'index FAISS au démarrage)
rag_engine = LegalRAGEngine()
rag_engine.load_index()


@app.get("/")
def read_root():
    return {"message": "API Python de Recherche Juridique opérationnelle !"}


@app.get("/api/search")
def search(
    q: str = Query(..., description="Termes de recherche"),
    mode: str = Query("raw", description="raw (mots bruts) ou stemmed (racines ISRI)"),
    useStemmer: Optional[bool] = Query(None, description="Alternative à mode=stemmed"),
    useChi2: bool = Query(False, description="Filtrage des termes par Chi2"),
):
    stemming = useStemmer if useStemmer is not None else mode.lower() == "stemmed"
    engine = stem_engine if stemming else raw_engine
    results = engine.search(q, use_chi2=useChi2)

    # Enrichit chaque résultat avec sa fiche NER
    for r in results:
        key = (r.get("category"), r.get("id"))
        r["entities"] = NER_CACHE.get(key, {})

    # Diagnostic linguistique de la requête (pour transparence UI)
    norm_tokens = TextCleaner._normalize(q).split()
    stop = TextCleaner.stopwords()
    removed_sw = [w for w in norm_tokens if w in stop]
    kept_tokens = [w for w in norm_tokens if w not in stop and len(w) > 1]
    effective_terms = [TextCleaner.stem_word(w) for w in kept_tokens] if stemming else kept_tokens

    print(f">>> /api/search q={q!r} stemming={stemming} useChi2={useChi2} -> {len(results)} résultats")

    return {
        "results": results,
        "highlight": engine.matched_forms(q),
        "query_analysis": {
            "kept": kept_tokens,
            "effective": effective_terms,
            "removed_stopwords": removed_sw,
            "stemming": stemming,
        },
    }


@app.get("/api/corpus")
def get_corpus():
    return [
        {
            "id": doc_id,
            "category": category,
            "originalContent": content,
            "entities": NER_CACHE.get((category, doc_id), {}),
        }
        for doc_id, category, content in zip(
            raw_engine.doc_ids, raw_engine.categories, raw_engine.raw_contents
        )
    ]


class ClassifyRequest(BaseModel):
    text: str


@app.post("/api/classify")
def classify_document(req: ClassifyRequest):
    cleaned = TextCleaner.clean(req.text)
    return nb_classifier.predict_with_proba(cleaned)


@app.get("/api/ner/facets")
def get_ner_facets():
    years = set()
    for item in NER_INDEX_BY_TYPE.get("DATE", []):
        val = str(item.get("value", ""))
        for y in re.findall(r"\b(19\d{2}|20\d{2})\b", val):
            years.add(y)
    verdicts = {}
    for item in NER_INDEX_BY_TYPE.get("VERDICT", []):
        v = str(item.get("value", "")).strip()
        if v:
            verdicts[v] = verdicts.get(v, 0) + 1
    # Trier les verdicts par fréquence décroissante
    sorted_verdicts = [
        {"value": v, "count": c}
        for v, c in sorted(verdicts.items(), key=lambda x: x[1], reverse=True)
    ]
    return {
        "years": sorted(years, reverse=True),
        "verdicts": sorted_verdicts,
    }


def _doc_ids_matching(entity_type: str, target: str, exact: bool = False) -> dict:
    """Retourne {doc_id: {doc_id, category, matched_value}} pour une entité donnée."""
    matched = {}
    t = target.strip()
    if not t:
        return matched

    for item in NER_INDEX_BY_TYPE.get(entity_type, []):
        val = str(item.get("value", "")).strip()
        ok = (val == t) if exact else (t in val or val in t)
        if ok:
            doc_id = item.get("doc_id")
            if doc_id not in matched:
                matched[doc_id] = {
                    "doc_id": doc_id,
                    "category": item.get("category"),
                    "matched_value": val,
                }
    return matched


@app.get("/api/ner/filter")
def filter_by_ner(
    year: Optional[str] = Query(None, description="Ex: 2021"),
    verdict: Optional[str] = Query(None, description="Ex: رفض الطلب"),
    article: Optional[str] = Query(None, description="Ex: المادة 168 ou الفصل 400"),
    number: Optional[str] = Query(None, description="Numéro d'arrêt ou de dossier"),
):
    sets_of_docs = []
    meta_by_doc = {}

    def apply_filter(entity_type: str, value: Optional[str], exact: bool = False):
        if value and value.strip():
            hits = _doc_ids_matching(entity_type, value, exact=exact)
            sets_of_docs.append(set(hits.keys()))
            for doc_id, info in hits.items():
                meta_by_doc.setdefault(doc_id, info)

    apply_filter("DATE", year)
    apply_filter("VERDICT", verdict)
    apply_filter("LAW_ARTICLE", article)

    if number and number.strip():
        hits_dec = _doc_ids_matching("DECISION_NUM", number)
        hits_case = _doc_ids_matching("CASE_NUM", number)
        combined = {**hits_case, **hits_dec}
        sets_of_docs.append(set(combined.keys()))
        for doc_id, info in combined.items():
            meta_by_doc.setdefault(doc_id, info)

    if not sets_of_docs:
        return {"total": 0, "results": []}

    common_ids = set.intersection(*sets_of_docs)
    results = [meta_by_doc[doc_id] for doc_id in sorted(common_ids)]

    return {
        "filters": {
            "year": year,
            "verdict": verdict,
            "article": article,
            "number": number,
        },
        "total": len(results),
        "results": results,
    }


class RagRequest(BaseModel):
    question: str
    top_k: int = 2
    category: Optional[str] = None


@app.post("/api/rag/ask")
async def rag_ask(payload: RagRequest):
    if not payload.question or not payload.question.strip():
        raise HTTPException(status_code=400, detail="السؤال فارغ.")

    try:
        result = await rag_engine.ask(
            question=payload.question.strip(),
            top_k=max(1, min(payload.top_k, 8)),
            category=payload.category,
        )
        return result
    except RuntimeError as e:
        raise HTTPException(status_code=503, detail=str(e))
    except Exception as e:
        raise HTTPException(
            status_code=502,
            detail=f"Erreur lors de l'appel au LLM local (Ollama) : {type(e).__name__} - {repr(e)}",
        )


@app.post("/api/rag/ask-stream")
async def rag_ask_stream(payload: RagRequest):
    if not payload.question or not payload.question.strip():
        raise HTTPException(status_code=400, detail="السؤال فارغ.")

    return StreamingResponse(
        rag_engine.ask_stream(
            question=payload.question.strip(),
            top_k=max(1, min(payload.top_k, 8)),
            category=payload.category,
        ),
        media_type="application/x-ndjson",
    )