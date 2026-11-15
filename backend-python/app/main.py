import os
from fastapi import FastAPI, Query
from fastapi.middleware.cors import CORSMiddleware
from app.search_sklearn import SklearnTFIDFSearch

app = FastAPI(
    title="Moteur de Recherche Juridique (Python)",
    description="API FastAPI de recherche pour la Cour de Cassation (chambres immobilière et pénale)",
    version="2.0.0"
)

# Configuration CORS pour autoriser le Frontend React (port 5173)
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # En dev, autorise toutes les origines
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Chemin vers le dossier corpus
CORPUS_PATH = os.path.join(os.path.dirname(__file__), "..", "corpus")

# Initialisation du moteur au démarrage du serveur
search_engine = SklearnTFIDFSearch(CORPUS_PATH)
print(f">>> Corpus chargé : {len(search_engine.doc_ids)} documents, "
      f"catégories : { {c: search_engine.categories.count(c) for c in set(search_engine.categories)} }")


@app.get("/")
def read_root():
    return {"message": "API Python de Recherche Juridique opérationnelle !"}


@app.get("/api/search")
def search(
    q: str = Query(..., description="Termes de recherche"),
    mode: str = "raw",
    useChi2: bool = Query(False, description="Active le filtrage des termes par Chi2"),
):
    """
    Endpoint de recherche compatible avec le Frontend React.
    URL: /api/search?q=كراء&mode=raw&useChi2=true
    """
    # useChi2 est maintenant transmis au moteur (avant, il était ignoré)
    return search_engine.search(q, use_chi2=useChi2)


@app.get("/api/corpus")
def get_corpus():
    """
    Endpoint retournant la liste complète des documents du corpus.
    URL: /api/corpus
    """
    return [
        {"id": doc_id, "category": category, "originalContent": content}
        for doc_id, category, content in zip(
            search_engine.doc_ids, search_engine.categories, search_engine.raw_contents
        )
    ]