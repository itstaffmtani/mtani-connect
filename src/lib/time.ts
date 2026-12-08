import { formatInTimeZone, fromZonedTime } from "date-fns-tz";
import { addDays, addMonths, endOfMonth, format, parse, startOfMonth, startOfWeek, endOfWeek, eachDayOfInterval } from "date-fns";
import { id as localeId } from "date-fns/locale";

/**
 * Konvensi: semua waktu disimpan sebagai epoch ms (UTC).
 * Konversi ke jam lokal HANYA di tepi (input form & tampilan), memakai APP_TIMEZONE.
 */

/** "2026-12-08" + "09:30" di zona `tz` → epoch ms UTC. */
export function localToEpoch(date: string, time: string, tz: string): number {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !/^\d{2}:\d{2}$/.test(time)) {
    throw new Error("Format tanggal/jam tidak valid");
  }
  return fromZonedTime(`${date}T${time}:00`, tz).getTime();
}

export function fmt(epoch: number, tz: string, pattern: string): string {
  return formatInTimeZone(epoch, tz, pattern, { locale: localeId });
}

export const dayKey = (epoch: number, tz: string) => formatInTimeZone(epoch, tz, "yyyy-MM-dd");
export const fmtTime = (epoch: number, tz: string) => fmt(epoch, tz, "HH:mm");
export const fmtDateLong = (epoch: number, tz: string) => fmt(epoch, tz, "EEEE, d MMMM yyyy");
export const fmtRange = (s: number, e: number, tz: string) =>
  dayKey(s, tz) === dayKey(e, tz)
    ? `${fmtTime(s, tz)}–${fmtTime(e, tz)}`
    : `${fmt(s, tz, "d MMM HH:mm")} – ${fmt(e, tz, "d MMM HH:mm")}`;

/** Awal hari lokal (00:00 di tz) untuk key "yyyy-MM-dd" → epoch UTC. */
export const dayStartEpoch = (key: string, tz: string) => fromZonedTime(`${key}T00:00:00`, tz).getTime();

export function todayKey(tz: string): string {
  return dayKey(Date.now(), tz);
}

/** Grid kalender bulan (Senin-awal) berupa daftar key "yyyy-MM-dd". Murni kalender, tanpa timezone. */
export function monthGrid(monthKey: string): { days: string[]; monthStartKey: string; monthEndKey: string } {
  const first = parse(`${monthKey}-01`, "yyyy-MM-dd", new Date(2000, 0, 1));
  const gridStart = startOfWeek(startOfMonth(first), { weekStartsOn: 1 });
  const gridEnd = endOfWeek(endOfMonth(first), { weekStartsOn: 1 });
  return {
    days: eachDayOfInterval({ start: gridStart, end: gridEnd }).map((d) => format(d, "yyyy-MM-dd")),
    monthStartKey: format(startOfMonth(first), "yyyy-MM-dd"),
    monthEndKey: format(endOfMonth(first), "yyyy-MM-dd"),
  };
}

export function shiftMonth(monthKey: string, delta: number): string {
  const d = parse(`${monthKey}-01`, "yyyy-MM-dd", new Date(2000, 0, 1));
  return format(addMonths(d, delta), "yyyy-MM");
}

export function monthLabel(monthKey: string): string {
  const d = parse(`${monthKey}-01`, "yyyy-MM-dd", new Date(2000, 0, 1));
  return format(d, "MMMM yyyy", { locale: localeId });
}

export function nextDayKey(key: string): string {
  return format(addDays(parse(key, "yyyy-MM-dd", new Date(2000, 0, 1)), 1), "yyyy-MM-dd");
}

export const isMonthKey = (v: unknown): v is string => typeof v === "string" && /^\d{4}-(0[1-9]|1[0-2])$/.test(v);
export const isDayKey = (v: unknown): v is string => typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v);
