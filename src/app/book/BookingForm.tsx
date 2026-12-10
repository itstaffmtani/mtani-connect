"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

type Preview =
  | { status: "free" }
  | { status: "breakout"; hostTitle: string; hostOrganizer: string; hostContact: string; existingBreakouts: number }
  | { status: "rejected"; message: string }
  | { status: "error"; message: string };

const input =
  "mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm shadow-sm outline-none transition placeholder:text-slate-400 focus:border-brand-500 focus:ring-2 focus:ring-brand-500/20";
const label = "block text-sm font-medium text-slate-700";

export default function BookingForm(props: {
  defaultDate: string;
  defaultStart?: string;
  defaultEnd?: string;
  minDate: string;
  timezone: string;
  requireAccessCode: boolean;
  initialError?: string | null;
}) {
  const router = useRouter();
  const [date, setDate] = useState(props.defaultDate);
  const [startTime, setStartTime] = useState(props.defaultStart ?? "09:00");
  const [endTime, setEndTime] = useState(props.defaultEnd ?? "10:00");
  const [preview, setPreview] = useState<Preview | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(props.initialError ?? null);

  // Cek ketersediaan slot secara langsung (debounce 300ms).
  useEffect(() => {
    if (!date || !startTime || !endTime) return;
    const ctrl = new AbortController();
    const t = setTimeout(async () => {
      try {
        const res = await fetch("/api/preview", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ date, startTime, endTime }),
          signal: ctrl.signal,
        });
        const json = await res.json();
        setPreview(res.ok ? json : { status: "error", message: json.error ?? "Gagal mengecek slot" });
      } catch (e) {
        if ((e as Error).name !== "AbortError") setPreview(null);
      }
    }, 300);
    return () => {
      clearTimeout(t);
      ctrl.abort();
    };
  }, [date, startTime, endTime]);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (previewProblem) {
      setError(previewProblem);
      return;
    }
    setError(null);
    setSubmitting(true);
    const fd = new FormData(e.currentTarget);
    try {
      const res = await fetch("/api/bookings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(Object.fromEntries(fd.entries())),
        // Jangan biarkan tombol menggantung selamanya bila server/Zoom tidak merespons.
        signal: AbortSignal.timeout(45_000),
      });
      const text = await res.text();
      let json: { error?: string; manageUrl?: string } = {};
      try {
        json = JSON.parse(text);
      } catch {
        throw new Error(`Server membalas respons yang tidak terduga (HTTP ${res.status}). Cek log terminal server.`);
      }
      if (!res.ok || !json.manageUrl) throw new Error(json.error ?? `Gagal menyimpan jadwal (HTTP ${res.status})`);
      router.push(json.manageUrl + "?baru=1");
    } catch (err) {
      const e = err as Error;
      setError(
        e.name === "TimeoutError"
          ? "Server tidak merespons dalam 45 detik. Kemungkinan server tidak bisa menghubungi Zoom — buka /api/health untuk diagnosa."
          : e.name === "TypeError"
            ? "Tidak bisa menghubungi server. Pastikan server masih berjalan."
            : e.message,
      );
      setSubmitting(false);
    }
  }

  // Tombol TIDAK dikunci berdasarkan preview: server tetap memvalidasi dan pesannya tampil di atas tombol.
  const previewProblem = preview?.status === "rejected" || preview?.status === "error" ? preview.message : null;

  return (
    <form method="post" action="/api/bookings" onSubmit={onSubmit} className="mt-6 space-y-5 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
      <div>
        <label htmlFor="title" className={label}>
          Nama meeting
        </label>
        <input id="title" name="title" required minLength={3} maxLength={120} placeholder="contoh: SBE - Rapat Koordinasi" className={input} />
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="organizerName" className={label}>
            Nama pembuat
          </label>
          <input id="organizerName" name="organizerName" required minLength={2} maxLength={80} placeholder="Nama kamu" className={input} />
        </div>
        <div>
          <label htmlFor="contact" className={label}>
            No. WA / email
          </label>
          <input id="contact" name="contact" required minLength={5} maxLength={100} placeholder="0812xxxx / nama@kantor.co.id" className={input} />
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <div>
          <label htmlFor="date" className={label}>
            Tanggal
          </label>
          <input id="date" name="date" type="date" required min={props.minDate} value={date} onChange={(e) => setDate(e.target.value)} className={input} />
        </div>
        <div>
          <label htmlFor="startTime" className={label}>
            Jam mulai
          </label>
          <input id="startTime" name="startTime" type="time" required step={300} value={startTime} onChange={(e) => setStartTime(e.target.value)} className={input} />
        </div>
        <div>
          <label htmlFor="endTime" className={label}>
            Jam selesai
          </label>
          <input id="endTime" name="endTime" type="time" required step={300} value={endTime} onChange={(e) => setEndTime(e.target.value)} className={input} />
        </div>
      </div>
      <p className="-mt-3 text-xs text-slate-500">Semua jam dalam zona {props.timezone}.</p>

      <SlotStatus preview={preview} />

      <div>
        <label htmlFor="participantEmails" className={label}>
          Email peserta <span className="font-normal text-slate-400">(opsional)</span>
        </label>
        <textarea
          id="participantEmails"
          name="participantEmails"
          rows={2}
          placeholder="pisahkan dengan koma atau baris baru"
          className={input}
        />
        <p className="mt-1 text-xs text-slate-500">
          Jika kamu mendapat breakout room, email ini dipakai untuk pre-assign peserta ke room-mu. Hanya berlaku untuk peserta yang login akun
          Zoom dengan email tersebut.
        </p>
      </div>

      {props.requireAccessCode && (
        <div>
          <label htmlFor="accessCode" className={label}>
            Kode akses
          </label>
          <input id="accessCode" name="accessCode" type="password" required autoComplete="off" className={input} />
          <p className="mt-1 text-xs text-slate-500">Minta ke admin pemegang akun Zoom.</p>
        </div>
      )}

      {error && (
        <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
          {error}
        </p>
      )}

      <button
        type="submit"
        disabled={submitting}
        className="w-full rounded-lg bg-brand-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-brand-700 disabled:cursor-not-allowed disabled:opacity-50"
      >
        {submitting ? "Membuat meeting di Zoom…" : "Simpan jadwal & dapatkan link"}
      </button>
    </form>
  );
}

function SlotStatus({ preview }: { preview: Preview | null }) {
  if (!preview) return null;
  const box = "rounded-lg border px-3 py-2.5 text-sm";
  switch (preview.status) {
    case "free":
      return (
        <div className={`${box} border-emerald-200 bg-emerald-50 text-emerald-800`}>
          <strong>Slot kosong.</strong> Kamu akan menjadi <strong>host</strong> dan mendapat host key.
        </div>
      );
    case "breakout":
      return (
        <div className={`${box} border-amber-200 bg-amber-50 text-amber-900`}>
          <strong>Bentrok dengan “{preview.hostTitle}”</strong> ({preview.hostOrganizer}, {preview.hostContact}). Kamu tetap bisa submit dan akan
          mendapat <strong>breakout room</strong> sendiri di meeting tersebut
          {preview.existingBreakouts > 0 ? ` (sudah ada ${preview.existingBreakouts} breakout lain)` : ""}. Host utama yang membuka room.
        </div>
      );
    case "rejected":
    case "error":
      return <div className={`${box} border-red-200 bg-red-50 text-red-700`}>{preview.message}</div>;
  }
}