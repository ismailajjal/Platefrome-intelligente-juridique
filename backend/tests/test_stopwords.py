"""
Validation de l'étape « mots vides ».
Usage (depuis backend/) :   python test_stopwords.py [chemin_du_corpus]
Les contrôles A, B, C, D affichent OK / ÉCHEC. La section E est informative.
"""
import inspect
import os
import sys
import app.text_cleaner as tc
from app.text_cleaner import TextCleaner as T

# Le test s'adapte aux noms utilisés dans text_cleaner.py (get_stopwords / stopwords, remove_ / use_stopwords)
_SW_PARAM = "remove_stopwords" if "remove_stopwords" in inspect.signature(T.clean).parameters else "use_stopwords"
_get_sw = getattr(T, "get_stopwords", None) or getattr(T, "stopwords")


def clean(text, stopwords=True, stemming=False):
    return T.clean(text, use_stemming=stemming, **{_SW_PARAM: stopwords})

CORPUS = sys.argv[1] if len(sys.argv) > 1 else "./corpus"
sw = _get_sw()
failures = 0


def check(ok, label):
    global failures
    print(f"  [{'OK' if ok else 'ÉCHEC'}] {label}")
    if not ok:
        failures += 1


path = getattr(tc, "_STOPWORDS_PATH", None) or getattr(tc, "STOPWORDS_PATH", None)
if path:
    path = os.path.abspath(path)
    print(f"\nFichier de mots vides : {path}  ({'trouvé' if os.path.exists(path) else 'INTROUVABLE'})")
    if os.path.exists(path):
        with open(path, encoding="utf-8-sig") as f:
            in_file = set(T._normalize(w) for w in f.read().split())
        retired = [w for w in ["العقارية", "أجل", "قصد", "حضور", "غياب", "غير", "لا", "لم", "لن"]
                   if T._normalize(w) in in_file]
        print("  mots à retirer encore présents dans le fichier :", " ".join(retired) if retired else "aucun")
print(f"Mots vides chargés (normalisés) : {len(sw)}")

# A. Les mots sensibles ne doivent plus être filtrés
print("\nA. Mots porteurs de sens conservés")
for w in ["العقارية", "أجل", "قصد", "حضور", "غياب", "غير", "لا", "لم", "لن"]:
    check(T._normalize(w) not in sw, f"{w} conservé")

# B. Les mots grammaticaux et de structure restent filtrés
print("\nB. Mots vides toujours filtrés")
for w in ["من", "إلى", "في", "على", "التي", "الذي", "أو", "إذا", "حيث", "رقم", "بتاريخ", "المحكمة", "النقض"]:
    check(T._normalize(w) in sw, f"{w} filtré")

# C. Phrases d'essai (mode brut) : le sens juridique doit rester dans le texte nettoyé
print("\nC. Phrases d'essai (mode brut)")
phrases = [
    ("الوسيلة غير مؤسسة لأن الأجل لم يحترم", ["غير", "مؤسسه", "لم"]),
    ("بقصد الإضرار بالدعوى العقارية", ["العقاريه", "بقصد"]),
    ("حضور شاهدين مع غياب الزوج", ["حضور", "غياب"]),
]
for text, must_keep in phrases:
    cleaned = clean(text).split()
    print(f"      {text!r} -> {' '.join(cleaned)!r}")
    for m in must_keep:
        check(m in cleaned, f"« {m} » conservé")

# D. Mode racines : des mots importants disparaissent-ils ?
print("\nD. Mode racines : mots importants conservés")
legal = ["البينة", "القبول", "مقبول", "مكان", "الطلب", "طلبات", "التطبيق", "الأم", "الأهلية", "الطعن", "الكراء"]
vanished = 0
for w in legal:
    result = clean(w, stemming=True)
    vanished += (result == "")
    print(f"      {w:10} -> racine {result!r}")
check(vanished == 0, "aucun de ces mots ne disparaît en mode racines")

# E. Sur le corpus réel (informatif)
print("\nE. Corpus réel")
if not os.path.isdir(CORPUS):
    print(f"      corpus introuvable : {CORPUS}")
else:
    texts = []
    for root, _, files in os.walk(CORPUS):
        for f in files:
            if f.lower().endswith(".txt"):
                with open(os.path.join(root, f), encoding="utf-8", errors="ignore") as fh:
                    texts.append(fh.read())
    with_sw = [clean(t, stopwords=True).split() for t in texts]
    without = [clean(t, stopwords=False).split() for t in texts]
    n_with, n_without = sum(map(len, with_sw)), sum(map(len, without))
    v_with, v_without = len(set(w for d in with_sw for w in d)), len(set(w for d in without for w in d))
    print(f"      documents : {len(texts)}")
    print(f"      mots      : {n_without} -> {n_with}  ({1 - n_with / max(n_without, 1):.0%} retirés)")
    print(f"      vocabulaire : {v_without} -> {v_with} mots distincts")
    from collections import Counter
    top = Counter(w for d in with_sw for w in d).most_common(15)
    print("      15 mots les plus fréquents restants :", "  ".join(f"{w}({c})" for w, c in top))

    try:
        from app.search_sklearn import SklearnTFIDFSearch
        raw, stem = SklearnTFIDFSearch(CORPUS, False), SklearnTFIDFSearch(CORPUS, True)
        print("\n      Requêtes (nombre de résultats : mode brut / mode racines)")
        for q in ["الدعوى العقارية", "التحفيظ العقاري", "الطلاق", "غياب الزوج", "حضور الشاهدين",
                  "الوسيلة غير مؤسسة", "قبول الطعن", "البينة", "من في على"]:
            print(f"      {q:22} {len(raw.search(q)):4} / {len(stem.search(q)):4}")
    except Exception as e:  # le test des requêtes ne doit pas masquer les contrôles A à D
        print(f"      (test des requêtes ignoré : {e})")

print("\n" + ("RÉSULTAT : tous les contrôles A, B, C, D sont OK." if failures == 0
              else f"RÉSULTAT : {failures} contrôle(s) en ÉCHEC."))
sys.exit(1 if failures else 0)