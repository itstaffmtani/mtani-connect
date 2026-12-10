import { fmtDateLong, fmtRange } from "./time";

export interface ShareInput {
  title: string;
  startAt: number;
  endAt: number;
  organizerName: string;
  contact: string;
  joinUrl: string;
  zoomMeetingId: string;
  passcode: string | null;
  role: "host" | "breakout";
  roomName: string | null;
  hostTitle: string;
  detailUrl?: string;
}

const TZ_LABEL: Record<string, string> = {
  "Asia/Jakarta": "WIB",
  "Asia/Pontianak": "WIB",
  "Asia/Makassar": "WITA",
  "Asia/Jayapura": "WIT",
};
export const tzLabel = (tz: string) => TZ_LABEL[tz] ?? tz;

export const prettyMeetingId = (id: string) => id.replace(/^(\d{3})(\d{4})(\d+)$/, "$1 $2 $3");

export function buildShareMessage(i: ShareInput, tz: string): string {
  const lines = [
    "*Undangan Zoom Meeting*",
    "",
    `📌 *${i.title}*`,
    `🗓️ ${fmtDateLong(i.startAt, tz)}`,
    `⏰ ${fmtRange(i.startAt, i.endAt, tz)} ${tzLabel(tz)}`,
    `👤 ${i.organizerName} (${i.contact})`,
    "",
    `🔗 Join: ${i.joinUrl}`,
    `🆔 Meeting ID: ${prettyMeetingId(i.zoomMeetingId)}`,
  ];
  if (i.passcode) lines.push(`🔑 Passcode: ${i.passcode}`);

  if (i.role === "breakout" && i.roomName) {
    lines.push(
      "",
      `🚪 Meeting ini memakai *breakout room "${i.roomName}"* di dalam Zoom "${i.hostTitle}".`,
      "_Setelah join, tunggu host membuka room atau pilih room tersebut._",
    );
  }
  if (i.detailUrl) lines.push("", `ℹ️ Detail: ${i.detailUrl}`);
  return lines.join("\n");
}

export const whatsappUrl = (message: string) => `https://wa.me/?text=${encodeURIComponent(message)}`;

export function contactHref(contact: string): string | null {
  const c = contact.trim();
  if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(c)) return `mailto:${c}`;
  const digits = c.replace(/[^\d+]/g, "");
  if (/^(\+?62|0)8\d{7,12}$/.test(digits)) {
    const intl = digits.replace(/^\+/, "").replace(/^0/, "62");
    return `https://wa.me/${intl}`;
  }
  return null;
}