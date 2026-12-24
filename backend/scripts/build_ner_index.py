import json
import os
from collections import defaultdict


def build_ner_index(
    input_path: str = "data/ner_corpus.json",
    output_path: str = "data/ner_index_by_type.json",
):
    if not os.path.exists(input_path):
        raise FileNotFoundError(f"Fichier introuvable : {input_path}")

    with open(input_path, "r", encoding="utf-8") as f:
        corpus = json.load(f)

    # Index inversé regroupé par type d'entité
    index_by_type = defaultdict(list)

    for doc in corpus:
        doc_id = doc.get("doc_id")
        category = doc.get("category")
        entities = doc.get("extracted_entities", {})

        for label, values in entities.items():
            for val in values:
                index_by_type[label].append({
                    "doc_id": doc_id,
                    "category": category,
                    "value": val,
                })

    # Statistiques globales pour vérification rapide
    stats = {
        label: len(items) for label, items in index_by_type.items()
    }

    output_data = {
        "total_documents": len(corpus),
        "stats": stats,
        "entities": dict(index_by_type),
    }

    with open(output_path, "w", encoding="utf-8") as f:
        json.dump(output_data, f, ensure_ascii=False, indent=2)

    print("=== INDEX NER PAR TYPE GÉNÉRÉ ===")
    print(f"Documents traités : {len(corpus)}")
    for label, count in stats.items():
        print(f"  - {label:12s} : {count} entrées")
    print(f"Fichier sauvegardé : {output_path}")


if __name__ == "__main__":
    base_dir = os.path.dirname(__file__)
    build_ner_index(
        input_path=os.path.join(base_dir, "ner_corpus.json"),
        output_path=os.path.join(base_dir, "ner_index_by_type.json"),
    )