import { useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, MotionConfig } from "framer-motion";
import {
  Search, Scale, Home, Moon, Sun, FolderTree, AlertCircle, SlidersHorizontal, Star, FileText, X, BookOpen, Zap,
} from "lucide-react";
import Hero from "./components/Hero";
import ResultCard from "./components/ResultCard";
import DocModal from "./components/DocModal";
import { formatCategory, getCategory, getId, getKey } from "./utils/arabic";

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
  const [threshold, setThreshold] = useState(0);
  const [sortBy, setSortBy] = useState("score");
  const [catFilter, setCatFilter] = useState("all"); // "all" ou nom de la chambre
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

  const runSearch = async (term) => {
    const q = (term ?? query).trim();
    if (!q) return;
    const t0 = performance.now();
    setQuery(q); setLoading(true); setError(null); setActiveTerm(q); setSearched(true);
    try {
      const res = await fetch(`${API}/search?q=${encodeURIComponent(q)}&mode=raw&useChi2=${useChi2}`);
      if (!res.ok) throw new Error(res.statusText);
      setResults(await res.json());
      setCatFilter("all");
      setElapsed(((performance.now() - t0) / 1000).toFixed(2));
      setHistory((h) => [q, ...h.filter((x) => x !== q)].slice(0, 5));
    } catch {
      setResults([]);
      setError("تعذر الاتصال بالخادم. تحقق من تشغيل الخدمة على العنوان المحدد في VITE_API_URL ثم أعد المحاولة.");
    } finally { setLoading(false); }
  };

  // Relance la recherche quand on bascule le Chi2
  const firstRender = useRef(true);
  useEffect(() => {
    if (firstRender.current) { firstRender.current = false; return; }
    if (searched && activeTerm) runSearch(activeTerm);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [useChi2]);

  // Chambres disponibles (d'après le dépôt) et leur nombre de décisions
  const categories = useMemo(() => {
    const m = new Map();
    corpus.forEach((d) => { const c = getCategory(d); if (c) m.set(c, (m.get(c) || 0) + 1); });
    return [...m].map(([name, count]) => ({ name, count }));
  }, [corpus]);

  const aboveThreshold = useMemo(() => results.filter((r) => (r.score || 0) >= threshold), [results, threshold]);

  // Nombre de résultats par chambre, pour les filtres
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

  const maxScore = useMemo(() => Math.max(...results.map((r) => r.score || 0), 0.0001), [results]);

  const goHome = () => {
    setSearched(false); setResults([]); setQuery(""); setActiveTerm(""); setCatFilter("all");
    setError(null); setPanel(null); setSelected(null); setElapsed(null); setThreshold(0);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const toggleFav = (doc) => {
    const k = getKey(doc);
    setFavs((f) => (f.includes(k) ? f.filter((x) => x !== k) : [...f, k]));
  };

  // Ouvre une décision depuis sa clé (les anciens favoris sans chambre sont retrouvés par leur numéro)
  const openByKey = (key) => {
    const doc = [...results, ...corpus].find((d, i) => getKey(d, i) === key || getId(d, i) === key);
    setSelected(doc || { id: key.includes("::") ? key.split("::")[1] : key });
  };

  // Corpus groupé par chambre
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

  const searchBox = (
    <form onSubmit={(e) => { e.preventDefault(); runSearch(); }} role="search"
      className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xl shadow-ink-900/10 dark:border-ink-800 dark:bg-ink-900">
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
          <span className="text-xs text-slate-400">اضغط <kbd className="rounded border px-1">/</kbd> للانتقال إلى البحث</span>

          <label className="flex cursor-pointer items-center gap-2 font-medium text-slate-700 dark:text-slate-300">
            <input type="checkbox" checked={useChi2} onChange={(e) => setUseChi2(e.target.checked)} className="sr-only peer" />
            <div className="relative w-9 h-5 bg-slate-200 peer-focus:outline-none rounded-full peer dark:bg-ink-950 peer-checked:after:translate-x-full rtl:peer-checked:after:-translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:start-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all dark:border-ink-700 peer-checked:bg-gold"></div>
            <span className="flex items-center gap-1 text-xs">
              <Zap className={`h-3.5 w-3.5 ${useChi2 ? "text-gold dark:text-gold-light fill-gold" : "text-slate-400"}`} />
              تصفية المصطلحات (Chi-Square)
            </span>
          </label>
        </div>

        <label className="flex items-center gap-2 text-slate-500 dark:text-slate-400">
          <SlidersHorizontal className="h-4 w-4" aria-hidden /> الحد الأدنى للملاءمة (TF-IDF)
          <select value={threshold} onChange={(e) => setThreshold(parseFloat(e.target.value))}
            className="rounded-lg border border-slate-300 bg-white px-2 py-1 font-semibold dark:border-ink-700 dark:bg-ink-950">
            <option value={0}>الكل</option><option value={0.1}>&gt; 0.1</option>
            <option value={0.3}>&gt; 0.3</option><option value={0.5}>&gt; 0.5</option>
          </select>
        </label>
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
              <button onClick={() => setDark(!dark)} aria-label={dark ? "الوضع النهاري" : "الوضع الليلي"} className="rounded-lg p-2 hover:bg-white/10">
                {dark ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
              </button>
            </nav>
          </div>
        </header>

        {!searched && <Hero onPick={runSearch} history={history} count={corpus.length} categories={categories}>{searchBox}</Hero>}

        <main className="mx-auto max-w-4xl px-4 pt-8 pb-16">
          {searched && searchBox}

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

              {/* Filtre par chambre : visible seulement si les résultats viennent de plusieurs chambres */}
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
                  <p className="font-medium">لا توجد قرارات مطابقة لـ «{activeTerm}».</p>
                  <p className="mt-1 text-sm text-slate-500">جرّب كلمة أقصر، أو خفّض الحد الأدنى للملاءمة.</p>
                </div>
              )}

              {!loading && (
                <ul className="space-y-4">
                  <AnimatePresence mode="popLayout">
                    {filtered.map((r, i) => (
                      <ResultCard key={getKey(r, i)} result={r} index={i} maxScore={maxScore} query={activeTerm}
                        isFav={favs.includes(getKey(r, i))} onFav={toggleFav} onOpen={setSelected} />
                    ))}
                  </AnimatePresence>
                </ul>
              )}
            </section>
          )}
        </main>

        <footer className="border-t border-slate-200 py-6 text-center text-xs text-slate-500 dark:border-ink-800">
          النتائج المعروضة للاستئناس فقط ولا تغني عن الرجوع إلى النصوص الرسمية.
        </footer>

        <AnimatePresence>
          {selected && <DocModal doc={selected} query={activeTerm} onClose={() => setSelected(null)} />}
        </AnimatePresence>
      </div>
    </MotionConfig>
  );
}
