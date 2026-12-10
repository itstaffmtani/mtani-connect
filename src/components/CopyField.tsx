"use client";

import { useEffect, useRef, useState } from "react";
import { copyText } from "@/lib/clipboard";

type State = "idle" | "copied" | "manual";

export default function CopyField({
  value,
  label,
  variant = "default",
}: {
  value: string;
  label: string;
  variant?: "default" | "key";
}) {
  const ref = useRef<HTMLInputElement>(null);
  const [ready, setReady] = useState(false);
  const [state, setState] = useState<State>("idle");

  useEffect(() => setReady(true), []);

  async function onCopy() {
    const ok = await copyText(value);
    if (ok) {
      setState("copied");
      setTimeout(() => setState("idle"), 1800);
    } else {
      ref.current?.focus();
      ref.current?.select();
      setState("manual");
    }
  }

  const isKey = variant === "key";

  return (
    <div className="min-w-0">
      <div className="flex items-center gap-2">
        <input
          ref={ref}
          readOnly
          value={value}
          aria-label={label}
          onFocus={(e) => e.currentTarget.select()}
          className={
            isKey
              ? "w-40 rounded-md border-0 bg-slate-900 px-3 py-1.5 text-center font-mono text-lg tracking-[0.3em] text-white outline-none focus:ring-2 focus:ring-brand-500"
              : "min-w-0 flex-1 truncate rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1.5 font-mono text-xs text-slate-700 outline-none focus:border-brand-500 focus:bg-white sm:text-sm"
          }
        />
        {ready && (
          <button
            type="button"
            onClick={onCopy}
            className={[
              "shrink-0 rounded-md border px-3 py-1.5 text-xs font-semibold transition",
              state === "copied"
                ? "border-emerald-300 bg-emerald-50 text-emerald-700"
                : "border-slate-300 bg-white text-slate-700 hover:bg-slate-50 active:bg-slate-100",
            ].join(" ")}
          >
            {state === "copied" ? "Tersalin ✓" : "Salin"}
          </button>
        )}
      </div>
      {state === "manual" && (
        <p className="mt-1 text-xs text-amber-700" role="status">
          Browser menolak salin otomatis. Teks sudah terpilih — tekan Ctrl+C (HP: tahan lalu pilih Salin).
        </p>
      )}
    </div>
  );
}