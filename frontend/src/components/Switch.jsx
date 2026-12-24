export default function Switch({ checked, onChange, icon: Icon, label, title, fillIcon = false }) {
  return (
    <label title={title} className="flex cursor-pointer items-center gap-2 font-medium text-slate-700 dark:text-slate-300">
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} className="peer sr-only" />
      <div className="relative h-5 w-9 rounded-full bg-slate-200 transition-colors peer-checked:bg-gold peer-focus-visible:ring-2 peer-focus-visible:ring-gold peer-focus-visible:ring-offset-2 dark:bg-ink-950 peer-checked:after:translate-x-full rtl:peer-checked:after:-translate-x-full peer-checked:after:border-white after:absolute after:start-[2px] after:top-[2px] after:h-4 after:w-4 after:rounded-full after:border after:border-slate-300 after:bg-white after:transition-all after:content-['']" />
      <span className="flex items-center gap-1 text-xs">
        <Icon className={`h-3.5 w-3.5 ${checked ? "text-gold dark:text-gold-light" : "text-slate-400"} ${checked && fillIcon ? "fill-gold" : ""}`} aria-hidden />
        {label}
      </span>
    </label>
  );
}