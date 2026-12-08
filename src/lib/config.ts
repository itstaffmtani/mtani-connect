import { z } from "zod";

const intFromEnv = (def: number, min: number, max: number) =>
  z
    .string()
    .optional()
    .transform((v) => (v === undefined || v.trim() === "" ? def : Number(v)))
    .pipe(z.number().int().min(min).max(max));

const EnvSchema = z.object({
  ZOOM_MODE: z.enum(["mock", "live", ""]).optional(),
  ZOOM_ACCOUNT_ID: z.string().optional(),
  ZOOM_CLIENT_ID: z.string().optional(),
  ZOOM_CLIENT_SECRET: z.string().optional(),
  ZOOM_USER_ID: z.string().optional(),
  ZOOM_HOST_KEY: z.string().optional(),
  APP_TIMEZONE: z.string().optional(),
  DATABASE_PATH: z.string().optional(),
  BOOKING_ACCESS_CODE: z.string().optional(),
  SLOT_BUFFER_MINUTES: intFromEnv(0, 0, 240),
  MAX_BREAKOUT_ROOMS: intFromEnv(20, 1, 100),
});

export interface AppConfig {
  zoomMode: "mock" | "live";
  zoom: { accountId: string; clientId: string; clientSecret: string; userId: string };
  hostKey: string | null;
  timezone: string;
  databasePath: string;
  bookingAccessCode: string | null;
  slotBufferMinutes: number;
  maxBreakoutRooms: number;
}

let cached: AppConfig | null = null;

export function getConfig(): AppConfig {
  if (cached) return cached;
  const env = EnvSchema.parse(process.env);

  const hasCreds = Boolean(env.ZOOM_ACCOUNT_ID && env.ZOOM_CLIENT_ID && env.ZOOM_CLIENT_SECRET);
  const zoomMode = env.ZOOM_MODE === "live" || env.ZOOM_MODE === "mock" ? env.ZOOM_MODE : hasCreds ? "live" : "mock";
  if (zoomMode === "live" && !hasCreds) {
    throw new Error("ZOOM_MODE=live tetapi ZOOM_ACCOUNT_ID / ZOOM_CLIENT_ID / ZOOM_CLIENT_SECRET belum diisi.");
  }

  const timezone = env.APP_TIMEZONE?.trim() || "Asia/Jakarta";
  // Validasi timezone sejak awal supaya error muncul saat boot, bukan saat render.
  new Intl.DateTimeFormat("en-US", { timeZone: timezone });

  const hostKey = env.ZOOM_HOST_KEY?.trim() || (zoomMode === "mock" ? "123456" : "");

  cached = {
    zoomMode,
    zoom: {
      accountId: env.ZOOM_ACCOUNT_ID ?? "",
      clientId: env.ZOOM_CLIENT_ID ?? "",
      clientSecret: env.ZOOM_CLIENT_SECRET ?? "",
      userId: env.ZOOM_USER_ID?.trim() || "me",
    },
    hostKey: hostKey || null,
    timezone,
    databasePath: env.DATABASE_PATH?.trim() || "./data/scheduler.db",
    bookingAccessCode: env.BOOKING_ACCESS_CODE?.trim() || null,
    slotBufferMinutes: env.SLOT_BUFFER_MINUTES,
    maxBreakoutRooms: env.MAX_BREAKOUT_ROOMS,
  };
  return cached;
}

/** Hanya untuk test. */
export function resetConfigForTests() {
  cached = null;
}
