import { useEffect, useRef, useState } from "react";
import { motion } from "framer-motion";
import { X, Copy, Check, Download, Printer, Quote, Minus, Plus, Calendar, Hash, FolderOpen, Gavel, BookMarked } from "lucide-react";
import Highlight from "./Highlight";
import { citation, formatCategory, getCategory, getContent, getId } from "../utils/arabic";

export default function DocModal({ doc, query, onClose, onFilterByEntity }) {
  const [copied, setCopied] = useState("");
  const [size, setSize] = useState(19);
  const closeRef = useRef(null);
  const id = getId(doc);
  const category = getCategory(doc);
  const content = getContent(doc) || "لا يوجد محتوى للعرض لهذا القرار.";
  const entities = doc?.entities || {};
  const hasEntities =
    entities.decision_num ||
    entities.date ||
    entities.case_num ||
    entities.verdict ||
    (entities.laws && entities.laws.length > 0);

  useEffect(() => {
    closeRef.current?.focus();
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = prev; };
  }, []);

  const copy = async (key, text) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(key);
      setTimeout(() => setCopied(""), 1800);
    } catch {}
  };

  const download = () => {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([content], { type: "text/plain;charset=utf-8" }));
    a.download = String(id).endsWith(".txt") ? id : `${id}.txt`;
    a.click();
    URL.revokeObjectURL(a.href);
  };

  const btn = "flex items-center gap-1.5 rounded-lg border border-slate-300 px-3 py-2 text-xs hover:bg-slate-100 dark:border-ink-700 dark:hover:bg-ink-800";

  const isCassation = entities.verdict && (entities.verdict.includes("نقض") || entities.verdict.includes("أبطلت"));

  const triggerFilter = (filterObj) => {
    if (onFilterByEntity) {
      onFilterByEntity(filterObj);
      onClose();
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-ink-950/70 p-4 backdrop-blur-sm"
      onMouseDown={(e) => e.target === e.currentTarget && onClose()}
    >
      <motion.div
        role="dialog"
        aria-modal="true"
        aria-label={`قرار رقم ${id}`}
        initial={{ opacity: 0, scale: 0.97, y: 12 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ type: "spring", stiffness: 220, damping: 24 }}
        className="flex max-h-[90vh] w-full max-w-3xl flex-col rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl dark:border-ink-800 dark:bg-ink-900"
      >
        <div className="no-print mb-4 flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-3 dark:border-ink-800">
          <div>
            <h3 className="font-legal text-xl font-bold text-ink-800 dark:text-gold-light">قرار رقم: {id}</h3>
            {category && <p className="text-xs text-slate-500 dark:text-slate-400">{formatCategory(category)}</p>}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center rounded-lg border border-slate-300 dark:border-ink-700" role="group" aria-label="حجم الخط">
              <button className="p-2" aria-label="تصغير الخط" onClick={() => setSize((s) => Math.max(15, s - 1))}><Minus className="h-4 w-4" /></button>
              <span className="w-8 text-center text-xs">{size}</span>
              <button className="p-2" aria-label="تكبير الخط" onClick={() => setSize((s) => Math.min(30, s + 1))}><Plus className="h-4 w-4" /></button>
            </div>
            <button className={btn} onClick={() => copy("cite", citation(id, category))}>
              {copied === "cite" ? <Check className="h-4 w-4 text-emerald-600" /> : <Quote className="h-4 w-4" />} نسخ المرجع
            </button>
            <button className={btn} onClick={() => copy("text", content)}>
              {copied === "text" ? <Check className="h-4 w-4 text-emerald-600" /> : <Copy className="h-4 w-4" />} نسخ النص
            </button>
            <button className={btn} onClick={download}><Download className="h-4 w-4" /> تحميل</button>
            <button className={btn} onClick={() => window.print()}><Printer className="h-4 w-4" /> طباعة</button>
            <button ref={closeRef} onClick={onClose} aria-label="إغلاق" className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 dark:hover:bg-ink-800">
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Fiche synthétique NER interactive */}
        {hasEntities && (
          <div className="no-print mb-4 rounded-xl border border-amber-200/80 bg-amber-50/50 p-3 dark:border-ink-700 dark:bg-ink-800/60" dir="rtl">
            <div className="flex flex-wrap items-center gap-2">
              {entities.decision_num && (
                <button
                  type="button"
                  onClick={() => triggerFilter({ number: String(entities.decision_num) })}
                  title="عرض القرارات بهذا الرقم"
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-800 shadow-sm transition hover:bg-slate-100 cursor-pointer dark:border-ink-700 dark:bg-ink-900 dark:text-slate-200"
                >
                  <Hash className="h-3.5 w-3.5 text-amber-600" />
                  <span>القرار: {entities.decision_num}</span>
                </button>
              )}

              {entities.case_num && (
                <button
                  type="button"
                  onClick={() => triggerFilter({ number: String(entities.case_num) })}
                  title="عرض الملفات بهذا الرقم"
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-800 shadow-sm transition hover:bg-slate-100 cursor-pointer dark:border-ink-700 dark:bg-ink-900 dark:text-slate-200"
                >
                  <FolderOpen className="h-3.5 w-3.5 text-amber-600" />
                  <span>الملف: {entities.case_num}</span>
                </button>
              )}

              {entities.date && (
                <button
                  type="button"
                  onClick={() => {
                    const yearMatch = String(entities.date).match(/\b(19\d{2}|20\d{2})\b/);
                    triggerFilter({ year: yearMatch ? yearMatch[1] : String(entities.date) });
                  }}
                  title="تصفية حسب السنة"
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-800 shadow-sm transition hover:bg-amber-100/70 cursor-pointer dark:border-ink-700 dark:bg-ink-900 dark:text-slate-200"
                >
                  <Calendar className="h-3.5 w-3.5 text-amber-600" />
                  <span>التاريخ: {entities.date}</span>
                </button>
              )}

              {entities.verdict && (
                <button
                  type="button"
                  onClick={() => triggerFilter({ verdict: String(entities.verdict) })}
                  title="عرض القرارات بنفس المنطوق"
                  className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-semibold shadow-sm transition cursor-pointer ${
                    isCassation
                      ? "border border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300"
                      : "border border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100 dark:border-rose-800 dark:bg-rose-950/60 dark:text-rose-300"
                  }`}
                >
                  <Gavel className="h-3.5 w-3.5" />
                  <span>المنطوق: {entities.verdict}</span>
                </button>
              )}
            </div>

            {entities.laws && entities.laws.length > 0 && (
              <div className="mt-2.5 flex flex-wrap items-center gap-2 border-t border-amber-200/60 pt-2 dark:border-ink-700">
                <span className="inline-flex items-center gap-1 text-xs font-semibold text-amber-900 dark:text-amber-300">
                  <BookMarked className="h-3.5 w-3.5" />
                  النصوص القانونية المستشهد بها:
                </span>
                {entities.laws.map((law, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => triggerFilter({ article: String(law) })}
                    title="عرض القرارات التي تستشهد بهذه المادة"
                    className="inline-flex items-center rounded-md border border-slate-200 bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-700 transition hover:border-emerald-300 hover:bg-emerald-50 hover:text-emerald-800 cursor-pointer dark:border-ink-700 dark:bg-ink-900 dark:text-slate-300"
                  >
                    {law}
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        <div id="print-area" className="flex-1 overflow-y-auto rounded-xl bg-paper p-6 text-slate-800 dark:bg-ink-950 dark:text-slate-200">
          <div className="mb-4 hidden text-center font-legal text-lg font-bold print:block">
            <img src="/logo-justice.png" alt="" className="mx-auto mb-2 h-20 w-auto" />
            المملكة المغربية - وزارة العدل<br />{citation(id, category)}
          </div>
          <div className="legal-text whitespace-pre-wrap" style={{ fontSize: size }}>
            <Highlight text={content} query={query} />
          </div>
        </div>
      </motion.div>
    </div>
  );
}