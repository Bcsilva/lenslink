import fs from "node:fs";
import path from "node:path";
import Database from "better-sqlite3";
import { seed } from "./seed";

const globalForDb = globalThis as unknown as { lenslink?: Database.Database };

function dbPath() {
  return process.env.LENSLINK_DB || path.join(process.cwd(), "data", "lenslink.sqlite");
}

export function getDb() {
  if (!globalForDb.lenslink) {
    const file = dbPath();
    fs.mkdirSync(path.dirname(file), { recursive: true });
    const db = new Database(file);
    db.pragma("journal_mode = WAL");
    db.pragma("foreign_keys = ON");
    db.pragma("busy_timeout = 3000");
    applySchema(db);
    seed(db);
    globalForDb.lenslink = db;
  }
  return globalForDb.lenslink;
}

export function applySchema(db: Database.Database) {
  migrate(db);
}

function migrate(db: Database.Database) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      email TEXT NOT NULL COLLATE NOCASE,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL CHECK (role IN ('client', 'photographer')),
      name TEXT NOT NULL,
      phone TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS sessions (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      expires_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS photographer_profiles (
      user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
      bio TEXT NOT NULL DEFAULT '',
      city TEXT NOT NULL DEFAULT '',
      hourly_rate_cents INTEGER NOT NULL CHECK (hourly_rate_cents > 0),
      session_lengths TEXT NOT NULL,
      calendar_token TEXT NOT NULL UNIQUE
    );

    CREATE TABLE IF NOT EXISTS availability_rules (
      id TEXT PRIMARY KEY,
      photographer_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      day_of_week INTEGER NOT NULL CHECK (day_of_week BETWEEN 0 AND 6),
      start_time TEXT NOT NULL,
      end_time TEXT NOT NULL,
      UNIQUE (photographer_id, day_of_week)
    );

    CREATE TABLE IF NOT EXISTS blocked_dates (
      id TEXT PRIMARY KEY,
      photographer_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      date TEXT NOT NULL,
      UNIQUE (photographer_id, date)
    );

    CREATE TABLE IF NOT EXISTS bookings (
      id TEXT PRIMARY KEY,
      client_id TEXT NOT NULL REFERENCES users(id),
      photographer_id TEXT NOT NULL REFERENCES users(id),
      date TEXT NOT NULL,
      start_time TEXT NOT NULL,
      end_time TEXT NOT NULL,
      starts_at TEXT NOT NULL,
      ends_at TEXT NOT NULL,
      duration_minutes INTEGER NOT NULL,
      location TEXT NOT NULL,
      note TEXT NOT NULL,
      client_name TEXT NOT NULL,
      client_phone TEXT NOT NULL,
      client_email TEXT NOT NULL,
      status TEXT NOT NULL CHECK (status IN ('requested', 'upcoming', 'completed', 'cancelled')),
      deposit_cents INTEGER NOT NULL,
      total_cents INTEGER NOT NULL,
      deposit_status TEXT NOT NULL CHECK (deposit_status IN ('paid', 'refunded', 'kept')),
      cancel_reason TEXT,
      card_last4 TEXT NOT NULL,
      email_reminder_sent_at TEXT,
      sms_reminder_sent_at TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS reviews (
      id TEXT PRIMARY KEY,
      booking_id TEXT NOT NULL UNIQUE REFERENCES bookings(id),
      photographer_id TEXT NOT NULL REFERENCES users(id),
      client_id TEXT NOT NULL REFERENCES users(id),
      client_name TEXT NOT NULL,
      rating INTEGER NOT NULL CHECK (rating BETWEEN 1 AND 5),
      body TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS outbox (
      id TEXT PRIMARY KEY,
      recipient_user_id TEXT NOT NULL REFERENCES users(id),
      channel TEXT NOT NULL CHECK (channel IN ('email', 'sms')),
      subject TEXT NOT NULL DEFAULT '',
      body TEXT NOT NULL,
      booking_id TEXT,
      created_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_users_email ON users (email);
    CREATE INDEX IF NOT EXISTS idx_bookings_photographer ON bookings (photographer_id, starts_at);
    CREATE INDEX IF NOT EXISTS idx_bookings_client ON bookings (client_id, starts_at);
    CREATE INDEX IF NOT EXISTS idx_outbox_user ON outbox (recipient_user_id, created_at);
    CREATE INDEX IF NOT EXISTS idx_sessions_user ON sessions (user_id);
  `);
  allowDuplicateEmails(db);
}

function allowDuplicateEmails(db: Database.Database) {
  const row = db.prepare("SELECT sql FROM sqlite_master WHERE type = 'table' AND name = 'users'").get() as { sql: string } | undefined;
  if (!row?.sql || !/\bUNIQUE\b/i.test(row.sql)) return;
  db.pragma("foreign_keys = OFF");
  db.exec(`
    CREATE TABLE users_email_open (
      id TEXT PRIMARY KEY,
      email TEXT NOT NULL COLLATE NOCASE,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL CHECK (role IN ('client', 'photographer')),
      name TEXT NOT NULL,
      phone TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL
    );
    INSERT INTO users_email_open (id, email, password_hash, role, name, phone, created_at)
      SELECT id, email, password_hash, role, name, phone, created_at FROM users;
    DROP TABLE users;
    ALTER TABLE users_email_open RENAME TO users;
    CREATE INDEX IF NOT EXISTS idx_users_email ON users (email);
  `);
  db.pragma("foreign_keys = ON");
}
