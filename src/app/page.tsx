import Link from "next/link";
import { getConfig } from "@/lib/config";
import { getRepo } from "@/lib/container";
import {
  dayKey,
  dayStartEpoch,
  fmt,
  fmtDateLong,
  fmtRange,
  fmtTime,
  isDayKey,
  isMonthKey,
  monthGrid,
  monthLabel,
  nextDayKey,
  shiftMonth,
  todayKey,
} from "@/lib/time";
import type { PublicBooking } from "@/lib/types";

export const dynamic = "force-dynamic";

const WEEKDAYS = ["Sen", "Sel", "Rab", "Kam", "Jum", "Sab", "Min"];

export default async function HomePage({ searchParams }: { searchParams: Promise<{ month?: string; day?: string }> }) {
  const { timezone: tz } = getConfig();
  const sp = await searchParams;
  const today = todayKey(tz);
  const month = isMonthKey(sp.month) ? sp.month : today.slice(0, 7);
  const selected = isDayKey(sp.day) && sp.day.startsWith(month) ? sp.day : today.startsWith(month) ? today : `${month}-01`;

  const { days } = monthGrid(month);
  const from = dayStartEpoch(days[0], tz);
  const to = dayStartEpoch(nextDayKey(days[days.length - 1]), tz);
  const bookings = getRepo().listPublicBookings(from, to);

  const cfg = getConfig();

  const byDay = new Map<string, PublicBooking[]>();
  for (const b of bookings) {
    const last = dayKey(b.endAt - 1, tz);
    for (let k = dayKey(b.startAt, tz); k <= last; k = nextDayKey(k)) {
      if (!byDay.has(k)) byDay.set(k, []);
      byDay.get(k)!.push(b);
    }
  }

  const selectedItems = byDay.get(selected) ?? [];
  const href = (m: string, d?: string) => `/?month=${m}${d ? `&day=${d}` : ""}`;

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_380px]">
      {/* ── Kalender ───────────────────────────────────────────── */}
      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="flex items-center justify-between gap-2 border-b border-slate-200 px-4 py-3">
          <h1 className="text-lg font-semibold capitalize text-slate-900">{monthLabel(month)}</h1>
          <nav className="flex items-center gap-1" aria-label="Navigasi bulan">
            <Link href={href(shiftMonth(month, -1))} className="rounded-lg px-2.5 py-1.5 text-slate-600 hover:bg-slate-100" aria-label="Bulan sebelumnya">
              ‹
            </Link>
            <Link href={href(today.slice(0, 7), today)} className="rounded-lg border border-slate-200 px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-50">
              Hari ini
            </Link>
            <Link href={href(shiftMonth(month, 1))} className="rounded-lg px-2.5 py-1.5 text-slate-600 hover:bg-slate-100" aria-label="Bulan berikutnya">
              ›
            </Link>
          </nav>
        </div>

        <div className="grid grid-cols-7 border-b border-slate-200 bg-slate-50 text-center text-xs font-medium uppercase tracking-wide text-slate-500">
          {WEEKDAYS.map((w) => (
            <div key={w} className="py-2">
              {w}
            </div>
          ))}
        </div>

        <div className="grid grid-cols-7">
          {days.map((d) => {
            const items = byDay.get(d) ?? [];
            const inMonth = d.startsWith(month);
            const isToday = d === today;
            const isSel = d === selected;
            return (
              <Link
                key={d}
                href={href(month, d)}
                scroll={false}
                aria-current={isSel ? "date" : undefined}
                className={[
                  "group relative min-h-24 border-b border-r border-slate-100 p-1.5 text-left transition sm:min-h-28",
                  inMonth ? "bg-white hover:bg-brand-50/60" : "bg-slate-50/70 text-slate-400 hover:bg-slate-100",
                  isSel ? "ring-2 ring-inset ring-brand-500" : "",
                ].join(" ")}
              >
                <span
                  className={[
                    "inline-grid size-7 place-items-center rounded-full text-sm",
                    isToday ? "bg-brand-600 font-semibold text-white" : inMonth ? "text-slate-700" : "",
                  ].join(" ")}
                >
                  {Number(d.slice(8))}
                </span>
                {items.length > 0 && (
                  <span className="mt-1 flex flex-wrap gap-1 px-1 sm:hidden" aria-label={`${items.length} meeting`}>
                    {items.slice(0, 6).map((b) => (
                      <span key={b.id} className={`size-2 rounded-full ${b.role === "host" ? "bg-brand-500" : "bg-amber-400"}`} />
                    ))}
                  </span>
                )}
                <ul className="mt-1 hidden space-y-1 sm:block">
                  {items.slice(0, 3).map((b) => (
                    <li
                      key={b.id}
                      className={[
                        "truncate rounded-md px-1.5 py-0.5 text-[11px] font-medium leading-4",
                        b.role === "host" ? "bg-brand-100 text-brand-700" : "bg-amber-100 text-amber-800",
                      ].join(" ")}
                      title={`${fmtRange(b.startAt, b.endAt, tz)} · ${b.title}`}
                    >
                      <span className="hidden sm:inline">{fmtTime(b.startAt, tz)} </span>
                      {b.title}
                    </li>
                  ))}
                  {items.length > 3 && <li className="px-1.5 text-[11px] font-medium text-slate-500">+{items.length - 3} lagi</li>}
                </ul>
              </Link>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-4 px-4 py-3 text-xs text-slate-500">
          <span className="flex items-center gap-1.5">
            <span className="size-2.5 rounded-sm bg-brand-500" /> Host utama
          </span>
          <span className="flex items-center gap-1.5">
            <span className="size-2.5 rounded-sm bg-amber-400" /> Breakout room (berbagi meeting dengan host di jam yang sama)
          </span>
        </div>
      </section>

      {/* ── Detail hari ────────────────────────────────────────── */}
      <aside className="lg:sticky lg:top-20 lg:self-start">
        <div className="rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div className="border-b border-slate-200 px-4 py-3">
            <p className="text-xs font-medium uppercase tracking-wide text-slate-500">Jadwal</p>
            <h2 className="text-base font-semibold capitalize text-slate-900">{fmtDateLong(dayStartEpoch(selected, tz) + 12 * 3_600_000, tz)} | Zona waktu: {cfg.timezone}</h2>
          </div>
          <DayList items={selectedItems} tz={tz} />
          <div className="border-t border-slate-200 p-3">
            {selected >= today ? (
              <Link
                href={`/book?date=${selected}`}
                className="block rounded-lg border border-dashed border-slate-300 px-3 py-2.5 text-center text-sm font-medium text-slate-600 transition hover:border-brand-500 hover:text-brand-700"
              >
                + Buat jadwal di tanggal ini
              </Link>
            ) : (
              <p className="text-center text-xs text-slate-400">Tanggal sudah lewat</p>
            )}
          </div>
        </div>
      </aside>
    </div>
  );
}

function DayList({ items, tz }: { items: PublicBooking[]; tz: string }) {
  if (items.length === 0) {
    return <p className="px-4 py-10 text-center text-sm text-slate-500">Belum ada meeting. Slot Zoom kosong seharian.</p>;
  }

  // Kelompokkan per Zoom meeting (session): host di atas, breakout di bawahnya.
  const groups = new Map<string, PublicBooking[]>();
  for (const b of items) {
    if (!groups.has(b.sessionId)) groups.set(b.sessionId, []);
    groups.get(b.sessionId)!.push(b);
  }
  const now = Date.now();

  return (
    <ul className="divide-y divide-slate-100">
      {[...groups.values()].map((g) => {
        const sorted = [...g].sort((a, b) => (a.role === b.role ? a.startAt - b.startAt : a.role === "host" ? -1 : 1));
        return (
          <li key={g[0].sessionId} className="space-y-2 p-3">
            {sorted.length > 1 && (
              <p className="px-1 text-[11px] font-medium uppercase tracking-wide text-slate-400">1 Zoom meeting · {sorted.length} grup</p>
            )}
            {sorted.map((b) => (
              <MeetingCard key={b.id} b={b} tz={tz} ended={b.endAt <= now} />
            ))}
          </li>
        );
      })}
    </ul>
  );
}

function MeetingCard({ b, tz, ended }: { b: PublicBooking; tz: string; ended: boolean }) {
  const isHost = b.role === "host";
  return (
    // Seluruh kartu bisa diklik ke halaman detail (pola "stretched link": ::after milik judul
    // menutupi kartu). Tombol Join diberi z-10 agar tetap langsung membuka Zoom.
    <article
      className={[
        "group relative rounded-xl border p-3 transition hover:shadow-md focus-within:ring-2 focus-within:ring-brand-500",
        isHost ? "border-brand-100 bg-brand-50/50 hover:border-brand-300" : "ml-3 border-amber-200 bg-amber-50/60 hover:border-amber-400",
        ended ? "opacity-60" : "",
      ].join(" ")}
    >
      <div className="flex items-start justify-between gap-2">
        <h3 className="font-semibold leading-snug text-slate-900">
          <Link href={`/meetings/${b.id}`} className="outline-none after:absolute after:inset-0 after:rounded-xl group-hover:underline">
            {b.title}
          </Link>
        </h3>
        <span
          className={[
            "shrink-0 rounded-full px-2 py-0.5 text-[11px] font-semibold",
            isHost ? "bg-brand-600 text-white" : "bg-amber-400 text-amber-950",
          ].join(" ")}
        >
          {isHost ? "Host" : "Breakout"}
        </span>
      </div>
      <dl className="mt-2 space-y-1 text-sm text-slate-600">
        <div className="flex gap-2">
          <dt className="w-16 shrink-0 text-slate-400">Mulai</dt>
          <dd>
            {fmt(b.startAt, tz, "d MMM yyyy")}, {fmtRange(b.startAt, b.endAt, tz)}
          </dd>
        </div>
        <div className="flex gap-2">
          <dt className="w-16 shrink-0 text-slate-400">Kontak</dt>
          <dd className="min-w-0 break-words">
            {b.organizerName} · {b.contact}
          </dd>
        </div>
        {!isHost && (
          <div className="flex gap-2">
            <dt className="w-16 shrink-0 text-slate-400">Room</dt>
            <dd className="min-w-0">
              Breakout di meeting <span className="font-medium text-slate-700">{b.hostTitle}</span>
            </dd>
          </div>
        )}
      </dl>
      <div className="mt-3 flex items-center gap-2">
        <span className="flex-1 text-xs font-medium text-slate-500 group-hover:text-slate-800">
          {ended ? "Meeting sudah selesai · lihat detail" : "Lihat detail →"}
        </span>
        {!ended && (
          <a
            href={b.joinUrl}
            target="_blank"
            rel="noopener noreferrer"
            className={[
              "relative z-10 inline-flex items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-sm font-semibold text-white shadow-sm transition",
              isHost ? "bg-brand-600 hover:bg-brand-700" : "bg-amber-600 hover:bg-amber-700",
            ].join(" ")}
          >
            Join ↗
          </a>
        )}
      </div>
    </article>
  );
}
