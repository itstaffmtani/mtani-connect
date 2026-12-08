import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import CancelButton from "@/components/CancelButton";
import CopyButton from "@/components/CopyButton";
import { getConfig } from "@/lib/config";
import { getService } from "@/lib/container";
import { dayKey, fmtDateLong, fmtRange, fmtTime } from "@/lib/time";

export const dynamic = "force-dynamic";

// Halaman ini berisi rahasia di URL: jangan diindeks, jangan bocorkan lewat Referer.
export const metadata: Metadata = { title: "Kelola jadwal", robots: { index: false, follow: false }, referrer: "no-referrer" };

export default async function ManagePage({
  params,
  searchParams,
}: {
  params: Promise<{ token: string }>;
  searchParams: Promise<{ baru?: string }>;
}) {
  const { token } = await params;
  const { baru } = await searchParams;
  const { timezone: tz, zoomMode } = getConfig();
  const v = getService().getByToken(token);
  if (!v) notFound();

  const { booking, session } = v;
  const cancelled = booking.status === "cancelled";
  const isHost = v.role === "host";
  const meetingIdPretty = session.zoomMeetingId.replace(/(\d{3})(\d{4})(\d+)/, "$1 $2 $3");

  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <Link href={`/?month=${dayKey(booking.startAt, tz).slice(0, 7)}&day=${dayKey(booking.startAt, tz)}`} className="text-sm text-slate-500 hover:text-slate-800">
        ← Kalender
      </Link>

      {baru && !cancelled && (
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900">
          <p className="font-semibold">Jadwal tersimpan ✓</p>
          <p className="mt-1">
            <strong>Simpan alamat halaman ini</strong> (bookmark / kirim ke diri sendiri). Hanya lewat halaman ini kamu bisa melihat
            {isHost ? " host key" : " detail room"} dan membatalkan jadwal.
          </p>
          <div className="mt-2">
            <CopyButton useCurrentUrl label="Salin link halaman ini" />
          </div>
        </div>
      )}

      {cancelled ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-6 text-center shadow-sm">
          <p className="text-lg font-semibold text-slate-900">Jadwal “{booking.title}” sudah dibatalkan.</p>
          <Link href="/book" className="mt-3 inline-block text-sm font-medium text-brand-600 hover:text-brand-700">
            Buat jadwal baru →
          </Link>
        </div>
      ) : (
        <>
          <section className="rounded-2xl border border-slate-200 bg-white shadow-sm">
            <div className="flex items-start justify-between gap-3 border-b border-slate-200 p-5">
              <div>
                <p className="text-sm capitalize text-slate-500">{fmtDateLong(booking.startAt, tz)}</p>
                <h1 className="mt-0.5 text-xl font-semibold text-slate-900">{booking.title}</h1>
                <p className="mt-1 text-sm text-slate-600">
                  {fmtRange(booking.startAt, booking.endAt, tz)} · {booking.organizerName} ({booking.contact})
                </p>
              </div>
              <span
                className={[
                  "shrink-0 rounded-full px-3 py-1 text-xs font-semibold",
                  isHost ? "bg-brand-600 text-white" : "bg-amber-400 text-amber-950",
                ].join(" ")}
              >
                {isHost ? "Kamu HOST" : "Breakout room"}
              </span>
            </div>

            <dl className="divide-y divide-slate-100 text-sm">
              <Row label="Link join">
                <div className="flex items-center gap-2">
                  <a href={session.joinUrl} target="_blank" rel="noopener noreferrer" className="min-w-0 truncate font-medium text-brand-600 hover:underline">
                    {session.joinUrl}
                  </a>
                  <CopyButton value={session.joinUrl} />
                </div>
              </Row>
              <Row label="Meeting ID">
                <span className="font-mono">{meetingIdPretty}</span>
              </Row>
              {session.passcode && (
                <Row label="Passcode">
                  <span className="font-mono">{session.passcode}</span>
                </Row>
              )}
              {isHost && (
                <Row label="Host key">
                  {v.hostKey ? (
                    <div className="flex items-center gap-2">
                      <span className="rounded-md bg-slate-900 px-2.5 py-1 font-mono text-base tracking-[0.25em] text-white">{v.hostKey}</span>
                      <CopyButton value={v.hostKey} />
                    </div>
                  ) : (
                    <span className="text-amber-700">Belum dikonfigurasi admin (ZOOM_HOST_KEY). Hubungi pemegang akun.</span>
                  )}
                </Row>
              )}
              {!isHost && v.roomName && (
                <Row label="Nama room">
                  <span className="font-semibold text-slate-900">{v.roomName}</span>
                </Row>
              )}
              <Row label="Jendela meeting">
                {fmtRange(session.startAt, session.endAt, tz)}
                {v.breakouts.length > 0 && <span className="text-slate-500"> (gabungan semua grup)</span>}
              </Row>
            </dl>

            <div className="flex items-center gap-2 border-t border-slate-200 p-5">
              <a
                href={session.joinUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="flex-1 rounded-lg bg-brand-600 px-4 py-2.5 text-center text-sm font-semibold text-white shadow-sm hover:bg-brand-700"
              >
                Join meeting ↗
              </a>
            </div>
          </section>

          {isHost ? (
            <section className="rounded-2xl border border-slate-200 bg-white p-5 text-sm shadow-sm">
              <h2 className="font-semibold text-slate-900">Cara menjadi host</h2>
              <ol className="mt-2 list-decimal space-y-1.5 pl-5 text-slate-700">
                <li>Buka link join di atas (tidak perlu login akun Zoom pemilik lisensi).</li>
                <li>
                  Klik <b>Participants</b> → <b>Claim Host</b> (di aplikasi desktop: tombol <b>…</b> / <b>More</b> di panel Participants).
                </li>
                <li>Masukkan host key di atas. Kamu sekarang host.</li>
              </ol>

              {v.breakouts.length > 0 && (
                <>
                  <h2 className="mt-5 font-semibold text-slate-900">Grup breakout di meeting kamu</h2>
                  <p className="mt-1 text-slate-600">
                    Pada jam yang sama ada grup lain. Room sudah disiapkan otomatis — kamu cukup klik <b>Breakout Rooms</b> →{" "}
                    <b>Open All Rooms</b> saat mereka masuk.
                  </p>
                  <ul className="mt-3 space-y-2">
                    {v.breakouts.map((b) => (
                      <li key={b.roomName} className="rounded-lg border border-amber-200 bg-amber-50/60 p-3">
                        <p className="font-medium text-slate-900">{b.roomName}</p>
                        <p className="text-slate-600">
                          {fmtRange(b.startAt, b.endAt, tz)} · {b.organizerName} ({b.contact})
                        </p>
                      </li>
                    ))}
                  </ul>
                  <p className="mt-3 rounded-lg border border-red-200 bg-red-50 p-3 text-red-800">
                    <b>Penting:</b> jangan klik <b>End Meeting for All</b> sebelum pukul {fmtTime(session.endAt, tz)}. Jika kamu selesai lebih
                    dulu, pilih <b>Leave Meeting</b> lalu <b>Assign a new host</b> ke salah satu perwakilan grup breakout.
                  </p>
                </>
              )}
            </section>
          ) : (
            <section className="rounded-2xl border border-slate-200 bg-white p-5 text-sm shadow-sm">
              <h2 className="font-semibold text-slate-900">Cara masuk ke breakout room</h2>
              <p className="mt-1 text-slate-600">
                Jam meeting kamu bentrok dengan <b>{v.host.title}</b>, jadi kalian berbagi 1 meeting Zoom. Host utama:{" "}
                <b>{v.host.organizerName}</b> ({v.host.contact}).
              </p>
              <ol className="mt-3 list-decimal space-y-1.5 pl-5 text-slate-700">
                <li>Bagikan link join yang sama ke peserta kamu.</li>
                <li>
                  Setelah masuk, host akan membuka breakout room <b>“{v.roomName}”</b>. Peserta yang emailnya didaftarkan & login Zoom akan
                  dipindah otomatis.
                </li>
                <li>Peserta tanpa login Zoom: hubungi host utama agar dipindahkan manual, atau minta host mengaktifkan “Allow participants to choose room”.</li>
              </ol>
              {v.addedWhileLive && (
                <p className="mt-3 rounded-lg border border-amber-200 bg-amber-50 p-3 text-amber-900">
                  Meeting ini sudah berjalan saat kamu mendaftar, sehingga room kamu mungkin belum muncul di Zoom. Minta host membuat room “
                  {v.roomName}” secara manual.
                </p>
              )}
              <p className="mt-3 text-slate-500">
                Jika host utama membatalkan jadwalnya, kamu bisa otomatis naik menjadi host. Cek lagi halaman ini menjelang meeting — host key akan
                muncul di sini.
              </p>
            </section>
          )}

          {zoomMode === "mock" && (
            <p className="rounded-lg border border-amber-300 bg-amber-50 p-3 text-xs text-amber-800">
              Mode demo: link & host key di atas palsu. Isi kredensial Zoom di <code>.env</code> untuk membuat meeting sungguhan.
            </p>
          )}

          <div className="px-1">
            {v.canCancel ? (
              <CancelButton token={token} isHostWithBreakouts={isHost && v.breakouts.length > 0} />
            ) : (
              <p className="text-xs text-slate-400">Meeting sudah dimulai/selesai — tidak bisa dibatalkan.</p>
            )}
          </div>
        </>
      )}
    </div>
  );
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="grid gap-1 px-5 py-3 sm:grid-cols-[130px_minmax(0,1fr)] sm:items-center sm:gap-3">
      <dt className="text-slate-500">{label}</dt>
      <dd className="min-w-0 text-slate-800">{children}</dd>
    </div>
  );
}
