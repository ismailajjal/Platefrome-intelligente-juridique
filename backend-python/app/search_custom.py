import os
import math
from typing import List, Dict
from app.text_cleaner import TextCleaner

class CustomTFIDFSearch:
    def __init__(self, corpus_path: str):
        self.corpus_path = corpus_path
        self.documents: Dict[str, str] = {}
        self.cleaned_docs: Dict[str, str] = {}
        self.doc_words: Dict[str, List[str]] = {}
        self.df: Dict[str, int] = {}
        self.N = 0
        self._load_corpus()

    def _load_corpus(self):
        if not os.path.exists(self.corpus_path):
            return

        # Parcours récursif pour trouver tous les fichiers .txt dans les sous-dossiers
        for root, _, files in os.walk(self.corpus_path):
            for fname in files:
                if fname.endswith('.txt'):
                    fpath = os.path.join(root, fname)
                    with open(fpath, 'r', encoding='utf-8', errors='ignore') as f:
                        content = f.read()
                        self.documents[fname] = content
                        cleaned = TextCleaner.clean(content)
                        self.cleaned_docs[fname] = cleaned
                        words = cleaned.split()
                        self.doc_words[fname] = words

                        unique_words = set(words)
                        for w in unique_words:
                            self.df[w] = self.df.get(w, 0) + 1

        self.N = len(self.documents)

    def search(self, query: str) -> List[Dict]:
        cleaned_query = TextCleaner.clean(query)
        query_words = cleaned_query.split()

        if not query_words:
            return []

        results = []

        for doc_id, words in self.doc_words.items():
            doc_len = len(words)
            if doc_len == 0:
                continue

            score = 0.0
            matched = False

            for q_word in query_words:
                tf = words.count(q_word) / float(doc_len)
                if tf > 0:
                    matched = True
                    doc_freq = self.df.get(q_word, 0)
                    idf = math.log((self.N + 1.0) / (doc_freq + 1.0)) + 1.0
                    score += tf * idf

            if not matched and cleaned_query in self.cleaned_docs[doc_id]:
                score = 0.10

            if score > 0:
                results.append({
                    "id": doc_id,
                    "score": round(score, 6),
                    "originalContent": self.documents[doc_id],
                    "cleanedContent": self.cleaned_docs[doc_id]
                })

        results.sort(key=lambda x: x["score"], reverse=True)
        return results