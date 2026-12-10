import { NextResponse, type NextRequest } from "next/server";
import { getAuthConfig, safeNextPath, SESSION_COOKIE } from "@/lib/auth/config";
import { verifyPassword } from "@/lib/auth/password";
import { loginLimiter } from "@/lib/auth/rate-limit";
import { createSessionToken } from "@/lib/auth/session";

export const dynamic = "force-dynamic";

function seeOther(location: string) {
  return new NextResponse(null, { status: 303, headers: { Location: location } });
}

function clientKey(req: NextRequest): string {
  return req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || req.headers.get("x-real-ip") || "local";
}

export async function POST(req: NextRequest) {
  const cfg = getAuthConfig();
  const form = await req.formData();
  const next = safeNextPath(form.get("next"));
  const back = (error: string, extra = "") => seeOther(`/login?error=${error}&next=${encodeURIComponent(next)}${extra}`);

  if (!cfg.enabled) return seeOther(next);
  if (cfg.error) return back("config");

  const key = clientKey(req);
  const locked = loginLimiter.lockedFor(key);
  if (locked !== null) return back("locked", `&wait=${locked}`);

  const password = String(form.get("password") ?? "");
  if (!(await verifyPassword(password, cfg.passwordHash))) {
    loginLimiter.recordFailure(key);
    const lockedNow = loginLimiter.lockedFor(key);
    if (lockedNow !== null) return back("locked", `&wait=${lockedNow}`);
    return back("invalid", `&left=${loginLimiter.remaining(key)}`);
  }

  loginLimiter.reset(key);
  const maxAge = Math.round(cfg.sessionDays * 86_400);
  const token = await createSessionToken(cfg.secret, Date.now() + maxAge * 1000);
  const https = req.nextUrl.protocol === "https:" || req.headers.get("x-forwarded-proto") === "https";

  const res = seeOther(next);
  res.cookies.set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: https,
    path: "/",
    maxAge,
  });
  return res;
}