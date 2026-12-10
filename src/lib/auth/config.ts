/**
 * Konfigurasi autentikasi (password tunggal, tanpa username).
 * Sengaja tanpa dependensi lain agar aman dipakai di proxy.ts (berjalan di setiap request).
 */
export type AuthScope = "all" | "booking";

export interface AuthConfig {
  /** false bila APP_PASSWORD_HASH kosong → website terbuka tanpa login. */
  enabled: boolean;
  passwordHash: string;
  scope: AuthScope;
  sessionDays: number;
  /** Kunci HMAC untuk menandatangani cookie sesi. */
  secret: string;
  /** Diisi bila konfigurasi rusak. Akses ditutup total (fail-closed), bukan dibuka. */
  error: string | null;
}

/**
 * Next.js mengekspansi `$` di file .env, sehingga hash argon2 harus ditulis dengan `\$`.
 * Sumber lain (Docker --env-file, panel hosting) meneruskan `\$` apa adanya. Keduanya dinormalkan di sini.
 */
export function normalizeHash(raw: string | undefined): string {
  return (raw ?? "").trim().replace(/^['"]|['"]$/g, "").replace(/\\\$/g, "$");
}

export function getAuthConfig(): AuthConfig {
  const passwordHash = normalizeHash(process.env.APP_PASSWORD_HASH);
  const scope: AuthScope = process.env.AUTH_SCOPE?.trim() === "booking" ? "booking" : "all";
  const days = Number(process.env.AUTH_SESSION_DAYS ?? "7");
  const sessionDays = Number.isFinite(days) && days > 0 && days <= 90 ? days : 7;

  if (!passwordHash) {
    return { enabled: false, passwordHash: "", scope, sessionDays, secret: "", error: null };
  }

  const error = /^\$argon2(id|i|d)\$v=\d+\$m=\d+,t=\d+,p=\d+\$[A-Za-z0-9+/]+\$[A-Za-z0-9+/]+$/.test(passwordHash)
    ? null
    : "APP_PASSWORD_HASH tidak valid. Buat ulang dengan `npm run hash-password` dan salin barisnya apa adanya (setiap $ harus ditulis \\$ di file .env).";

  const secret = process.env.AUTH_SECRET?.trim() || `zoom-scheduler-session|${passwordHash}`;

  return { enabled: true, passwordHash, scope, sessionDays, secret, error };
}

export const SESSION_COOKIE = "zs_session";

export function isPublicPath(pathname: string): boolean {
  return pathname === "/login" || pathname.startsWith("/api/auth/") || pathname === "/api/health";
}

export function needsAuth(pathname: string, method: string, scope: AuthScope): boolean {
  if (isPublicPath(pathname)) return false;
  if (scope === "all") return true;
  // scope "booking": kalender & detail tetap publik, hanya membuat/mengelola jadwal yang dikunci.
  if (pathname === "/book" || pathname.startsWith("/manage/")) return true;
  if (pathname === "/api/preview" || pathname.startsWith("/api/manage/")) return true;
  if (pathname === "/api/bookings" && method !== "GET") return true;
  return false;
}

export function safeNextPath(next: unknown): string {
  if (typeof next !== "string" || !next.startsWith("/") || next.startsWith("//") || next.startsWith("/\\")) return "/";
  if (next === "/login" || next.startsWith("/login?") || next.startsWith("/api/auth/")) return "/";
  return next.slice(0, 500);
}