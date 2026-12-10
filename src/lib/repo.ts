import type Database from "better-sqlite3";
import type { BookingRow, PublicBooking, Role, SessionRow } from "./types";

type Raw = Record<string, unknown>;

const toSession = (r: Raw): SessionRow => ({
  id: r.id as string,
  zoomMeetingId: r.zoom_meeting_id as string,
  joinUrl: r.join_url as string,
  passcode: (r.passcode as string | null) ?? null,
  startAt: r.start_at as number,
  endAt: r.end_at as number,
  status: r.status as SessionRow["status"],
  createdAt: r.created_at as number,
});

const toBooking = (r: Raw): BookingRow => ({
  id: r.id as string,
  sessionId: r.session_id as string,
  title: r.title as string,
  organizerName: r.organizer_name as string,
  contact: r.contact as string,
  participantEmails: JSON.parse((r.participant_emails as string) || "[]"),
  startAt: r.start_at as number,
  endAt: r.end_at as number,
  role: r.role as Role,
  status: r.status as BookingRow["status"],
  createdAt: r.created_at as number,
});

/** Lapisan akses data. Satu-satunya tempat yang berisi SQL. */
export class Repo {
  constructor(private readonly db: Database.Database) {}

  tx<T>(fn: () => T): T {
    return this.db.transaction(fn)();
  }

  /** Session aktif yang jendelanya beririsan dengan [from, to). */
  findActiveSessionsOverlapping(from: number, to: number): SessionRow[] {
    return this.db
      .prepare(`SELECT * FROM sessions WHERE status='active' AND start_at < ? AND end_at > ? ORDER BY created_at`)
      .all(to, from)
      .map((r) => toSession(r as Raw));
  }

  getSession(id: string): SessionRow | null {
    const r = this.db.prepare(`SELECT * FROM sessions WHERE id=?`).get(id) as Raw | undefined;
    return r ? toSession(r) : null;
  }

  /** Urutan = urutan dibuat. Booking pertama = calon host. rowid sebagai tie-breaker bila ms sama. */
  activeBookingsForSession(sessionId: string): BookingRow[] {
    return this.db
      .prepare(`SELECT * FROM bookings WHERE session_id=? AND status='active' ORDER BY created_at, rowid`)
      .all(sessionId)
      .map((r) => toBooking(r as Raw));
  }

  getBooking(id: string): BookingRow | null {
    const r = this.db.prepare(`SELECT * FROM bookings WHERE id=?`).get(id) as Raw | undefined;
    return r ? toBooking(r) : null;
  }

  findBookingByTokenHash(hash: string): BookingRow | null {
    const r = this.db.prepare(`SELECT * FROM bookings WHERE manage_token_hash=?`).get(hash) as Raw | undefined;
    return r ? toBooking(r) : null;
  }

  insertSession(s: Omit<SessionRow, "status">) {
    this.db
      .prepare(
        `INSERT INTO sessions (id, zoom_meeting_id, join_url, passcode, start_at, end_at, status, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, 'active', ?, ?)`,
      )
      .run(s.id, s.zoomMeetingId, s.joinUrl, s.passcode, s.startAt, s.endAt, s.createdAt, s.createdAt);
  }

  updateSessionWindow(id: string, startAt: number, endAt: number) {
    this.db.prepare(`UPDATE sessions SET start_at=?, end_at=?, updated_at=? WHERE id=?`).run(startAt, endAt, Date.now(), id);
  }

  replaceSessionMeeting(id: string, m: { zoomMeetingId: string; joinUrl: string; passcode: string | null }) {
    this.db
      .prepare(`UPDATE sessions SET zoom_meeting_id=?, join_url=?, passcode=?, updated_at=? WHERE id=?`)
      .run(m.zoomMeetingId, m.joinUrl, m.passcode, Date.now(), id);
  }

  cancelSession(id: string) {
    this.db.prepare(`UPDATE sessions SET status='cancelled', updated_at=? WHERE id=?`).run(Date.now(), id);
  }

  insertBooking(b: Omit<BookingRow, "status">, tokenHash: string) {
    this.db
      .prepare(
        `INSERT INTO bookings (id, session_id, title, organizer_name, contact, participant_emails, start_at, end_at, role, status, manage_token_hash, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'active', ?, ?)`,
      )
      .run(
        b.id,
        b.sessionId,
        b.title,
        b.organizerName,
        b.contact,
        JSON.stringify(b.participantEmails),
        b.startAt,
        b.endAt,
        b.role,
        tokenHash,
        b.createdAt,
      );
  }

  setBookingRole(id: string, role: Role) {
    this.db.prepare(`UPDATE bookings SET role=? WHERE id=?`).run(role, id);
  }

  cancelBooking(id: string) {
    this.db.prepare(`UPDATE bookings SET status='cancelled', cancelled_at=? WHERE id=?`).run(Date.now(), id);
  }

  /** Untuk kalender publik: booking aktif yang beririsan dengan [from, to). */
  listPublicBookings(from: number, to: number): PublicBooking[] {
    const rows = this.db
      .prepare(
        `SELECT b.*, s.join_url,
                h.title   AS host_title,
                h.contact AS host_contact,
                h.organizer_name AS host_name
           FROM bookings b
           JOIN sessions s ON s.id = b.session_id AND s.status = 'active'
           LEFT JOIN bookings h ON h.session_id = b.session_id AND h.role = 'host' AND h.status = 'active'
          WHERE b.status = 'active' AND b.start_at < ? AND b.end_at > ?
          ORDER BY b.start_at, b.created_at`,
      )
      .all(to, from) as Raw[];
    return rows.map((r) => ({
      id: r.id as string,
      title: r.title as string,
      organizerName: r.organizer_name as string,
      contact: r.contact as string,
      startAt: r.start_at as number,
      endAt: r.end_at as number,
      role: r.role as Role,
      sessionId: r.session_id as string,
      joinUrl: r.join_url as string,
      hostTitle: (r.host_title as string) ?? "",
      hostContact: r.host_name ? `${r.host_name} (${r.host_contact})` : "",
    }));
  }
}
