import { NextResponse, type NextRequest } from "next/server";
import { getService } from "@/lib/container";
import { errorResponse } from "@/lib/http";

export const dynamic = "force-dynamic";

/** DELETE /api/manage/:token — batalkan jadwal milik pemegang token. */
export async function DELETE(_req: NextRequest, { params }: { params: Promise<{ token: string }> }) {
  try {
    const { token } = await params;
    await getService().cancel(token);
    return NextResponse.json({ ok: true });
  } catch (e) {
    return errorResponse(e);
  }
}
