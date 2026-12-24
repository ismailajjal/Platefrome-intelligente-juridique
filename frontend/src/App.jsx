import { useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, MotionConfig } from "framer-motion";
import {
  Search, Scale, Home, Moon, Sun, FolderTree, AlertCircle, SlidersHorizontal, Star, FileText, X, BookOpen, Zap, Languages, Sparkles,
} from "lucide-react";
import Hero from "./components/Hero";
import ResultCard from "./components/ResultCard";
import DocModal from "./components/DocModal";
import Switch from "./components/Switch";
import { formatCategory, getCategory, getId, getKey } from "./utils/arabic";
import ClassifyModal from "./components/ClassifyModal.jsx";

const API = import.meta.env.VITE_API_URL || "http://localhost:8080/api";

function useStored(key, initial) {
  const [v, setV] = useState(() => {
    const fallback = typeof initial === "function" ? initial() : initial;
    try { const s = localStorage.getItem(key); return s !== null ? JSON.parse(s) : fallback; } catch { return fallback; }
  });
  useEffect(() => { try { localStorage.setItem(key, JSON.stringify(v)); } catch {} }, [key, v]);
  return [v, setV];
}

export default function App() {
  const [query, setQuery] = useState("");
  const [activeTerm, setActiveTerm] = useState("");
  const [useChi2, setUseChi2] = useState(false);
  const [useStemming, setUseStemming] = useState(false); // racines (ISRIStemmer) ou mots bruts
  const [highlightForms, setHighlightForms] = useState(null);
  const [queryAnalysis, setQueryAnalysis] = useState(null);
  const [threshold, setThreshold] = useState(0);
  const [sortBy, setSortBy] = useState("score");
  const [catFilter, setCatFilter] = useState("all"); // "all" ou nom de la chambre
  const [visibleCount, setVisibleCount] = useState(20);
  const [elapsed, setElapsed] = useState(null);
  const [results, setResults] = useState([]);
  const [searched, setSearched] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [corpus, setCorpus] = useState([]);
  const [panel, setPanel] = useState(null); // null | "corpus" | "favs"
  const [selected, setSelected] = useState(null);
  const [history, setHistory] = useStored("search-history", []);
  const [favs, setFavs] = useStored("favorites", []); // clés "chambre::numéro"
  const [dark, setDark] = useStored("theme-dark", () => window.matchMedia?.("(prefers-color-scheme: dark)").matches);
  const inputRef = useRef(null);
  const [showClassifyModal, setShowClassifyModal] = useState(false);
  const [nerFacets, setNerFacets] = useState({ years: [], verdicts: [] });
  const [nerFilters, setNerFilters] = useState({
    year: "",
    verdict: "",
    article: "",
    number: "",
  });

  useEffect(() => { document.documentElement.classList.toggle("dark", !!dark); }, [dark]);

  useEffect(() => {
    fetch(`${API}/corpus`)
      .then((r) => { if (!r.ok) throw new Error(); return r.json(); })
      .then(setCorpus)
      .catch(() => {});
  }, []);

  // Raccourcis : "/" place le curseur dans la recherche, Échap ferme la fenêtre ou le panneau
  useEffect(() => {
    const onKey = (e) => {
      const typing = /input|textarea|select/i.test(e.target.tagName);
      if (e.key === "/" && !typing) { e.preventDefault(); inputRef.current?.focus(); }
      if (e.key === "Escape") { if (selected) setSelected(null); else setPanel(null); }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [selected]);

  useEffect(() => {
    fetch(`${API}/ner/facets`)
      .then((res) => res.json())
      .then((data) => setNerFacets({ years: data.years || [], verdicts: data.verdicts || [] }))
      .catch((err) => console.error("Erreur facettes NER:", err));
  }, []);

  const runSearch = async (term) => {
    const q = (term ?? query).trim();
    if (!q) return;
    const t0 = performance.now();
    setQuery(q); setLoading(true); setError(null); setActiveTerm(q); setSearched(true);
    try {
      const res = await fetch(`${API}/search?q=${encodeURIComponent(q)}&mode=${useStemming ? "stemmed" : "raw"}&useChi2=${useChi2}`);
      if (!res.ok) throw new Error(res.statusText);
      const data = await res.json();
      setResults(Array.isArray(data) ? data : data.results || []);
      setHighlightForms(Array.isArray(data) ? null : data.highlight ?? null);
      setQueryAnalysis(Array.isArray(data) ? null : data.query_analysis ?? null);
      setCatFilter("all");
      setVisibleCount(20);
      setElapsed(((performance.now() - t0) / 1000).toFixed(2));
      setHistory((h) => [q, ...h.filter((x) => x !== q)].slice(0, 5));
    } catch {
      setResults([]); setHighlightForms(null);
      setQueryAnalysis(null);
      setError("تعذر الاتصال بالخادم. تحقق من تشغيل الخدمة على العنوان المحدد في VITE_API_URL ثم أعد المحاولة.");
    } finally { setLoading(false); }
  };

  // Relance la recherche quand on bascule Chi2 ou Stemming
  const firstRender = useRef(true);
  useEffect(() => {
    if (firstRender.current) { firstRender.current = false; return; }
    if (searched && activeTerm) runSearch(activeTerm);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [useChi2, useStemming]);

  const hasActiveNerFilter = Boolean(
    nerFilters.year || nerFilters.verdict || nerFilters.article.trim() || nerFilters.number.trim()
  );

  const handleNerFilter = async (nextFilters) => {
    const merged = { ...nerFilters, ...nextFilters };
    setNerFilters(merged);

    const params = new URLSearchParams();
    if (merged.year) params.set("year", merged.year);
    if (merged.verdict) params.set("verdict", merged.verdict);
    if (merged.article?.trim()) params.set("article", merged.article.trim());
    if (merged.number?.trim()) params.set("number", merged.number.trim());

    // Si aucun filtre n'est actif, on revient à la recherche texte si elle existe, sinon accueil
    if (![...params.keys()].length) {
      if (activeTerm) runSearch(activeTerm);
      else goHome();
      return;
    }

    const t0 = performance.now();
    setLoading(true);
    setError(null);
    setSearched(true); // <-- Indispensable pour afficher les résultats même sans mot-clé !
    setHighlightForms(null);
    setQueryAnalysis(null);
    setCatFilter("all");
    setVisibleCount(20);

    try {
      const res = await fetch(`${API}/ner/filter?${params.toString()}`);
      if (!res.ok) throw new Error(res.statusText);
      const data = await res.json();
      const ids = new Set((data.results || []).map((r) => String(r.doc_id)));
      const matched = corpus.filter((doc) => ids.has(String(getId(doc))));
      setResults(matched);
      setElapsed(((performance.now() - t0) / 1000).toFixed(2));
    } catch (err) {
      console.error("Erreur filtre NER:", err);
      setResults([]);
      setError("تعذر تطبيق الفلاتر القانونية. تحقق من تشغيل الخادم.");
    } finally {
      setLoading(false);
    }
  };

  const resetNerFilters = () => {
    setNerFilters({ year: "", verdict: "", article: "", number: "" });
    if (activeTerm) {
      runSearch(activeTerm);
    } else {
      setResults([]);
      setSearched(false);
      setElapsed(null);
    }
  };

  // Chambres disponibles (d'après le dépôt) et leur nombre de décisions
  const categories = useMemo(() => {
    const m = new Map();
    corpus.forEach((d) => { const c = getCategory(d); if (c) m.set(c, (m.get(c) || 0) + 1); });
    return [...m].map(([name, count]) => ({ name, count }));
  }, [corpus]);

  const aboveThreshold = useMemo(
    () => (hasActiveNerFilter && !activeTerm ? results : results.filter((r) => (r.score || 0) >= threshold)),
    [results, threshold, hasActiveNerFilter, activeTerm]
  );

  const resultCategories = useMemo(() => {
    const m = new Map();
    aboveThreshold.forEach((r) => { const c = getCategory(r); if (c) m.set(c, (m.get(c) || 0) + 1); });
    return [...m].map(([name, count]) => ({ name, count }));
  }, [aboveThreshold]);

  const filtered = useMemo(() => {
    const list = catFilter === "all" ? aboveThreshold : aboveThreshold.filter((r) => getCategory(r) === catFilter);
    return sortBy === "id"
      ? [...list].sort((a, b) => String(getId(a)).localeCompare(String(getId(b)), "ar", { numeric: true }))
      : list;
  }, [aboveThreshold, catFilter, sortBy]);

  const highlightQuery = useMemo(
    () => (highlightForms === null ? activeTerm : highlightForms.join(" ")),
    [activeTerm, highlightForms]
  );

  const maxScore = useMemo(() => Math.max(...results.map((r) => r.score || 0), 0.0001), [results]);

  const goHome = () => {
    setSearched(false);
    setResults([]);
    setHighlightForms(null);
    setQueryAnalysis(null);
    setQuery("");
    setActiveTerm("");
    setNerFilters({ year: "", verdict: "", article: "", number: "" });
    setCatFilter("all");
    setError(null); setPanel(null); setSelected(null); setElapsed(null); setThreshold(0);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const toggleFav = (doc) => {
    const k = getKey(doc);
    setFavs((f) => (f.includes(k) ? f.filter((x) => x !== k) : [...f, k]));
  };

  const openByKey = (key) => {
    const doc = [...results, ...corpus].find((d, i) => getKey(d, i) === key || getId(d, i) === key);
    setSelected(doc || { id: key.includes("::") ? key.split("::")[1] : key });
  };

  const corpusByCategory = useMemo(() => {
    const m = new Map();
    corpus.forEach((d, i) => {
      const c = getCategory(d) || "—";
      if (!m.has(c)) m.set(c, []);
      m.get(c).push({ key: getKey(d, i), id: getId(d, i) });
    });
    return [...m];
  }, [corpus]);

  const field = "w-full rounded-xl border border-slate-300 bg-white py-4 pr-12 pl-32 text-lg text-slate-900 placeholder-slate-400 focus:border-ink-700 focus:outline-none focus:ring-4 focus:ring-ink-700/15 dark:border-ink-700 dark:bg-ink-950 dark:text-white";
  const nerInputClass = "rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 placeholder:text-slate-400 focus:border-ink-700 focus:outline-none focus:ring-2 focus:ring-ink-700/15 dark:border-ink-700 dark:bg-ink-950 dark:text-slate-100";

  const searchBox = (
    <form onSubmit={(e) => { e.preventDefault(); runSearch(); }} role="search"
      className="rounded-2xl border border-slate-200 bg-white p-5 text-slate-800 shadow-xl shadow-ink-900/10 dark:border-ink-800 dark:bg-ink-900 dark:text-slate-100">
      <div className="relative">
        <Search className="pointer-events-none absolute right-4 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-400" aria-hidden />
        <input ref={inputRef} value={query} onChange={(e) => setQuery(e.target.value)} className={field}
          aria-label="كلمات البحث" placeholder="مثال: التحفيظ العقاري، الكراء، الإرث…" />
        <button type="submit" disabled={loading}
          className="absolute left-2 top-2 bottom-2 rounded-lg bg-ink-800 px-7 font-bold text-white transition-colors hover:bg-ink-700 disabled:opacity-50">
          {loading ? "جارٍ البحث…" : "بحث"}
        </button>
      </div>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-3 text-sm dark:border-ink-800">
        <div className="flex items-center gap-4">
          <Switch checked={useChi2} onChange={setUseChi2} icon={Zap} fillIcon
            label="تصفية المصطلحات (Chi-Square)" />
          <Switch checked={useStemming} onChange={setUseStemming} icon={Languages}
            label="البحث بالجذور (Stemming)"
            title="يطابق الكلمة مع مشتقاتها: الطلاق، بالطلاق، المطلقة…" />
        </div>

        <label className="flex items-center gap-2 text-slate-500 dark:text-slate-400">
          <SlidersHorizontal className="h-4 w-4" aria-hidden /> الحد الأدنى للملاءمة (TF-IDF)
          <select value={threshold} onChange={(e) => setThreshold(parseFloat(e.target.value))}
            className="rounded-lg border border-slate-300 bg-white px-2 py-1 font-semibold text-slate-800 dark:border-ink-700 dark:bg-ink-950 dark:text-slate-100">
            <option value={0}>الكل</option><option value={0.1}>&gt; 0.1</option>
            <option value={0.3}>&gt; 0.3</option><option value={0.5}>&gt; 0.5</option>
          </select>
        </label>
      </div>

      {/* Barre de filtres juridiques NER */}
      <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3 dark:border-ink-800" dir="rtl">
        <select
          value={nerFilters.year}
          onChange={(e) => handleNerFilter({ year: e.target.value })}
          className={nerInputClass}
          aria-label="تصفية حسب السنة"
        >
          <option value="" className="text-slate-800">كل السنوات</option>
          {nerFacets.years.map((y) => (
            <option key={y} value={y} className="text-slate-800">{y}</option>
          ))}
        </select>

        <select
          value={nerFilters.verdict}
          onChange={(e) => handleNerFilter({ verdict: e.target.value })}
          className={nerInputClass}
          aria-label="تصفية حسب المنطوق"
        >
          <option value="" className="text-slate-800">كل المنطوقات</option>
          {nerFacets.verdicts.map((v) => (
            <option key={v.value} value={v.value} className="text-slate-800">
              {v.value} ({v.count})
            </option>
          ))}
        </select>

        <input
          type="text"
          value={nerFilters.article}
          onChange={(e) => setNerFilters((prev) => ({ ...prev, article: e.target.value }))}
          onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); handleNerFilter({ article: nerFilters.article }); } }}
          placeholder="مادة قانونية (مثلاً: المادة 168)"
          className={`${nerInputClass} w-52`}
        />

        <input
          type="text"
          value={nerFilters.number}
          onChange={(e) => setNerFilters((prev) => ({ ...prev, number: e.target.value }))}
          onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); handleNerFilter({ number: nerFilters.number }); } }}
          placeholder="رقم القرار أو الملف"
          className={`${nerInputClass} w-44`}
        />

        <button
          type="button"
          onClick={() => handleNerFilter(nerFilters)}
          className="cursor-pointer rounded-lg bg-emerald-700 px-3.5 py-2 text-sm font-medium text-white transition hover:bg-emerald-800"
        >
          تصفية
        </button>

        {hasActiveNerFilter && (
          <button
            type="button"
            onClick={resetNerFilters}
            className="cursor-pointer rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-600 transition hover:bg-slate-100 dark:border-ink-700 dark:bg-ink-950 dark:text-slate-300"
          >
            مسح الفلاتر
          </button>
        )}
      </div>
    </form>
  );

  const chip = (active) =>
    `rounded-full border px-4 py-1.5 text-sm font-medium transition-colors ${
      active
        ? "border-ink-800 bg-ink-800 text-white dark:border-gold dark:bg-gold dark:text-ink-950"
        : "border-slate-300 bg-white text-slate-700 hover:border-ink-700 dark:border-ink-700 dark:bg-ink-900 dark:text-slate-300"
    }`;

  return (
    <MotionConfig reducedMotion="user">
      <div dir="rtl" className="min-h-screen font-ui">
        <header className="border-b-2 border-gold bg-ink-900 text-white">
          <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3">
            <button onClick={goHome} className="flex items-center gap-3 text-start" aria-label="العودة إلى الصفحة الرئيسية">
              <img src="/logo-justice.png" alt="شعار وزارة العدل المملكة المغربية" className="h-12 w-auto" />
              <div className="leading-tight">
                <p className="text-[11px] text-emerald-50/70">المملكة المغربية وزارة العدل</p>
                <h1 className="font-legal text-xl font-bold">محرك البحث القانوني</h1>
              </div>
            </button>
            <nav className="flex items-center gap-2" aria-label="التنقل الرئيسي">
              <button onClick={goHome} className={`flex items-center gap-2 rounded-lg px-3 py-2 text-sm hover:bg-white/10 ${!searched ? "bg-white/10 text-gold-light" : ""}`} aria-current={!searched ? "page" : undefined}>
                <Home className="h-4 w-4" aria-hidden /> الرئيسية
              </button>
              <button onClick={() => setPanel(panel === "favs" ? null : "favs")} className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm hover:bg-white/10">
                <Star className="h-4 w-4" aria-hidden /> المفضلة ({favs.length})
              </button>
              <button onClick={() => setPanel(panel === "corpus" ? null : "corpus")} className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm hover:bg-white/10">
                <FolderTree className="h-4 w-4" aria-hidden /> مستودع القرارات ({corpus.length})
              </button>
              <button
                onClick={() => setShowClassifyModal(true)}
                className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium text-white transition hover:bg-white/10"
              >
                <Sparkles className="h-4 w-4 text-amber-500" />
                <span>تصنيف قرار</span>
              </button>
              <button onClick={() => setDark(!dark)} aria-label={dark ? "الوضع النهاري" : "الوضع الليلي"} className="rounded-lg p-2 hover:bg-white/10">
                {dark ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
              </button>
            </nav>
          </div>
        </header>

        {!searched && <Hero onPick={runSearch} history={history} count={corpus.length} categories={categories}>{searchBox}</Hero>}

        <main className="mx-auto max-w-4xl px-4 pt-8 pb-16">
          {searched && searchBox}
          {searched && queryAnalysis && (queryAnalysis.removed_stopwords?.length > 0 || queryAnalysis.stemming) && (
            <div className="mt-3 flex flex-wrap items-center gap-3 rounded-xl border border-slate-200 bg-white/90 px-4 py-2.5 text-xs text-slate-600 shadow-xs dark:border-ink-800 dark:bg-ink-900/90 dark:text-slate-300">
              {queryAnalysis.effective?.length > 0 && (
                <span>
                  <strong className="text-ink-800 dark:text-gold-light">
                    {queryAnalysis.stemming ? "الجذور المعتمدة في البحث:" : "المصطلحات المعتمدة:"}
                  </strong>{" "}
                  {queryAnalysis.effective.join(" ، ")}
                </span>
              )}
              {queryAnalysis.removed_stopwords?.length > 0 && (
                <span className="text-slate-400">
                  | <strong className="text-slate-500 dark:text-slate-400">كلمات وظيفية مستبعدة ({queryAnalysis.removed_stopwords.length}):</strong>{" "}
                  <span className="line-through">{queryAnalysis.removed_stopwords.join(" ، ")}</span>
                </span>
              )}
            </div>
          )}
          {error && (
            <div role="alert" className="mt-6 flex items-center gap-3 rounded-xl border border-seal/30 bg-seal/5 p-4 text-seal dark:text-red-300">
              <AlertCircle className="h-5 w-5 shrink-0" aria-hidden /> <p>{error}</p>
            </div>
          )}

          <AnimatePresence>
            {panel && (
              <div className="mt-6 rounded-2xl border border-slate-200 bg-white p-5 dark:border-ink-800 dark:bg-ink-900">
                <div className="mb-3 flex items-center justify-between">
                  <h3 className="font-legal text-lg font-bold text-ink-800 dark:text-gold-light">
                    {panel === "favs" ? "القرارات المفضلة" : "مستودع القرارات"}
                  </h3>
                  <button onClick={() => setPanel(null)} aria-label="إغلاق اللوحة" className="rounded p-1 hover:bg-slate-100 dark:hover:bg-ink-800"><X className="h-4 w-4" /></button>
                </div>

                <div className="max-h-72 space-y-4 overflow-y-auto">
                  {panel === "favs" ? (
                    <div className="grid grid-cols-2 gap-2 md:grid-cols-3">
                      {favs.map((k) => {
                        const [cat, id] = k.includes("::") ? k.split("::") : ["", k];
                        return (
                          <button key={k} onClick={() => openByKey(k)} title={formatCategory(cat)}
                            className="flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-sm hover:border-ink-700 hover:bg-ink-800 hover:text-white dark:border-ink-700">
                            <FileText className="h-4 w-4 shrink-0 text-gold" aria-hidden /> <span className="truncate">{id}</span>
                          </button>
                        );
                      })}
                      {favs.length === 0 && <p className="col-span-full text-sm text-slate-500">لم تضف أي قرار بعد. اضغط على النجمة في بطاقة النتيجة.</p>}
                    </div>
                  ) : (
                    corpusByCategory.map(([cat, items]) => (
                      <div key={cat}>
                        <h4 className="mb-2 text-sm font-bold text-slate-600 dark:text-slate-300">
                          {formatCategory(cat)} <span className="font-normal text-slate-400">({items.length})</span>
                        </h4>
                        <div className="grid grid-cols-2 gap-2 md:grid-cols-3">
                          {items.map(({ key, id }) => (
                            <button key={key} onClick={() => openByKey(key)}
                              className="flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-sm hover:border-ink-700 hover:bg-ink-800 hover:text-white dark:border-ink-700">
                              <FileText className="h-4 w-4 shrink-0 text-gold" aria-hidden /> <span className="truncate">{id}</span>
                            </button>
                          ))}
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}
          </AnimatePresence>

          {searched && (
            <section className="mt-10" aria-live="polite">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                <h2 className="flex items-center gap-2 font-legal text-xl font-bold">
                  <BookOpen className="h-5 w-5 text-gold" aria-hidden /> نتائج البحث ({filtered.length})
                  {elapsed && !loading && <span className="font-ui text-xs font-normal text-slate-500">خلال {elapsed} ثانية</span>}
                </h2>
                <label className="flex items-center gap-2 text-sm text-slate-500 dark:text-slate-400">
                  ترتيب حسب
                  <select value={sortBy} onChange={(e) => setSortBy(e.target.value)}
                    className="rounded-lg border border-slate-300 bg-white px-2 py-1 font-semibold dark:border-ink-700 dark:bg-ink-950">
                    <option value="score">الملاءمة</option><option value="id">رقم القرار</option>
                  </select>
                </label>
              </div>

              {!loading && resultCategories.length > 1 && (
                <div className="mb-5 flex flex-wrap gap-2" role="group" aria-label="تصفية حسب الغرفة">
                  <button onClick={() => setCatFilter("all")} aria-pressed={catFilter === "all"} className={chip(catFilter === "all")}>
                    الكل ({aboveThreshold.length})
                  </button>
                  {resultCategories.map(({ name, count }) => (
                    <button key={name} onClick={() => setCatFilter(name)} aria-pressed={catFilter === name} className={chip(catFilter === name)}>
                      {formatCategory(name)} ({count})
                    </button>
                  ))}
                </div>
              )}

              {loading && (
                <div className="space-y-4">
                  {[1, 2, 3].map((n) => (
                    <div key={n} className="space-y-3 rounded-xl bg-white p-6 dark:bg-ink-900">
                      <div className="skeleton h-5 w-1/3" /><div className="skeleton h-4 w-full" /><div className="skeleton h-4 w-5/6" />
                    </div>
                  ))}
                </div>
              )}

              {!loading && !error && filtered.length === 0 && (
                <div className="rounded-xl border border-dashed border-slate-300 py-14 text-center dark:border-ink-700">
                  <Scale className="mx-auto mb-3 h-10 w-10 text-slate-400" aria-hidden />
                  <p className="font-medium">لا توجد قرارات مطابقة لمعايير البحث الحالية.</p>
                  <p className="mt-1 text-sm text-slate-500">جرّب تعديل الفلاتر أو مسحها لعرض نتائج أخرى.</p>
                </div>
              )}

              {!loading && (
                <>
                  <ul className="space-y-4">
                    <AnimatePresence mode="popLayout">
                      {filtered.slice(0, visibleCount).map((r, i) => (
                        <ResultCard key={getKey(r, i)} result={r} index={i} maxScore={maxScore} query={highlightQuery}
                          isFav={favs.includes(getKey(r, i))} onFav={toggleFav} onOpen={setSelected} />
                      ))}
                    </AnimatePresence>
                  </ul>

                  {visibleCount < filtered.length && (
                    <div className="mt-8 text-center">
                      <button
                        onClick={() => setVisibleCount((c) => c + 20)}
                        className="rounded-xl border border-ink-800 bg-white px-6 py-2.5 text-sm font-bold text-ink-800 transition-colors hover:bg-ink-800 hover:text-white dark:border-gold dark:bg-ink-900 dark:text-gold dark:hover:bg-gold dark:hover:text-ink-950"
                      >
                        عرض المزيد ({filtered.length - visibleCount} قرار متبقي)
                      </button>
                    </div>
                  )}
                </>
              )}
            </section>
          )}
        </main>

        <footer className="border-t border-slate-200 py-6 text-center text-xs text-slate-500 dark:border-ink-800">
          النتائج المعروضة للاستئناس فقط ولا تغني عن الرجوع إلى النصوص الرسمية.
        </footer>

        <AnimatePresence>
          {selected && (
            <DocModal
              doc={selected}
              query={highlightQuery}
              onClose={() => setSelected(null)}
              onFilterByEntity={(filterObj) => handleNerFilter(filterObj)}
            />
          )}
        </AnimatePresence>
        <ClassifyModal
          isOpen={showClassifyModal}
          onClose={() => setShowClassifyModal(false)}
        />
      </div>
    </MotionConfig>
  );
}