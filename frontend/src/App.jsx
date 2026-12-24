import { useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, MotionConfig, motion } from "framer-motion";
import {
  Search,
  Scale,
  Home,
  Moon,
  Sun,
  FolderTree,
  AlertCircle,
  SlidersHorizontal,
  Star,
  FileText,
  X,
  BookOpen,
  Zap,
  Languages,
  Sparkles,
  ChevronDown,
  ChevronUp,
  RotateCcw,
} from "lucide-react";
import Hero from "./components/Hero";
import ResultCard from "./components/ResultCard";
import DocModal from "./components/DocModal";
import Switch from "./components/Switch";
import { formatCategory, getCategory, getId, getKey } from "./utils/arabic";
import ClassifyModal from "./components/ClassifyModal.jsx";
import RagModal from "./components/RagModal";
import { BRAND } from "./utils/brand";

const API = import.meta.env.VITE_API_URL || "http://localhost:8080/api";

function useStored(key, initial) {
  const [v, setV] = useState(() => {
    const fallback = typeof initial === "function" ? initial() : initial;
    try {
      const s = localStorage.getItem(key);
      return s !== null ? JSON.parse(s) : fallback;
    } catch {
      return fallback;
    }
  });
  useEffect(() => {
    try {
      localStorage.setItem(key, JSON.stringify(v));
    } catch {}
  }, [key, v]);
  return [v, setV];
}

export default function App() {
  const [query, setQuery] = useState("");
  const [activeTerm, setActiveTerm] = useState("");
  const [useChi2, setUseChi2] = useState(false);
  const [useStemming, setUseStemming] = useState(false);
  const [highlightForms, setHighlightForms] = useState(null);
  const [queryAnalysis, setQueryAnalysis] = useState(null);
  const [threshold, setThreshold] = useState(0);
  const [sortBy, setSortBy] = useState("score");
  const [catFilter, setCatFilter] = useState("all");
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
  const [favs, setFavs] = useStored("favorites", []);
  const [dark, setDark] = useStored(
    "theme-dark",
    () => window.matchMedia?.("(prefers-color-scheme: dark)").matches
  );
  const inputRef = useRef(null);
  const [showClassifyModal, setShowClassifyModal] = useState(false);
  const [nerFacets, setNerFacets] = useState({ years: [], verdicts: [] });
  const [nerFilters, setNerFilters] = useState({
    year: "",
    verdict: "",
    article: "",
    number: "",
  });
  const [isRagOpen, setIsRagOpen] = useState(false);
  const [showAdvanced, setShowAdvanced] = useState(false);

  useEffect(() => {
    document.documentElement.classList.toggle("dark", !!dark);
  }, [dark]);

  useEffect(() => {
    fetch(`${API}/corpus`)
      .then((r) => {
        if (!r.ok) throw new Error();
        return r.json();
      })
      .then(setCorpus)
      .catch(() => {});
  }, []);

  // Raccourcis : "/" place le curseur dans la recherche, Échap ferme la fenêtre ou le panneau
  useEffect(() => {
    const onKey = (e) => {
      const typing = /input|textarea|select/i.test(e.target.tagName);
      if (e.key === "/" && !typing) {
        e.preventDefault();
        inputRef.current?.focus();
      }
      if (e.key === "Escape") {
        if (isRagOpen) setIsRagOpen(false);
        else if (showClassifyModal) setShowClassifyModal(false);
        else if (selected) setSelected(null);
        else setPanel(null);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [selected, isRagOpen, showClassifyModal]);

  useEffect(() => {
    fetch(`${API}/ner/facets`)
      .then((res) => res.json())
      .then((data) =>
        setNerFacets({ years: data.years || [], verdicts: data.verdicts || [] })
      )
      .catch((err) => console.error("Erreur facettes NER:", err));
  }, []);

  const runSearch = async (term) => {
    const q = (term ?? query).trim();
    if (!q) return;
    const t0 = performance.now();
    setQuery(q);
    setLoading(true);
    setError(null);
    setActiveTerm(q);
    setSearched(true);
    try {
      const res = await fetch(
        `${API}/search?q=${encodeURIComponent(q)}&mode=${
          useStemming ? "stemmed" : "raw"
        }&useChi2=${useChi2}`
      );
      if (!res.ok) throw new Error(res.statusText);
      const data = await res.json();
      setResults(Array.isArray(data) ? data : data.results || []);
      setHighlightForms(Array.isArray(data) ? null : data.highlight ?? null);
      setQueryAnalysis(
        Array.isArray(data) ? null : data.query_analysis ?? null
      );
      setCatFilter("all");
      setVisibleCount(20);
      setElapsed(((performance.now() - t0) / 1000).toFixed(2));
      setHistory((h) => [q, ...h.filter((x) => x !== q)].slice(0, 5));
    } catch {
      setResults([]);
      setHighlightForms(null);
      setQueryAnalysis(null);
      setError(
        "تعذر الاتصال بالخادم. تحقق من تشغيل الخدمة على العنوان المحدد في VITE_API_URL ثم أعد المحاولة."
      );
    } finally {
      setLoading(false);
    }
  };

  // Relance la recherche quand on bascule Chi2 ou Stemming
  const firstRender = useRef(true);
  useEffect(() => {
    if (firstRender.current) {
      firstRender.current = false;
      return;
    }
    if (searched && activeTerm) runSearch(activeTerm);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [useChi2, useStemming]);

  const hasActiveNerFilter = Boolean(
    nerFilters.year ||
      nerFilters.verdict ||
      nerFilters.article.trim() ||
      nerFilters.number.trim()
  );

  const activeAdvancedCount =
    (useChi2 ? 1 : 0) +
    (useStemming ? 1 : 0) +
    (threshold > 0 ? 1 : 0) +
    (nerFilters.year ? 1 : 0) +
    (nerFilters.verdict ? 1 : 0) +
    (nerFilters.article.trim() ? 1 : 0) +
    (nerFilters.number.trim() ? 1 : 0);

  const handleNerFilter = async (nextFilters) => {
    const merged = { ...nerFilters, ...nextFilters };
    setNerFilters(merged);

    const params = new URLSearchParams();
    if (merged.year) params.set("year", merged.year);
    if (merged.verdict) params.set("verdict", merged.verdict);
    if (merged.article?.trim()) params.set("article", merged.article.trim());
    if (merged.number?.trim()) params.set("number", merged.number.trim());

    if (![...params.keys()].length) {
      if (activeTerm) runSearch(activeTerm);
      else goHome();
      return;
    }

    const t0 = performance.now();
    setLoading(true);
    setError(null);
    setSearched(true);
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

  const categories = useMemo(() => {
    const m = new Map();
    corpus.forEach((d) => {
      const c = getCategory(d);
      if (c) m.set(c, (m.get(c) || 0) + 1);
    });
    return [...m].map(([name, count]) => ({ name, count }));
  }, [corpus]);

  const aboveThreshold = useMemo(
    () =>
      hasActiveNerFilter && !activeTerm
        ? results
        : results.filter((r) => (r.score || 0) >= threshold),
    [results, threshold, hasActiveNerFilter, activeTerm]
  );

  const resultCategories = useMemo(() => {
    const m = new Map();
    aboveThreshold.forEach((r) => {
      const c = getCategory(r);
      if (c) m.set(c, (m.get(c) || 0) + 1);
    });
    return [...m].map(([name, count]) => ({ name, count }));
  }, [aboveThreshold]);

  const filtered = useMemo(() => {
    const list =
      catFilter === "all"
        ? aboveThreshold
        : aboveThreshold.filter((r) => getCategory(r) === catFilter);
    return sortBy === "id"
      ? [...list].sort((a, b) =>
          String(getId(a)).localeCompare(String(getId(b)), "ar", {
            numeric: true,
          })
        )
      : list;
  }, [aboveThreshold, catFilter, sortBy]);

  const highlightQuery = useMemo(
    () => (highlightForms === null ? activeTerm : highlightForms.join(" ")),
    [activeTerm, highlightForms]
  );

  const maxScore = useMemo(
    () => Math.max(...results.map((r) => r.score || 0), 0.0001),
    [results]
  );

  const goHome = () => {
    setSearched(false);
    setResults([]);
    setHighlightForms(null);
    setQueryAnalysis(null);
    setQuery("");
    setActiveTerm("");
    setNerFilters({ year: "", verdict: "", article: "", number: "" });
    setCatFilter("all");
    setError(null);
    setPanel(null);
    setSelected(null);
    setElapsed(null);
    setThreshold(0);
    setShowAdvanced(false);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const toggleFav = (doc) => {
    const k = getKey(doc);
    setFavs((f) => (f.includes(k) ? f.filter((x) => x !== k) : [...f, k]));
  };

  const openByKey = (key) => {
    const doc = [...results, ...corpus].find(
      (d, i) => getKey(d, i) === key || getId(d, i) === key
    );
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

  const nerInputClass =
    "rounded-xl border border-slate-200 bg-slate-50/80 px-3 py-2 text-xs text-slate-800 placeholder:text-slate-400 transition focus:border-emerald-600 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-600/15 dark:border-ink-700 dark:bg-ink-950 dark:text-slate-100";

  const searchBox = (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        runSearch();
      }}
      role="search"
      className="mx-auto max-w-3xl rounded-2xl border border-white/20 bg-white/95 p-3.5 text-slate-800 shadow-2xl shadow-black/20 backdrop-blur-md transition dark:border-ink-700/80 dark:bg-ink-900/95 dark:text-slate-100"
    >
      {/* Barre principale épurée */}
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search
            className="pointer-events-none absolute right-4 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-400"
            aria-hidden
          />
          <input
            ref={inputRef}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="w-full rounded-xl border border-slate-200 bg-slate-50/70 py-3.5 pr-12 pl-4 text-base text-slate-900 placeholder-slate-400 transition focus:border-emerald-700 focus:bg-white focus:outline-none focus:ring-4 focus:ring-emerald-700/10 dark:border-ink-600 dark:bg-ink-800 dark:text-white dark:placeholder-slate-400"
            aria-label="كلمات البحث"
            placeholder="مثال: التحفيظ العقاري، الكراء، الإرث…"
          />
        </div>

        <button
          type="submit"
          disabled={loading}
          className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-ink-900 px-7 py-3.5 text-sm font-bold text-white shadow-sm transition hover:bg-emerald-800 disabled:opacity-50 dark:bg-emerald-700 dark:hover:bg-emerald-600"
        >
          <Search className="h-4 w-4" aria-hidden />
          {loading ? "جارٍ البحث…" : "بحث"}
        </button>
      </div>

      {/* Barre d'actions compacte sous le champ */}
      <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 px-1 text-xs">
        <button
          type="button"
          onClick={() => setShowAdvanced((v) => !v)}
          className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 font-medium transition ${
            showAdvanced || activeAdvancedCount > 0
              ? "bg-emerald-50 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300"
              : "text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-ink-800"
          }`}
        >
          <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden />
          <span>بحث متقدم</span>
          {activeAdvancedCount > 0 && (
            <span className="inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-emerald-700 px-1 text-[10px] font-bold text-white">
              {activeAdvancedCount}
            </span>
          )}
          {showAdvanced ? (
            <ChevronUp className="h-3.5 w-3.5" />
          ) : (
            <ChevronDown className="h-3.5 w-3.5" />
          )}
        </button>

        <button
          type="button"
          onClick={() => setIsRagOpen(true)}
          title={BRAND.assistantNote}
          className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 font-semibold text-gold-dark transition hover:bg-gold/10 dark:text-gold-light dark:hover:bg-gold/15"
        >
          <Sparkles className="h-3.5 w-3.5" aria-hidden />
          <span>اطرح سؤالاً على {BRAND.assistant}</span>
        </button>
      </div>

      {/* Panneau dépliable des filtres avancés & NER */}
      <AnimatePresence initial={false}>
        {showAdvanced && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="overflow-hidden"
          >
            <div className="mt-3 space-y-3 border-t border-slate-100 pt-3 dark:border-ink-800">
              {/* Switches linguistiques & seuil */}
              <div className="flex flex-wrap items-center justify-between gap-3 text-xs">
                <div className="flex flex-wrap items-center gap-4">
                  <Switch
                    checked={useChi2}
                    onChange={setUseChi2}
                    icon={Zap}
                    fillIcon
                    label="الاقتصار على المصطلحات المميِّزة"
                    title="تصفية المصطلحات باختبار كاي-تربيع (Chi-Square): تُستبعد المصطلحات التي لا تميّز بين الغرف."
                  />
                  <Switch
                    checked={useStemming}
                    onChange={setUseStemming}
                    icon={Languages}
                    label="البحث بالجذور"
                    title="البحث بالجذور (Stemming): يطابق الكلمة مع مشتقاتها، مثل الطلاق وبالطلاق والمطلقة."
                  />
                </div>

                <label
                  className="flex items-center gap-2 text-slate-500 dark:text-slate-400"
                  title="الحد الأدنى لدرجة التشابه (TF-IDF) بين الاستعلام والقرار"
                >
                  <span>درجة الملاءمة الدنيا</span>
                  <select
                    value={threshold}
                    onChange={(e) => setThreshold(parseFloat(e.target.value))}
                    className="rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 font-semibold text-slate-800 dark:border-ink-700 dark:bg-ink-950 dark:text-slate-100"
                  >
                    <option value={0}>الكل</option>
                    <option value={0.1}>&gt; 0.1</option>
                    <option value={0.3}>&gt; 0.3</option>
                    <option value={0.5}>&gt; 0.5</option>
                  </select>
                </label>
              </div>

              {/* Filtres juridiques NER */}
              <div className="flex flex-wrap items-center gap-2" dir="rtl">
                <select
                  value={nerFilters.year}
                  onChange={(e) => handleNerFilter({ year: e.target.value })}
                  className={nerInputClass}
                  aria-label="تصفية حسب السنة"
                >
                  <option value="">كل السنوات</option>
                  {nerFacets.years.map((y) => (
                    <option key={y} value={y}>
                      {y}
                    </option>
                  ))}
                </select>

                <select
                  value={nerFilters.verdict}
                  onChange={(e) => handleNerFilter({ verdict: e.target.value })}
                  className={nerInputClass}
                  aria-label="تصفية حسب المنطوق"
                >
                  <option value="">كل المنطوقات</option>
                  {nerFacets.verdicts.map((v) => (
                    <option key={v.value} value={v.value}>
                      {v.value} ({v.count})
                    </option>
                  ))}
                </select>

                <input
                  type="text"
                  value={nerFilters.article}
                  onChange={(e) =>
                    setNerFilters((prev) => ({
                      ...prev,
                      article: e.target.value,
                    }))
                  }
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      handleNerFilter({ article: nerFilters.article });
                    }
                  }}
                  placeholder="مادة قانونية (مثلاً: المادة 168)"
                  className={`${nerInputClass} w-48`}
                />

                <input
                  type="text"
                  value={nerFilters.number}
                  onChange={(e) =>
                    setNerFilters((prev) => ({
                      ...prev,
                      number: e.target.value,
                    }))
                  }
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      handleNerFilter({ number: nerFilters.number });
                    }
                  }}
                  placeholder="رقم القرار أو الملف"
                  className={`${nerInputClass} w-40`}
                />

                <button
                  type="button"
                  onClick={() => handleNerFilter(nerFilters)}
                  className="cursor-pointer rounded-xl bg-emerald-700 px-4 py-2 text-xs font-semibold text-white transition hover:bg-emerald-800"
                >
                  تطبيق التصفية
                </button>

                {hasActiveNerFilter && (
                  <button
                    type="button"
                    onClick={resetNerFilters}
                    className="inline-flex cursor-pointer items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-600 transition hover:bg-slate-100 dark:border-ink-700 dark:bg-ink-950 dark:text-slate-300"
                  >
                    <RotateCcw className="h-3 w-3" />
                    مسح الفلاتر
                  </button>
                )}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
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
      <div
        dir="rtl"
        className="flex min-h-screen flex-col bg-slate-50 font-ui dark:bg-ink-950"
      >
        {/* Header / Navbar moderne (aligné sur une seule ligne) */}
        <header className="sticky top-0 z-40 border-b border-gold/40 bg-ink-900/90 text-white shadow-lg shadow-black/10 backdrop-blur-md">
          <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-2.5">
            <button
              onClick={goHome}
              className="flex shrink-0 items-center gap-2.5 text-start transition hover:opacity-90"
              aria-label="العودة إلى الصفحة الرئيسية"
            >
              <img
                src="/logo-justice.png"
                alt="شعار وزارة العدل المملكة المغربية"
                className="h-10 w-auto shrink-0 drop-shadow"
              />
              <div className="leading-tight">
                <p className="whitespace-nowrap text-[11px] font-medium tracking-wide text-gold-light/90">
                  {BRAND.kingdom} • {BRAND.court}
                </p>
                <div className="flex items-center gap-2">
                  <h1 className="whitespace-nowrap font-legal text-base font-bold tracking-tight sm:text-lg">
                    {BRAND.name}
                  </h1>
                  {BRAND.showBeta && (
                    <span className="hidden shrink-0 whitespace-nowrap rounded-full border border-gold/50 px-2 py-0.5 text-[10px] font-medium text-gold-light lg:inline-block">
                      {BRAND.betaLabel}
                    </span>
                  )}
                </div>
              </div>
            </button>

            <nav
              className="flex flex-nowrap items-center gap-1.5 overflow-x-auto"
              aria-label="التنقل الرئيسي"
            >
              <button
                onClick={goHome}
                className={`flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl px-2.5 py-2 text-xs font-medium transition hover:bg-white/10 lg:px-3 lg:text-sm ${
                  !searched ? "bg-white/10 text-gold-light" : "text-slate-100"
                }`}
                aria-current={!searched ? "page" : undefined}
              >
                <Home className="h-4 w-4 shrink-0" aria-hidden />
                <span className="hidden md:inline">الرئيسية</span>
              </button>

              <button
                onClick={() => setPanel(panel === "favs" ? null : "favs")}
                className={`flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl px-2.5 py-2 text-xs font-medium transition hover:bg-white/10 lg:px-3 lg:text-sm ${
                  panel === "favs" ? "bg-white/10 text-gold-light" : "text-slate-100"
                }`}
              >
                <Star className="h-4 w-4 shrink-0" aria-hidden />
                <span className="hidden md:inline">القرارات المحفوظة</span>
                {favs.length > 0 && (
                  <span className="rounded-full bg-white/15 px-1.5 py-0.5 text-[11px]">
                    {favs.length}
                  </span>
                )}
              </button>

              <button
                onClick={() => setPanel(panel === "corpus" ? null : "corpus")}
                className={`flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl px-2.5 py-2 text-xs font-medium transition hover:bg-white/10 lg:px-3 lg:text-sm ${
                  panel === "corpus" ? "bg-white/10 text-gold-light" : "text-slate-100"
                }`}
              >
                <FolderTree className="h-4 w-4 shrink-0" aria-hidden />
                <span className="hidden md:inline">قاعدة القرارات</span>
                <span className="rounded-full bg-white/15 px-1.5 py-0.5 text-[11px]">
                  {corpus.length}
                </span>
              </button>

              <button
                onClick={() => setShowClassifyModal(true)}
                className="flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl px-2.5 py-2 text-xs font-medium text-slate-100 transition hover:bg-white/10 lg:px-3 lg:text-sm"
              >
                <Scale className="h-4 w-4 shrink-0 text-gold-light" />
                <span className="hidden sm:inline">تحديد غرفة القرار</span>
              </button>

              <button
                type="button"
                onClick={() => setIsRagOpen(true)}
                title={BRAND.assistantNote}
                className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl bg-gold-light px-3.5 py-2 text-xs font-bold text-ink-950 shadow-md shadow-black/20 transition hover:brightness-110 lg:px-4 lg:text-sm"
              >
                <Sparkles className="h-4 w-4 shrink-0" />
                <span>{BRAND.assistant}</span>
              </button>

              <button
                onClick={() => setDark(!dark)}
                aria-label={dark ? "الوضع النهاري" : "الوضع الليلي"}
                className="shrink-0 rounded-xl p-2 text-slate-100 transition hover:bg-white/10"
              >
                {dark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
              </button>
            </nav>
          </div>
        </header>

        {/* Contenu principal (flex-1 supprime tout vide blanc inutile avant le footer) */}
        <div className="flex flex-1 flex-col">
          {!searched && (
            <Hero
              onPick={runSearch}
              history={history}
              count={corpus.length}
              categories={categories}
            >
              {searchBox}
            </Hero>
          )}

          {(searched || panel || error) && (
            <main className="mx-auto w-full max-w-4xl flex-1 px-4 pt-8 pb-14">
              {searched && searchBox}

              {searched &&
                queryAnalysis &&
                (queryAnalysis.removed_stopwords?.length > 0 ||
                  queryAnalysis.stemming) && (
                  <div className="mt-3 flex flex-wrap items-center gap-3 rounded-xl border border-slate-200 bg-white/90 px-4 py-2.5 text-xs text-slate-600 shadow-xs dark:border-ink-800 dark:bg-ink-900/90 dark:text-slate-300">
                    {queryAnalysis.effective?.length > 0 && (
                      <span>
                        <strong className="text-ink-800 dark:text-gold-light">
                          {queryAnalysis.stemming
                            ? "الجذور المعتمدة في البحث:"
                            : "المصطلحات المعتمدة:"}
                        </strong>{" "}
                        {queryAnalysis.effective.join(" ، ")}
                      </span>
                    )}
                    {queryAnalysis.removed_stopwords?.length > 0 && (
                      <span className="text-slate-400">
                        |{" "}
                        <strong className="text-slate-500 dark:text-slate-400">
                          كلمات وظيفية مستبعدة (
                          {queryAnalysis.removed_stopwords.length}):
                        </strong>{" "}
                        <span className="line-through">
                          {queryAnalysis.removed_stopwords.join(" ، ")}
                        </span>
                      </span>
                    )}
                  </div>
                )}

              {error && (
                <div
                  role="alert"
                  className="mt-6 flex items-center gap-3 rounded-xl border border-seal/30 bg-seal/5 p-4 text-seal dark:text-red-300"
                >
                  <AlertCircle className="h-5 w-5 shrink-0" aria-hidden />
                  <p>{error}</p>
                </div>
              )}

              <AnimatePresence>
                {panel && (
                  <div className="mt-6 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-ink-800 dark:bg-ink-900">
                    <div className="mb-3 flex items-center justify-between">
                      <h3 className="font-legal text-lg font-bold text-ink-800 dark:text-gold-light">
                        {panel === "favs" ? "القرارات المحفوظة" : "قاعدة القرارات"}
                      </h3>
                      <button
                        onClick={() => setPanel(null)}
                        aria-label="إغلاق اللوحة"
                        className="rounded p-1 hover:bg-slate-100 dark:hover:bg-ink-800"
                      >
                        <X className="h-4 w-4" />
                      </button>
                    </div>

                    <div className="max-h-72 space-y-4 overflow-y-auto">
                      {panel === "favs" ? (
                        <div className="grid grid-cols-2 gap-2 md:grid-cols-3">
                          {favs.map((k) => {
                            const [cat, id] = k.includes("::")
                              ? k.split("::")
                              : ["", k];
                            return (
                              <button
                                key={k}
                                onClick={() => openByKey(k)}
                                title={formatCategory(cat)}
                                className="flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-sm hover:border-ink-700 hover:bg-ink-800 hover:text-white dark:border-ink-700"
                              >
                                <FileText
                                  className="h-4 w-4 shrink-0 text-gold"
                                  aria-hidden
                                />
                                <span className="truncate">{id}</span>
                              </button>
                            );
                          })}
                          {favs.length === 0 && (
                            <p className="col-span-full text-sm text-slate-500">
                              لم تضف أي قرار بعد. اضغط على النجمة في بطاقة
                              النتيجة.
                            </p>
                          )}
                        </div>
                      ) : (
                        corpusByCategory.map(([cat, items]) => (
                          <div key={cat}>
                            <h4 className="mb-2 text-sm font-bold text-slate-600 dark:text-slate-300">
                              {formatCategory(cat)}{" "}
                              <span className="font-normal text-slate-400">
                                ({items.length})
                              </span>
                            </h4>
                            <div className="grid grid-cols-2 gap-2 md:grid-cols-3">
                              {items.map(({ key, id }) => (
                                <button
                                  key={key}
                                  onClick={() => openByKey(key)}
                                  className="flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-sm hover:border-ink-700 hover:bg-ink-800 hover:text-white dark:border-ink-700"
                                >
                                  <FileText
                                    className="h-4 w-4 shrink-0 text-gold"
                                    aria-hidden
                                  />
                                  <span className="truncate">{id}</span>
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
                      <BookOpen className="h-5 w-5 text-gold" aria-hidden />{" "}
                      نتائج البحث ({filtered.length})
                      {elapsed && !loading && (
                        <span className="font-ui text-xs font-normal text-slate-500">
                          خلال {elapsed} ثانية
                        </span>
                      )}
                    </h2>
                    <label className="flex items-center gap-2 text-sm text-slate-500 dark:text-slate-400">
                      ترتيب حسب
                      <select
                        value={sortBy}
                        onChange={(e) => setSortBy(e.target.value)}
                        className="rounded-lg border border-slate-300 bg-white px-2 py-1 font-semibold dark:border-ink-700 dark:bg-ink-950"
                      >
                        <option value="score">الملاءمة</option>
                        <option value="id">رقم القرار</option>
                      </select>
                    </label>
                  </div>

                  {!loading && resultCategories.length > 1 && (
                    <div
                      className="mb-5 flex flex-wrap gap-2"
                      role="group"
                      aria-label="تصفية حسب الغرفة"
                    >
                      <button
                        onClick={() => setCatFilter("all")}
                        aria-pressed={catFilter === "all"}
                        className={chip(catFilter === "all")}
                      >
                        الكل ({aboveThreshold.length})
                      </button>
                      {resultCategories.map(({ name, count }) => (
                        <button
                          key={name}
                          onClick={() => setCatFilter(name)}
                          aria-pressed={catFilter === name}
                          className={chip(catFilter === name)}
                        >
                          {formatCategory(name)} ({count})
                        </button>
                      ))}
                    </div>
                  )}

                  {loading && (
                    <div className="space-y-4">
                      {[1, 2, 3].map((n) => (
                        <div
                          key={n}
                          className="space-y-3 rounded-xl bg-white p-6 dark:bg-ink-900"
                        >
                          <div className="skeleton h-5 w-1/3" />
                          <div className="skeleton h-4 w-full" />
                          <div className="skeleton h-4 w-5/6" />
                        </div>
                      ))}
                    </div>
                  )}

                  {!loading && !error && filtered.length === 0 && (
                    <div className="rounded-xl border border-dashed border-slate-300 py-14 text-center dark:border-ink-700">
                      <Scale
                        className="mx-auto mb-3 h-10 w-10 text-slate-400"
                        aria-hidden
                      />
                      <p className="font-medium">
                        لا توجد قرارات مطابقة لمعايير البحث الحالية.
                      </p>
                      <p className="mt-1 text-sm text-slate-500">
                        جرّب تعديل الفلاتر أو مسحها لعرض نتائج أخرى.
                      </p>
                    </div>
                  )}

                  {!loading && (
                    <>
                      <ul className="space-y-4">
                        <AnimatePresence mode="popLayout">
                          {filtered.slice(0, visibleCount).map((r, i) => (
                            <ResultCard
                              key={getKey(r, i)}
                              result={r}
                              index={i}
                              maxScore={maxScore}
                              query={highlightQuery}
                              isFav={favs.includes(getKey(r, i))}
                              onFav={toggleFav}
                              onOpen={setSelected}
                            />
                          ))}
                        </AnimatePresence>
                      </ul>

                      {visibleCount < filtered.length && (
                        <div className="mt-8 text-center">
                          <button
                            onClick={() => setVisibleCount((c) => c + 20)}
                            className="rounded-xl border border-ink-800 bg-white px-6 py-2.5 text-sm font-bold text-ink-800 transition-colors hover:bg-ink-800 hover:text-white dark:border-gold dark:bg-ink-900 dark:text-gold dark:hover:bg-gold dark:hover:text-ink-950"
                          >
                            عرض المزيد ({filtered.length - visibleCount} قرار
                            متبقي)
                          </button>
                        </div>
                      )}
                    </>
                  )}
                </section>
              )}
            </main>
          )}
        </div>

        {/* Footer institutionnel & Copyright */}
        <footer className="border-t border-slate-200/80 bg-white/90 px-4 py-5 text-center dark:border-ink-800 dark:bg-ink-900/90">
          <div className="mx-auto flex max-w-5xl flex-col items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400 sm:flex-row">
            <p className="font-medium text-slate-600 dark:text-slate-300">
              © 2026 {BRAND.name} — جميع الحقوق محفوظة.
            </p>
            <p>
              النتائج والإجابات المولدة للاستئناس فقط ولا تغني عن الرجوع إلى
              النصوص الرسمية.
            </p>
          </div>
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
        <RagModal
          isOpen={isRagOpen}
          onClose={() => setIsRagOpen(false)}
          onSelectDoc={(src) => {
            setIsRagOpen(false);
            const targetId = String(src.doc_id);
            const found = [...results, ...corpus].find(
              (d, i) => String(getId(d, i)) === targetId
            );
            setSelected(
              found || {
                id: src.decision_num || src.doc_id,
                category: src.category,
                content: src.excerpt,
                text: src.excerpt,
                entities: {
                  decision_num: src.decision_num,
                  date: src.date,
                  verdict: src.verdict,
                  laws: src.laws || [],
                },
              }
            );
          }}
        />
      </div>
    </MotionConfig>
  );
}