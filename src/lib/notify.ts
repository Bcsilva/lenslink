import { getDb } from "./db";
import { formatDuration, formatMoney } from "./format";
import { whenLine } from "./copy";
import { newId } from "./ids";
import { formatSessionDate, formatTime } from "./time";

export type PendingMail = { to: string; subject: string; text: string };

export type MailFacts = {
  id: string;
  date: string;
  startTime: string;
  endTime: string;
  durationMinutes: number;
  location: string;
  note: string;
  clientId: string;
  clientName: string;
  clientEmail: string;
  clientPhone: string;
  photographerId: string;
  photographerName: string;
  photographerEmail: string;
  depositCents: number;
  totalCents: number;
};

export type OutboxItem = {
  id: string;
  channel: "email" | "sms";
  subject: string;
  body: string;
  bookingId: string | null;
  createdAt: string;
};

const FOOTER = "Lenslink keeps a copy in your in-app outbox. A real mailbox is used only when SMTP is configured.";

export function listOutbox(userId: string): OutboxItem[] {
  return getDb()
    .prepare(
      `SELECT id, channel, subject, body, booking_id AS bookingId, created_at AS createdAt
       FROM outbox
       WHERE recipient_user_id = ?
       ORDER BY created_at DESC
       LIMIT 100`,
    )
    .all(userId) as OutboxItem[];
}

export function notifyRequested(facts: MailFacts, origin: string, pending: PendingMail[]) {
  const when = whenLine(facts.date, facts.startTime, facts.endTime);
  const link = bookingLink(origin, facts.id);
  const deposit = formatMoney(facts.depositCents);
  const balance = formatMoney(facts.totalCents - facts.depositCents);
  enqueueEmail(pending, {
    userId: facts.clientId,
    email: facts.clientEmail,
    bookingId: facts.id,
    subject: `Request sent — ${facts.photographerName}`,
    body: [
      `You requested a session with ${facts.photographerName}.`,
      ``,
      `When: ${when}`,
      `Length: ${formatDuration(facts.durationMinutes)}`,
      `Where: ${facts.location}`,
      `Note: ${facts.note}`,
      `Deposit: ${deposit} recorded as paid in the simulated checkout. No card was charged.`,
      `Balance: ${balance} is settled with ${facts.photographerName} after the shoot.`,
      ``,
      `The photographer still needs to accept. This link is live now:`,
      link,
      ``,
      `Status: requested`,
      ``,
      FOOTER,
    ].join("\n"),
  });
  enqueueEmail(pending, {
    userId: facts.photographerId,
    email: facts.photographerEmail,
    bookingId: facts.id,
    subject: `New request from ${facts.clientName}`,
    body: [
      `${facts.clientName} requested a session.`,
      ``,
      `Client: ${facts.clientName}`,
      `Email: ${facts.clientEmail}`,
      `Phone: ${facts.clientPhone}`,
      `When: ${when}`,
      `Length: ${formatDuration(facts.durationMinutes)}`,
      `Where: ${facts.location}`,
      `Note: ${facts.note}`,
      `Deposit recorded (simulated): ${deposit}`,
      ``,
      `Accept or decline:`,
      link,
      ``,
      `Status: requested`,
      ``,
      FOOTER,
    ].join("\n"),
  });
}

export function notifyAccepted(facts: MailFacts, origin: string, pending: PendingMail[]) {
  const when = whenLine(facts.date, facts.startTime, facts.endTime);
  const link = bookingLink(origin, facts.id);
  const body = [
    `${facts.photographerName} accepted the session. It stays on the calendar.`,
    ``,
    `When: ${when}`,
    `Where: ${facts.location}`,
    `Client: ${facts.clientName}`,
    `Phone: ${facts.clientPhone}`,
    ``,
    `Status: upcoming`,
    link,
    ``,
    FOOTER,
  ].join("\n");
  emailBoth(facts, pending, `Session accepted — ${facts.date}`, body);
}

export function notifyDeclined(facts: MailFacts, origin: string, pending: PendingMail[]) {
  const link = bookingLink(origin, facts.id);
  const body = [
    `${facts.photographerName} declined this request. It is off the calendar.`,
    `The simulated deposit of ${formatMoney(facts.depositCents)} is refunded in full.`,
    ``,
    `When: ${whenLine(facts.date, facts.startTime, facts.endTime)}`,
    `Where: ${facts.location}`,
    `Client: ${facts.clientName}`,
    `Phone: ${facts.clientPhone}`,
    `Email: ${facts.clientEmail}`,
    ``,
    `Status: cancelled`,
    link,
    ``,
    FOOTER,
  ].join("\n");
  emailBoth(facts, pending, `Request declined — deposit refunded`, body);
}

export function notifyCancelled(
  facts: MailFacts,
  origin: string,
  pending: PendingMail[],
  outcome: "refunded" | "kept",
  by: "client" | "photographer",
) {
  const who = by === "client" ? facts.clientName : facts.photographerName;
  const refundLine =
    outcome === "refunded"
      ? `The simulated deposit of ${formatMoney(facts.depositCents)} is refunded in full.`
      : `The simulated deposit of ${formatMoney(facts.depositCents)} is not refunded because this was inside 48 hours of the session.`;
  const body = [
    `${who} cancelled the session.`,
    refundLine,
    ``,
    `When: ${whenLine(facts.date, facts.startTime, facts.endTime)}`,
    `Where: ${facts.location}`,
    `Client: ${facts.clientName}`,
    `Phone: ${facts.clientPhone}`,
    `Email: ${facts.clientEmail}`,
    ``,
    `Status: cancelled`,
    bookingLink(origin, facts.id),
    ``,
    FOOTER,
  ].join("\n");
  const subject = outcome === "refunded" ? "Session cancelled — deposit refunded" : "Session cancelled — deposit not refunded";
  emailBoth(facts, pending, subject, body);
}

export function notifyCompleted(facts: MailFacts, origin: string, pending: PendingMail[]) {
  const link = bookingLink(origin, facts.id);
  const body = [
    `${facts.photographerName} marked the session complete.`,
    `The remaining ${formatMoney(facts.totalCents - facts.depositCents)} is settled off-app.`,
    ``,
    `When: ${whenLine(facts.date, facts.startTime, facts.endTime)}`,
    `Where: ${facts.location}`,
    ``,
    `${facts.clientName} can leave a short review:`,
    link,
    ``,
    `Status: completed`,
    ``,
    FOOTER,
  ].join("\n");
  emailBoth(facts, pending, "Session marked completed", body);
}

export function notifyReviewed(facts: MailFacts, origin: string, pending: PendingMail[], rating: number, review: string) {
  const body = [
    `${facts.clientName} left a ${rating}-star review for ${facts.photographerName}.`,
    ``,
    review,
    ``,
    bookingLink(origin, facts.id),
    ``,
    FOOTER,
  ].join("\n");
  emailBoth(facts, pending, `New ${rating}-star review`, body);
}

export function notifyReminder(facts: MailFacts, origin: string, pending: PendingMail[]) {
  const when = whenLine(facts.date, facts.startTime, facts.endTime);
  const link = bookingLink(origin, facts.id);
  enqueueEmail(pending, {
    userId: facts.clientId,
    email: facts.clientEmail,
    bookingId: facts.id,
    subject: `Reminder — session at ${formatTime(facts.startTime)}`,
    body: [
      `Your session with ${facts.photographerName} starts within 24 hours.`,
      ``,
      `When: ${when}`,
      `Where: ${facts.location}`,
      ``,
      link,
      ``,
      FOOTER,
    ].join("\n"),
  });
  enqueueEmail(pending, {
    userId: facts.photographerId,
    email: facts.photographerEmail,
    bookingId: facts.id,
    subject: `Reminder — ${facts.clientName} at ${formatTime(facts.startTime)}`,
    body: [
      `A session starts within 24 hours.`,
      ``,
      `Client: ${facts.clientName}`,
      `Email: ${facts.clientEmail}`,
      `Phone: ${facts.clientPhone}`,
      `When: ${when}`,
      `Where: ${facts.location}`,
      `Note: ${facts.note}`,
      ``,
      link,
      ``,
      FOOTER,
    ].join("\n"),
  });
  enqueueSms({
    userId: facts.clientId,
    bookingId: facts.id,
    body: `Lenslink reminder: ${facts.photographerName}, ${formatSessionDate(facts.date)} at ${formatTime(facts.startTime)}. ${facts.location}. ${link}`,
  });
}

export async function flushMail(pending: PendingMail[]) {
  const host = process.env.SMTP_HOST;
  if (!host || pending.length === 0) return;
  try {
    const nodemailer = await import("nodemailer");
    const port = Number(process.env.SMTP_PORT || 587);
    const secure = process.env.SMTP_SECURE === "true" || port === 465;
    const transporter = nodemailer.createTransport({
      host,
      port,
      secure,
      auth: process.env.SMTP_USER
        ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS }
        : undefined,
    });
    const from = process.env.SMTP_FROM || process.env.SMTP_USER || "Lenslink <bookings@localhost>";
    for (const mail of pending) {
      try {
        await transporter.sendMail({ from, to: mail.to, subject: mail.subject, text: mail.text });
      } catch (error) {
        console.error("SMTP send failed:", error instanceof Error ? error.message : error);
      }
    }
  } catch (error) {
    console.error("SMTP setup failed:", error instanceof Error ? error.message : error);
  }
}

function emailBoth(facts: MailFacts, pending: PendingMail[], subject: string, body: string) {
  enqueueEmail(pending, {
    userId: facts.clientId,
    email: facts.clientEmail,
    bookingId: facts.id,
    subject,
    body,
  });
  enqueueEmail(pending, {
    userId: facts.photographerId,
    email: facts.photographerEmail,
    bookingId: facts.id,
    subject,
    body,
  });
}

function enqueueEmail(
  pending: PendingMail[],
  input: { userId: string; email: string; subject: string; body: string; bookingId: string },
) {
  getDb()
    .prepare(
      `INSERT INTO outbox (id, recipient_user_id, channel, subject, body, booking_id, created_at)
       VALUES (?, ?, 'email', ?, ?, ?, ?)`,
    )
    .run(newId("msg"), input.userId, input.subject, input.body, input.bookingId, new Date().toISOString());
  pending.push({ to: input.email, subject: input.subject, text: input.body });
}

function enqueueSms(input: { userId: string; body: string; bookingId: string }) {
  getDb()
    .prepare(
      `INSERT INTO outbox (id, recipient_user_id, channel, subject, body, booking_id, created_at)
       VALUES (?, ?, 'sms', '', ?, ?, ?)`,
    )
    .run(newId("msg"), input.userId, input.body, input.bookingId, new Date().toISOString());
}

function bookingLink(origin: string, id: string) {
  return `${origin.replace(/\/$/, "")}/booking/${id}`;
}
