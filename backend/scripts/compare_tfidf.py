import time
from app.search_custom import CustomTFIDFSearch
from app.search_sklearn import SklearnTFIDFSearch

CORPUS_PATH = "./corpus"

print("=== CHARGEMENT DES MOTEURS EN MÉMOIRE ===")

start = time.time()
custom_engine = CustomTFIDFSearch(CORPUS_PATH)
t_custom_init = (time.time() - start) * 1000
print(f"-> Option A (Custom TF-IDF) chargé en: {t_custom_init:.2f} ms ({custom_engine.N} docs)")

start = time.time()
sklearn_engine = SklearnTFIDFSearch(CORPUS_PATH)
t_sklearn_init = (time.time() - start) * 1000
print(f"-> Option B (scikit-learn) chargé en: {t_sklearn_init:.2f} ms ({len(sklearn_engine.doc_ids)} docs)")

print("\n=== TEST DE RECHERCHE ===")
queries = ["التحفيظ العقاري", "الكراء", "الملكية", "عقار"]

for q in queries:
    print(f"\n--- Mot clé recherché: '{q}' ---")

    # Exec Custom
    t0 = time.time()
    res_custom = custom_engine.search(q)
    t_custom_exec = (time.time() - t0) * 1000

    # Exec Sklearn Standard
    t0 = time.time()
    res_sklearn = sklearn_engine.search(q, use_chi2=False)
    t_sklearn_exec = (time.time() - t0) * 1000

    # Exec Sklearn Chi2
    t0 = time.time()
    res_chi2 = sklearn_engine.search(q, use_chi2=True)
    t_chi2_exec = (time.time() - t0) * 1000

    print(f"Custom TF-IDF         : {len(res_custom)} résultats en {t_custom_exec:.2f} ms")
    print(f"Sklearn Standard      : {len(res_sklearn)} résultats en {t_sklearn_exec:.2f} ms")
    print(f"Sklearn (avec Chi2)   : {len(res_chi2)} résultats en {t_chi2_exec:.2f} ms")