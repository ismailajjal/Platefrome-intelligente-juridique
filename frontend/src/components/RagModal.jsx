import { useState } from "react";
import { X, Send, Sparkles, Scale, Loader2, FileText } from "lucide-react";

const API_BASE = "http://localhost:8080";

export default function RagModal({ isOpen, onClose, onSelectDoc }) {
  const [question, setQuestion] = useState("");
  const [category, setCategory] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState(null);

  if (!isOpen) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!question.trim() || loading) return;

    setLoading(true);
    setError("");
    setResult({ answer: "", sources: [], model: "" });

    try {
      const resp = await fetch(`${API_BASE}/api/rag/ask-stream`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          question: question.trim(),
          top_k: 2,
          category: category || null,
        }),
      });

      if (!resp.ok) {
        let detail = "حدث خطأ أثناء توليد الإجابة.";
        try {
          const errData = await resp.json();
          detail = errData.detail || detail;
        } catch {}
        throw new Error(detail);
      }

      if (!resp.body) {
        throw new Error("المتصفح لا يدعم القراءة المتدفقة (Streaming).");
      }

      const reader = resp.body.getReader();
      const decoder = new TextDecoder("utf-8");
      let buffer = "";

      while (true) {
        const { value, done } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split("\n");
        buffer = lines.pop() || "";

        for (const line of lines) {
          const trimmed = line.trim();
          if (!trimmed) continue;

          const msg = JSON.parse(trimmed);
          if (msg.type === "meta") {
            setResult((prev) => ({
              answer: prev?.answer || "",
              sources: msg.sources || [],
              model: msg.model || "",
            }));
          } else if (msg.type === "token") {
            setResult((prev) => ({
              answer: (prev?.answer || "") + (msg.content || ""),
              sources: prev?.sources || [],
              model: prev?.model || "",
            }));
          } else if (msg.type === "error") {
            throw new Error(msg.content || "حدث خطأ أثناء الاتصال بـ Ollama.");
          }
        }
      }

      // Traite un éventuel dernier message restant dans le buffer
      if (buffer.trim()) {
        const msg = JSON.parse(buffer.trim());
        if (msg.type === "token") {
          setResult((prev) => ({
            answer: (prev?.answer || "") + (msg.content || ""),
            sources: prev?.sources || [],
            model: prev?.model || "",
          }));
        } else if (msg.type === "error") {
          throw new Error(msg.content || "حدث خطأ أثناء الاتصال بـ Ollama.");
        }
      }
    } catch (err) {
      setError(err.message || "تعذر الاتصال بالخادم.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4"
      dir="rtl"
    >
      <div className="w-full max-w-3xl max-h-[90vh] flex flex-col rounded-2xl bg-white dark:bg-slate-900 shadow-2xl border border-slate-200 dark:border-slate-700 overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60">
          <div className="flex items-center gap-2.5">
            <Sparkles className="w-5 h-5 text-amber-600 dark:text-amber-400" />
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">
              المساعد القانوني الذكي
            </h2>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-500 hover:text-slate-800 dark:hover:text-white hover:bg-slate-200/60 dark:hover:bg-slate-700 transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-5">
          <form onSubmit={handleSubmit} className="space-y-3">
            <textarea
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              placeholder="اطرح سؤالك القانوني باللغة العربية... (مثال: ما هي شروط إفراغ المكتري للتماطل؟)"
              rows={3}
              className="w-full rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 px-4 py-3 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-amber-500"
            />

            <div className="flex flex-wrap items-center justify-between gap-3">
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 px-3 py-2 text-xs text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-amber-500"
              >
                <option value="">جميع الغرف</option>
                <option value="الغرفة_العقارية">الغرفة العقارية</option>
                <option value="غرفة_الأحوال_الشخصية_و_الميراث">
                  غرفة الأحوال الشخصية والميراث
                </option>
              </select>

              <button
                type="submit"
                disabled={loading || !question.trim()}
                className="inline-flex items-center gap-2 rounded-xl bg-amber-600 hover:bg-amber-700 disabled:opacity-50 px-5 py-2.5 text-sm font-semibold text-white transition"
              >
                {loading ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    جاري التحليل...
                  </>
                ) : (
                  <>
                    <Send className="w-4 h-4" />
                    إرسال السؤال
                  </>
                )}
              </button>
            </div>
          </form>

          {error && (
            <div className="rounded-xl bg-red-50 dark:bg-red-900/30 border border-red-200 dark:border-red-800 p-4 text-sm text-red-700 dark:text-red-300">
              {error}
            </div>
          )}

          {result && (result.answer || result.sources?.length > 0 || loading) && (
            <div className="space-y-4">
              {/* Réponse générée en streaming */}
              <div className="rounded-xl bg-amber-50/70 dark:bg-slate-800 border border-amber-200 dark:border-slate-700 p-5 space-y-2">
                <div className="flex items-center justify-between text-xs text-amber-800 dark:text-amber-400 font-semibold">
                  <span className="inline-flex items-center gap-1.5">
                    <Scale className="w-4 h-4" />
                    الإجابة المستخلصة من القرارات
                  </span>
                  {result.model && (
                    <span className="font-mono opacity-75">{result.model}</span>
                  )}
                </div>
                <p className="text-sm leading-7 text-slate-800 dark:text-slate-100 whitespace-pre-line">
                  {result.answer || (loading ? "جاري صياغة الإجابة..." : "")}
                  {loading && result.answer && (
                    <span className="inline-block w-2 h-4 mr-1 align-middle bg-amber-600 animate-pulse" />
                  )}
                </p>
              </div>

              {/* Sources citées (affichées immédiatement avant la fin du stream) */}
              {result.sources?.length > 0 && (
                <div className="space-y-2">
                  <h3 className="text-xs font-bold text-slate-500 dark:text-slate-400">
                    المصادر والقرارات المسترجعة ({result.sources.length})
                  </h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {result.sources.map((src, idx) => (
                      <button
                        key={`${src.doc_id}-${idx}`}
                        type="button"
                        onClick={() => onSelectDoc?.(src)}
                        className="text-right rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/70 hover:border-amber-500 p-3 transition space-y-1.5"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-800 dark:text-slate-100">
                            <FileText className="w-3.5 h-3.5 text-amber-600" />
                            قرار: {src.decision_num || src.doc_id}
                          </span>
                          <span className="text-[11px] font-mono text-slate-400">
                            {src.score}
                          </span>
                        </div>
                        <p className="text-xs text-slate-500 dark:text-slate-400 line-clamp-2 leading-5">
                          {src.excerpt}
                        </p>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}