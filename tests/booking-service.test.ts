import { beforeEach, describe, expect, it } from "vitest";
import { BookingService } from "@/lib/booking-service";
import { openDatabase } from "@/lib/db";
import { Repo } from "@/lib/repo";
import { MockZoomGateway } from "@/lib/zoom/gateway";
import { localToEpoch } from "@/lib/time";

const TZ = "Asia/Jakarta";
const NOW = localToEpoch("2026-12-01", "08:00", TZ);

function setup(over: Partial<ConstructorParameters<typeof BookingService>[2]> = {}) {
  const repo = new Repo(openDatabase(":memory:"));
  const zoom = new MockZoomGateway();
  const svc = new BookingService(
    repo,
    zoom,
    { timezone: TZ, slotBufferMinutes: 0, maxBreakoutRooms: 20, hostKey: "654321", bookingAccessCode: null, ...over },
    undefined,
    () => NOW,
  );
  return { repo, zoom, svc };
}

const base = { participantEmails: [] as string[], accessCode: undefined };
const mcp = { ...base, title: "MCP: laporan akhir tahun", organizerName: "Andi", contact: "0812-1111", date: "2026-12-10", startTime: "09:00", endTime: "11:00" };
const kar = { ...base, title: "KAR x SBE: sales", organizerName: "Budi", contact: "0812-2222", date: "2026-12-10", startTime: "09:00", endTime: "10:00", participantEmails: ["sales@kar.co"] };

describe("BookingService", () => {
  let ctx: ReturnType<typeof setup>;
  beforeEach(() => {
    ctx = setup();
  });

  it("jadwal pertama jadi host + dapat host key", async () => {
    const r = await ctx.svc.create(mcp);
    expect(r.role).toBe("host");
    const v = ctx.svc.getByToken(r.token)!;
    expect(v.hostKey).toBe("654321");
    expect(v.session.joinUrl).toMatch(/^https:\/\/zoom\.us\/j\//);
    expect(ctx.zoom.meetings.size).toBe(1);
  });

  it("jadwal kedua di jam sama → breakout di meeting yang SAMA, tanpa host key", async () => {
    const a = await ctx.svc.create(mcp);
    const b = await ctx.svc.create(kar);
    expect(b.role).toBe("breakout");
    const va = ctx.svc.getByToken(a.token)!;
    const vb = ctx.svc.getByToken(b.token)!;
    expect(vb.session.id).toBe(va.session.id);
    expect(vb.hostKey).toBeNull();
    expect(vb.roomName).toBe("KAR x SBE: sales");
    expect(ctx.zoom.meetings.size).toBe(1);

    const payload = [...ctx.zoom.meetings.values()][0];
    expect(payload.topic).toBe("MCP: laporan akhir tahun (+1 breakout)");
    expect(payload.settings.breakout_room).toEqual({
      enable: true,
      rooms: [{ name: "KAR x SBE: sales", participants: ["sales@kar.co"] }],
    });
  });

  it("submit bersamaan tetap menghasilkan 1 meeting (lock bekerja)", async () => {
    const results = await Promise.all([ctx.svc.create(mcp), ctx.svc.create(kar), ctx.svc.create({ ...kar, title: "Tim C" })]);
    expect(results.map((r) => r.role).sort()).toEqual(["breakout", "breakout", "host"]);
    expect(ctx.zoom.meetings.size).toBe(1);
  });

  it("jendela meeting meluas mengikuti breakout yang lebih panjang", async () => {
    await ctx.svc.create(mcp);
    const b = await ctx.svc.create({ ...kar, startTime: "10:30", endTime: "12:30" });
    const v = ctx.svc.getByToken(b.token)!;
    expect(v.session.endAt).toBe(localToEpoch("2026-12-10", "12:30", TZ));
    expect([...ctx.zoom.meetings.values()][0].duration).toBe(210);
  });

  it("host batal → breakout pertama naik jadi host dan mendapat host key", async () => {
    const a = await ctx.svc.create(mcp);
    const b = await ctx.svc.create(kar);
    await ctx.svc.cancel(a.token);
    const vb = ctx.svc.getByToken(b.token)!;
    expect(vb.role).toBe("host");
    expect(vb.hostKey).toBe("654321");
    const payload = [...ctx.zoom.meetings.values()][0];
    expect(payload.topic).toBe("KAR x SBE: sales");
    expect(payload.settings.breakout_room.enable).toBe(false);
  });

  it("semua batal → meeting Zoom dihapus", async () => {
    const a = await ctx.svc.create(mcp);
    await ctx.svc.cancel(a.token);
    expect(ctx.zoom.meetings.size).toBe(0);
    expect(ctx.repo.listPublicBookings(0, Number.MAX_SAFE_INTEGER)).toHaveLength(0);
  });

  it("Zoom gagal → tidak ada data yatim di database", async () => {
    ctx.zoom.failNext = new Error("Zoom down");
    await expect(ctx.svc.create(mcp)).rejects.toThrow("Zoom down");
    expect(ctx.repo.listPublicBookings(0, Number.MAX_SAFE_INTEGER)).toHaveLength(0);
  });

  it("jam tidak bentrok → meeting terpisah", async () => {
    await ctx.svc.create(mcp);
    const r = await ctx.svc.create({ ...kar, startTime: "13:00", endTime: "14:00" });
    expect(r.role).toBe("host");
    expect(ctx.zoom.meetings.size).toBe(2);
  });

  it("menolak jadwal yang menjembatani dua meeting", async () => {
    await ctx.svc.create(mcp); // 09-11
    await ctx.svc.create({ ...kar, startTime: "13:00", endTime: "14:00" });
    await expect(ctx.svc.create({ ...kar, startTime: "10:00", endTime: "13:30" })).rejects.toThrow(/dua meeting/);
  });

  it("preview memberi tahu calon pemesan akan jadi breakout", async () => {
    await ctx.svc.create(mcp);
    expect(ctx.svc.preview("2026-12-10", "09:30", "10:00")).toMatchObject({ status: "breakout", hostTitle: mcp.title });
    expect(ctx.svc.preview("2026-12-10", "15:00", "16:00")).toEqual({ status: "free" });
  });

  it("kode akses diwajibkan bila dikonfigurasi", async () => {
    const c = setup({ bookingAccessCode: "rahasia" });
    await expect(c.svc.create(mcp)).rejects.toThrow("Kode akses salah");
    await expect(c.svc.create({ ...mcp, accessCode: "rahasia" })).resolves.toMatchObject({ role: "host" });
  });

  it("menolak waktu yang sudah lewat", async () => {
    await expect(ctx.svc.create({ ...mcp, date: "2026-11-30" })).rejects.toThrow("sudah lewat");
  });
});
