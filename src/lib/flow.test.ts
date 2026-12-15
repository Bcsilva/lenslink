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
});
