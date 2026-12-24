import math
import os
import time
from collections import Counter, defaultdict

from sklearn.feature_extraction.text import CountVectorizer
from sklearn.metrics import accuracy_score, classification_report, confusion_matrix
from sklearn.model_selection import train_test_split
from sklearn.naive_bayes import MultinomialNB

from app.text_cleaner import TextCleaner


# ============================================================
# 1. Implémentation Naive Bayes Multinomial FROM SCRATCH
# ============================================================
class MultinomialNaiveBayesScratch:
    def __init__(self, alpha: float = 1.0):
        self.alpha = alpha
        self.classes = []
        self.class_log_prior = {}
        self.feature_log_prob = {}
        self.vocab = set()
        self.default_log_prob = {}

    def fit(self, X_texts, y_labels):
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
            # P(c) = nombre de docs de la classe c / nombre total de docs
            self.class_log_prior[c] = math.log(class_doc_counts[c] / n_docs)

            # Lissage de Laplace : (count(w, c) + alpha) / (total_words(c) + alpha * |V|)
            denom = total_words_per_class[c] + self.alpha * vocab_size
            self.default_log_prob[c] = math.log(self.alpha / denom)
            self.feature_log_prob[c] = {
                w: math.log((count + self.alpha) / denom)
                for w, count in word_counts[c].items()
            }

        return self

    def predict(self, X_texts):
        preds = []
        for text in X_texts:
            tokens = text.split()
            best_class = None
            best_score = -float("inf")

            for c in self.classes:
                score = self.class_log_prior[c]
                log_probs = self.feature_log_prob[c]
                default_lp = self.default_log_prob[c]

                for w in tokens:
                    # On ignore les mots hors vocabulaire d'entraînement (comme CountVectorizer)
                    if w in self.vocab:
                        score += log_probs.get(w, default_lp)

                if score > best_score:
                    best_score = score
                    best_class = c

            preds.append(best_class)
        return preds


# ============================================================
# 2. Chargement et nettoyage du corpus (730 arrêts)
# ============================================================
def load_corpus(corpus_path: str):
    texts, labels = [], []
    for category in sorted(os.listdir(corpus_path)):
        cat_dir = os.path.join(corpus_path, category)
        if not os.path.isdir(cat_dir):
            continue
        for fname in sorted(os.listdir(cat_dir)):
            if not fname.endswith(".txt"):
                continue
            fpath = os.path.join(cat_dir, fname)
            with open(fpath, "r", encoding="utf-8", errors="ignore") as f:
                raw = f.read()
            cleaned = TextCleaner.clean(raw)
            texts.append(cleaned)
            labels.append(category)
    return texts, labels


def main():
    corpus_path = os.path.join(os.path.dirname(__file__), "corpus")
    print("=== CHARGEMENT ET NETTOYAGE DU CORPUS ===")
    texts, labels = load_corpus(corpus_path)
    print(f"Documents chargés : {len(texts)}")
    print(f"Répartition       : {dict(Counter(labels))}")

    # Même split stratifié 80/20 pour les deux modèles
    X_train, X_test, y_train, y_test = train_test_split(
        texts, labels, test_size=0.2, random_state=42, stratify=labels
    )
    print(f"Train : {len(X_train)} docs | Test : {len(X_test)} docs\n")

    # --------------------------------------------------------
    # A. Naive Bayes FROM SCRATCH
    # --------------------------------------------------------
    print("=== 1. NAIVE BAYES FROM SCRATCH (alpha=1.0) ===")
    t0 = time.time()
    nb_scratch = MultinomialNaiveBayesScratch(alpha=1.0)
    nb_scratch.fit(X_train, y_train)
    t_fit_scratch = time.time() - t0

    t1 = time.time()
    y_pred_scratch = nb_scratch.predict(X_test)
    t_pred_scratch = time.time() - t1

    acc_scratch = accuracy_score(y_test, y_pred_scratch)
    print(f"Temps fit : {t_fit_scratch:.4f} s | Temps predict : {t_pred_scratch:.4f} s")
    print(f"Accuracy  : {acc_scratch:.4f}")
    print(classification_report(y_test, y_pred_scratch, digits=4))
    print("Matrice de confusion :")
    print(confusion_matrix(y_test, y_pred_scratch, labels=nb_scratch.classes))
    print(f"Ordre des classes : {nb_scratch.classes}\n")

    # --------------------------------------------------------
    # B. Naive Bayes SCIKIT-LEARN (MultinomialNB)
    # --------------------------------------------------------
    print("=== 2. NAIVE BAYES SCIKIT-LEARN (MultinomialNB, alpha=1.0) ===")
    t0 = time.time()
    vec = CountVectorizer(token_pattern=r"\S+")
    X_train_vec = vec.fit_transform(X_train)
    nb_sklearn = MultinomialNB(alpha=1.0)
    nb_sklearn.fit(X_train_vec, y_train)
    t_fit_sk = time.time() - t0

    t1 = time.time()
    X_test_vec = vec.transform(X_test)
    y_pred_sk = nb_sklearn.predict(X_test_vec)
    t_pred_sk = time.time() - t1

    acc_sk = accuracy_score(y_test, y_pred_sk)
    print(f"Temps fit : {t_fit_sk:.4f} s | Temps predict : {t_pred_sk:.4f} s")
    print(f"Accuracy  : {acc_sk:.4f}")
    print(classification_report(y_test, y_pred_sk, digits=4))
    print("Matrice de confusion :")
    print(confusion_matrix(y_test, y_pred_sk, labels=nb_sklearn.classes_))
    print(f"Ordre des classes : {list(nb_sklearn.classes_)}\n")

    # --------------------------------------------------------
    # C. Comparaison directe des prédictions
    # --------------------------------------------------------
    identical = sum(a == b for a, b in zip(y_pred_scratch, y_pred_sk))
    print("=== 3. COMPARAISON DIRECTE ===")
    print(f"Prédictions identiques : {identical} / {len(y_test)} ({identical / len(y_test) * 100:.2f}%)")
    print(f"Écart d'accuracy       : {abs(acc_scratch - acc_sk):.4f}")


if __name__ == "__main__":
    main()
