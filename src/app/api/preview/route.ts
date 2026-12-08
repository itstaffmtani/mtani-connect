import { NextResponse, type NextRequest } from "next/server";
import { getService } from "@/lib/container";
import { errorResponse } from "@/lib/http";
import { PreviewSchema } from "@/lib/validation";

export const dynamic = "force-dynamic";

/** POST /api/preview — cek apakah slot kosong / akan jadi breakout / ditolak, tanpa menyimpan apa pun. */
export async function POST(req: NextRequest) {
  try {
    const { date, startTime, endTime } = PreviewSchema.parse(await req.json());
    return NextResponse.json(getService().preview(date, startTime, endTime));
  } catch (e) {
    return errorResponse(e);
  }
}
