import "server-only";
import { BookingService } from "./booking-service";
import { getConfig } from "./config";
import { getDb } from "./db";
import { Repo } from "./repo";
import { LiveZoomGateway, MockZoomGateway, type ZoomGateway } from "./zoom/gateway";

/** Composition root: satu-satunya tempat implementasi nyata dirakit. */
const g = globalThis as unknown as { __zoomSchedulerService?: BookingService; __zoomSchedulerRepo?: Repo };

export function getRepo(): Repo {
  if (!g.__zoomSchedulerRepo) g.__zoomSchedulerRepo = new Repo(getDb());
  return g.__zoomSchedulerRepo;
}

export function getService(): BookingService {
  if (!g.__zoomSchedulerService) {
    const cfg = getConfig();
    const zoom: ZoomGateway = cfg.zoomMode === "live" ? new LiveZoomGateway(cfg.zoom) : new MockZoomGateway();
    g.__zoomSchedulerService = new BookingService(getRepo(), zoom, {
      timezone: cfg.timezone,
      slotBufferMinutes: cfg.slotBufferMinutes,
      maxBreakoutRooms: cfg.maxBreakoutRooms,
      hostKey: cfg.hostKey,
      bookingAccessCode: cfg.bookingAccessCode,
    });
  }
  return g.__zoomSchedulerService;
}
