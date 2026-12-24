# Plateforme Intelligente de Recherche et d'Analyse Juridique

Plateforme web LegalTech dédiée à la recherche sémantique, la classification automatique, l'extraction d'entités et l'analyse assistée par IA des arrêts de la **Cour de Cassation marocaine** (**Chambre Immobilière** et **Chambre du Statut Personnel et des Successions**).

---

## Aperçu

![Page d'accueil](docs/screenshots/home.png)

| Assistant Juridique (RAG) | Classification (Naive Bayes) |
| :---: | :---: |
| ![RAG](docs/screenshots/rag.png) | ![Classification](docs/screenshots/classify.png) |

## Fonctionnalités (4 Piliers)

- **1. Recherche Juridique (TF-IDF & NLP) :**
  - Indexation en mémoire sur mots bruts et racines arabes (**ISRIStemmer**) sur un corpus de **730 arrêts**.
  - Pondération **TF-IDF** (implémentation personnalisée et Scikit-Learn) et filtrage **Chi-Square ($\chi^2$)**.
  - Nettoyage et normalisation avancée du texte arabe avec gestion des mots vides (*stopwords*).
- **2. Extraction d'Entités Nommées (NER) & Filtrage Avancé :**
  - Extraction automatique des numéros de décision, numéros de dossier, dates, verdicts et articles de loi.
  - Fiche synthétique interactive pour chaque arrêt avec badges cliquables.
  - Filtrage multi-critères combinable par année, verdict, article de loi et numéro (accessible via le panneau dépliable *بحث متقدم*).
- **3. Classification Automatique :**
  - Classifieur **Naive Bayes Multinomial** (*from scratch*) avec lissage de Laplace et log-probabilités pour prédire la chambre d'un texte juridique avec probabilités.
- **4. Assistant Juridique Intelligent (RAG en local avec streaming) :**
  - **Retrieval :** recherche vectorielle **FAISS** avec embeddings multilingues (`e5-small`) enrichis des métadonnées NER.
  - **Generation :** modèle local **Ollama (`qwen2.5:3b`)** avec streaming NDJSON temps réel (`application/x-ndjson`) via FastAPI (`StreamingResponse`) et React (`ReadableStream`).
  - Affichage immédiat des sources juridiques cliquables permettant d'ouvrir la décision complète dans la modale dédiée.
- **Interface Moderne (RTL & Glassmorphism) :**
  - Identité institutionnelle (vert émeraude, or, motif zellige interactif), navbar *sticky* translucide, support arabe RTL, surlignage dynamique des termes, favoris, historique et mode sombre.

---

## Stack Technique

- **Backend :** Python 3, FastAPI, Uvicorn, Scikit-Learn, NLTK, FAISS, Ollama (`qwen2.5:3b`)
- **Frontend :** React 18, Vite, Tailwind CSS, Framer Motion, Lucide React

---

## Structure du Projet

```text
.
├── backend/
│   ├── app/
│   │   ├── main.py                      # API FastAPI (recherche, NER, classification, RAG stream)
│   │   ├── search_custom.py             # Moteur TF-IDF personnalisé
│   │   ├── search_sklearn.py            # Moteur TF-IDF (Scikit-Learn)
│   │   ├── text_cleaner.py              # Nettoyage et stemming arabe
│   │   ├── NER_extractor.py             # Extraction et normalisation d'entités (BIO)
│   │   ├── naive_bayes_classifier.py    # Classifieur Naive Bayes (from scratch + OOD check)
│   │   └── rag_engine.py                # Moteur RAG (FAISS + Ollama en streaming NDJSON)
│   ├── scripts/                         # Scripts de construction d'index et d'évaluation
│   ├── tests/                           # Tests et benchmarks
│   ├── stopwords_arabe.txt              # Liste des mots vides arabes
│   └── requirements.txt                 # Dépendances Python
├── frontend/
│   ├── src/
│   │   ├── components/                  # Hero, ResultCard, DocModal, ClassifyModal, RagModal...
│   │   ├── utils/
│   │   └── App.jsx
│   └── package.json
└── README.md
```

> **Note :** Les dossiers `backend/corpus/` et `backend/data/` contiennent des données confidentielles et sont volontairement exclus du dépôt via `.gitignore`.

---

## Installation et Lancement

### 1. Prérequis IA locale (Ollama)
Assurez-vous qu'Ollama est installé et que le modèle utilisé par le moteur RAG est téléchargé :
```bash
ollama pull qwen2.5:3b
ollama serve
```

### 2. Backend (FastAPI)
```bash
cd backend
python -m venv .venv
# Windows :
.venv\Scripts\activate
# Linux / Mac :
source .venv/bin/activate

pip install -r requirements.txt
uvicorn app.main:app --reload --port 8080
```

### 3. Frontend (React / Vite)
```bash
cd frontend
npm install
npm run dev
```

---

## Raccourcis Clavier

- `/` : place le curseur dans la barre de recherche.
- `Échap` : ferme la fenêtre modale (RAG, Classification, Décision) ou le panneau actif (Favoris, المستودع).

---

*© 2026 منصة الذكاء القانوني — Les résultats et réponses générées sont fournis à titre indicatif et ne remplacent pas les textes officiels.*