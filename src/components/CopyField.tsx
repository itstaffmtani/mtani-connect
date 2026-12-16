import CopyButton from "./CopyButton";

export default function CopyField({
  value,
  label,
  display,
  variant = "field",
}: {
  value: string;
  label: string;
  display?: string;
  variant?: "field" | "text" | "key";
}) {
  const shown = display ?? value;
  const button = <CopyButton value={value} ariaLabel={`Salin ${label.toLowerCase()}`} />;

  if (variant === "field") {
    return (
      <div data-copy-scope className="flex min-w-0 items-center gap-2">
        <input
          readOnly
          value={shown}
          aria-label={label}
          data-copy-source
          className="min-w-0 flex-1 truncate rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1.5 font-mono text-xs text-slate-700 outline-none focus:border-brand-500 focus:bg-white sm:text-sm"
        />
        {button}
      </div>
    );
  }

  if (variant === "key") {
    return (
      <div data-copy-scope className="flex items-center gap-2">
        <span
          data-copy-source
          className="inline-block min-w-36 rounded-md bg-slate-900 px-3.5 py-1.5 text-center font-mono text-lg tracking-[0.3em] text-white"
        >
          {shown}
        </span>
        {button}
      </div>
    );
  }

  return (
    <div data-copy-scope className="flex items-center gap-3">
      <span data-copy-source className="font-mono text-slate-800">
        {shown}
      </span>
      {button}
    </div>
  );
}