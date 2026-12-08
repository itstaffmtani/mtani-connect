import type { Interval } from "../planner";

export interface MeetingMember {
  title: string;
  organizerName: string;
  contact: string;
  participantEmails: string[];
  startAt: number;
  endAt: number;
}

export interface ZoomMeetingPayload {
  topic: string;
  type: 2;
  start_time: string;
  duration: number;
  timezone: string;
  agenda: string;
  settings: {
    join_before_host: boolean;
    jbh_time: number;
    waiting_room: boolean;
    mute_upon_entry: boolean;
    breakout_room: { enable: boolean; rooms: { name: string; participants: string[] }[] };
  };
}

const clip = (s: string, n: number) => (s.length <= n ? s : s.slice(0, n - 1) + "…");

/** "2026-12-08T02:00:00Z" — format UTC yang diterima Zoom (tanpa milidetik). */
export const toZoomTime = (epoch: number) => new Date(epoch).toISOString().replace(/\.\d{3}Z$/, "Z");

const hhmm = (epoch: number, tz: string) =>
  new Intl.DateTimeFormat("id-ID", { timeZone: tz, hour: "2-digit", minute: "2-digit", hour12: false }).format(epoch);

/**
 * Bangun payload Create/Update Meeting.
 * Pure: input sama → output sama, sehingga mudah dites & dibandingkan.
 */
export function buildMeetingPayload(
  window: Interval,
  host: MeetingMember,
  breakouts: MeetingMember[],
  tz: string,
): ZoomMeetingPayload {
  const durationMin = Math.max(1, Math.ceil((window.endAt - window.startAt) / 60000));

  const agendaLines = [
    `HOST: ${host.title} — ${host.organizerName} (${host.contact}) ${hhmm(host.startAt, tz)}-${hhmm(host.endAt, tz)}`,
    ...breakouts.map(
      (b, i) => `BREAKOUT ${i + 1}: ${b.title} — ${b.organizerName} (${b.contact}) ${hhmm(b.startAt, tz)}-${hhmm(b.endAt, tz)}`,
    ),
    "Dibuat otomatis oleh Zoom Scheduler.",
  ];

  // Nama room harus unik; tambahkan nomor bila judul kembar.
  const seen = new Map<string, number>();
  const rooms = breakouts.map((b) => {
    const base = clip(b.title.trim(), 45);
    const n = (seen.get(base) ?? 0) + 1;
    seen.set(base, n);
    return { name: n === 1 ? base : `${base} (${n})`, participants: b.participantEmails };
  });

  return {
    topic: clip(breakouts.length ? `${host.title} (+${breakouts.length} breakout)` : host.title, 200),
    type: 2,
    start_time: toZoomTime(window.startAt),
    duration: durationMin,
    timezone: tz,
    agenda: clip(agendaLines.join("\n"), 2000),
    settings: {
      // Peserta bisa masuk walau host belum ada → grup breakout tidak tertahan menunggu host.
      join_before_host: true,
      jbh_time: 0,
      // Waiting room mematikan join_before_host, jadi harus off.
      waiting_room: false,
      mute_upon_entry: true,
      breakout_room: { enable: rooms.length > 0, rooms },
    },
  };
}

/** Nama breakout room yang akan dipakai, berurutan sesuai `breakouts` (dipakai juga di UI). */
export function roomNames(breakouts: { title: string }[]): string[] {
  return buildMeetingPayload(
    { startAt: 0, endAt: 60000 },
    { title: "x", organizerName: "", contact: "", participantEmails: [], startAt: 0, endAt: 60000 },
    breakouts.map((b) => ({ ...b, organizerName: "", contact: "", participantEmails: [], startAt: 0, endAt: 60000 })),
    "UTC",
  ).settings.breakout_room.rooms.map((r) => r.name);
}
