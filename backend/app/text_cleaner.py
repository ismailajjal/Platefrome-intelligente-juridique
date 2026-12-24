import os
import re
from functools import lru_cache
from nltk.stem.isri import ISRIStemmer

_TASHKEEL = re.compile(r'[\u0617-\u061A\u064B-\u0652]')

# Fichier des mots vides : backend/stopwords_arabe.txt (un mot par ligne)
STOPWORDS_PATH = os.path.join(os.path.dirname(__file__), "..", "stopwords_arabe.txt")


class TextCleaner:
    _stemmer = ISRIStemmer()
    _stopwords = None  # chargé une seule fois, à la première utilisation

    # ---------- Normalisation (étapes communes au texte et à la liste de mots vides) ----------
    @staticmethod
    def _normalize(text: str) -> str:
        if not text:
            return ""

        # 1. Suppression du Tashkeel (diacritiques arabes)
        text = re.sub(_TASHKEEL, '', text)

        # 2. Normalisation des variants d'Alef (أ, إ, آ -> ا)
        text = re.sub(r'[\u0622\u0623\u0625]', '\u0627', text)

        # 3. Normalisation de Yah (ى -> ي) et Teh Marbouta (ة -> ه)
        text = re.sub(r'\u0649', '\u064A', text)
        text = re.sub(r'\u0629', '\u0647', text)

        # 4. Suppression de la ponctuation et caractères non-alphabétiques arabes
        text = re.sub(r'[^\w\s\u0600-\u06FF]', ' ', text)

        # 5. Réduction des espaces multiples
        return re.sub(r'\s+', ' ', text).strip().lower()

    # ---------- Mots vides ----------
    @classmethod
    def stopwords(cls) -> frozenset:
        if cls._stopwords is None:
            words = set()
            try:
                with open(STOPWORDS_PATH, 'r', encoding='utf-8-sig') as f:
                    for line in f:
                        words.update(cls._normalize(line).split())
            except OSError:
                print(f">>> ATTENTION : fichier de mots vides introuvable ({os.path.abspath(STOPWORDS_PATH)}). "
                      f"Aucun mot vide ne sera filtré.")
            cls._stopwords = frozenset(words)
        return cls._stopwords

    @staticmethod
    @lru_cache(maxsize=None)
    def stem_word(word: str) -> str:
        return TextCleaner._stemmer.stem(word)

    @classmethod
    def clean(cls, text: str, use_stemming: bool = False, use_stopwords: bool = True) -> str:
        words = cls._normalize(text).split()
        stop = cls.stopwords() if use_stopwords else frozenset()

        words = [w for w in words if len(w) > 1 and w not in stop]

        # 7. Racinisation (Stemming) optionnelle via ISRIStemmer
        if use_stemming:
            return " ".join(cls.stem_word(w) for w in words)

        return " ".join(words)