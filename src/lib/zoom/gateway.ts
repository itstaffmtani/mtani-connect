import { randomInt } from "node:crypto";
import type { ZoomMeetingPayload } from "./payload";

export interface CreatedMeeting {
  id: string;
  joinUrl: string;
  passcode: string | null;
}

/** Port ke Zoom. Implementasi live & mock harus berperilaku sama dari sudut pandang service. */
export interface ZoomGateway {
  createMeeting(payload: ZoomMeetingPayload): Promise<CreatedMeeting>;
  updateMeeting(meetingId: string, payload: ZoomMeetingPayload): Promise<void>;
  deleteMeeting(meetingId: string): Promise<void>;
}

export class ZoomApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly zoomCode?: number,
    readonly networkCode?: string,
  ) {
    super(message);
    this.name = "ZoomApiError";
  }
}

const TIMEOUT_MS = 15_000;

async function send(fetchImpl: typeof fetch, url: string, init: RequestInit): Promise<Response> {
  try {
    return await fetchImpl(url, { ...init, signal: AbortSignal.timeout(TIMEOUT_MS) });
  } catch (e) {
    const err = e as Error & { cause?: { code?: string; message?: string } };
    const host = new URL(url).host;
    if (err.name === "TimeoutError" || err.name === "AbortError") {
      throw new ZoomApiError(`Tidak ada respons dari ${host} dalam ${TIMEOUT_MS / 1000} detik`, 0, undefined, "TIMEOUT");
    }
    const code = err.cause?.code ?? "NETWORK";
    throw new ZoomApiError(`Gagal terhubung ke ${host}: ${code} ${err.cause?.message ?? err.message}`, 0, undefined, code);
  }
}

// ────────────────────────────────────────────────────────────────────────────
// LIVE: Server-to-Server OAuth (grant_type=account_credentials)
// ────────────────────────────────────────────────────────────────────────────
export class LiveZoomGateway implements ZoomGateway {
  private token: { value: string; expiresAt: number } | null = null;
  private tokenPromise: Promise<string> | null = null;

  constructor(
    private readonly creds: { accountId: string; clientId: string; clientSecret: string; userId: string },
    private readonly fetchImpl: typeof fetch = fetch,
  ) {}

  private async getToken(force = false): Promise<string> {
    if (!force && this.token && Date.now() < this.token.expiresAt) return this.token.value;
    // Cegah banyak request token paralel (thundering herd).
    if (!this.tokenPromise) {
      this.tokenPromise = (async () => {
        const basic = Buffer.from(`${this.creds.clientId}:${this.creds.clientSecret}`).toString("base64");
        const url = `https://zoom.us/oauth/token?grant_type=account_credentials&account_id=${encodeURIComponent(this.creds.accountId)}`;
        const res = await send(this.fetchImpl, url, { method: "POST", headers: { Authorization: `Basic ${basic}` } });
        if (!res.ok) throw new ZoomApiError(`Gagal mendapatkan token Zoom (${res.status}): ${await res.text()}`, res.status);
        const json = (await res.json()) as { access_token: string; expires_in: number };
        // Refresh 5 menit lebih awal dari kedaluwarsa.
        this.token = { value: json.access_token, expiresAt: Date.now() + (json.expires_in - 300) * 1000 };
        return json.access_token;
      })().finally(() => {
        this.tokenPromise = null;
      });
    }
    return this.tokenPromise;
  }

  private async call<T>(method: string, path: string, body?: unknown, attempt = 0): Promise<T> {
    const token = await this.getToken(attempt > 0 && attempt < 2);
    const res = await send(this.fetchImpl, `https://api.zoom.us/v2${path}`, {
      method,
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: body ? JSON.stringify(body) : undefined,
    });

    if (res.status === 401 && attempt === 0) return this.call(method, path, body, 1); // token dicabut → ambil baru
    if (res.status === 429 && attempt < 2) {
      const wait = Math.min(Number(res.headers.get("retry-after") ?? "1"), 5) * 1000;
      await new Promise((r) => setTimeout(r, wait));
      return this.call(method, path, body, 2);
    }
    if (!res.ok) {
      const text = await res.text();
      let code: number | undefined;
      let msg = text;
      try {
        const j = JSON.parse(text) as { code?: number; message?: string };
        code = j.code;
        msg = j.message ?? text;
      } catch {}
      throw new ZoomApiError(`Zoom API ${method} ${path} gagal (${res.status}): ${msg}`, res.status, code);
    }
    if (res.status === 204) return undefined as T;
    const text = await res.text();
    return (text ? JSON.parse(text) : undefined) as T;
  }

  async checkConnection(): Promise<void> {
    await this.getToken(true);
  }

  async createMeeting(payload: ZoomMeetingPayload): Promise<CreatedMeeting> {
    const r = await this.call<{ id: number | string; join_url: string; password?: string }>(
      "POST",
      `/users/${encodeURIComponent(this.creds.userId)}/meetings`,
      payload,
    );
    return { id: String(r.id), joinUrl: r.join_url, passcode: r.password ?? null };
  }

  async updateMeeting(meetingId: string, payload: ZoomMeetingPayload): Promise<void> {
    await this.call("PATCH", `/meetings/${encodeURIComponent(meetingId)}`, payload);
  }

  async deleteMeeting(meetingId: string): Promise<void> {
    try {
      await this.call("DELETE", `/meetings/${encodeURIComponent(meetingId)}?schedule_for_reminder=false`);
    } catch (e) {
      if (e instanceof ZoomApiError && e.status === 404) return;
      throw e;
    }
  }
}

// ────────────────────────────────────────────────────────────────────────────
// MOCK: untuk demo/dev tanpa akun Zoom. Menyimpan state di memori agar bisa diinspeksi di test.
// ────────────────────────────────────────────────────────────────────────────
export class MockZoomGateway implements ZoomGateway {
  readonly meetings = new Map<string, ZoomMeetingPayload>();
  failNext: Error | null = null;

  private maybeFail() {
    if (this.failNext) {
      const e = this.failNext;
      this.failNext = null;
      throw e;
    }
  }

  async createMeeting(payload: ZoomMeetingPayload): Promise<CreatedMeeting> {
    this.maybeFail();
    const id = String(randomInt(80_000_000_000, 99_999_999_999));
    const passcode = String(randomInt(100000, 999999));
    this.meetings.set(id, structuredClone(payload));
    return { id, joinUrl: `https://zoom.us/j/${id}?pwd=MOCK${passcode}`, passcode };
  }

  async updateMeeting(meetingId: string, payload: ZoomMeetingPayload): Promise<void> {
    this.maybeFail();
    if (!this.meetings.has(meetingId)) throw new ZoomApiError("Meeting tidak ditemukan", 404, 3001);
    this.meetings.set(meetingId, structuredClone(payload));
  }

  async deleteMeeting(meetingId: string): Promise<void> {
    this.maybeFail();
    this.meetings.delete(meetingId);
  }
}
