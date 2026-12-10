import { NextResponse, type NextRequest } from "next/server";
import { getRepo, getService } from "@/lib/container";
import { describeError, errorResponse } from "@/lib/http";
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

/**
 * POST /api/bookings
 *  - JSON  (dipakai form ketika JavaScript jalan)      → 201 { role, manageUrl }
 *  - form  (cadangan bila JavaScript gagal dimuat)      → 303 redirect ke halaman kelola / kembali ke form
 */
export async function POST(req: NextRequest) {
  const isForm = (req.headers.get("content-type") ?? "").includes("application/x-www-form-urlencoded");

  if (!isForm) {
    try {
      const input = NewBookingSchema.parse(await req.json());
      const { token, role } = await getService().create(input);
      return NextResponse.json({ role, manageUrl: `/manage/${token}` }, { status: 201 });
    } catch (e) {
      return errorResponse(e);
    }
  }

  const raw = Object.fromEntries((await req.formData()).entries());
  try {
    const { token } = await getService().create(NewBookingSchema.parse(raw));
    return seeOther(`/manage/${token}?baru=1`);
  } catch (e) {
    const qs = new URLSearchParams();
    if (typeof raw.date === "string") qs.set("date", raw.date);
    qs.set("error", describeError(e).message);
    return seeOther(`/book?${qs}`);
  }
}

/** Redirect relatif: browser memakai host yang sedang dibuka, bukan host bind server (0.0.0.0 / container). */
function seeOther(location: string) {
  return new Response(null, { status: 303, headers: { Location: location } });
}