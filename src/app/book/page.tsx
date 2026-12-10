import Link from "next/link";
import { getConfig } from "@/lib/config";
import { fmtTime, isDayKey, nextDayKey, todayKey } from "@/lib/time";
import BookingForm from "./BookingForm";

export const dynamic = "force-dynamic";

export default async function BookPage({ searchParams }: { searchParams: Promise<{ date?: string; error?: string }> }) {
  const cfg = getConfig();
  const sp = await searchParams;
  const today = todayKey(cfg.timezone);
  let date = isDayKey(sp.date) && sp.date >= today ? sp.date : today;

  // Jam default: untuk hari ini, slot 30-menit berikutnya (bukan 09:00 yang mungkin sudah lewat).
  let defaultStart = "09:00";
  let defaultEnd = "10:00";
  if (date === today) {
    const HALF = 30 * 60_000;
    const start = Math.ceil((Date.now() + 5 * 60_000) / HALF) * HALF;
    const s = fmtTime(start, cfg.timezone);
    if (s >= "23:00" || s < fmtTime(Date.now(), cfg.timezone)) {
      date = nextDayKey(today); // sudah terlalu malam → besok pagi
    } else {
      defaultStart = s;
      defaultEnd = fmtTime(start + 60 * 60_000, cfg.timezone);
    }
  }

  return (
    <div className="mx-auto max-w-2xl">
      <Link href={`/?month=${date.slice(0, 7)}&day=${date}`} className="text-sm text-slate-500 hover:text-slate-800">
        ← Kembali ke kalender
      </Link>
      <h1 className="mt-2 text-2xl font-semibold text-slate-900">Buat jadwal Zoom</h1>
      <p className="mt-1 text-sm text-slate-600">
        Setelah submit kamu langsung mendapat link meeting. Jika jamnya bentrok dengan jadwal lain, pemesan pertama tetap menjadi host dan
        kamu mendapat breakout room sendiri di meeting yang sama.
      </p>
      <BookingForm
        defaultDate={date}
        defaultStart={defaultStart}
        defaultEnd={defaultEnd}
        minDate={today}
        timezone={cfg.timezone}
        requireAccessCode={Boolean(cfg.bookingAccessCode)}
        initialError={sp.error ? sp.error.slice(0, 300) : null}
      />
    </div>
  );
}