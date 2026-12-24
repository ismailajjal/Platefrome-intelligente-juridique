import React, { useState } from "react";
import { X, Scale, Loader2, Sparkles, AlertCircle, AlertTriangle } from "lucide-react";

// const API_URL = import.meta.env.VITE_API_URL || "http://localhost:8080";
const API_URL = "http://localhost:8080";

const CATEGORY_LABELS = {
  "الغرفة_العقارية": "الغرفة العقارية",
  "غرفة_الأحوال_الشخصية_و_الميراث": "غرفة الأحوال الشخصية و الميراث",
};

export default function ClassifyModal({ isOpen, onClose }) {
  const [text, setText] = useState("");
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState("");

  if (!isOpen) return null;

  const handleClassify = async () => {
    if (!text.trim()) {
      setError("المرجو إدخال نص القرار أو مقتطف منه أولاً.");
      return;
    }

    setLoading(true);
    setError("");
    setResult(null);

    try {
      const response = await fetch(`${API_URL}/api/classify`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text }),
      });

      if (!response.ok) {
        throw new Error("تعذر الاتصال بخادم التصنيف.");
      }

      const data = await response.json();
      setResult(data);
    } catch (err) {
      setError(err.message || "حدث خطأ غير متوقع.");
    } finally {
      setLoading(false);
    }
  };

  const handleReset = () => {
    setText("");
    setResult(null);
    setError("");
  };

  const isOutOfDomain =
    result && (result.is_out_of_domain || result.matched_tokens === 0);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4"
      dir="rtl"
    >
      <div className="bg-white dark:bg-ink-900 rounded-2xl shadow-2xl w-full max-w-2xl overflow-hidden border border-slate-200 dark:border-ink-700">
        {/* En-tête */}
        <div className="flex items-center justify-between px-6 py-4 bg-ink-900 text-white border-b border-gold/40">
          <div className="flex items-center gap-2">
            <Sparkles className="w-5 h-5 text-gold-light" />
            <h2 className="text-lg font-bold font-legal">تصنيف قرار قضائي تلقائياً</h2>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-white/10 transition"
            aria-label="إغلاق"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Contenu */}
        <div className="p-6 space-y-5">
          <p className="text-sm text-slate-600 dark:text-slate-300">
            الصق نص قرار خارجي أو مقتطفاً منه ليقوم نموذج{" "}
            <span className="font-semibold text-slate-800 dark:text-white">
              Naive Bayes
            </span>{" "}
            بتحديد الغرفة القضائية المحتملة ونسبة الثقة.
          </p>

          <textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            rows={7}
            placeholder="الصق نص القرار هنا..."
            className="w-full rounded-xl border border-slate-300 dark:border-ink-700 bg-white dark:bg-ink-950 p-3.5 text-sm leading-relaxed text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-gold focus:border-transparent resize-none"
          />

          {error && (
            <div className="flex items-center gap-2 text-sm text-red-700 dark:text-red-300 bg-red-50 dark:bg-red-900/30 border border-red-200 dark:border-red-800 rounded-xl p-3">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* Boutons d'action */}
          <div className="flex items-center gap-3">
            <button
              onClick={handleClassify}
              disabled={loading}
              className="flex-1 flex items-center justify-center gap-2 bg-ink-900 hover:bg-emerald-800 disabled:bg-slate-400 dark:bg-emerald-700 dark:hover:bg-emerald-600 text-white font-semibold py-2.5 px-4 rounded-xl transition"
            >
              {loading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>جاري التصنيف...</span>
                </>
              ) : (
                <>
                  <Scale className="w-4 h-4" />
                  <span>تصنيف القرار</span>
                </>
              )}
            </button>

            <button
              onClick={handleReset}
              className="py-2.5 px-4 rounded-xl border border-slate-300 dark:border-ink-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-ink-800 font-medium transition"
            >
              مسح
            </button>
          </div>

          {/* Résultat */}
          {result && (
            <div className="mt-4 p-4 rounded-xl bg-slate-50 dark:bg-ink-950/70 border border-slate-200 dark:border-ink-800 space-y-4">
              {isOutOfDomain ? (
                <div className="flex items-start gap-3 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/70 p-3.5 text-sm text-amber-800 dark:text-amber-300">
                  <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5 text-amber-600 dark:text-amber-400" />
                  <div className="space-y-1">
                    <p className="font-bold">
                      النص المدخل غير مرتبط بالمعجم القانوني
                    </p>
                    <p className="text-xs leading-5 opacity-90">
                      لم يتم العثور على أي كلمة معرّفة ضمن معجم قرارات محكمة النقض. يرجى إدخال نص قانوني أو مقتطف من قرار قضائي للحصول على تصنيف دقيق.
                    </p>
                  </div>
                </div>
              ) : (
                <div className="flex items-center justify-between">
                  <div>
                    <span className="text-xs text-slate-500 dark:text-slate-400 block">
                      الغرفة المتوقعة
                    </span>
                    <span className="text-base font-bold text-slate-900 dark:text-white">
                      {CATEGORY_LABELS[result.predicted_category] ||
                        result.predicted_category}
                    </span>
                  </div>
                  <span className="px-3 py-1 rounded-full text-sm font-bold bg-amber-100 text-amber-800 border border-amber-200 dark:bg-gold/15 dark:text-gold-light dark:border-gold/30">
                    {(result.confidence * 100).toFixed(2)}%
                  </span>
                </div>
              )}

              {/* Barres de probabilité */}
              <div className="space-y-2.5">
                {Object.entries(result.probabilities || {}).map(
                  ([cat, prob]) => {
                    const isWinner =
                      !isOutOfDomain && cat === result.predicted_category;
                    return (
                      <div key={cat} className="space-y-1">
                        <div className="flex justify-between text-xs font-medium text-slate-700 dark:text-slate-300">
                          <span>{CATEGORY_LABELS[cat] || cat}</span>
                          <span>{(prob * 100).toFixed(2)}%</span>
                        </div>
                        <div className="w-full h-2.5 bg-slate-200 dark:bg-ink-800 rounded-full overflow-hidden">
                          <div
                            className={`h-full rounded-full transition-all duration-500 ${
                              isWinner
                                ? "bg-emerald-600"
                                : "bg-slate-400 dark:bg-slate-600"
                            }`}
                            style={{ width: `${prob * 100}%` }}
                          />
                        </div>
                      </div>
                    );
                  }
                )}
              </div>

              <div className="text-xs text-slate-500 dark:text-slate-400 pt-2 border-t border-slate-200 dark:border-ink-800">
                عدد الكلمات المعرّفة في المعجم:{" "}
                <span className="font-semibold text-slate-700 dark:text-slate-200">
                  {result.matched_tokens}
                </span>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}