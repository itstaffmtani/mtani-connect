import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import CancelButton from "@/components/CancelButton";
import CopyField from "@/components/CopyField";
import InfoRow from "@/components/InfoRow";
import ShareMeeting from "@/components/ShareMeeting";
import { getConfig } from "@/lib/config";
import { getService } from "@/lib/container";
import { buildShareMessage, prettyMeetingId, tzLabel } from "@/lib/share";
import { dayKey, fmtDateLong, fmtRange, fmtTime } from "@/lib/time";
import { getBaseUrl } from "@/lib/url";

export const dynamic = "force-dynamic";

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
  const ended = booking.endAt <= Date.now();
  const baseUrl = await getBaseUrl();
  const manageUrl = `${baseUrl}/manage/${token}`;
  const detailUrl = `${baseUrl}/meetings/${booking.id}`;

  const shareMessage = buildShareMessage(
    {
      title: booking.title,
      startAt: booking.startAt,
      endAt: booking.endAt,
      organizerName: booking.organizerName,
      contact: booking.contact,
      joinUrl: session.joinUrl,
      zoomMeetingId: session.zoomMeetingId,
      passcode: session.passcode,
      role: v.role,
      roomName: v.roomName,
      hostTitle: v.host.title,
      detailUrl,
    },
    tz,
  );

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
          <div className="mt-3">
            <CopyField value={manageUrl} label="Link halaman kelola" />
          </div>
          <p className="mt-2 text-xs text-emerald-800/80">Link ini pribadi (berisi akses host key & pembatalan). Untuk grup, pakai “Bagikan ke grup” di bawah.</p>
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
                  {fmtRange(booking.startAt, booking.endAt, tz)} {tzLabel(tz)} · {booking.organizerName} ({booking.contact})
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
              <InfoRow label="Link join">
                <CopyField value={session.joinUrl} label="Link join" />
              </InfoRow>
              <InfoRow label="Meeting ID">
                <CopyField value={session.zoomMeetingId} display={prettyMeetingId(session.zoomMeetingId)} label="Meeting ID" variant="text" />
              </InfoRow>
              {session.passcode && (
                <InfoRow label="Passcode">
                  <CopyField value={session.passcode} label="Passcode" variant="text" />
                </InfoRow>
              )}
              {isHost && (
                <InfoRow label="Host key">
                  {v.hostKey ? (
                    <>
                      <CopyField value={v.hostKey} label="Host key" variant="key" />
                      <p className="mt-1 text-xs text-slate-500">Rahasia, jangan dibagikan ke grup.</p>
                    </>
                  ) : (
                    <span className="text-amber-700">Belum dikonfigurasi admin (ZOOM_HOST_KEY). Hubungi pemegang akun.</span>
                  )}
                </InfoRow>
              )}
              {!isHost && v.roomName && (
                <InfoRow label="Nama room">
                  <span className="font-semibold text-slate-900">{v.roomName}</span>
                </InfoRow>
              )}
              <InfoRow label="Jendela meeting">
                {fmtRange(session.startAt, session.endAt, tz)}
                {v.breakouts.length > 0 && <span className="text-slate-500"> (gabungan semua grup)</span>}
              </InfoRow>
            </dl>

            <div className="flex flex-col gap-2 border-t border-slate-200 p-5 sm:flex-row">
              <a
                href={session.joinUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="flex-1 rounded-lg bg-brand-600 px-4 py-2.5 text-center text-sm font-semibold text-white shadow-sm hover:bg-brand-700"
              >
                Join meeting ↗
              </a>
              <Link
                href={`/meetings/${booking.id}`}
                className="rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-center text-sm font-semibold text-slate-700 hover:bg-slate-50"
              >
                Halaman detail publik
              </Link>
            </div>
          </section>

          {!ended && <ShareMeeting message={shareMessage} title={booking.title} />}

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