import time
from app.search_sklearn import SklearnTFIDFSearch
from app.text_cleaner import TextCleaner

CORPUS_PATH = "../corpus"

print("=== 1. INITIALISATION DES DEUX MODÈLES ===")
t0 = time.time()
engine_raw = SklearnTFIDFSearch(CORPUS_PATH, use_stemming=False)
t_raw = (time.time() - t0) * 1000

t0 = time.time()
engine_stem = SklearnTFIDFSearch(CORPUS_PATH, use_stemming=True)
t_stem = (time.time() - t0) * 1000

print(f"Mode Normalisé (raw)     : {t_raw:.2f} ms | Vocabulaire : {len(engine_raw.vectorizer.vocabulary_)} mots")
print(f"Mode Racinisé (stemmed)  : {t_stem:.2f} ms | Vocabulaire : {len(engine_stem.vectorizer.vocabulary_)} racines")

print("\n=== 2. COMPARAISON DES RECHERCHES ===")
queries = ["التحفيظ العقاري", "الكراء", "الملكية", "عقار", "الطلاق", "النفقة"]

for q in queries:
    stemmed_q = TextCleaner.clean(q, use_stemming=True)
    res_raw = engine_raw.search(q, use_chi2=False)
    res_stem = engine_stem.search(q, use_chi2=False)

    print(f"\nRequête : '{q}'  --->  Racine(s) : '{stemmed_q}'")
    print(f"  - Sans Stemming (raw)     : {len(res_raw)} arrêts trouvés | Top 1 : {res_raw[0]['id'] if res_raw else 'Aucun'} (score: {res_raw[0]['score'] if res_raw else 0})")
    print(f"  - Avec Stemming (stemmed) : {len(res_stem)} arrêts trouvés | Top 1 : {res_stem[0]['id'] if res_stem else 'Aucun'} (score: {res_stem[0]['score'] if res_stem else 0})")