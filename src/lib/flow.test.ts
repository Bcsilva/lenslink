import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { after, test } from "node:test";
import { DEMO_CLIENT, DEMO_MAYA, DEMO_PASSWORD } from "./demo";

const dir = mkdtempSync(path.join(tmpdir(), "lenslink-"));
process.env.LENSLINK_DB = path.join(dir, "test.sqlite");
delete process.env.SMTP_HOST;

const NOW = new Date("2026-12-15T12:00:00.000Z");
const ORIGIN = "http://localhost:3000";
const CARD = {
  phone: DEMO_CLIENT.phone,
  cardNumber: "4242 4242 4242 4242",
  cardExp: "12/30",
  cardCvc: "123",
  cardName: DEMO_CLIENT.name,
};

after(() => {
  rmSync(dir, { recursive: true, force: true });
});

test("an existing database keeps users and accepts a repeated email", async () => {
  const Database = (await import("better-sqlite3")).default;
  const { applySchema } = await import("./db");
  const db = new Database(":memory:");
  db.exec(`
    CREATE TABLE users (
      id TEXT PRIMARY KEY,
      email TEXT NOT NULL UNIQUE COLLATE NOCASE,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL CHECK (role IN ('client', 'photographer')),
      name TEXT NOT NULL,
      phone TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL
    );
    CREATE TABLE sessions (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      expires_at TEXT NOT NULL
    );
  `);
  db.prepare(
    "INSERT INTO users (id, email, password_hash, role, name, phone, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)",
  ).run("usr_old", "old@example.com", "hash", "client", "Old", "", "2026-01-01T00:00:00.000Z");
  db.prepare("INSERT INTO sessions (id, user_id, expires_at) VALUES (?, ?, ?)").run("ses_old", "usr_old", "2026-12-31T00:00:00.000Z");
  applySchema(db);
  db.prepare(
    "INSERT INTO users (id, email, password_hash, role, name, phone, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)",
  ).run("usr_new", "old@example.com", "hash", "photographer", "New", "", "2026-01-02T00:00:00.000Z");
  const count = db.prepare("SELECT COUNT(*) AS n FROM users WHERE email = ?").get("old@example.com") as { n: number };
  const session = db.prepare("SELECT user_id AS userId FROM sessions WHERE id = ?").get("ses_old") as { userId: string };
  const sql = db.prepare("SELECT sql FROM sqlite_master WHERE type = 'table' AND name = 'users'").get() as { sql: string };
  assert.equal(count.n, 2);
  assert.equal(session.userId, "usr_old");
  assert.equal(/\bUNIQUE\b/i.test(sql.sql), false);
  db.close();
});

test("demo booking flow: request, accept, refund, remind, decline, review", async () => {
  const availability = await import("./availability");
  const auth = await import("./auth-core");
  const bookings = await import("./bookings");
  const calendar = await import("./calendar");
  const notify = await import("./notify");
  const photographers = await import("./photographers");
  const reminders = await import("./reminders");

  const clientLogin = auth.loginUser(DEMO_CLIENT.email, DEMO_PASSWORD);
  const mayaLogin = auth.loginUser(DEMO_MAYA.email, DEMO_PASSWORD);
  assert.equal(clientLogin.ok, true);
  assert.equal(mayaLogin.ok, true);
  if (!clientLogin.ok || !mayaLogin.ok) return;

  const slots = availability.listSlots(DEMO_MAYA.id, NOW);
  assert.equal(slots.some((slot) => slot.date === "2026-12-21"), false);
  assert.ok(slots.some((slot) => slot.date === "2026-12-22" && slot.time === "10:00" && slot.duration === 120));
  assert.ok(slots.some((slot) => slot.date === "2026-12-15" && slot.time === "11:00" && slot.duration === 60));

  const book = (date: string, time: string, duration: number) =>
    bookings.createBooking(
      {
        clientId: clientLogin.user.id,
        photographerId: DEMO_MAYA.id,
        date,
        time,
        duration,
        location: "Parque Ibirapuera, portão 10, São Paulo",
        note: "Family portraits, 4 people",
        ...CARD,
      },
      { origin: ORIGIN, now: NOW },
    );

  const far = book("2026-12-22", "10:00", 120);
  assert.equal(far.ok, true);
  if (!far.ok || !far.id) return;
  assert.equal(book("2026-12-22", "10:00", 120).ok, false);
  const farRow = bookings.getBooking(far.id);
  assert.equal(farRow?.status, "requested");
  assert.equal(farRow?.depositStatus, "paid");
  assert.equal(farRow?.depositCents, 9000);
  assert.equal(farRow?.totalCents, 30000);
  assert.equal(farRow?.cardLast4, "4242");
  assert.equal(farRow?.clientPhone, DEMO_CLIENT.phone);
  assert.match(farRow?.location ?? "", /Ibirapuera/);
  assert.ok(far.pending.some((mail) => mail.to === DEMO_MAYA.email && /Alex Rivera/.test(mail.text) && /98888-0198/.test(mail.text)));

  const declineMe = book("2026-12-22", "13:00", 60);
  const nearRefundKept = book("2026-12-15", "11:00", 60);
  const nearComplete = book("2026-12-15", "12:00", 60);
  const nearPhotographerCancel = book("2026-12-15", "14:00", 60);
  assert.equal(declineMe.ok && nearRefundKept.ok && nearComplete.ok && nearPhotographerCancel.ok, true);
  if (!declineMe.ok || !declineMe.id || !nearRefundKept.ok || !nearRefundKept.id || !nearComplete.id || !nearPhotographerCancel.ok || !nearPhotographerCancel.id) {
    return;
  }

  const reminded = await reminders.sendDueReminders(NOW);
  assert.equal(reminded, 3);
  assert.equal(await reminders.sendDueReminders(NOW), 0);
  const sms = notify.listOutbox(DEMO_CLIENT.id).filter((item) => item.channel === "sms");
  assert.ok(sms.length >= 1);
  assert.match(sms[0]?.body ?? "", /reminder/i);

  const accepted = bookings.acceptBooking(mayaLogin.user.id, far.id, { origin: ORIGIN });
  assert.equal(accepted.ok, true);
  assert.equal(bookings.getBooking(far.id)?.status, "upcoming");
  const profile = photographers.getPhotographer(DEMO_MAYA.id);
  assert.ok(profile);
  const feed = calendar.renderFeed(profile?.calendarToken ?? "");
  assert.match(feed ?? "", new RegExp(far.id));
  assert.equal(bookings.acceptBooking(clientLogin.user.id, far.id, { origin: ORIGIN }).ok, false);

  const clientCancel = bookings.cancelBooking(clientLogin.user.id, far.id, { origin: ORIGIN, now: NOW });
  assert.equal(clientCancel.ok, true);
  assert.equal(bookings.getBooking(far.id)?.status, "cancelled");
  assert.equal(bookings.getBooking(far.id)?.depositStatus, "refunded");
  assert.equal(calendar.renderFeed(profile?.calendarToken ?? "")?.includes(far.id), false);

  const declined = bookings.declineBooking(mayaLogin.user.id, declineMe.id, { origin: ORIGIN });
  assert.equal(declined.ok, true);
  assert.equal(bookings.getBooking(declineMe.id)?.cancelReason, "photographer_declined");
  assert.equal(bookings.getBooking(declineMe.id)?.depositStatus, "refunded");
  assert.equal(bookings.getBooking(declineMe.id)?.status, "cancelled");

  const kept = bookings.cancelBooking(clientLogin.user.id, nearRefundKept.id, { origin: ORIGIN, now: NOW });
  assert.equal(kept.ok, true);
  assert.equal(bookings.getBooking(nearRefundKept.id)?.depositStatus, "kept");

  assert.equal(bookings.acceptBooking(mayaLogin.user.id, nearPhotographerCancel.id, { origin: ORIGIN }).ok, true);
  const photographerCancel = bookings.cancelBooking(mayaLogin.user.id, nearPhotographerCancel.id, { origin: ORIGIN, now: NOW });
  assert.equal(photographerCancel.ok, true);
  assert.equal(bookings.getBooking(nearPhotographerCancel.id)?.depositStatus, "refunded");
  assert.equal(bookings.getBooking(nearPhotographerCancel.id)?.cancelReason, "photographer");

  assert.equal(bookings.completeBooking(mayaLogin.user.id, nearComplete.id, { origin: ORIGIN, now: NOW }).ok, false);
  assert.equal(bookings.acceptBooking(mayaLogin.user.id, nearComplete.id, { origin: ORIGIN }).ok, true);
  const later = new Date("2026-12-15T16:00:00.000Z");
  assert.equal(bookings.completeBooking(mayaLogin.user.id, nearComplete.id, { origin: ORIGIN, now: later }).ok, true);
  const review = bookings.addReview(clientLogin.user.id, nearComplete.id, 5, "Warm, calm, and on time.", { origin: ORIGIN });
  assert.equal(review.ok, true);
  assert.equal(bookings.addReview(clientLogin.user.id, nearComplete.id, 4, "Second try.", { origin: ORIGIN }).ok, false);
  assert.equal(photographers.getPhotographer(DEMO_MAYA.id)?.reviewCount, 2);

  const blocked = availability.blockDate(DEMO_MAYA.id, "2026-12-23");
  assert.equal(blocked.ok, true);
  assert.equal(availability.listSlots(DEMO_MAYA.id, NOW).some((slot) => slot.date === "2026-12-23"), false);

  const created = auth.signup({
    role: "client",
    name: "Nia Costa",
    email: "nia@example.com",
    password: "another-demo",
    phone: "",
    city: "",
    bio: "",
    hourlyRate: "",
  });
  assert.equal(created.ok, true);
  const photographer = auth.signup({
    role: "photographer",
    name: "Sam Ortiz",
    email: "sam@example.com",
    password: "another-demo",
    phone: "",
    city: "São Paulo",
    bio: "Quiet indoor portraits for small families and a few brand jobs.",
    hourlyRate: "120",
  });
  assert.equal(photographer.ok, true);
  if (photographer.ok) {
    assert.equal(
      availability.setWeeklyAvailability(photographer.userId, [{ dayOfWeek: 1, startTime: "09:00", endTime: "12:00" }]).ok,
      true,
    );
  }

  const sameEmailPhotographer = auth.signup({
    role: "photographer",
    name: "Nia Studio",
    email: "nia@example.com",
    password: "studio-demo",
    phone: "",
    city: "São Paulo",
    bio: "The same address, used this time for a photographer account.",
    hourlyRate: "90",
  });
  assert.equal(sameEmailPhotographer.ok, true);
  const clientAgain = auth.loginUser("nia@example.com", "another-demo");
  assert.equal(clientAgain.ok && clientAgain.user.role, "client");
  assert.equal(clientAgain.ok && clientAgain.user.name, "Nia Costa");
  const studio = auth.loginUser("nia@example.com", "studio-demo");
  assert.equal(studio.ok && studio.user.role, "photographer");
  const shared = auth.signup({
    role: "client",
    name: "Nia Shared",
    email: "nia@example.com",
    password: "another-demo",
    phone: "",
    city: "",
    bio: "",
    hourlyRate: "",
  });
  assert.equal(shared.ok, true);
  const ambiguous = auth.loginUser("nia@example.com", "another-demo");
  assert.equal(ambiguous.ok, false);
  if (!ambiguous.ok) {
    assert.equal(ambiguous.accounts?.length, 2);
    const picked = auth.loginUser("nia@example.com", "another-demo", ambiguous.accounts?.[1]?.id);
    assert.equal(picked.ok && picked.user.name, ambiguous.accounts?.[1]?.name);
  }
});
