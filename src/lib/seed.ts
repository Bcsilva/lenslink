import bcrypt from "bcryptjs";
import type Database from "better-sqlite3";
import { DEMO_CLIENT, DEMO_LEO, DEMO_MAYA, DEMO_PASSWORD } from "./demo";
import { newId, newToken } from "./ids";
import { depositCents, sessionTotalCents } from "./rules";
import { addDays, addMinutes, zonedNowParts } from "./time";

export function seed(db: Database.Database) {
  const existing = db.prepare("SELECT COUNT(*) AS n FROM users").get() as { n: number };
  if (existing.n > 0) return;

  const now = new Date().toISOString();
  const hash = bcrypt.hashSync(DEMO_PASSWORD, 10);
  const insertUser = db.prepare(
    `INSERT INTO users (id, email, password_hash, role, name, phone, created_at)
     VALUES (@id, @email, @hash, @role, @name, @phone, @created)`,
  );
  const insertProfile = db.prepare(
    `INSERT INTO photographer_profiles
      (user_id, bio, city, hourly_rate_cents, session_lengths, calendar_token)
     VALUES (@id, @bio, @city, @rate, @lengths, @token)`,
  );
  const insertRule = db.prepare(
    `INSERT INTO availability_rules (id, photographer_id, day_of_week, start_time, end_time)
     VALUES (?, ?, ?, ?, ?)`,
  );

  const run = db.transaction(() => {
    insertUser.run({
      id: DEMO_CLIENT.id,
      email: DEMO_CLIENT.email,
      hash,
      role: "client",
      name: DEMO_CLIENT.name,
      phone: DEMO_CLIENT.phone,
      created: now,
    });
    insertUser.run({
      id: DEMO_MAYA.id,
      email: DEMO_MAYA.email,
      hash,
      role: "photographer",
      name: DEMO_MAYA.name,
      phone: DEMO_MAYA.phone,
      created: now,
    });
    insertUser.run({
      id: DEMO_LEO.id,
      email: DEMO_LEO.email,
      hash,
      role: "photographer",
      name: DEMO_LEO.name,
      phone: DEMO_LEO.phone,
      created: now,
    });

    insertProfile.run({
      id: DEMO_MAYA.id,
      bio: DEMO_MAYA.bio,
      city: DEMO_MAYA.city,
      rate: DEMO_MAYA.hourlyRateCents,
      lengths: JSON.stringify(DEMO_MAYA.sessionLengths),
      token: newToken(),
    });
    insertProfile.run({
      id: DEMO_LEO.id,
      bio: DEMO_LEO.bio,
      city: DEMO_LEO.city,
      rate: DEMO_LEO.hourlyRateCents,
      lengths: JSON.stringify(DEMO_LEO.sessionLengths),
      token: newToken(),
    });

    for (const day of [2, 3, 4, 5, 6]) {
      insertRule.run(newId("avl"), DEMO_MAYA.id, day, "10:00", "18:00");
    }
    for (const day of [0, 3, 4, 5, 6]) {
      insertRule.run(newId("avl"), DEMO_LEO.id, day, "09:00", "17:00");
    }

    const pastDate = addDays(zonedNowParts().date, -12);
    const pastEnd = addMinutes(pastDate, "11:00", 60);
    const total = sessionTotalCents(DEMO_MAYA.hourlyRateCents, 60);
    const bookingId = "bok_demo_completed";
    db.prepare(
      `INSERT INTO bookings (
        id, client_id, photographer_id, date, start_time, end_time, starts_at, ends_at,
        duration_minutes, location, note, client_name, client_phone, client_email,
        status, deposit_cents, total_cents, deposit_status, cancel_reason, card_last4,
        email_reminder_sent_at, sms_reminder_sent_at, created_at, updated_at
      ) VALUES (
        @id, @client, @photographer, @date, @start, @end, @starts, @ends,
        60, @location, @note, @clientName, @phone, @email,
        'completed', @deposit, @total, 'paid', NULL, '4242',
        NULL, NULL, @created, @created
      )`,
    ).run({
      id: bookingId,
      client: DEMO_CLIENT.id,
      photographer: DEMO_MAYA.id,
      date: pastDate,
      start: "11:00",
      end: pastEnd.time,
      starts: `${pastDate}T11:00`,
      ends: `${pastEnd.date}T${pastEnd.time}`,
      location: "Parque Ibirapuera, portão 10, São Paulo",
      note: "Family portraits, 4 people",
      clientName: DEMO_CLIENT.name,
      phone: DEMO_CLIENT.phone,
      email: DEMO_CLIENT.email,
      deposit: depositCents(total),
      total,
      created: now,
    });

    db.prepare(
      `INSERT INTO reviews (id, booking_id, photographer_id, client_id, client_name, rating, body, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    ).run(
      "rev_demo_completed",
      bookingId,
      DEMO_MAYA.id,
      DEMO_CLIENT.id,
      DEMO_CLIENT.name,
      5,
      "Maya kept our family session easy, including the stretch when the toddler refused to stand still. The pictures feel like the afternoon actually felt.",
      now,
    );
  });

  run();
}
