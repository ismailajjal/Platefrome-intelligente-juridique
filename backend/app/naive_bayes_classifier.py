import math
from collections import Counter, defaultdict
from typing import Dict, List


class MultinomialNaiveBayesScratch:
    """
    Classifieur Naive Bayes Multinomial implémenté from scratch.
    Utilise le lissage de Laplace et les log-probabilités pour éviter l'underflow.
    """

    def __init__(self, alpha: float = 1.0):
        self.alpha = alpha
        self.classes: List[str] = []
        self.class_log_prior: Dict[str, float] = {}
        self.feature_log_prob: Dict[str, Dict[str, float]] = {}
        self.default_log_prob: Dict[str, float] = {}
        self.vocab = set()

    def fit(self, X_texts: List[str], y_labels: List[str]):
        n_docs = len(X_texts)
        class_doc_counts = Counter(y_labels)
        self.classes = sorted(class_doc_counts.keys())

        word_counts = {c: Counter() for c in self.classes}
        total_words_per_class = defaultdict(int)

        for text, label in zip(X_texts, y_labels):
            tokens = text.split()
            word_counts[label].update(tokens)
            total_words_per_class[label] += len(tokens)
            self.vocab.update(tokens)

        vocab_size = len(self.vocab)

        for c in self.classes:
            self.class_log_prior[c] = math.log(class_doc_counts[c] / n_docs)
            denom = total_words_per_class[c] + self.alpha * vocab_size
            self.default_log_prob[c] = math.log(self.alpha / denom)
            self.feature_log_prob[c] = {
                w: math.log((count + self.alpha) / denom)
                for w, count in word_counts[c].items()
            }

        return self

    def predict_with_proba(self, cleaned_text: str) -> Dict:
        """
        Prédit la classe d'un texte déjà nettoyé et retourne les probabilités
        normalisées via Softmax (stabilité numérique avec max_score).
        Retourne 0% si aucun mot n'est reconnu dans le vocabulaire.
        """
        tokens = [w for w in cleaned_text.split() if w in self.vocab]

        # Évite le faux 50% / 50% sur des textes hors domaine (0 mot connu)
        if not tokens:
            return {
                "predicted_category": None,
                "confidence": 0.0,
                "probabilities": {c: 0.0 for c in self.classes},
                "matched_tokens": 0,
                "is_out_of_domain": True,
            }

        scores = {}

        for c in self.classes:
            score = self.class_log_prior[c]
            log_probs = self.feature_log_prob[c]
            default_lp = self.default_log_prob[c]
            for w in tokens:
                score += log_probs.get(w, default_lp)
            scores[c] = score

        # Softmax numériquement stable
        max_score = max(scores.values())
        exp_scores = {c: math.exp(s - max_score) for c, s in scores.items()}
        total_exp = sum(exp_scores.values())
        probs = {c: round(v / total_exp, 4) for c, v in exp_scores.items()}

        best_class = max(probs, key=probs.get)
        return {
            "predicted_category": best_class,
            "confidence": probs[best_class],
            "probabilities": probs,
            "matched_tokens": len(tokens),
            "is_out_of_domain": False,
        }