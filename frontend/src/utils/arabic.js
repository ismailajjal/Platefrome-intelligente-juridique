const DIAC = "[\\u064B-\\u0652\\u0640]*"; // tashkeel + tatweel, optional after each letter
const VARIANTS = { "ا": "[اأإآ]", "أ": "[اأإآ]", "إ": "[اأإآ]", "آ": "[اأإآ]", "ي": "[يى]", "ى": "[يى]", "ه": "[هة]", "ة": "[هة]" };
const esc = (c) => c.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** Regex matching each query word, tolerant to diacritics and alef/ya/ta-marbuta variants. */
export function buildRegex(query, flags = "g") {
  const words = [...new Set((query || "").trim().split(/\s+/).filter(Boolean))]
    .sort((a, b) => b.length - a.length); // les formes longues d'abord : le mot entier est surligné
  if (!words.length) return null;
  const parts = words.map((w) =>
    [...w].map((c) => (VARIANTS[c] || esc(c)) + DIAC).join("")
  );
  return new RegExp(`(${parts.join("|")})`, flags);
}

/** Excerpt centered on the first match instead of the first lines. */
export function getSnippet(text = "", query, radius = 170) {
  const re = buildRegex(query, "");
  const m = re && re.exec(text);
  if (!m) return text.slice(0, radius * 2) + (text.length > radius * 2 ? "…" : "");
  const start = Math.max(0, m.index - radius);
  const end = Math.min(text.length, m.index + m[0].length + radius);
  return (start > 0 ? "…" : "") + text.slice(start, end) + (end < text.length ? "…" : "");
}

export const getId = (r, i = 0) =>
  (typeof r === "string" ? r : r?.id || r?.docName || r?.fileName) || `قرار ${i + 1}`;
export const getContent = (r) =>
  (typeof r === "string" ? "" : r?.originalContent || r?.cleanedContent || r?.content) || "";
export const getCategory = (r) => (typeof r === "string" ? "" : r?.category) || "";
/** "الغرفة_العقارية" -> "الغرفة العقارية" */
export const formatCategory = (c) => (c || "").replace(/_/g, " ").trim();
/** Clé unique : deux chambres peuvent avoir des fichiers de même nom. */
export const getKey = (r, i = 0) => `${getCategory(r)}::${getId(r, i)}`;
export const citation = (id, category) =>
  `قرار محكمة النقض${category ? " - " + formatCategory(category) : ""}، عدد ${id}`;