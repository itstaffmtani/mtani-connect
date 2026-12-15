import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import ContactLink from "@/components/ContactLink";
import CopyField from "@/components/CopyField";
import InfoRow from "@/components/InfoRow";
import ShareMeeting from "@/components/ShareMeeting";
import { getConfig } from "@/lib/config";
import { getService } from "@/lib/container";
import { buildShareMessage, prettyMeetingId, tzLabel } from "@/lib/share";
import { dayKey, fmtDateLong, fmtRange } from "@/lib/time";
import { getBaseUrl } from "@/lib/url";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ id: string }> };

// Judul & deskripsi ini yang tampil sebagai preview saat link detail ditempel di WhatsApp.
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  const d = getService().getPublicDetail(id);
  if (!d) return { title: "Meeting tidak ditemukan" };
  const tz = getConfig().timezone;
  const description = `${fmtDateLong(d.booking.startAt, tz)}, ${fmtRange(d.booking.startAt, d.booking.endAt, tz)} ${tzLabel(tz)} · ${d.booking.organizerName}`;
  return { title: d.booking.title, description, openGraph: { title: d.booking.title, description } };
}

export default async function MeetingDetailPage({ params }: Props) {
  const { id } = await params;
  const d = getService().getPublicDetail(id);
  if (!d) notFound();

  const tz = getConfig().timezone;
  const { booking, session } = d;
  const isHost = booking.role === "host";
  const cancelled = booking.status === "cancelled" || session.status === "cancelled";
  const ended = booking.endAt <= Date.now();
  const live = !ended && booking.startAt <= Date.now();
  const day = dayKey(booking.startAt, tz);
  const detailUrl = `${await getBaseUrl()}/meetings/${booking.id}`;

  const message = buildShareMessage(
    {
      title: booking.title,
      startAt: booking.startAt,
      endAt: booking.endAt,
      organizerName: booking.organizerName,
      contact: booking.contact,
      joinUrl: session.joinUrl,
      zoomMeetingId: session.zoomMeetingId,
      passcode: session.passcode,
      role: booking.role,
      roomName: d.roomName,
      hostTitle: d.host.title,
      detailUrl,
    },
    tz,
  );

  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <Link href={`/?month=${day.slice(0, 7)}&day=${day}`} className="text-sm text-slate-500 hover:text-slate-800">
        ← Kembali ke kalender
      </Link>

      {cancelled ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-6 text-center shadow-sm">
          <p className="text-sm text-slate-500">{fmtDateLong(booking.startAt, tz)}</p>
          <h1 className="mt-1 text-xl font-semibold text-slate-900">{booking.title}</h1>
          <p className="mt-3 inline-block rounded-full bg-slate-100 px-3 py-1 text-sm font-medium text-slate-600">Meeting ini sudah dibatalkan</p>
        </div>
      ) : (
        <>
          <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
            <div className={`border-b p-5 ${isHost ? "border-brand-100 bg-brand-50/60" : "border-amber-200 bg-amber-50/70"}`}>
              <div className="flex flex-wrap items-center gap-2">
                <span
                  className={[
                    "rounded-full px-2.5 py-0.5 text-xs font-semibold",
                    isHost ? "bg-brand-600 text-white" : "bg-amber-400 text-amber-950",
                  ].join(" ")}
                >
                  {isHost ? "Host utama" : "Breakout room"}
                </span>
                {live && <span className="rounded-full bg-red-600 px-2.5 py-0.5 text-xs font-semibold text-white">● Sedang berlangsung</span>}
                {ended && <span className="rounded-full bg-slate-200 px-2.5 py-0.5 text-xs font-semibold text-slate-600">Selesai</span>}
              </div>
              <h1 className="mt-3 text-2xl font-semibold leading-tight text-slate-900">{booking.title}</h1>
              <p className="mt-1 text-sm capitalize text-slate-600">
                {fmtDateLong(booking.startAt, tz)} · {fmtRange(booking.startAt, booking.endAt, tz)} {tzLabel(tz)}
              </p>
            </div>

            <dl className="divide-y divide-slate-100">
              <InfoRow label="Contact person">
                <ContactLink name={booking.organizerName} contact={booking.contact} />
              </InfoRow>
              {!isHost && d.roomName && (
                <InfoRow label="Breakout room">
                  <span className="font-semibold text-slate-900">{d.roomName}</span>
                </InfoRow>
              )}
              {!isHost && (
                <InfoRow label="Di dalam meeting">
                  <Link href={`/meetings/${d.host.id}`} className="font-medium text-brand-600 hover:underline">
                    {d.host.title}
                  </Link>
                  <span className="text-slate-500"> — host: </span>
                  <ContactLink name={d.host.organizerName} contact={d.host.contact} />
                </InfoRow>
              )}
              <InfoRow label="Meeting ID">
                <CopyField value={session.zoomMeetingId} display={prettyMeetingId(session.zoomMeetingId)} label="Meeting ID" variant="text" />
              </InfoRow>
              {session.passcode && (
                <InfoRow label="Passcode">
                  <CopyField value={session.passcode} label="Passcode" variant="text" />
                </InfoRow>
              )}
              <InfoRow label="Link join">
                <CopyField value={session.joinUrl} label="Link join" />
              </InfoRow>
            </dl>

            {!ended && (
              <div className="border-t border-slate-100 p-5">
                <a
                  href={session.joinUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={[
                    "flex w-full items-center justify-center gap-2 rounded-lg px-4 py-3 text-base font-semibold text-white shadow-sm transition",
                    isHost ? "bg-brand-600 hover:bg-brand-700" : "bg-amber-600 hover:bg-amber-700",
                  ].join(" ")}
                >
                  Join meeting ↗
                </a>
                {!isHost && (
                  <p className="mt-2 text-center text-xs text-slate-500">
                    Setelah masuk, host akan membuka breakout room <b>“{d.roomName}”</b>.
                  </p>
                )}
              </div>
            )}
          </section>

          {!ended && <ShareMeeting message={message} title={booking.title} />}

          {d.groups.length > 1 && (
            <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <h2 className="font-semibold text-slate-900">Dalam Zoom meeting yang sama</h2>
              <p className="mt-1 text-sm text-slate-600">
                {d.groups.length} grup berbagi satu link Zoom pada jam ini ({fmtRange(session.startAt, session.endAt, tz)}).
              </p>
              <ul className="mt-3 space-y-2">
                {d.groups.map((g) => {
                  const current = g.id === booking.id;
                  return (
                    <li key={g.id}>
                      <Link
                        href={`/meetings/${g.id}`}
                        aria-current={current ? "page" : undefined}
                        className={[
                          "flex items-start justify-between gap-3 rounded-lg border p-3 transition",
                          current ? "border-brand-500 bg-brand-50/60 ring-1 ring-brand-500" : "border-slate-200 hover:border-slate-300 hover:bg-slate-50",
                        ].join(" ")}
                      >
                        <span className="min-w-0">
                          <span className="block font-medium text-slate-900">{g.title}</span>
                          <span className="block text-sm text-slate-600">
                            {fmtRange(g.startAt, g.endAt, tz)} · {g.organizerName}
                            {g.roomName ? ` · room “${g.roomName}”` : ""}
                          </span>
                        </span>
                        <span
                          className={[
                            "shrink-0 rounded-full px-2 py-0.5 text-[11px] font-semibold",
                            g.role === "host" ? "bg-brand-600 text-white" : "bg-amber-400 text-amber-950",
                          ].join(" ")}
                        >
                          {g.role === "host" ? "Host" : "Breakout"}
                        </span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </section>
          )}
        </>
      )}
    </div>
  );
}