# محرك البحث القانوني - محكمة النقض المغربية
### Moteur de Recherche Juridique pour la Cour de Cassation du Maroc

Un moteur de recherche juridique à haute performance dédié à la recherche, au classement et à l'analyse des décisions de la Cour de Cassation marocaine (**Chambre Immobilière** et **Chambre du Statut Personnel et des Successions**). 

Le système combine des algorithmes de traitement automatique du langage naturel (**NLP**), incluant le calcul de pertinence **TF-IDF** (implémentation personnalisée et Scikit-Learn) ainsi que la sélection de caractéristiques par **Chi2 (Chi-Square)**, le tout accompagné d'une interface utilisateur moderne avec support **RTL (Arabe)** et surlignage dynamique des résultats.

---

##  Fonctionnalités

- **Corpus Multi-Chambres :** Extension de la base documentaire pour couvrir deux chambres majeures de la Cour de Cassation :
  - الغرفة العقارية (Chambre Immobilière)
  - غرفة الأحوال الشخصية والميراث (Chambre du Statut Personnel et des Successions)
- **Moteur de Recherche Avancé :**
  - Calcul de score **TF-IDF** (version personnalisée `search_custom.py` et comparative `search_sklearn.py`).
  - Sélection de caractéristiques et analyse statistique via **Chi2 (Chi-Square)**.
  - Prétraitement et normalisation poussée des textes juridiques en arabe (`text_cleaner.py`).
- **Interface Moderne (RTL) :** Recherche instantanée avec filtrage par catégorie et mise en évidence des termes recherchés.

---

##  Stack Technique & Architecture

- **Backend :** Python 3, FastAPI, Uvicorn (API REST)
- **NLP & Recherche d'Information (IR) :** TF-IDF (Custom & Scikit-Learn), Test du **Chi2 (Chi-Square)**, Normalisation de texte arabe
- **Frontend :** React 18, Vite, Tailwind CSS, Lucide React
- **Corpus :** Décisions et arrêts juridiques réels classés par chambre

---

## 📁 Structure du Projet

```text
.
├── backend-python/                  # Application Backend Python (FastAPI & NLP)
│   ├── app/
│   │   ├── main.py                  # Point d'entrée de l'API FastAPI
│   │   ├── search_custom.py         # Implémentation personnalisée du moteur TF-IDF
│   │   ├── search_sklearn.py        # Implémentation TF-IDF via Scikit-Learn
│   │   └── text_cleaner.py          # Nettoyage et normalisation du texte arabe
│   ├── corpus/                      # Base de données des arrêts juridiques
│   │   ├── الغرفة_العقارية/
│   │   └── غرفة_الأحوال_الشخصية_و_الميراث/
│   ├── compare_tfidf.py             # Script de comparaison et d'évaluation
│   └── requirements.txt             # Dépendances Python
├── frontend/                        # Application React (Vite / Tailwind CSS)
│   ├── src/
│   └── package.json
└── README.md
```

---

##  Installation et Lancement

### 1. Lancer le Backend (Python / FastAPI)
```bash
cd backend-python
python -m venv .venv
# Sur Windows :
.venv\Scripts\activate
# Sur Linux/Mac :
source .venv/bin/activate

pip install -r requirements.txt
uvicorn app.main:app --reload
```

### 2. Lancer le Frontend (React / Vite)
```bash
cd frontend
npm install
npm run dev
```
