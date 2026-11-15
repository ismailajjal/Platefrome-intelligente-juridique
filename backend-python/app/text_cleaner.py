import re

class TextCleaner:
    @staticmethod
    def clean(text: str) -> str:
        if not text:
            return ""
        
        # 1. Suppression du Tashkeel (diacritiques arabes)
        tashkeel = re.compile(r'[\u0617-\u061A\u064B-\u0652]')
        text = re.sub(tashkeel, '', text)
        
        # 2. Normalisation des variants d'Alef (أ, إ, آ -> ا)
        text = re.sub(r'[\u0622\u0623\u0625]', '\u0627', text)
        
        # 3. Normalisation de Yah (ى -> ي) et Teh Marbouta (ة -> ه)
        text = re.sub(r'\u0649', '\u064A', text)
        text = re.sub(r'\u0629', '\u0647', text)
        
        # 4. Suppression de la ponctuation et caractères non-alphabétiques arabes
        text = re.sub(r'[^\w\s\u0600-\u06FF]', ' ', text)
        
        # 5. Réduction des espaces multiples
        text = re.sub(r'\s+', ' ', text).strip()
        
        return text.lower()