import { createHash, randomBytes, randomUUID, timingSafeEqual } from "node:crypto";
import { Mutex } from "./mutex";
import { planNewBooking, recomputeSession, rejectMessage, type Interval } from "./planner";
import type { Repo } from "./repo";
import { localToEpoch } from "./time";
import type { BookingRow, Role, SessionRow } from "./types";
import type { NewBookingInput } from "./validation";
import { ZoomApiError, type ZoomGateway } from "./zoom/gateway";
import { buildMeetingPayload, roomNames, type ZoomMeetingPayload } from "./zoom/payload";

export class BookingError extends Error {
  constructor(
    message: string,
    readonly status = 400,
  ) {
    super(message);
    this.name = "BookingError";
  }
}

export interface ServiceConfig {
  timezone: string;
  slotBufferMinutes: number;
  maxBreakoutRooms: number;
  hostKey: string | null;
  bookingAccessCode: string | null;
}

export type PreviewResult =
  | { status: "free" }
  | { status: "breakout"; hostTitle: string; hostOrganizer: string; hostContact: string; existingBreakouts: number }
  | { status: "rejected"; message: string };

export interface PublicDetail {
  booking: Omit<BookingRow, "participantEmails">;
  session: Pick<SessionRow, "joinUrl" | "zoomMeetingId" | "passcode" | "startAt" | "endAt" | "status">;
  roomName: string | null;
  host: { id: string; title: string; organizerName: string; contact: string };
  groups: { id: string; title: string; organizerName: string; contact: string; startAt: number; endAt: number; role: Role; roomName: string | null }[];
}

export interface ManageView {
  booking: BookingRow;
  session: SessionRow;
  role: Role;
  roomName: string | null;
  host: Pick<BookingRow, "title" | "organizerName" | "contact" | "startAt" | "endAt">;
  breakouts: { title: string; organizerName: string; contact: string; roomName: string; startAt: number; endAt: number }[];
  hostKey: string | null;
  addedWhileLive: boolean;
  canCancel: boolean;
}

const MIN_DURATION_MS = 15 * 60_000;
const MAX_DURATION_MS = 12 * 3_600_000;
const MAX_AHEAD_MS = 366 * 86_400_000;

const sha256 = (s: string) => createHash("sha256").update(s).digest("hex");

function safeEqual(a: string, b: string) {
  const ba = Buffer.from(a);
  const bb = Buffer.from(b);
  return ba.length === bb.length && timingSafeEqual(ba, bb);
}

export class BookingService {
  constructor(
    private readonly repo: Repo,
    private readonly zoom: ZoomGateway,
    private readonly cfg: ServiceConfig,
    private readonly lock = new Mutex(),
    private readonly now: () => number = Date.now,
  ) {}

  // ── helpers ──────────────────────────────────────────────────────────────
  private toInterval(date: string, startTime: string, endTime: string): Interval {
    const startAt = localToEpoch(date, startTime, this.cfg.timezone);
    const endAt = localToEpoch(date, endTime, this.cfg.timezone);
    if (endAt <= startAt) throw new BookingError("Jam selesai harus setelah jam mulai (meeting lintas hari belum didukung).");
    if (endAt - startAt < MIN_DURATION_MS) throw new BookingError("Durasi minimal 15 menit.");
    if (endAt - startAt > MAX_DURATION_MS) throw new BookingError("Durasi maksimal 12 jam.");
    const now = this.now();
    if (startAt < now - 5 * 60_000) throw new BookingError("Waktu mulai sudah lewat.");
    if (startAt > now + MAX_AHEAD_MS) throw new BookingError("Jadwal maksimal 1 tahun ke depan.");
    return { startAt, endAt };
  }

  private snapshots(iv: Interval) {
    const buf = this.cfg.slotBufferMinutes * 60_000;
    return this.repo.findActiveSessionsOverlapping(iv.startAt - buf, iv.endAt + buf).map((s) => ({
      id: s.id,
      startAt: s.startAt,
      endAt: s.endAt,
      breakoutCount: Math.max(0, this.repo.activeBookingsForSession(s.id).length - 1),
    }));
  }
  
  private async upsertMeeting(session: SessionRow, payload: ZoomMeetingPayload) {
    try {
      await this.zoom.updateMeeting(session.zoomMeetingId, payload);
      return null;
    } catch (e) {
      if (!(e instanceof ZoomApiError) || e.status !== 404) throw e;
      console.warn(`[zoom] meeting ${session.zoomMeetingId} tidak ditemukan di Zoom, dibuat ulang`);
      const m = await this.zoom.createMeeting(payload);
      return { zoomMeetingId: m.id, joinUrl: m.joinUrl, passcode: m.passcode };
    }
  }

  private plan(iv: Interval) {
    return planNewBooking(iv, this.snapshots(iv), {
      bufferMs: this.cfg.slotBufferMinutes * 60_000,
      maxBreakoutRooms: this.cfg.maxBreakoutRooms,
    });
  }

  // ── public API ───────────────────────────────────────────────────────────

  /** Dipakai form untuk memberi tahu "kamu akan jadi host / breakout" sebelum submit. */
  preview(date: string, startTime: string, endTime: string): PreviewResult {
    const iv = this.toInterval(date, startTime, endTime);
    const p = this.plan(iv);
    if (p.kind === "create") return { status: "free" };
    if (p.kind === "reject") return { status: "rejected", message: rejectMessage(p.reason) };
    const [host, ...rest] = this.repo.activeBookingsForSession(p.sessionId);
    return {
      status: "breakout",
      hostTitle: host.title,
      hostOrganizer: host.organizerName,
      hostContact: host.contact,
      existingBreakouts: rest.length,
    };
  }

  async create(input: NewBookingInput): Promise<{ token: string; role: Role }> {
    if (this.cfg.bookingAccessCode && !safeEqual(input.accessCode ?? "", this.cfg.bookingAccessCode)) {
      throw new BookingError("Kode akses salah.", 403);
    }
    const iv = this.toInterval(input.date, input.startTime, input.endTime);

    return this.lock.run(async () => {
      // Rencana dihitung DI DALAM lock agar dua submit bersamaan tidak sama-sama melihat slot kosong.
      const plan = this.plan(iv);
      if (plan.kind === "reject") throw new BookingError(rejectMessage(plan.reason), 409);

      const token = randomBytes(24).toString("base64url");
      const createdAt = this.now();
      const member = {
        title: input.title,
        organizerName: input.organizerName,
        contact: input.contact,
        participantEmails: input.participantEmails,
        startAt: iv.startAt,
        endAt: iv.endAt,
      };
      const bookingBase = { id: randomUUID(), ...member, createdAt };

      if (plan.kind === "create") {
        const meeting = await this.zoom.createMeeting(buildMeetingPayload(iv, member, [], this.cfg.timezone));
        const sessionId = randomUUID();
        try {
          this.repo.tx(() => {
            this.repo.insertSession({
              id: sessionId,
              zoomMeetingId: meeting.id,
              joinUrl: meeting.joinUrl,
              passcode: meeting.passcode,
              startAt: iv.startAt,
              endAt: iv.endAt,
              createdAt,
            });
            this.repo.insertBooking({ ...bookingBase, sessionId, role: "host" }, sha256(token));
          });
        } catch (e) {
          // Kompensasi: jangan tinggalkan meeting yatim di Zoom.
          await this.zoom.deleteMeeting(meeting.id).catch((err) => console.error("[compensate] deleteMeeting gagal", err));
          throw e;
        }
        return { token, role: "host" as const };
      }

      // plan.kind === "join" → jadi breakout room di session yang sudah ada
      const session = this.repo.getSession(plan.sessionId)!;
      const [host, ...breakouts] = this.repo.activeBookingsForSession(session.id);
      const before = buildMeetingPayload(session, host, breakouts, this.cfg.timezone);
      const after = buildMeetingPayload(plan.window, host, [...breakouts, member], this.cfg.timezone);

      await this.zoom.updateMeeting(session.zoomMeetingId, after);
      try {
        this.repo.tx(() => {
          this.repo.insertBooking({ ...bookingBase, sessionId: session.id, role: "breakout" }, sha256(token));
          this.repo.updateSessionWindow(session.id, plan.window.startAt, plan.window.endAt);
        });
      } catch (e) {
        await this.zoom.updateMeeting(session.zoomMeetingId, before).catch((err) => console.error("[compensate] revert gagal", err));
        throw e;
      }
      return { token, role: "breakout" as const };
    });
  }

  getPublicDetail(id: string): PublicDetail | null {
    if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
    const booking = this.repo.getBooking(id);
    if (!booking) return null;
    const session = this.repo.getSession(booking.sessionId)!;
    const members = this.repo.activeBookingsForSession(session.id);
    const [host, ...breakouts] = members.length ? members : [booking];
    const names = roomNames(breakouts);
    const roomOf = (bid: string) => {
      const i = breakouts.findIndex((b) => b.id === bid);
      return i >= 0 ? names[i] : null;
    };
    const { participantEmails, ...publicBooking } = booking; // email peserta tidak ditampilkan publik
    return {
      booking: publicBooking,
      session: {
        joinUrl: session.joinUrl,
        zoomMeetingId: session.zoomMeetingId,
        passcode: session.passcode,
        startAt: session.startAt,
        endAt: session.endAt,
        status: session.status,
      },
      roomName: roomOf(booking.id),
      host: { id: host.id, title: host.title, organizerName: host.organizerName, contact: host.contact },
      groups: members.map((m) => ({
        id: m.id,
        title: m.title,
        organizerName: m.organizerName,
        contact: m.contact,
        startAt: m.startAt,
        endAt: m.endAt,
        role: m.role,
        roomName: roomOf(m.id),
      })),
    };
  }

  getByToken(token: string): ManageView | null {
    if (!token || token.length > 100) return null;
    const booking = this.repo.findBookingByTokenHash(sha256(token));
    if (!booking) return null;
    const session = this.repo.getSession(booking.sessionId)!;
    const members = this.repo.activeBookingsForSession(session.id);
    const [host, ...breakouts] = members.length ? members : [booking];
    const names = roomNames(breakouts);
    const idx = breakouts.findIndex((b) => b.id === booking.id);
    const now = this.now();

    return {
      booking,
      session,
      role: booking.role,
      roomName: idx >= 0 ? names[idx] : null,
      host: { title: host.title, organizerName: host.organizerName, contact: host.contact, startAt: host.startAt, endAt: host.endAt },
      breakouts: breakouts.map((b, i) => ({
        title: b.title,
        organizerName: b.organizerName,
        contact: b.contact,
        roomName: names[i],
        startAt: b.startAt,
        endAt: b.endAt,
      })),
      // Host key HANYA untuk host aktif. Breakout tidak boleh bisa merebut host.
      hostKey: booking.status === "active" && booking.role === "host" ? this.cfg.hostKey : null,
      addedWhileLive: booking.role === "breakout" && booking.createdAt > session.startAt,
      canCancel: booking.status === "active" && booking.startAt > now,
    };
  }

  async cancel(token: string): Promise<void> {
    await this.lock.run(async () => {
      const booking = this.repo.findBookingByTokenHash(sha256(token));
      if (!booking) throw new BookingError("Jadwal tidak ditemukan.", 404);
      if (booking.status !== "active") throw new BookingError("Jadwal ini sudah dibatalkan.", 409);
      if (booking.startAt <= this.now()) throw new BookingError("Meeting yang sudah dimulai tidak bisa dibatalkan.", 409);

      const session = this.repo.getSession(booking.sessionId)!;
      const remaining = this.repo.activeBookingsForSession(session.id).filter((b) => b.id !== booking.id);
      const next = recomputeSession(remaining);

      if (next.empty) {
        await this.zoom.deleteMeeting(session.zoomMeetingId);
        this.repo.tx(() => {
          this.repo.cancelBooking(booking.id);
          this.repo.cancelSession(session.id);
        });
        return;
      }

      // Jika host batal → pemesan berikutnya (paling awal submit) otomatis naik jadi host.
      await this.zoom.updateMeeting(
        session.zoomMeetingId,
        buildMeetingPayload(next.window, next.host, next.breakouts, this.cfg.timezone),
      );
      this.repo.tx(() => {
        this.repo.cancelBooking(booking.id);
        this.repo.setBookingRole(next.host.id, "host");
        for (const b of next.breakouts) this.repo.setBookingRole(b.id, "breakout");
        this.repo.updateSessionWindow(session.id, next.window.startAt, next.window.endAt);
      });
    });
  }
}
