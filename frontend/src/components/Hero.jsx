import { Clock } from "lucide-react";
import { formatCategory } from "../utils/arabic";
import { BRAND } from "../utils/brand";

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
      className="relative flex flex-1 flex-col justify-center overflow-hidden bg-gradient-to-b from-ink-900 via-ink-900 to-ink-800 text-white"
    >
      <div className="zellige-base pointer-events-none absolute inset-0" aria-hidden />
      <div className="zellige-glow pointer-events-none absolute inset-0" aria-hidden />

      <div className="relative mx-auto w-full max-w-4xl px-4 pt-5 pb-8 text-center sm:pt-6 sm:pb-10">
        {/* Emblème réduit : le logo principal est déjà dans l'en-tête */}
        <img
          src="/logo-justice.png"
          alt="شعار وزارة العدل"
          className="mx-auto mb-3 h-16 w-auto drop-shadow-xl sm:h-20"
        />

        <h2 className="font-legal text-3xl font-bold leading-snug tracking-tight sm:text-4xl">
          {BRAND.heroTitle}
        </h2>

        <p className="mx-auto mt-3 max-w-2xl text-sm leading-relaxed text-emerald-50/80 sm:text-base">
          {BRAND.heroSubtitle}
        </p>

        {/* Compteur global + chambres disponibles */}
        {(count > 0 || categories.length > 1) && (
          <div className="mt-4 flex flex-wrap items-center justify-center gap-2 text-xs">
            {count > 0 && (
              <span className="rounded-full border border-gold/30 bg-gold/10 px-3.5 py-1 font-semibold text-gold-light backdrop-blur-sm">
                {count} قراراً مفهرساً
              </span>
            )}
            {categories.length > 1 &&
              categories.map(({ name, count: n }) => (
                <span
                  key={name}
                  className="rounded-full border border-white/15 bg-white/10 px-3.5 py-1 text-emerald-50/90 backdrop-blur-sm"
                >
                  {formatCategory(name)} · {n}
                </span>
              ))}
          </div>
        )}

        {/* Barre de recherche injectée depuis App.jsx */}
        <div className="mx-auto mt-5 max-w-3xl text-start">{children}</div>

        {/* Suggestions rapides */}
        <div className="mt-5 flex flex-wrap items-center justify-center gap-2" role="list" aria-label="اقتراحات البحث">
          {SUGGESTIONS.map((s) => (
            <button
              key={s}
              role="listitem"
              onClick={() => onPick(s)}
              className="rounded-full border border-white/20 bg-white/5 px-4 py-1.5 text-xs font-medium text-emerald-50 backdrop-blur-sm transition hover:border-gold-light hover:bg-white/15 sm:text-sm"
            >
              {s}
            </button>
          ))}
        </div>

        {/* Historique récent */}
        {history.length > 0 && (
          <div className="mt-4 flex flex-wrap items-center justify-center gap-2 text-xs text-emerald-50/70 sm:text-sm">
            <Clock className="h-3.5 w-3.5" aria-hidden />
            <span>آخر عمليات البحث:</span>
            {history.map((h) => (
              <button
                key={h}
                onClick={() => onPick(h)}
                className="underline-offset-4 transition hover:text-gold-light hover:underline"
              >
                {h}
              </button>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}