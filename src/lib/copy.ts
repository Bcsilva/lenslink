import { formatMoney } from "./format";
import { depositAfterCancel } from "./rules";
import { APP_TIME_LABEL, formatSessionDate, formatTime, sessionInstant } from "./time";

export function whenLine(date: string, startTime: string, endTime: string) {
  return `${formatSessionDate(date)}, ${formatTime(startTime)}–${formatTime(endTime)} (${APP_TIME_LABEL})`;
}

export function depositSentence(booking: {
  depositStatus: string;
  depositCents: number;
  totalCents: number;
}) {
  const deposit = formatMoney(booking.depositCents);
  const balance = formatMoney(Math.max(0, booking.totalCents - booking.depositCents));
  if (booking.depositStatus === "refunded") {
    return `Deposit of ${deposit} refunded in full. This was a simulated refund. No real card was charged.`;
  }
  if (booking.depositStatus === "kept") {
    return `Deposit of ${deposit} not refunded. The session was cancelled inside 48 hours. No real card was charged.`;
  }
  return `Deposit of ${deposit} recorded as paid. The remaining ${balance} is settled with the photographer after the shoot. No real card was charged.`;
}

export function statusDetail(status: string, cancelReason: string | null) {
  if (status === "cancelled" && cancelReason === "photographer_declined") {
    return "The photographer declined this request. The time is off the calendar.";
  }
  if (status === "cancelled" && cancelReason === "photographer") {
    return "The photographer cancelled this session.";
  }
  if (status === "cancelled" && cancelReason === "client") {
    return "The client cancelled this session.";
  }
  if (status === "requested") return "Waiting for the photographer to accept. The time is held.";
  if (status === "upcoming") return "Accepted. This session stays on the calendar.";
  if (status === "completed") return "This session is complete. Any remaining balance is settled off-app.";
  return null;
}

export function cancelConsequence(
  actor: "client" | "photographer",
  booking: { date: string; startTime: string; depositCents: number },
  now: Date,
) {
  const outcome = depositAfterCancel(
    actor === "photographer" ? "photographer" : "client",
    sessionInstant(booking.date, booking.startTime),
    now,
  );
  const deposit = formatMoney(booking.depositCents);
  if (actor === "photographer") return `Cancelling refunds the full ${deposit} deposit.`;
  if (outcome === "refunded") {
    return `This session is 48 hours or more away, so the full ${deposit} deposit is refunded.`;
  }
  return `This session is inside 48 hours, so the ${deposit} deposit is not refunded.`;
}
