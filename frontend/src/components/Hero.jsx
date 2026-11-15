import { Clock } from "lucide-react";
import { formatCategory } from "../utils/arabic";

const SUGGESTIONS = ["التحفيظ العقاري", "الكراء", "الملكية", "الشفعة", "الإرث", "الطلاق"];

export default function Hero({ onPick, history, count, categories = [], children }) {
  const move = (e) => {
    const r = e.currentTarget.getBoundingClientRect();
    e.currentTarget.style.setProperty("--mx", `${e.clientX - r.left}px`);
    e.currentTarget.style.setProperty("--my", `${e.clientY - r.top}px`);
  };
  return (
    <section
      onMouseMove={move}
      className="relative overflow-hidden bg-gradient-to-b from-ink-900 to-ink-800 text-white"
    >
      <div className="zellige-base pointer-events-none absolute inset-0" aria-hidden />
      <div className="zellige-glow pointer-events-none absolute inset-0" aria-hidden />
      <div className="relative mx-auto max-w-4xl px-4 pb-14 pt-12 text-center">
        <img src="/logo-justice.png" alt="شعار وزارة العدل" className="mx-auto mb-4 h-32 w-auto drop-shadow-lg" />
        <p className="mb-3 text-sm tracking-wide text-gold-light">المملكة المغربية - وزارة العدل</p>
        <h2 className="font-legal text-4xl font-bold leading-snug md:text-5xl">
          ابحث في قرارات محكمة النقض
        </h2>
        <p className="mx-auto mt-4 max-w-xl text-base text-emerald-50/80">
          اكتب كلمة أو عبارة، وسيعرض لك المحرك القرارات الأكثر صلة مع إبراز مواضع الكلمات داخل النص.
        </p>
        {count > 0 && (
          <p className="mt-4 text-sm text-gold-light">{count} قراراً مفهرساً ومتاحاً للبحث</p>
        )}
        {categories.length > 1 && (
          <ul className="mt-3 flex flex-wrap justify-center gap-2 text-xs" aria-label="الغرف المتاحة">
            {categories.map(({ name, count: n }) => (
              <li key={name} className="rounded-full bg-white/10 px-3 py-1 text-emerald-50/90">
                {formatCategory(name)} · {n}
              </li>
            ))}
          </ul>
        )}
        <div className="mx-auto mt-8 max-w-3xl text-start">{children}</div>
        <div className="mt-7 flex flex-wrap justify-center gap-2" role="list" aria-label="اقتراحات البحث">
          {SUGGESTIONS.map((s) => (
            <button
              key={s}
              role="listitem"
              onClick={() => onPick(s)}
              className="rounded-full border border-white/20 px-4 py-1.5 text-sm transition-colors hover:border-gold-light hover:bg-white/10"
            >
              {s}
            </button>
          ))}
        </div>
        {history.length > 0 && (
          <div className="mt-5 flex flex-wrap items-center justify-center gap-2 text-sm text-emerald-50/70">
            <Clock className="h-4 w-4" aria-hidden />
            <span>آخر عمليات البحث:</span>
            {history.map((h) => (
              <button key={h} onClick={() => onPick(h)} className="underline-offset-4 hover:text-gold-light hover:underline">
                {h}
              </button>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
