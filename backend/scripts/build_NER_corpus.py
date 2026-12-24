import os
import json
from app.NER_extractor import LegalNERExtractor

CORPUS_PATH = "./corpus"
OUTPUT_JSON = "./data/ner_corpus.json"


def main():
    dataset = []
    stats = {
        "total_docs": 0,
        "DECISION_NUM": 0,
        "DATE": 0,
        "CASE_NUM": 0,
        "LAW_ARTICLE": 0,
        "VERDICT": 0,
        "total_tokens": 0,
        "tagged_tokens": 0,
    }

    for root, _, files in os.walk(CORPUS_PATH):
        for fname in sorted(files):
            if fname.endswith(".txt"):
                fpath = os.path.join(root, fname)
                category = os.path.basename(root) if root != CORPUS_PATH else "Général"

                with open(fpath, "r", encoding="utf-8", errors="ignore") as f:
                    content = f.read()

                record = LegalNERExtractor.extract_and_tag(fname, category, content)
                dataset.append(record)

                stats["total_docs"] += 1
                stats["total_tokens"] += len(record["tokens"])
                stats["tagged_tokens"] += sum(1 for t in record["ner_tags"] if t != "O")

                for key in ["DECISION_NUM", "DATE", "CASE_NUM", "LAW_ARTICLE", "VERDICT"]:
                    if record["extracted_entities"][key]:
                        stats[key] += 1

    with open(OUTPUT_JSON, "w", encoding="utf-8") as out:
        json.dump(dataset, out, ensure_ascii=False, indent=2)

    print("=== BILAN DE GÉNÉRATION DU CORPUS NER (FORMAT BIO) ===")
    print(f"Documents traités       : {stats['total_docs']}")
    print(f"Fichier généré          : {OUTPUT_JSON}")
    print(f"Tokens totaux           : {stats['total_tokens']} (dont {stats['tagged_tokens']} étiquetés B-/I-)")
    print("\n--- Couverture d'extraction sur les 730 arrêts ---")
    for key in ["DECISION_NUM", "DATE", "CASE_NUM", "LAW_ARTICLE", "VERDICT"]:
        pct = (stats[key] / max(1, stats["total_docs"])) * 100
        print(f"  * {key:<15} : {stats[key]:>3} / {stats['total_docs']} arrêts ({pct:.1f}%)")

    # Aperçu détaillé sur l'arrêt 2138.txt (ou le premier trouvé)
    sample = next((d for d in dataset if d["doc_id"] == "2138.txt"), dataset[0] if dataset else None)
    if sample:
        print(f"\n=== APERÇU DE L'ARRÊT '{sample['doc_id']}' ===")
        print("Fiche extraite :", json.dumps(sample["extracted_entities"], ensure_ascii=False, indent=2))
        print("Premiers 20 tokens BIO :")
        for tok, tag in zip(sample["tokens"][:20], sample["ner_tags"][:20]):
            print(f"  {tok:<18} -> {tag}")


if __name__ == "__main__":
    main()