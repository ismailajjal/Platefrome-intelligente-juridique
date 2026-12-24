import json
import os
import re
from pathlib import Path
from typing import AsyncGenerator, Dict, List, Optional

import faiss
import httpx
import numpy as np
from sentence_transformers import SentenceTransformer

from app.NER_extractor import LegalNERExtractor


class LegalRAGEngine:
    """
    Moteur RAG local (Pilier 4) :
    - Retrieval : Embeddings multilingues (e5-small) + index FAISS
    - Augmentation : Injection du Top-K chunks + métadonnées NER
    - Generation : LLM local via Ollama (qwen2.5:3b / 7b) avec streaming
    """

    EMBEDDING_MODEL = "intfloat/multilingual-e5-small"
    DATA_DIR = Path(__file__).resolve().parent.parent / "data"
    INDEX_PATH = DATA_DIR / "faiss.index"
    CHUNKS_PATH = DATA_DIR / "rag_chunks.json"

    def __init__(
        self,
        ollama_url: str = None,
        ollama_model: str = None,
    ):
        self.ollama_url = (ollama_url or os.getenv("OLLAMA_URL", "http://localhost:11434")).rstrip("/")
        self.ollama_model = ollama_model or os.getenv("OLLAMA_MODEL", "qwen2.5:3b")

        self.embedder: Optional[SentenceTransformer] = None
        self.index: Optional[faiss.Index] = None
        self.chunks: List[Dict] = []

    def _get_embedder(self) -> SentenceTransformer:
        if self.embedder is None:
            self.embedder = SentenceTransformer(self.EMBEDDING_MODEL)
        return self.embedder

    @staticmethod
    def chunk_text(text: str, chunk_size: int = 500, overlap: int = 50) -> List[str]:
        """Découpe un texte arabe en passages de `chunk_size` mots avec chevauchement."""
        words = re.split(r"\s+", text.strip())
        if not words:
            return []
        if len(words) <= chunk_size:
            return [" ".join(words)]

        chunks = []
        step = max(1, chunk_size - overlap)
        for start in range(0, len(words), step):
            segment = words[start : start + chunk_size]
            if len(segment) < 30 and chunks:
                # Évite un dernier chunk minuscule isolé
                chunks[-1] += " " + " ".join(segment)
                break
            chunks.append(" ".join(segment))
        return chunks

    @staticmethod
    def _format_sources(sources: List[Dict]) -> List[Dict]:
        """Formate les sources récupérées pour l'API et le frontend."""
        return [
            {
                "doc_id": s["doc_id"],
                "category": s["category"],
                "decision_num": s["decision_num"],
                "date": s["date"],
                "verdict": s["verdict"],
                "laws": s["laws"],
                "score": round(s["score"], 4),
                "excerpt": s["text"][:300] + ("..." if len(s["text"]) > 300 else ""),
            }
            for s in sources
        ]

    def build_index(self, corpus_dir: Path, chunk_size: int = 500, overlap: int = 50) -> int:
        """Parcourt le corpus, génère les chunks + fiches NER, crée et sauvegarde l'index FAISS."""
        self.DATA_DIR.mkdir(parents=True, exist_ok=True)
        chunks_data: List[Dict] = []
        passages_for_embedding: List[str] = []

        for category_dir in sorted(corpus_dir.iterdir()):
            if not category_dir.is_dir():
                continue
            category = category_dir.name

            for file_path in sorted(category_dir.glob("*.txt")):
                doc_id = file_path.stem
                text = file_path.read_text(encoding="utf-8", errors="ignore").strip()
                if not text:
                    continue

                # Réutilise votre extracteur NER (Pilier 3) pour enrichir chaque chunk
                ner_result = LegalNERExtractor.extract_and_tag(doc_id, category, text)
                fiche = ner_result["summary_fiche"]

                doc_chunks = self.chunk_text(text, chunk_size=chunk_size, overlap=overlap)
                for idx, chunk_txt in enumerate(doc_chunks):
                    chunks_data.append(
                        {
                            "chunk_id": f"{doc_id}_c{idx}",
                            "doc_id": doc_id,
                            "category": category,
                            "decision_num": fiche.get("decision_num"),
                            "date": fiche.get("date"),
                            "year": fiche.get("year"),
                            "verdict": fiche.get("verdict"),
                            "laws": fiche.get("laws", []),
                            "text": chunk_txt,
                        }
                    )
                    # Préfixe requis par multilingual-e5
                    passages_for_embedding.append(f"passage: {chunk_txt}")

        if not passages_for_embedding:
            raise ValueError(f"Aucun document .txt trouvé dans {corpus_dir}")

        embedder = self._get_embedder()
        embeddings = embedder.encode(
            passages_for_embedding,
            batch_size=32,
            normalize_embeddings=True,
            show_progress_bar=True,
        )
        embeddings = np.asarray(embeddings, dtype="float32")

        # Produit scalaire sur vecteurs normalisés == similarité cosinus
        dim = embeddings.shape[1]
        index = faiss.IndexFlatIP(dim)
        index.add(embeddings)

        faiss.write_index(index, str(self.INDEX_PATH))
        self.CHUNKS_PATH.write_text(
            json.dumps(chunks_data, ensure_ascii=False, indent=2),
            encoding="utf-8",
        )

        self.index = index
        self.chunks = chunks_data
        return len(chunks_data)

    def load_index(self) -> bool:
        """Charge l'index FAISS et les métadonnées depuis backend/data/."""
        if not self.INDEX_PATH.exists() or not self.CHUNKS_PATH.exists():
            return False
        self.index = faiss.read_index(str(self.INDEX_PATH))
        self.chunks = json.loads(self.CHUNKS_PATH.read_text(encoding="utf-8"))
        return True

    def retrieve(self, query: str, top_k: int = 4, category: Optional[str] = None) -> List[Dict]:
        """Recherche les `top_k` passages les plus proches sémantiquement."""
        if self.index is None or not self.chunks:
            if not self.load_index():
                raise RuntimeError("Index FAISS introuvable. Lancez d'abord scripts/build_rag_index.py")

        embedder = self._get_embedder()
        q_emb = embedder.encode([f"query: {query}"], normalize_embeddings=True)
        q_emb = np.asarray(q_emb, dtype="float32")

        # Si un filtre de catégorie est actif, on élargit la recherche initiale
        search_k = min(len(self.chunks), top_k * 5 if category else top_k)
        scores, indices = self.index.search(q_emb, search_k)

        results = []
        for score, idx in zip(scores[0], indices[0]):
            if idx < 0:
                continue
            chunk = self.chunks[idx]
            if category and chunk["category"] != category:
                continue
            results.append({**chunk, "score": float(score)})
            if len(results) >= top_k:
                break
        return results

    def build_prompt(self, question: str, retrieved_chunks: List[Dict]) -> str:
        """Construit un prompt juridique strict en arabe pour limiter les hallucinations."""
        context_blocks = []
        for i, c in enumerate(retrieved_chunks, start=1):
            meta = f"قرار رقم: {c.get('decision_num') or 'غير محدد'} | التاريخ: {c.get('date') or 'غير محدد'} | الغرفة: {c.get('category')}"
            if c.get("laws"):
                meta += f" | المواد: {'، '.join(c['laws'][:5])}"
            context_blocks.append(f"[مصدر {i}] ({meta})\n{c['text']}")

        context_str = "\n\n---\n\n".join(context_blocks)

        return f"""أنت مساعد قانوني متخصص في قرارات محكمة النقض المغربية.
أجب عن سؤال المستخدم باللغة العربية الواضحة والدقيقة اعتماداً على المصادر المرفقة أدناه.
التزم بالقواعد التالية:
1. استخلص القاعدة أو المبدأ القانوني من القرارات المسترجعة واشرحه بإيجاز كما ورد في النص.
2. اذكر دائماً رقم القرار والمواد القانونية عند الاستشهاد بها.
3. لا تضف معلومات من خارج النصوص، ولا تقل إن المعلومات غير كافية إلا إذا لم تتطرق المصادر للموضوع إطلاقاً.

=== القرارات المسترجعة ===
{context_str}

=== سؤال المستخدم ===
{question}

=== الإجابة القانونية ==="""

    async def ask(self, question: str, top_k: int = 4, category: Optional[str] = None) -> Dict:
        """Pipeline RAG complet (non-streaming) : Retrieve -> Augment -> Generate (Ollama)."""
        sources = self.retrieve(question, top_k=top_k, category=category)
        if not sources:
            return {
                "answer": "لم يتم العثور على قرارات مطابقة للسؤال.",
                "sources": [],
                "model": self.ollama_model,
            }

        prompt = self.build_prompt(question, sources)

        async with httpx.AsyncClient(timeout=300.0) as client:
            resp = await client.post(
                f"{self.ollama_url}/api/generate",
                json={
                    "model": self.ollama_model,
                    "prompt": prompt,
                    "stream": False,
                    "options": {
                        "temperature": 0.1,
                        "num_predict": 400,
                    },
                },
            )
            resp.raise_for_status()
            data = resp.json()

        return {
            "answer": data.get("response", "").strip(),
            "sources": self._format_sources(sources),
            "model": self.ollama_model,
        }

    async def ask_stream(
        self,
        question: str,
        top_k: int = 2,
        category: Optional[str] = None,
    ) -> AsyncGenerator[str, None]:
        """Pipeline RAG en streaming (NDJSON) : envoie les sources puis les tokens mot par mot."""
        sources = self.retrieve(question, top_k=top_k, category=category)
        if not sources:
            yield json.dumps(
                {
                    "type": "meta",
                    "sources": [],
                    "model": self.ollama_model,
                },
                ensure_ascii=False,
            ) + "\n"
            yield json.dumps(
                {
                    "type": "token",
                    "content": "لم يتم العثور على قرارات مطابقة للسؤال.",
                },
                ensure_ascii=False,
            ) + "\n"
            return

        formatted_sources = self._format_sources(sources)

        # 1. Envoi immédiat des sources et du modèle (avant même le premier token d'Ollama)
        yield json.dumps(
            {
                "type": "meta",
                "sources": formatted_sources,
                "model": self.ollama_model,
            },
            ensure_ascii=False,
        ) + "\n"

        prompt = self.build_prompt(question, sources)

        # 2. Streaming des tokens depuis Ollama
        try:
            async with httpx.AsyncClient(timeout=300.0) as client:
                async with client.stream(
                    "POST",
                    f"{self.ollama_url}/api/generate",
                    json={
                        "model": self.ollama_model,
                        "prompt": prompt,
                        "stream": True,
                        "options": {
                            "temperature": 0.1,
                            "num_predict": 1000,
                        },
                    },
                ) as resp:
                    resp.raise_for_status()
                    async for line in resp.aiter_lines():
                        if not line:
                            continue
                        chunk = json.loads(line)
                        token = chunk.get("response", "")
                        if token:
                            yield json.dumps(
                                {"type": "token", "content": token},
                                ensure_ascii=False,
                            ) + "\n"
                        if chunk.get("done"):
                            break
        except Exception as e:
            yield json.dumps(
                {
                    "type": "error",
                    "content": f"Erreur Ollama : {type(e).__name__} - {repr(e)}",
                },
                ensure_ascii=False,
            ) + "\n"