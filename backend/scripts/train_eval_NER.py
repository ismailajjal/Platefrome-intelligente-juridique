import json
import time
from typing import Dict, List
from sklearn.feature_extraction import DictVectorizer
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import classification_report
from sklearn.model_selection import train_test_split

NER_CORPUS_PATH = "./ner_corpus.json"


def word2features(tokens: List[str], i: int) -> Dict[str, object]:
    """Extrait les traits morphologiques et contextuels d'un token arabe."""
    word = tokens[i]
    features: Dict[str, object] = {
        "bias": 1.0,
        "word": word,
        "is_digit": word.isdigit(),
        "has_slash": "/" in word,
        "has_dash": "-" in word,
        "length": len(word),
        "prefix_2": word[:2],
        "prefix_3": word[:3],
        "suffix_2": word[-2:],
    }

    # Contexte gauche (t-1 et t-2)
    if i > 0:
        w_prev1 = tokens[i - 1]
        features.update({
            "-1:word": w_prev1,
            "-1:is_digit": w_prev1.isdigit(),
            "-1:prefix_2": w_prev1[:2],
        })
    else:
        features["BOS"] = True

    if i > 1:
        features["-2:word"] = tokens[i - 2]

    # Contexte droit (t+1 et t+2)
    if i < len(tokens) - 1:
        w_next1 = tokens[i + 1]
        features.update({
            "+1:word": w_next1,
            "+1:is_digit": w_next1.isdigit(),
            "+1:has_slash": "/" in w_next1,
        })
    else:
        features["EOS"] = True

    if i < len(tokens) - 2:
        features["+2:word"] = tokens[i + 2]

    return features


def main():
    print("=== CHARGEMENT DU CORPUS NER (BIO) ===")
    with open(NER_CORPUS_PATH, "r", encoding="utf-8") as f:
        dataset = json.load(f)

    # Split par document (80% entraînement, 20% test inédit)
    train_docs, test_docs = train_test_split(dataset, test_size=0.2, random_state=42)
    print(f"Documents Entraînement : {len(train_docs)} | Documents Test : {len(test_docs)}")

    t0 = time.time()
    X_train_dict, y_train = [], []
    for doc in train_docs:
        toks, tags = doc["tokens"], doc["ner_tags"]
        for i in range(len(toks)):
            X_train_dict.append(word2features(toks, i))
            y_train.append(tags[i])

    X_test_dict, y_test = [], []
    for doc in test_docs:
        toks, tags = doc["tokens"], doc["ner_tags"]
        for i in range(len(toks)):
            X_test_dict.append(word2features(toks, i))
            y_test.append(tags[i])

    vec = DictVectorizer(sparse=True)
    X_train = vec.fit_transform(X_train_dict)
    X_test = vec.transform(X_test_dict)
    print(f"Extraction des features terminée en {(time.time() - t0):.2f} s ({X_train.shape[1]} dimensions)")

    print("\n=== ENTRAÎNEMENT DU CLASSIFIEUR SÉQUENTIEL NER ===")
    t1 = time.time()
    clf = LogisticRegression(max_iter=300, C=2.0, n_jobs=-1)
    clf.fit(X_train, y_train)
    print(f"Modèle entraîné en {(time.time() - t1):.2f} s")

    print("\n=== ÉVALUATION SUR LES 146 ARRÊTS DE TEST (HORS CLASSE 'O') ===")
    y_pred = clf.predict(X_test)
    entity_labels = sorted([lbl for lbl in set(y_test) if lbl != "O"])
    print(classification_report(y_test, y_pred, labels=entity_labels, digits=4, zero_division=0))


if __name__ == "__main__":
    main()