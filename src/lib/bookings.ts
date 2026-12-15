import { listSlots } from "./availability";
import { getDb } from "./db";
import { newId } from "./ids";
import {
  depositAfterCancel,
  depositCents,
  parseCard,
  sessionTotalCents,
  validatePhone,
} from "./rules";
import { sessionInstant, zonedNowParts } from "./time";
import {
  flushMail,
  notifyAccepted,
  notifyCancelled,
  notifyCompleted,
  notifyDeclined,
  notifyRequested,
  notifyReviewed,
  type MailFacts,
  type PendingMail,
} from "./notify";

export type BookingStatus = "requested" | "upcoming" | "completed" | "cancelled";
export type DepositStatus = "paid" | "refunded" | "kept";

export type BookingView = {
  id: string;
  clientId: string;
  photographerId: string;
  photographerName: string;
  photographerCity: string;
  clientName: string;
  clientEmail: string;
  clientPhone: string;
  date: string;
  startTime: string;
  endTime: string;
  durationMinutes: number;
  location: string;
  note: string;
  status: BookingStatus;
  cancelReason: string | null;
  depositCents: number;
  totalCents: number;
  depositStatus: DepositStatus;
  cardLast4: string;
  createdAt: string;
  review: { rating: number; body: string; clientName: string } | null;
};

type Mutation =
  | { ok: true; pending: PendingMail[]; notice: string }
  | { ok: false; error: string; pending?: PendingMail[] };

const SELECT_BOOKING = `
  SELECT
    b.id,
    b.client_id AS clientId,
    b.photographer_id AS photographerId,
    p.name AS photographerName,
    pp.city AS photographerCity,
    b.client_name AS clientName,
    b.client_email AS clientEmail,
    b.client_phone AS clientPhone,
    b.date AS date,
    b.start_time AS startTime,
    b.end_time AS endTime,
    b.duration_minutes AS durationMinutes,
    b.location AS location,
    b.note AS note,
    b.status AS status,
    b.cancel_reason AS cancelReason,
    b.deposit_cents AS depositCents,
    b.total_cents AS totalCents,
    b.deposit_status AS depositStatus,
    b.card_last4 AS cardLast4,
    b.created_at AS createdAt,
    r.rating AS reviewRating,
    r.body AS reviewBody,
    r.client_name AS reviewClient
  FROM bookings b
  JOIN users p ON p.id = b.photographer_id
  JOIN photographer_profiles pp ON pp.user_id = b.photographer_id
  LEFT JOIN reviews r ON r.booking_id = b.id
`;

type BookingRow = Omit<BookingView, "review"> & {
  reviewRating: number | null;
  reviewBody: string | null;
  reviewClient: string | null;
};

function mapBooking(row: BookingRow): BookingView {
  const { reviewRating, reviewBody, reviewClient, ...booking } = row;
  return {
    ...booking,
    review:
      reviewRating != null && reviewBody && reviewClient
        ? { rating: reviewRating, body: reviewBody, clientName: reviewClient }
        : null,
  };
}

export function getBooking(id: string): BookingView | null {
  const row = getDb().prepare(`${SELECT_BOOKING} WHERE b.id = ?`).get(id) as BookingRow | undefined;
  return row ? mapBooking(row) : null;
}

export function listClientBookings(clientId: string) {
  const rows = getDb()
    .prepare(`${SELECT_BOOKING} WHERE b.client_id = ? ORDER BY b.starts_at ASC`)
    .all(clientId) as BookingRow[];
  return rows.map(mapBooking);
}

export function listPhotographerBookings(photographerId: string) {
  const rows = getDb()
    .prepare(`${SELECT_BOOKING} WHERE b.photographer_id = ? ORDER BY b.starts_at ASC`)
    .all(photographerId) as BookingRow[];
  const bookings = rows.map(mapBooking);
  const byStart = (a: BookingView, b: BookingView) => a.date.localeCompare(b.date) || a.startTime.localeCompare(b.startTime);
  return {
    requests: bookings.filter((booking) => booking.status === "requested").sort(byStart),
    upcoming: bookings.filter((booking) => booking.status === "upcoming").sort(byStart),
    history: bookings
      .filter((booking) => booking.status === "completed" || booking.status === "cancelled")
      .sort((a, b) => b.date.localeCompare(a.date) || b.startTime.localeCompare(a.startTime)),
    calendar: bookings.filter((booking) => booking.status === "requested" || booking.status === "upcoming"),
  };
}

export type CreateBookingInput = {
  clientId: string;
  photographerId: string;
  date: string;
  time: string;
  duration: number;
  location: string;
  note: string;
  phone: string;
  cardNumber: string;
  cardExp: string;
  cardCvc: string;
  cardName: string;
};

export function createBooking(
  input: CreateBookingInput,
  ctx: { origin: string; now?: Date },
): Mutation & { id?: string } {
  const now = ctx.now ?? new Date();
  const location = input.location.trim();
  const note = input.note.trim();
  const phone = input.phone.trim();
  if (location.length < 3 || location.length > 200) {
    return { ok: false, error: "Enter the shoot address." };
  }
  if (note.length < 3 || note.length > 500) {
    return { ok: false, error: "Add a short note: type of shoot and how many people." };
  }
  const phoneError = validatePhone(phone);
  if (phoneError) return { ok: false, error: phoneError };
  if (!Number.isInteger(input.duration)) return { ok: false, error: "Choose a session length." };

  const pending: PendingMail[] = [];
  const created = getDb().transaction(() => {
    const client = getDb()
      .prepare("SELECT id, role, name, email FROM users WHERE id = ?")
      .get(input.clientId) as { id: string; role: string; name: string; email: string } | undefined;
    if (!client || client.role !== "client") return { ok: false as const, error: "Only a client account can request a session." };
    const profile = getDb()
      .prepare("SELECT hourly_rate_cents FROM photographer_profiles WHERE user_id = ?")
      .get(input.photographerId) as { hourly_rate_cents: number } | undefined;
    if (!profile) return { ok: false as const, error: "That photographer is not available." };
    if (client.id === input.photographerId) return { ok: false as const, error: "You can't book your own profile." };

    const card = parseCard(
      { number: input.cardNumber, exp: input.cardExp, cvc: input.cardCvc, name: input.cardName },
      zonedNowParts(now),
    );
    if (!card.ok) return { ok: false as const, error: card.error };

    const slot = listSlots(input.photographerId, now).find(
      (item) => item.date === input.date && item.time === input.time && item.duration === input.duration,
    );
    if (!slot) return { ok: false as const, error: "That time is no longer available. Pick another." };

    const total = sessionTotalCents(profile.hourly_rate_cents, input.duration);
    const deposit = depositCents(total);
    const id = newId("bok");
    const stamp = new Date().toISOString();
    getDb()
      .prepare(
        `INSERT INTO bookings (
          id, client_id, photographer_id, date, start_time, end_time, starts_at, ends_at,
          duration_minutes, location, note, client_name, client_phone, client_email,
          status, deposit_cents, total_cents, deposit_status, cancel_reason, card_last4,
          created_at, updated_at
        ) VALUES (
          ?, ?, ?, ?, ?, ?, ?, ?,
          ?, ?, ?, ?, ?, ?,
          'requested', ?, ?, 'paid', NULL, ?,
          ?, ?
        )`,
      )
      .run(
        id,
        client.id,
        input.photographerId,
        slot.date,
        slot.time,
        slot.endsAt.slice(11),
        slot.startsAt,
        slot.endsAt,
        input.duration,
        location,
        note,
        client.name,
        phone,
        client.email,
        deposit,
        total,
        card.last4,
        stamp,
        stamp,
      );
    getDb().prepare("UPDATE users SET phone = ? WHERE id = ?").run(phone, client.id);
    const facts = loadFacts(id);
    if (!facts) throw new Error("The request could not be saved.");
    notifyRequested(facts, ctx.origin, pending);
    return { ok: true as const, id };
  });

  const result = created.immediate();
  if (!result.ok) return result;
  return {
    ok: true,
    id: result.id,
    pending,
    notice: "Request sent. This link is live, and the deposit is recorded as paid.",
  };
}

export function acceptBooking(actorId: string, bookingId: string, ctx: { origin: string }): Mutation {
  return transition(ctx.origin, (pending) => {
    const info = getDb()
      .prepare(
        `UPDATE bookings SET status = 'upcoming', updated_at = ?
         WHERE id = ? AND photographer_id = ? AND status = 'requested'`,
      )
      .run(new Date().toISOString(), bookingId, actorId);
    if (info.changes !== 1) return { ok: false as const, error: "This request is no longer open." };
    const facts = mustFacts(bookingId);
    notifyAccepted(facts, ctx.origin, pending);
    return { ok: true as const, notice: "Accepted. The session stays on your calendar." };
  });
}

export function declineBooking(actorId: string, bookingId: string, ctx: { origin: string }): Mutation {
  return transition(ctx.origin, (pending) => {
    const info = getDb()
      .prepare(
        `UPDATE bookings
         SET status = 'cancelled', cancel_reason = 'photographer_declined', deposit_status = 'refunded', updated_at = ?
         WHERE id = ? AND photographer_id = ? AND status = 'requested'`,
      )
      .run(new Date().toISOString(), bookingId, actorId);
    if (info.changes !== 1) return { ok: false as const, error: "This request is no longer open." };
    notifyDeclined(mustFacts(bookingId), ctx.origin, pending);
    return { ok: true as const, notice: "Declined. The deposit was refunded and the time was released." };
  });
}

export function cancelBooking(actorId: string, bookingId: string, ctx: { origin: string; now?: Date }): Mutation {
  const now = ctx.now ?? new Date();
  return transition(ctx.origin, (pending) => {
    const row = getDb()
      .prepare(
        `SELECT client_id, photographer_id, status, date, start_time
         FROM bookings WHERE id = ?`,
      )
      .get(bookingId) as
      | { client_id: string; photographer_id: string; status: string; date: string; start_time: string }
      | undefined;
    if (!row) return { ok: false as const, error: "Booking not found." };
    const by =
      row.client_id === actorId ? "client" : row.photographer_id === actorId ? "photographer" : null;
    if (!by) return { ok: false as const, error: "You can't change this booking." };
    if (row.status !== "requested" && row.status !== "upcoming") {
      return { ok: false as const, error: "This booking can no longer be cancelled." };
    }
    const outcome = depositAfterCancel(by, sessionInstant(row.date, row.start_time), now);
    const info = getDb()
      .prepare(
        `UPDATE bookings
         SET status = 'cancelled', cancel_reason = ?, deposit_status = ?, updated_at = ?
         WHERE id = ? AND status IN ('requested', 'upcoming')`,
      )
      .run(by, outcome, new Date().toISOString(), bookingId);
    if (info.changes !== 1) return { ok: false as const, error: "This booking can no longer be cancelled." };
    notifyCancelled(mustFacts(bookingId), ctx.origin, pending, outcome, by);
    const notice =
      outcome === "refunded" ? "Cancelled. The deposit was refunded in full." : "Cancelled. The deposit was not refunded.";
    return { ok: true as const, notice };
  });
}

export function completeBooking(actorId: string, bookingId: string, ctx: { origin: string; now?: Date }): Mutation {
  const now = ctx.now ?? new Date();
  return transition(ctx.origin, (pending) => {
    const row = getDb()
      .prepare("SELECT photographer_id, status, date, start_time FROM bookings WHERE id = ?")
      .get(bookingId) as { photographer_id: string; status: string; date: string; start_time: string } | undefined;
    if (!row || row.photographer_id !== actorId) return { ok: false as const, error: "You can't change this booking." };
    if (row.status !== "upcoming") return { ok: false as const, error: "Only an accepted session can be marked completed." };
    if (sessionInstant(row.date, row.start_time).getTime() > now.getTime()) {
      return { ok: false as const, error: "You can mark it completed once the start time has passed." };
    }
    const info = getDb()
      .prepare(
        `UPDATE bookings SET status = 'completed', updated_at = ?
         WHERE id = ? AND photographer_id = ? AND status = 'upcoming'`,
      )
      .run(new Date().toISOString(), bookingId, actorId);
    if (info.changes !== 1) return { ok: false as const, error: "This session could not be completed." };
    notifyCompleted(mustFacts(bookingId), ctx.origin, pending);
    return { ok: true as const, notice: "Marked completed. The client can leave a review." };
  });
}

export function addReview(
  actorId: string,
  bookingId: string,
  rating: number,
  body: string,
  ctx: { origin: string },
): Mutation {
  const text = body.trim();
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
    return { ok: false, error: "Choose a star rating from 1 to 5.", pending: [] };
  }
  if (text.length < 2 || text.length > 500) return { ok: false, error: "Write a short review.", pending: [] };
  return transition(ctx.origin, (pending) => {
    const row = getDb()
      .prepare("SELECT client_id, photographer_id, status, client_name FROM bookings WHERE id = ?")
      .get(bookingId) as
      | { client_id: string; photographer_id: string; status: string; client_name: string }
      | undefined;
    if (!row || row.client_id !== actorId) return { ok: false as const, error: "Only the client on this booking can review it." };
    if (row.status !== "completed") return { ok: false as const, error: "You can review a session after it is marked completed." };
    try {
      getDb()
        .prepare(
          `INSERT INTO reviews (id, booking_id, photographer_id, client_id, client_name, rating, body, created_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        )
        .run(newId("rev"), bookingId, row.photographer_id, row.client_id, row.client_name, rating, text, new Date().toISOString());
    } catch (error) {
      if (error && typeof error === "object" && "code" in error && String(error.code).includes("CONSTRAINT")) {
        return { ok: false as const, error: "You already reviewed this session." };
      }
      throw error;
    }
    notifyReviewed(mustFacts(bookingId), ctx.origin, pending, rating, text);
    return { ok: true as const, notice: "Review saved. It is on the photographer's profile." };
  });
}

export async function finishMail(result: { pending?: PendingMail[] }) {
  if (result.pending?.length) await flushMail(result.pending);
}

function transition(
  _origin: string,
  work: (pending: PendingMail[]) => { ok: true; notice: string } | { ok: false; error: string },
): Mutation {
  const pending: PendingMail[] = [];
  const result = getDb().transaction(() => work(pending)).immediate();
  if (!result.ok) return result;
  return { ok: true, pending, notice: result.notice };
}

function loadFacts(id: string): MailFacts | null {
  const row = getDb()
    .prepare(
      `SELECT b.id, b.date, b.start_time AS startTime, b.end_time AS endTime, b.duration_minutes AS durationMinutes,
              b.location, b.note, b.client_id AS clientId, b.client_name AS clientName, b.client_email AS clientEmail,
              b.client_phone AS clientPhone, b.photographer_id AS photographerId, p.name AS photographerName,
              p.email AS photographerEmail, b.deposit_cents AS depositCents, b.total_cents AS totalCents
       FROM bookings b
       JOIN users p ON p.id = b.photographer_id
       WHERE b.id = ?`,
    )
    .get(id) as MailFacts | undefined;
  return row ?? null;
}

function mustFacts(id: string) {
  const facts = loadFacts(id);
  if (!facts) throw new Error(`Booking ${id} disappeared during update`);
  return facts;
}
