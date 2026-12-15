import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  clientCancelRefunds,
  depositAfterCancel,
  depositCents,
  isReminderDue,
  parseCard,
  parseDollarsToCents,
  rangesOverlap,
  sessionTotalCents,
} from "./rules";
import { addDays, addMinutes, sessionInstant, weekdayIndex, zonedNowParts } from "./time";

describe("money", () => {
  it("prices a session and takes a 30 percent deposit", () => {
    assert.equal(sessionTotalCents(15000, 60), 15000);
    assert.equal(sessionTotalCents(15000, 120), 30000);
    assert.equal(sessionTotalCents(20000, 90), 30000);
    assert.equal(depositCents(15000), 4500);
    assert.equal(depositCents(30000), 9000);
    assert.equal(depositCents(10001), 3000);
  });

  it("parses dollar inputs into cents", () => {
    assert.equal(parseDollarsToCents("150"), 15000);
    assert.equal(parseDollarsToCents("$150.50"), 15050);
    assert.equal(parseDollarsToCents("0.50"), null);
    assert.equal(parseDollarsToCents("nope"), null);
  });
});

describe("cancellation", () => {
  const start = sessionInstant("2026-12-22", "10:00");

  it("refunds a client cancel at exactly 48 hours and keeps the deposit inside the window", () => {
    const exactly = new Date(start.getTime() - 48 * 60 * 60 * 1000);
    assert.equal(clientCancelRefunds(start, exactly), true);
    assert.equal(depositAfterCancel("client", start, exactly), "refunded");
    assert.equal(depositAfterCancel("client", start, new Date(exactly.getTime() + 1)), "kept");
  });

  it("always refunds when the photographer cancels or declines", () => {
    const inside = new Date(start.getTime() - 60 * 60 * 1000);
    assert.equal(depositAfterCancel("photographer", start, inside), "refunded");
    assert.equal(depositAfterCancel("photographer_declined", start, inside), "refunded");
  });
});

describe("reminders", () => {
  const start = sessionInstant("2026-12-16", "10:00");

  it("is due only inside the 24 hours before the session", () => {
    assert.equal(isReminderDue(start, new Date(start.getTime() - 24 * 60 * 60 * 1000)), true);
    assert.equal(isReminderDue(start, new Date(start.getTime() - 24 * 60 * 60 * 1000 - 1)), false);
    assert.equal(isReminderDue(start, start), false);
    assert.equal(isReminderDue(start, new Date(start.getTime() - 60 * 60 * 1000)), true);
  });
});

describe("cards and clock", () => {
  it("accepts a future test card and rejects an expired one", () => {
    const today = { year: 2026, month: 12 };
    const ok = parseCard({ number: "4242 4242 4242 4242", exp: "12/30", cvc: "123", name: "Alex Rivera" }, today);
    assert.equal(ok.ok && ok.last4, "4242");
    const expired = parseCard({ number: "4242424242424242", exp: "11/26", cvc: "123", name: "Alex Rivera" }, today);
    assert.equal(expired.ok, false);
  });

  it("keeps São Paulo wall time on a fixed offset", () => {
    const instant = sessionInstant("2026-12-22", "10:00");
    assert.equal(instant.toISOString(), "2026-12-22T13:00:00.000Z");
    assert.deepEqual(zonedNowParts(instant), { year: 2026, month: 12, day: 22, date: "2026-12-22", time: "10:00" });
    assert.equal(weekdayIndex("2026-12-15"), 2);
    assert.equal(addDays("2026-12-31", 1), "2027-01-01");
    assert.deepEqual(addMinutes("2026-12-22", "23:30", 60), { date: "2026-12-23", time: "00:30" });
  });

  it("treats back-to-back sessions as free", () => {
    assert.equal(rangesOverlap("2026-12-22T10:00", "2026-12-22T12:00", "2026-12-22T12:00", "2026-12-22T13:00"), false);
    assert.equal(rangesOverlap("2026-12-22T10:00", "2026-12-22T12:00", "2026-12-22T11:00", "2026-12-22T13:00"), true);
  });
});
