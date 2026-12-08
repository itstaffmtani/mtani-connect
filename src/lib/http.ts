import "server-only";
import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { BookingError } from "./booking-service";
import { firstZodMessage } from "./validation";
import { ZoomApiError } from "./zoom/gateway";

/** Ubah error apa pun menjadi respons JSON yang aman (tanpa membocorkan detail internal). */
export function errorResponse(e: unknown) {
  if (e instanceof ZodError) return NextResponse.json({ error: firstZodMessage(e) }, { status: 400 });
  if (e instanceof BookingError) return NextResponse.json({ error: e.message }, { status: e.status });
  if (e instanceof ZoomApiError) {
    console.error("[zoom]", e.status, e.zoomCode, e.message);
    return NextResponse.json({ error: "Zoom menolak permintaan. Coba lagi beberapa saat, atau hubungi admin." }, { status: 502 });
  }
  if (e instanceof SyntaxError) return NextResponse.json({ error: "Body bukan JSON yang valid" }, { status: 400 });
  console.error("[unhandled]", e);
  return NextResponse.json({ error: "Terjadi kesalahan di server." }, { status: 500 });
}
