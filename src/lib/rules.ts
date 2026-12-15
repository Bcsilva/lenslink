export const DEPOSIT_RATE = 0.3;
export const CANCEL_WINDOW_MS = 48 * 60 * 60 * 1000;
export const REMINDER_WINDOW_MS = 24 * 60 * 60 * 1000;
export const SLOT_DAYS = 21;
export const SLOT_STEP_MINUTES = 30;
export const SESSION_LENGTHS = [60, 90, 120, 180, 240] as const;

export type CancelActor = "client" | "photographer" | "photographer_declined";

export function sessionTotalCents(hourlyRateCents: number, durationMinutes: number) {
  return Math.round((hourlyRateCents * durationMinutes) / 60);
}

export function depositCents(totalCents: number) {
  return Math.round(totalCents * DEPOSIT_RATE);
}

export function clientCancelRefunds(start: Date, now: Date) {
  return start.getTime() - now.getTime() >= CANCEL_WINDOW_MS;
}

export function depositAfterCancel(actor: CancelActor, start: Date, now: Date): "refunded" | "kept" {
  if (actor !== "client") return "refunded";
  return clientCancelRefunds(start, now) ? "refunded" : "kept";
}

export function isReminderDue(start: Date, now: Date) {
  const delta = start.getTime() - now.getTime();
  return delta > 0 && delta <= REMINDER_WINDOW_MS;
}

export function rangesOverlap(aStart: string, aEnd: string, bStart: string, bEnd: string) {
  return aStart < bEnd && bStart < aEnd;
}

export function isHhmm(value: string) {
  return /^([01]\d|2[0-3]):[0-5]\d$/.test(value);
}

export function isIsoDate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [y, m, d] = value.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
}

export function parseLengths(raw: string) {
  try {
    const value = JSON.parse(raw) as unknown;
    if (!Array.isArray(value)) return [];
    return value.filter((item): item is number => typeof item === "number" && SESSION_LENGTHS.includes(item as (typeof SESSION_LENGTHS)[number]));
  } catch {
    return [];
  }
}

export function parseDollarsToCents(raw: string) {
  const cleaned = raw.trim().replace(/[$,]/g, "");
  if (!/^\d+(\.\d{1,2})?$/.test(cleaned)) return null;
  const cents = Math.round(Number(cleaned) * 100);
  if (cents < 100 || cents > 1_000_000) return null;
  return cents;
}

export function validateEmail(email: string) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) && email.length <= 200;
}

export function validatePhone(phone: string) {
  const digits = phone.replace(/\D/g, "");
  if (digits.length < 8 || digits.length > 15) {
    return "Enter a phone number the other person can call.";
  }
  return null;
}

export function parseCard(
  input: { number: string; exp: string; cvc: string; name: string },
  today: { year: number; month: number },
): { ok: true; last4: string } | { ok: false; error: string } {
  const digits = input.number.replace(/\s+/g, "");
  if (!/^\d{13,19}$/.test(digits)) {
    return { ok: false, error: "Enter a test card number, for example 4242 4242 4242 4242." };
  }
  const match = input.exp.trim().match(/^(\d{2})\s*\/\s*(\d{2})$/);
  if (!match) return { ok: false, error: "Use an expiry like 12/30." };
  const month = Number(match[1]);
  const year = 2000 + Number(match[2]);
  if (month < 1 || month > 12) return { ok: false, error: "That expiry month is not valid." };
  if (year < today.year || (year === today.year && month < today.month)) {
    return { ok: false, error: "That card is expired. Use a future expiry." };
  }
  if (!/^\d{3,4}$/.test(input.cvc.trim())) return { ok: false, error: "Enter a 3 or 4 digit CVC." };
  if (input.name.trim().length < 2) return { ok: false, error: "Enter the name on the card." };
  return { ok: true, last4: digits.slice(-4) };
}

export function safeNext(value: string | null | undefined, fallback: string) {
  if (!value) return fallback;
  if (value.length > 500) return fallback;
  if (!value.startsWith("/") || value.startsWith("//")) return fallback;
  if (value.includes("\\") || value.includes("://")) return fallback;
  return value;
}
