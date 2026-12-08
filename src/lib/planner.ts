/**
 * LOGIKA INTI (pure function, tanpa I/O → mudah dites & mudah di-port ke Laravel/Go/dll).
 *
 * Fakta yang mendasari:
 *   1 lisensi Zoom = 1 meeting berjalan pada satu waktu.
 * Maka semua jadwal yang waktunya beririsan WAJIB berbagi 1 Zoom meeting ("session"):
 *   - pemesan PERTAMA (paling awal submit) = host (ruang utama)
 *   - pemesan berikutnya = breakout room bernama sesuai judul meeting-nya
 *   - jendela waktu session = gabungan (union) seluruh jadwal di dalamnya
 */

export interface Interval {
  startAt: number;
  endAt: number;
}

export interface SessionSnapshot extends Interval {
  id: string;
  breakoutCount: number;
}

export type Plan =
  | { kind: "create" }
  | { kind: "join"; sessionId: string; window: Interval }
  | { kind: "reject"; reason: "BRIDGES_SESSIONS" | "BREAKOUT_LIMIT"; sessionIds: string[] };

export const overlaps = (a: Interval, b: Interval, bufferMs = 0) =>
  a.startAt < b.endAt + bufferMs && b.startAt < a.endAt + bufferMs;

export const union = (items: Interval[]): Interval => ({
  startAt: Math.min(...items.map((i) => i.startAt)),
  endAt: Math.max(...items.map((i) => i.endAt)),
});

/**
 * Tentukan nasib jadwal baru terhadap session yang sudah ada.
 * `candidates` boleh berisi session apa saja; filter irisan dilakukan di sini (dengan buffer).
 */
export function planNewBooking(
  req: Interval,
  candidates: SessionSnapshot[],
  opts: { bufferMs: number; maxBreakoutRooms: number },
): Plan {
  const hits = candidates.filter((s) => overlaps(req, s, opts.bufferMs));

  if (hits.length === 0) return { kind: "create" };

  if (hits.length > 1) {
    // Jadwal baru "menjembatani" dua meeting Zoom yang sudah terbentuk & linknya sudah dibagikan.
    // Menggabungkan berarti mengubah link orang lain → tolak, minta geser jam.
    return { kind: "reject", reason: "BRIDGES_SESSIONS", sessionIds: hits.map((h) => h.id) };
  }

  const target = hits[0];
  if (target.breakoutCount >= opts.maxBreakoutRooms) {
    return { kind: "reject", reason: "BREAKOUT_LIMIT", sessionIds: [target.id] };
  }
  return { kind: "join", sessionId: target.id, window: union([target, req]) };
}

export interface MemberLike extends Interval {
  id: string;
  createdAt: number;
}

/**
 * Hitung ulang struktur session setelah ada perubahan (mis. pembatalan).
 * `members` = booking aktif yang tersisa, SUDAH terurut berdasarkan waktu dibuat.
 */
export function recomputeSession<T extends MemberLike>(
  members: T[],
): { empty: true } | { empty: false; host: T; breakouts: T[]; window: Interval } {
  if (members.length === 0) return { empty: true };
  const [host, ...breakouts] = members;
  return { empty: false, host, breakouts, window: union(members) };
}

export function rejectMessage(reason: "BRIDGES_SESSIONS" | "BREAKOUT_LIMIT"): string {
  return reason === "BRIDGES_SESSIONS"
    ? "Jam yang dipilih bertabrakan dengan dua meeting berbeda sekaligus. Geser jam mulai/selesai agar hanya beririsan dengan satu meeting (atau tidak sama sekali)."
    : "Meeting pada jam tersebut sudah mencapai batas maksimal breakout room. Silakan pilih jam lain.";
}
