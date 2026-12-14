import { NextResponse, type NextRequest } from "next/server";
import { getAuthConfig, needsAuth, SESSION_COOKIE } from "@/lib/auth/config";
import { verifySessionToken } from "@/lib/auth/session";

export async function proxy(req: NextRequest) {
  const cfg = getAuthConfig();
  if (!cfg.enabled) return NextResponse.next();

  const { pathname, search } = req.nextUrl;
  if (!needsAuth(pathname, req.method, cfg.scope)) return NextResponse.next();

  const ok = !cfg.error && (await verifySessionToken(req.cookies.get(SESSION_COOKIE)?.value, cfg.secret));
  if (ok) return NextResponse.next();

  if (pathname.startsWith("/api/")) {
    return NextResponse.json({ error: "Sesi berakhir atau belum login. Muat ulang halaman lalu login." }, { status: 401 });
  }
  
  const host = req.headers.get("x-forwarded-host") ?? req.headers.get("host") ?? req.nextUrl.host;
  const proto = req.headers.get("x-forwarded-proto") ?? req.nextUrl.protocol.replace(":", "");
  const login = new URL(`${proto}://${host}/login`);
  login.searchParams.set("next", pathname + search);
  return NextResponse.redirect(login, 307);
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|icon|apple-icon|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico|txt|xml|webmanifest)$).*)"],
};