import { getDb } from "./db";
import { isReminderDue } from "./rules";
import { appOrigin, sessionInstant } from "./time";
import { flushMail, notifyReminder, type MailFacts, type PendingMail } from "./notify";

export async function sendDueReminders(now = new Date()) {
  const rows = getDb()
    .prepare(
      `SELECT b.id, b.date, b.start_time AS startTime, b.end_time AS endTime, b.duration_minutes AS durationMinutes,
              b.location, b.note, b.client_id AS clientId, b.client_name AS clientName, b.client_email AS clientEmail,
              b.client_phone AS clientPhone, b.photographer_id AS photographerId, p.name AS photographerName,
              p.email AS photographerEmail, b.deposit_cents AS depositCents, b.total_cents AS totalCents
       FROM bookings b
       JOIN users p ON p.id = b.photographer_id
       WHERE b.status IN ('requested', 'upcoming') AND b.email_reminder_sent_at IS NULL`,
    )
    .all() as MailFacts[];

  const origin = appOrigin();
  let sent = 0;
  for (const facts of rows) {
    if (!isReminderDue(sessionInstant(facts.date, facts.startTime), now)) continue;
    const pending: PendingMail[] = [];
    const claimed = getDb().transaction(() => {
      const info = getDb()
        .prepare(
          `UPDATE bookings
           SET email_reminder_sent_at = ?, sms_reminder_sent_at = ?
           WHERE id = ? AND email_reminder_sent_at IS NULL AND status IN ('requested', 'upcoming')`,
        )
        .run(now.toISOString(), now.toISOString(), facts.id);
      if (info.changes !== 1) return false;
      notifyReminder(facts, origin, pending);
      return true;
    }).immediate();
    if (!claimed) continue;
    await flushMail(pending);
    sent += 1;
  }
  return sent;
}
