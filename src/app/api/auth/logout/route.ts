import { NextResponse } from "next/server";
import { SESSION_COOKIE } from "@/lib/auth/config";

export const dynamic = "force-dynamic";

export async function POST() {
  const res = new NextResponse(null, { status: 303, headers: { Location: "/login?out=1" } });
  res.cookies.set(SESSION_COOKIE, "", { httpOnly: true, sameSite: "lax", path: "/", maxAge: 0 });
  return res;
}