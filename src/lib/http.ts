import "server-only";
import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { BookingError } from "./booking-service";
import { firstZodMessage } from "./validation";
import { zoomErrorMessage } from "./zoom/errors";
import { ZoomApiError } from "./zoom/gateway";

export { zoomErrorMessage };

/** Ubah error apa pun menjadi { status, message } yang aman ditampilkan (tanpa membocorkan secret). */
export function describeError(e: unknown): { status: number; message: string } {
  if (e instanceof ZodError) return { status: 400, message: firstZodMessage(e) };
  if (e instanceof BookingError) return { status: e.status, message: e.message };
  if (e instanceof ZoomApiError) {
    console.error("[zoom]", e.status, e.zoomCode ?? "", e.networkCode ?? "", e.message);
    return { status: 502, message: zoomErrorMessage(e) };
  }
  if (e instanceof SyntaxError) return { status: 400, message: "Body bukan JSON yang valid" };
  console.error("[unhandled]", e);
  return { status: 500, message: "Terjadi kesalahan di server. Detail ada di log terminal." };
}

export function errorResponse(e: unknown) {
  const { status, message } = describeError(e);
  return NextResponse.json({ error: message }, { status });
}