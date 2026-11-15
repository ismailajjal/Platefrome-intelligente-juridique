import { motion } from "framer-motion";
import { ChevronLeft, Star } from "lucide-react";
import Highlight from "./Highlight";
import { formatCategory, getCategory, getContent, getId, getSnippet } from "../utils/arabic";

export default function ResultCard({ result, index, maxScore, query, isFav, onFav, onOpen }) {
  const id = getId(result, index);
  const category = getCategory(result);
  const pct = Math.max(2, Math.round(((result.score || 0) / maxScore) * 100));
  return (
    <motion.li
      layout
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0 }}
      transition={{ delay: Math.min(index, 8) * 0.04, type: "spring", stiffness: 140, damping: 20 }}
      className="rounded-xl border border-slate-200 border-r-4 border-r-ink-700 bg-white p-6 dark:border-ink-800 dark:border-r-gold dark:bg-ink-900"
    >
      <div className="mb-3 flex items-start justify-between gap-4">
        <div>
          <h3 className="font-legal text-xl font-bold text-ink-800 dark:text-gold-light">قرار رقم: {id}</h3>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            محكمة النقض
            {category && (
              <>
                {" - "}
                <span className="font-semibold text-ink-700 dark:text-gold-light">{formatCategory(category)}</span>
              </>
            )}
          </p>
        </div>
        <div className="flex items-center gap-4">
          <div className="w-36" title={`TF-IDF: ${Number(result.score || 0).toFixed(4)}`}>
            <div className="h-1.5 overflow-hidden rounded-full bg-slate-200 dark:bg-ink-800">
              <motion.div
                className="h-full rounded-full bg-gradient-to-l from-ink-600 to-gold"
                initial={{ width: 0 }}
                animate={{ width: `${pct}%` }}
                transition={{ duration: 0.8, ease: "easeOut" }}
              />
            </div>
            <span className="mt-1 block text-[11px] text-slate-500 dark:text-slate-400">الملاءمة {pct}%</span>
          </div>
          <button
            onClick={() => onFav(result)}
            aria-pressed={isFav}
            aria-label={isFav ? "إزالة من المفضلة" : "إضافة إلى المفضلة"}
            className="rounded-lg p-2 text-slate-400 hover:bg-slate-100 hover:text-gold dark:hover:bg-ink-800"
          >
            <Star className={`h-5 w-5 ${isFav ? "fill-gold text-gold" : ""}`} />
          </button>
        </div>
      </div>

      <p className="legal-text line-clamp-4 text-lg text-slate-700 dark:text-slate-300">
        <Highlight text={getSnippet(getContent(result), query)} query={query} />
      </p>

      <div className="mt-4 flex justify-end border-t border-slate-100 pt-3 dark:border-ink-800">
        <button
          onClick={() => onOpen(result)}
          className="flex items-center gap-1 text-sm font-bold text-ink-700 hover:text-ink-900 dark:text-gold-light dark:hover:text-white"
        >
          عرض القرار كاملاً <ChevronLeft className="h-4 w-4" aria-hidden />
        </button>
      </div>
    </motion.li>
  );
}
