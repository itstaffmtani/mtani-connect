import Link from "next/link";
import { getConfig } from "@/lib/config";
import { isDayKey, todayKey } from "@/lib/time";
import BookingForm from "./BookingForm";

export const dynamic = "force-dynamic";

export default async function BookPage({ searchParams }: { searchParams: Promise<{ date?: string }> }) {
  const cfg = getConfig();
  const sp = await searchParams;
  const today = todayKey(cfg.timezone);
  const date = isDayKey(sp.date) && sp.date >= today ? sp.date : today;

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
      <BookingForm defaultDate={date} minDate={today} timezone={cfg.timezone} requireAccessCode={Boolean(cfg.bookingAccessCode)} />
    </div>
  );
}
