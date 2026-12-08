import { NextResponse, type NextRequest } from "next/server";
import { getRepo, getService } from "@/lib/container";
import { errorResponse } from "@/lib/http";
import { NewBookingSchema } from "@/lib/validation";

export const dynamic = "force-dynamic";

/** GET /api/bookings?from=<epoch ms>&to=<epoch ms> — data publik untuk kalender / integrasi lain. */
export async function GET(req: NextRequest) {
  const from = Number(req.nextUrl.searchParams.get("from") ?? Date.now());
  const to = Number(req.nextUrl.searchParams.get("to") ?? from + 31 * 86_400_000);
  if (!Number.isFinite(from) || !Number.isFinite(to) || to <= from || to - from > 400 * 86_400_000) {
    return NextResponse.json({ error: "Parameter from/to tidak valid (maks 400 hari)" }, { status: 400 });
  }
  return NextResponse.json({ data: getRepo().listPublicBookings(from, to) });
}

/** POST /api/bookings — buat jadwal. Mengembalikan URL halaman kelola (berisi link & host key). */
export async function POST(req: NextRequest) {
  try {
    const input = NewBookingSchema.parse(await req.json());
    const { token, role } = await getService().create(input);
    return NextResponse.json({ role, manageUrl: `/manage/${token}` }, { status: 201 });
  } catch (e) {
    return errorResponse(e);
  }
}
