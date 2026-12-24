import re
from datetime import datetime
from typing import Dict, List


class LegalNERExtractor:
    """
    Extracteur d'entités juridiques pour les arrêts de la Cour de Cassation marocaine.
    Génère à la fois un dictionnaire structuré (fiche récapitulative) et des séquences
    alignées au format standard BIO (Begin, Inside, Outside).
    """

    CURRENT_YEAR = datetime.now().year  # 2026

    PATTERNS = {
        # Ex: القرار رقم 293, القرار عدد 293/2 ou قرار محكمة النقض رقم 1/89
        "DECISION_NUM": re.compile(
            r"(?:(?:ال)?قرار(?:\s+محكمة\s+النقض)?\s+(?:رقم|عدد)\s*)(\d+(?:/\d+)?)"
        ),
        # Ex: الصادر بتاريخ 24 ماي 2022 ou الصاور بتاریخ 24 مای 2022 (gère ي et ی)
        "DATE": re.compile(
            r"(?:الصا[دو]ر\s+بتار[يی]خ|بتار[يی]خ|ف[يی]\s+جلسة)\s+"
            r"(\d{1,2}\s+(?:[يی]نا[يی]ر|فبرا[يی]ر|مارس|أبر[يی]ل|ابر[يی]ل|ما[يی]|ما[يی]و|[يی]ون[يی]و|[يی]ول[يی]وز|غشت|شتنبر|أكتوبر|اكتوبر|نونبر|دجنبر)\s+\d{4}|\d{1,2}/\d{1,2}/\d{4})"
        ),
        # Ex: في الملف الشرعي رقم 2019/1/2/729 ou الملف العقاري عدد ...
        "CASE_NUM": re.compile(r"(?:الملف\s+[\u0600-\u06FF]+\s+(?:رقم|عدد)\s*)(\d+(?:/\d+)+)"),
        # Ex: الفصل 400 من مدونة الأسرة ou المادة 3 من مدونة الحقوق العينية
        "LAW_ARTICLE": re.compile(
            r"((?:الفصل|المادة|الفصول|المواد)\s+\d+(?:-\d+)?(?:\s+(?:من|و)\s+(?!تنص|ينص|قضت|قضى|حيث|التي|الذي|أن|إن|بأن)[\u0600-\u06FF]+(?:\s+(?!تنص|ينص|قضت|قضى|حيث|التي|الذي|أن|إن|بأن)[\u0600-\u06FF]+){0,3})?)"
        ),
        # Dispositif final (Verdict)
        "VERDICT": re.compile(
            r"(نقض\s+وإحالة|نقض\s+وبطلان|رفض\s+الطلب|عدم\s+قبول\s+الطلب|قضى\s+بنقض|قضت\s+بنقض|قضى\s+برفض|قضت\s+برفض|أبطلت|نقضت)"
        ),
    }

    @staticmethod
    def normalize_law_entity(raw: str) -> str:
        """
        Transforme une citation bruitée en forme canonique courte et uniforme.
        Ex:
          'الفصل 403 من قانون المسطرة المدنية يقدم' -> 'الفصل 403'
          'الفصل 403 من ق'                         -> 'الفصل 403'
          'المادة 235 من مدونة الحقوق العينية، فإن' -> 'المادة 235'
          'الفصول 37'                              -> 'الفصل 37'
        """
        if not raw:
            return ""
        text = str(raw).strip()

        m = re.search(r"(المادة|مادة|الفصل|فصل|الفصول|المواد)\s*(\d+(?:-\d+)?(?:\s*/\s*\d+)?)", text)
        if m:
            kind, num = m.group(1), m.group(2).replace(" ", "")
            kind = "المادة" if kind in ("مادة", "المادة", "المواد") else "الفصل"
            return f"{kind} {num}"

        text = re.sub(r"[،,;:.].*$", "", text)
        text = re.sub(r"\s+(من\s+ق|يقدم|تنص|ينص|والتي|حيث|على).*$", "", text)
        return text.strip()

    @classmethod
    def extract_and_tag(cls, doc_id: str, category: str, text: str) -> Dict:
        token_matches = list(re.finditer(r"\S+", text))
        tokens = [m.group(0) for m in token_matches]
        ner_tags = ["O"] * len(tokens)

        extracted: Dict[str, List[str]] = {
            "DECISION_NUM": [],
            "DATE": [],
            "CASE_NUM": [],
            "LAW_ARTICLE": [],
            "VERDICT": [],
        }

        for label, pattern in cls.PATTERNS.items():
            for match in pattern.finditer(text):
                group_idx = 1 if match.lastindex and match.lastindex >= 1 else 0
                raw_value = match.group(group_idx).strip()
                start_char, end_char = match.span(group_idx)

                # Normalisation des articles de loi pour éviter les doublons / fins de phrases
                entity_value = (
                    cls.normalize_law_entity(raw_value)
                    if label == "LAW_ARTICLE"
                    else raw_value
                )

                if entity_value and entity_value not in extracted[label]:
                    extracted[label].append(entity_value)

                is_first = True
                for idx, tok_m in enumerate(token_matches):
                    t_start, t_end = tok_m.span()
                    if t_end > start_char and t_start < end_char:
                        if ner_tags[idx] == "O":
                            ner_tags[idx] = f"B-{label}" if is_first else f"I-{label}"
                            is_first = False

        # Nettoyage de l'affichage des dates (remplace ی par ي)
        extracted["DATE"] = [d.replace("\u06CC", "\u064A") for d in extracted["DATE"]]

        # Extraction d'une année valide (<= année en cours pour écarter les erreurs OCR)
        year = None
        for d in extracted["DATE"]:
            year_match = re.search(r"\b(19\d{2}|20\d{2})\b", d)
            if year_match:
                y = int(year_match.group(1))
                if 1950 <= y <= cls.CURRENT_YEAR:
                    year = str(y)
                    break

        # Fiche récapitulative officielle de l'arrêt de Cassation
        summary_fiche = {
            "decision_num": extracted["DECISION_NUM"][0] if extracted["DECISION_NUM"] else None,
            "date": extracted["DATE"][0] if extracted["DATE"] else None,
            "year": year,
            "case_num": extracted["CASE_NUM"][0] if extracted["CASE_NUM"] else None,
            "laws": extracted["LAW_ARTICLE"],
            "verdict": extracted["VERDICT"][-1] if extracted["VERDICT"] else None,
        }

        return {
            "doc_id": doc_id,
            "category": category,
            "year": year,
            "summary_fiche": summary_fiche,
            "extracted_entities": extracted,
            "tokens": tokens,
            "ner_tags": ner_tags,
        }