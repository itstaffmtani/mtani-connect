"use client";

import { useState } from "react";

export default function CopyButton({ value, label = "Salin", useCurrentUrl = false }: { value?: string; label?: string; useCurrentUrl?: boolean }) {
  const [done, setDone] = useState(false);

  async function copy() {
    const text = useCurrentUrl ? window.location.href.replace(/[?&]baru=1/, "") : (value ?? "");
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      // Fallback untuk browser lama / konteks non-HTTPS.
      const ta = document.createElement("textarea");
      ta.value = text;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      ta.remove();
    }
    setDone(true);
    setTimeout(() => setDone(false), 1500);
  }

  return (
    <button
      type="button"
      onClick={copy}
      className="shrink-0 rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-50"
    >
      {done ? "Tersalin ✓" : label}
    </button>
  );
}
