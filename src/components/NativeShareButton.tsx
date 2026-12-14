"use client";

import { useEffect, useState } from "react";

export default function NativeShareButton({ title, text }: { title: string; text: string }) {
  const [supported, setSupported] = useState(false);
  useEffect(() => setSupported(typeof navigator !== "undefined" && typeof navigator.share === "function"), []);
  if (!supported) return null;

  return (
    <button
      type="button"
      onClick={() => navigator.share({ title, text }).catch(() => undefined)}
      className="inline-flex items-center justify-center rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
    >
      Bagikan lainnya
    </button>
  );
}