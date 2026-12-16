export default function CopyButton({
  value,
  label = "Salin",
  ariaLabel,
  variant = "compact",
}: {
  value: string;
  label?: string;
  ariaLabel?: string;
  variant?: "compact" | "large";
}) {
  const size = variant === "large" ? "px-3.5 py-2 text-sm" : "px-2.5 py-1.5 text-xs";
  return (
    <button
      type="button"
      data-copy={value}
      aria-label={ariaLabel ?? label}
      title={ariaLabel ?? label}
      className={[
        "group/copy inline-flex shrink-0 items-center justify-center gap-1.5 rounded-md border font-semibold transition",
        "border-slate-300 bg-white text-slate-700 hover:border-brand-500 hover:text-brand-700 active:bg-slate-100",
        "data-[state=copied]:border-emerald-400 data-[state=copied]:bg-emerald-50 data-[state=copied]:text-emerald-700",
        "data-[state=failed]:border-amber-400 data-[state=failed]:bg-amber-50 data-[state=failed]:text-amber-800",
        size,
      ].join(" ")}
    >
      {/* Ikon clipboard ↔ centang */}
      <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth={1.7} className="size-3.5 group-data-[state=copied]/copy:hidden" aria-hidden>
        <rect x="6.5" y="6.5" width="10" height="10" rx="2" />
        <path d="M13.5 6.5V5a1.5 1.5 0 0 0-1.5-1.5H5A1.5 1.5 0 0 0 3.5 5v7A1.5 1.5 0 0 0 5 13.5h1.5" />
      </svg>
      <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth={2.2} className="hidden size-3.5 group-data-[state=copied]/copy:block" aria-hidden>
        <path d="m4.5 10.5 3.5 3.5 7.5-8" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      <span className="group-data-[state=copied]/copy:hidden group-data-[state=failed]/copy:hidden">{label}</span>
      <span className="hidden group-data-[state=copied]/copy:inline" aria-live="polite">
        Tersalin
      </span>
      <span className="hidden group-data-[state=failed]/copy:inline">Tekan Ctrl+C</span>
    </button>
  );
}