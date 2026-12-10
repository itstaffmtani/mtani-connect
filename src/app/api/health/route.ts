import { NextResponse } from "next/server";
import { getConfig } from "@/lib/config";
import { getDb } from "@/lib/db";
import { zoomErrorMessage } from "@/lib/http";
import { LiveZoomGateway, ZoomApiError } from "@/lib/zoom/gateway";

export const dynamic = "force-dynamic";

/**
 * GET /api/health — diagnosa cepat: buka di browser setelah mengisi .env.
 * Tidak menampilkan secret apa pun, hanya status & pesan perbaikan.
 */
export async function GET() {
  const report: Record<string, unknown> = {};
  try {
    const cfg = getConfig();
    report.zoomMode = cfg.zoomMode;
    report.timezone = cfg.timezone;
    report.hostKeyConfigured = Boolean(cfg.hostKey);
    report.credentials = {
      ZOOM_ACCOUNT_ID: cfg.zoom.accountId ? "terisi" : "KOSONG",
      ZOOM_CLIENT_ID: cfg.zoom.clientId ? "terisi" : "KOSONG",
      ZOOM_CLIENT_SECRET: cfg.zoom.clientSecret ? "terisi" : "KOSONG",
      ZOOM_USER_ID: cfg.zoom.userId,
    };
  } catch (e) {
    return NextResponse.json({ ok: false, config: (e as Error).message }, { status: 500 });
  }

  try {
    getDb().prepare("SELECT 1").get();
    report.database = "ok";
  } catch (e) {
    report.database = (e as Error).message;
  }

  const cfg = getConfig();
  if (cfg.zoomMode === "live") {
    try {
      await new LiveZoomGateway(cfg.zoom).checkConnection();
      report.zoom = "ok — kredensial valid & Zoom bisa dijangkau";
    } catch (e) {
      report.zoom = e instanceof ZoomApiError ? zoomErrorMessage(e) : (e as Error).message;
    }
  } else {
    report.zoom = "mode demo (mock) — Zoom tidak dipanggil. Isi 3 kredensial & restart server untuk mode live.";
  }

  const ok = report.database === "ok" && (cfg.zoomMode === "mock" || String(report.zoom).startsWith("ok"));
  return NextResponse.json({ ok, ...report }, { status: ok ? 200 : 503 });
}