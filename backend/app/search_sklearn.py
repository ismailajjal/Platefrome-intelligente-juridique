import os
import numpy as np
from collections import Counter
from typing import Dict, List
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.feature_selection import SelectKBest, chi2
from app.text_cleaner import TextCleaner


class SklearnTFIDFSearch:
    def __init__(self, corpus_path: str, use_stemming: bool = False):
        self.corpus_path = corpus_path
        self.use_stemming = use_stemming
        self.doc_ids: List[str] = []
        self.categories: List[str] = []
        self.raw_contents: List[str] = []
        self.cleaned_contents: List[str] = []

        # racine -> {forme du mot dans le corpus: nombre d'occurrences}
        # (sert à surligner dans l'interface les mots retrouvés grâce à leur racine)
        self.stem_forms: Dict[str, Counter] = {}

        self.vectorizer = TfidfVectorizer()
        self.tfidf_matrix_standard = None
        self.tfidf_matrix_chi2 = None
        self.chi2_selector = None

        self._load_and_fit()

    def _load_and_fit(self):
        if not os.path.exists(self.corpus_path):
            return

        for root, _, files in os.walk(self.corpus_path):
            for fname in files:
                if fname.lower().endswith('.txt'):
                    fpath = os.path.join(root, fname)
                    category = os.path.basename(root) if root != self.corpus_path else "Général"

                    with open(fpath, 'r', encoding='utf-8', errors='ignore') as f:
                        content = f.read()

                    plain = TextCleaner.clean(content)
                    if self.use_stemming:
                        stems = []
                        for w in plain.split():
                            s = TextCleaner.stem_word(w)
                            stems.append(s)
                            self.stem_forms.setdefault(s, Counter())[w] += 1
                        cleaned = " ".join(stems)
                    else:
                        cleaned = plain

                    self.doc_ids.append(fname)
                    self.categories.append(category)
                    self.raw_contents.append(content)
                    self.cleaned_contents.append(cleaned)

        if self.cleaned_contents:
            # 1. Matrice Standard
            self.tfidf_matrix_standard = self.vectorizer.fit_transform(self.cleaned_contents)

            # 2. Matrice Chi2 (si au moins 2 catégories existent)
            unique_categories = set(self.categories)
            if len(unique_categories) > 1:
                n_features = self.tfidf_matrix_standard.shape[1]
                k_best = max(1, n_features // 2)

                self.chi2_selector = SelectKBest(score_func=chi2, k=k_best)
                self.tfidf_matrix_chi2 = self.chi2_selector.fit_transform(
                    self.tfidf_matrix_standard, self.categories
                )
            else:
                self.tfidf_matrix_chi2 = self.tfidf_matrix_standard
                self.chi2_selector = None

    def matched_forms(self, query: str, per_stem: int = 40) -> List[str]:
        """Mots à surligner : ceux de la requête + (en mode racines) toutes les formes
        du corpus qui partagent la racine d'un mot de la requête. Les plus longs d'abord."""
        words = TextCleaner.clean(query).split()
        forms = set(words)
        if self.use_stemming:
            for w in words:
                counter = self.stem_forms.get(TextCleaner.stem_word(w))
                if counter:
                    forms.update(f for f, _ in counter.most_common(per_stem))
        return sorted((f for f in forms if len(f) >= 2), key=len, reverse=True)

    def search(self, query: str, use_chi2: bool = False) -> List[Dict]:
        cleaned_query = TextCleaner.clean(query, use_stemming=self.use_stemming)
        if not cleaned_query or self.tfidf_matrix_standard is None:
            return []

        query_vec_standard = self.vectorizer.transform([cleaned_query])

        if use_chi2 and self.chi2_selector is not None:
            query_vec = self.chi2_selector.transform(query_vec_standard)
            matrix = self.tfidf_matrix_chi2
        else:
            query_vec = query_vec_standard
            matrix = self.tfidf_matrix_standard

        scores = (matrix * query_vec.T).toarray().flatten()

        results = []
        for idx, score in enumerate(scores):
            final_score = float(score)

            if final_score == 0 and not use_chi2 and cleaned_query in self.cleaned_contents[idx]:
                final_score = 0.10

            if final_score > 0:
                results.append({
                    "id": self.doc_ids[idx],
                    "category": self.categories[idx],
                    "score": round(final_score, 6),
                    "originalContent": self.raw_contents[idx],
                    "cleanedContent": self.cleaned_contents[idx]
                })

        results.sort(key=lambda x: x["score"], reverse=True)
        return results