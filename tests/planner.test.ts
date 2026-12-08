import { describe, expect, it } from "vitest";
import { overlaps, planNewBooking, recomputeSession } from "@/lib/planner";

const H = 3_600_000;
const opts = { bufferMs: 0, maxBreakoutRooms: 20 };

describe("overlaps", () => {
  it("bersentuhan tepat (10-11 & 11-12) bukan bentrok tanpa buffer", () => {
    expect(overlaps({ startAt: 10 * H, endAt: 11 * H }, { startAt: 11 * H, endAt: 12 * H })).toBe(false);
  });
  it("bersentuhan dianggap bentrok bila ada buffer", () => {
    expect(overlaps({ startAt: 10 * H, endAt: 11 * H }, { startAt: 11 * H, endAt: 12 * H }, 10 * 60_000)).toBe(true);
  });
});

describe("planNewBooking", () => {
  it("slot kosong → buat meeting baru (jadi host)", () => {
    expect(planNewBooking({ startAt: 9 * H, endAt: 10 * H }, [], opts)).toEqual({ kind: "create" });
  });

  it("jam sama persis (kasus MCP vs KAR x SBE) → join sebagai breakout", () => {
    const p = planNewBooking({ startAt: 9 * H, endAt: 10 * H }, [{ id: "mcp", startAt: 9 * H, endAt: 10 * H, breakoutCount: 0 }], opts);
    expect(p).toEqual({ kind: "join", sessionId: "mcp", window: { startAt: 9 * H, endAt: 10 * H } });
  });

  it("irisan sebagian → join dan jendela meeting diperluas", () => {
    const p = planNewBooking({ startAt: 10 * H, endAt: 12 * H }, [{ id: "s", startAt: 9 * H, endAt: 11 * H, breakoutCount: 0 }], opts);
    expect(p).toEqual({ kind: "join", sessionId: "s", window: { startAt: 9 * H, endAt: 12 * H } });
  });

  it("menjembatani dua meeting berbeda → ditolak", () => {
    const p = planNewBooking(
      { startAt: 10 * H, endAt: 14 * H },
      [
        { id: "a", startAt: 9 * H, endAt: 11 * H, breakoutCount: 0 },
        { id: "b", startAt: 13 * H, endAt: 15 * H, breakoutCount: 0 },
      ],
      opts,
    );
    expect(p.kind).toBe("reject");
  });

  it("batas breakout tercapai → ditolak", () => {
    const p = planNewBooking({ startAt: 9 * H, endAt: 10 * H }, [{ id: "s", startAt: 9 * H, endAt: 10 * H, breakoutCount: 2 }], {
      ...opts,
      maxBreakoutRooms: 2,
    });
    expect(p).toMatchObject({ kind: "reject", reason: "BREAKOUT_LIMIT" });
  });
});

describe("recomputeSession", () => {
  it("anggota pertama yang tersisa naik jadi host", () => {
    const r = recomputeSession([
      { id: "b", createdAt: 2, startAt: 10 * H, endAt: 11 * H },
      { id: "c", createdAt: 3, startAt: 9 * H, endAt: 12 * H },
    ]);
    expect(r).toMatchObject({ empty: false, host: { id: "b" }, window: { startAt: 9 * H, endAt: 12 * H } });
  });
  it("tidak ada anggota → kosong", () => {
    expect(recomputeSession([])).toEqual({ empty: true });
  });
});
