import { getDb } from "./db";
import { newId } from "./ids";
import { isHhmm, isIsoDate, parseLengths, rangesOverlap, SLOT_DAYS, SLOT_STEP_MINUTES } from "./rules";
import { addDays, addMinutes, fromMinutes, sessionInstant, toMinutes, weekdayIndex, zonedNowParts } from "./time";

export type Slot = {
  date: string;
  time: string;
  duration: number;
  startsAt: string;
  endsAt: string;
};

export type WeeklyRule = {
  dayOfWeek: number;
  startTime: string;
  endTime: string;
};

type Busy = { starts_at: string; ends_at: string };

export function listRules(photographerId: string): WeeklyRule[] {
  return (
    getDb()
      .prepare(
        `SELECT day_of_week AS dayOfWeek, start_time AS startTime, end_time AS endTime
         FROM availability_rules
         WHERE photographer_id = ?
         ORDER BY day_of_week`,
      )
      .all(photographerId) as WeeklyRule[]
  );
}

export function listBlockedDates(photographerId: string) {
  return (
    getDb()
      .prepare(`SELECT date FROM blocked_dates WHERE photographer_id = ? ORDER BY date`)
      .all(photographerId) as { date: string }[]
  ).map((row) => row.date);
}

export function listSlots(photographerId: string, now = new Date()): Slot[] {
  const db = getDb();
  const profile = db
    .prepare("SELECT session_lengths FROM photographer_profiles WHERE user_id = ?")
    .get(photographerId) as { session_lengths: string } | undefined;
  if (!profile) return [];
  const lengths = parseLengths(profile.session_lengths);
  const rules = listRules(photographerId);
  const ruleByDay = new Map(rules.map((rule) => [rule.dayOfWeek, rule]));
  const today = zonedNowParts(now).date;
  const blocked = new Set(
    (
      db
        .prepare("SELECT date FROM blocked_dates WHERE photographer_id = ? AND date >= ?")
        .all(photographerId, today) as { date: string }[]
    ).map((row) => row.date),
  );
  const busy = db
    .prepare(
      `SELECT starts_at, ends_at FROM bookings
       WHERE photographer_id = ? AND status IN ('requested', 'upcoming') AND ends_at > ?`,
    )
    .all(photographerId, `${today}T00:00`) as Busy[];

  const slots: Slot[] = [];
  for (let i = 0; i < SLOT_DAYS; i += 1) {
    const date = addDays(today, i);
    if (blocked.has(date)) continue;
    const rule = ruleByDay.get(weekdayIndex(date));
    if (!rule) continue;
    const windowStart = toMinutes(rule.startTime);
    const windowEnd = toMinutes(rule.endTime);
    for (const duration of lengths) {
      for (let minute = windowStart; minute + duration <= windowEnd; minute += SLOT_STEP_MINUTES) {
        const time = fromMinutes(minute);
        if (sessionIsPast(date, time, now)) continue;
        const end = addMinutes(date, time, duration);
        const startsAt = `${date}T${time}`;
        const endsAt = `${end.date}T${end.time}`;
        if (busy.some((item) => rangesOverlap(startsAt, endsAt, item.starts_at, item.ends_at))) continue;
        slots.push({ date, time, duration, startsAt, endsAt });
      }
    }
  }
  return slots;
}

function sessionIsPast(date: string, time: string, now: Date) {
  return sessionInstant(date, time).getTime() <= now.getTime();
}

export function setWeeklyAvailability(photographerId: string, rules: WeeklyRule[]) {
  const profile = getDb().prepare("SELECT user_id FROM photographer_profiles WHERE user_id = ?").get(photographerId);
  if (!profile) return { ok: false as const, error: "Photographer profile not found." };
  const seen = new Set<number>();
  for (const rule of rules) {
    if (!Number.isInteger(rule.dayOfWeek) || rule.dayOfWeek < 0 || rule.dayOfWeek > 6) {
      return { ok: false as const, error: "Pick a real weekday." };
    }
    if (seen.has(rule.dayOfWeek)) return { ok: false as const, error: "Each weekday can have one range." };
    seen.add(rule.dayOfWeek);
    if (!isHhmm(rule.startTime) || !isHhmm(rule.endTime) || toMinutes(rule.startTime) >= toMinutes(rule.endTime)) {
      return { ok: false as const, error: "Each open day needs an end time after the start time." };
    }
  }
  const run = getDb().transaction(() => {
    getDb().prepare("DELETE FROM availability_rules WHERE photographer_id = ?").run(photographerId);
    const insert = getDb().prepare(
      `INSERT INTO availability_rules (id, photographer_id, day_of_week, start_time, end_time)
       VALUES (?, ?, ?, ?, ?)`,
    );
    for (const rule of rules) insert.run(newId("avl"), photographerId, rule.dayOfWeek, rule.startTime, rule.endTime);
  });
  run.immediate();
  return { ok: true as const };
}

export function blockDate(photographerId: string, date: string) {
  if (!isIsoDate(date)) return { ok: false as const, error: "Pick a valid date to block." };
  try {
    getDb()
      .prepare("INSERT INTO blocked_dates (id, photographer_id, date) VALUES (?, ?, ?)")
      .run(newId("blk"), photographerId, date);
  } catch (error) {
    if (error && typeof error === "object" && "code" in error && String(error.code).includes("CONSTRAINT")) {
      return { ok: false as const, error: "That date is already blocked." };
    }
    throw error;
  }
  return { ok: true as const };
}

export function unblockDate(photographerId: string, date: string) {
  getDb().prepare("DELETE FROM blocked_dates WHERE photographer_id = ? AND date = ?").run(photographerId, date);
  return { ok: true as const };
}
