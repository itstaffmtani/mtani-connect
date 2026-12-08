"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

export default function CancelButton({ token, isHostWithBreakouts }: { token: string; isHostWithBreakouts: boolean }) {
  const router = useRouter();
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function cancel() {
    setBusy(true);
    setError(null);
    const res = await fetch(`/api/manage/${encodeURIComponent(token)}`, { method: "DELETE" });
    const json = await res.json().catch(() => ({}));
    if (!res.ok) {
      setError(json.error ?? "Gagal membatalkan");
      setBusy(false);
      return;
    }
    router.refresh();
  }

  if (!confirming) {
    return (
      <button type="button" onClick={() => setConfirming(true)} className="text-sm font-medium text-red-600 hover:text-red-700">
        Batalkan jadwal ini
      </button>
    );
  }

  return (
    <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm">
      <p className="text-red-800">
        Yakin batalkan?{" "}
        {isHostWithBreakouts
          ? "Meeting Zoom tetap ada untuk grup breakout; pemesan breakout pertama otomatis naik menjadi host."
          : "Slot Zoom akan dilepas."}
      </p>
      {error && <p className="mt-2 text-red-700">{error}</p>}
      <div className="mt-3 flex gap-2">
        <button
          type="button"
          disabled={busy}
          onClick={cancel}
          className="rounded-md bg-red-600 px-3 py-1.5 font-semibold text-white hover:bg-red-700 disabled:opacity-50"
        >
          {busy ? "Membatalkan…" : "Ya, batalkan"}
        </button>
        <button type="button" onClick={() => setConfirming(false)} className="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-slate-700">
          Tidak
        </button>
      </div>
    </div>
  );
}
