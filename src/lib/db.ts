import Database from "better-sqlite3";
import fs from "node:fs";
import path from "node:path";
import { getConfig } from "./config";

/**
 * Skema sengaja sederhana & portable (bisa dipindah ke Postgres/MySQL tanpa ubah logika):
 *  - sessions  = 1 baris = 1 Zoom meeting nyata (1 lisensi hanya bisa host 1 meeting bersamaan)
 *  - bookings  = 1 baris = 1 jadwal dari 1 pemesan; menempel ke session sebagai host atau breakout
 * Semua waktu = epoch ms UTC.
 */
const MIGRATIONS: string[] = [
  `CREATE TABLE IF NOT EXISTS sessions (
     id              TEXT PRIMARY KEY,
     zoom_meeting_id TEXT NOT NULL,
     join_url        TEXT NOT NULL,
     passcode        TEXT,
     start_at        INTEGER NOT NULL,
     end_at          INTEGER NOT NULL,
     status          TEXT NOT NULL CHECK (status IN ('active','cancelled')),
     created_at      INTEGER NOT NULL,
     updated_at      INTEGER NOT NULL,
     CHECK (end_at > start_at)
   );
   CREATE INDEX IF NOT EXISTS idx_sessions_window ON sessions(status, start_at, end_at);

   CREATE TABLE IF NOT EXISTS bookings (
     id                 TEXT PRIMARY KEY,
     session_id         TEXT NOT NULL REFERENCES sessions(id),
     title              TEXT NOT NULL,
     organizer_name     TEXT NOT NULL,
     contact            TEXT NOT NULL,
     participant_emails TEXT NOT NULL DEFAULT '[]',
     start_at           INTEGER NOT NULL,
     end_at             INTEGER NOT NULL,
     role               TEXT NOT NULL CHECK (role IN ('host','breakout')),
     status             TEXT NOT NULL CHECK (status IN ('active','cancelled')),
     manage_token_hash  TEXT NOT NULL UNIQUE,
     created_at         INTEGER NOT NULL,
     cancelled_at       INTEGER,
     CHECK (end_at > start_at)
   );
   CREATE INDEX IF NOT EXISTS idx_bookings_session ON bookings(session_id, status);
   CREATE INDEX IF NOT EXISTS idx_bookings_window ON bookings(status, start_at, end_at);`,
];

function migrate(db: Database.Database) {
  const current = db.pragma("user_version", { simple: true }) as number;
  for (let v = current; v < MIGRATIONS.length; v++) {
    db.transaction(() => {
      db.exec(MIGRATIONS[v]);
      db.pragma(`user_version = ${v + 1}`);
    })();
  }
}

export function openDatabase(file: string): Database.Database {
  if (file !== ":memory:") fs.mkdirSync(path.dirname(path.resolve(file)), { recursive: true });
  const db = new Database(file);
  db.pragma("journal_mode = WAL");
  db.pragma("foreign_keys = ON");
  db.pragma("busy_timeout = 5000");
  migrate(db);
  return db;
}

// Singleton yang tahan hot-reload Next.js dev.
const g = globalThis as unknown as { __zoomSchedulerDb?: Database.Database };

export function getDb(): Database.Database {
  if (!g.__zoomSchedulerDb) g.__zoomSchedulerDb = openDatabase(getConfig().databasePath);
  return g.__zoomSchedulerDb;
}
