# Plateforme Intelligente de Recherche et d'Analyse Juridique

Plateforme web dédiée à la recherche, la classification et l'analyse structurée des arrêts de la Cour de Cassation marocaine (**Chambre Immobilière** et **Chambre du Statut Personnel et des Successions**).

---

## Fonctionnalités

- **Recherche Juridique (TF-IDF & NLP) :**
  - Indexation en mémoire sur mots bruts et racines arabes (**ISRIStemmer**).
  - Pondération **TF-IDF** (implémentation personnalisée et Scikit-Learn) et filtrage **Chi-Square (Chi2)**.
  - Nettoyage et normalisation avancée du texte arabe avec gestion des mots vides.
- **Extraction d'Entités Nommées (NER) & Filtrage Avancé :**
  - Extraction automatique des numéros de décision, numéros de dossier, dates, verdicts et articles de loi.
  - Fiche synthétique interactive pour chaque arrêt (badges cliquables).
  - Filtrage multi-critères combinable par année, verdict, article de loi et numéro.
- **Classification Automatique :**
  - Classifieur **Naive Bayes Multinomial** (*from scratch*) pour prédire la chambre d'un texte juridique avec probabilités.
- **Interface Moderne (RTL) :**
  - Support arabe RTL, surlignage dynamique des termes, favoris, historique et mode sombre.

---

## Stack Technique

- **Backend :** Python 3, FastAPI, Uvicorn, Scikit-Learn, NLTK
- **Frontend :** React 18, Vite, Tailwind CSS, Framer Motion, Lucide React

---

## Structure du Projet

```text
.
├── backend/
│   ├── app/
│   │   ├── main.py                      # API FastAPI (recherche, NER, classification)
│   │   ├── search_custom.py             # Moteur TF-IDF personnalisé
│   │   ├── search_sklearn.py            # Moteur TF-IDF (Scikit-Learn)
│   │   ├── text_cleaner.py              # Nettoyage et stemming arabe
│   │   ├── NER_extractor.py             # Extraction et normalisation d'entités (BIO)
│   │   └── naive_bayes_classifier.py    # Classifieur Naive Bayes (from scratch)
│   ├── scripts/                         # Scripts de construction d'index et d'évaluation
│   ├── tests/                           # Tests et benchmarks
│   ├── stopwords_arabe.txt              # Liste des mots vides arabes
│   └── requirements.txt                 # Dépendances Python
├── frontend/
│   ├── src/
│   │   ├── components/                  # Hero, ResultCard, DocModal, ClassifyModal...
│   │   ├── utils/
│   │   └── App.jsx
│   └── package.json
└── README.md
```

> **Note :** Les dossiers `backend/corpus/` et `backend/data/` contiennent des données confidentielles et sont volontairement exclus du dépôt via `.gitignore`.

---

## Installation et Lancement

### 1. Backend (FastAPI)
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

### 2. Frontend (React / Vite)
```bash
cd frontend
npm install
npm run dev
```