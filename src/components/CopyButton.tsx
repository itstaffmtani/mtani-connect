"use client";

import { useEffect, useState } from "react";
import { copyText } from "@/lib/clipboard";

/**
 * Tombol salin tanpa kolom teks (dipakai untuk menyalin teks panjang, mis. pesan WhatsApp).
 * Hanya dirender setelah JavaScript aktif, jadi tidak pernah tampil sebagai tombol mati.
 */
export default function CopyButton({ value, label = "Salin", className }: { value: string; label?: string; className?: string }) {
  const [ready, setReady] = useState(false);
  const [state, setState] = useState<"idle" | "copied" | "failed">("idle");

  useEffect(() => setReady(true), []);
  if (!ready) return null;

  async function onCopy() {
    setState((await copyText(value)) ? "copied" : "failed");
    setTimeout(() => setState("idle"), 2500);
  }

  return (
    <button
      type="button"
      onClick={onCopy}
      className={
        className ??
        "inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 active:bg-slate-100"
      }
    >
      {state === "copied" ? "Tersalin ✓" : state === "failed" ? "Gagal — salin manual dari kotak di atas" : label}
    </button>
  );
}