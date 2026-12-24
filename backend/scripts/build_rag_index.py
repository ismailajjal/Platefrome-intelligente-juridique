import sys
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(BASE_DIR))

from app.rag_engine import LegalRAGEngine

if __name__ == "__main__":
    corpus_dir = BASE_DIR / "corpus"
    engine = LegalRAGEngine()
    print(f"Indexation FAISS depuis {corpus_dir} ...")
    total_chunks = engine.build_index(corpus_dir)
    print(f"Terminé : {total_chunks} passages indexés dans {engine.DATA_DIR}")