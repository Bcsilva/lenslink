import { getDb } from "./db";
import { parseLengths } from "./rules";
import { formatTime, WEEKDAYS } from "./time";
import type { WeeklyRule } from "./availability";

export type ReviewItem = {
  id: string;
  rating: number;
  body: string;
  clientName: string;
  createdAt: string;
};

export type DirectoryCard = {
  id: string;
  name: string;
  city: string;
  bio: string;
  hourlyRateCents: number;
  sessionLengths: number[];
  avgRating: number | null;
  reviewCount: number;
};

export type PhotographerPage = DirectoryCard & {
  reviews: ReviewItem[];
  calendarToken: string;
};

export function listPhotographers(): DirectoryCard[] {
  const rows = getDb()
    .prepare(
      `SELECT u.id, u.name, p.city, p.bio, p.hourly_rate_cents AS hourlyRateCents, p.session_lengths AS sessionLengths,
              AVG(r.rating) AS avgRating, COUNT(r.id) AS reviewCount
       FROM users u
       JOIN photographer_profiles p ON p.user_id = u.id
       LEFT JOIN reviews r ON r.photographer_id = u.id
       GROUP BY u.id
       ORDER BY u.name`,
    )
    .all() as Array<Omit<DirectoryCard, "sessionLengths" | "avgRating" | "reviewCount"> & {
      sessionLengths: string;
      avgRating: number | null;
      reviewCount: number;
    }>;
  return rows.map((row) => ({
    id: row.id,
    name: row.name,
    city: row.city,
    bio: row.bio,
    hourlyRateCents: row.hourlyRateCents,
    sessionLengths: parseLengths(row.sessionLengths),
    avgRating: row.reviewCount > 0 && row.avgRating != null ? row.avgRating : null,
    reviewCount: row.reviewCount,
  }));
}

export function getPhotographer(id: string): PhotographerPage | null {
  const row = getDb()
    .prepare(
      `SELECT u.id, u.name, p.city, p.bio, p.hourly_rate_cents AS hourlyRateCents,
              p.session_lengths AS sessionLengths, p.calendar_token AS calendarToken
       FROM users u
       JOIN photographer_profiles p ON p.user_id = u.id
       WHERE u.id = ?`,
    )
    .get(id) as
    | {
        id: string;
        name: string;
        city: string;
        bio: string;
        hourlyRateCents: number;
        sessionLengths: string;
        calendarToken: string;
      }
    | undefined;
  if (!row) return null;
  const reviews = getDb()
    .prepare(
      `SELECT id, rating, body, client_name AS clientName, created_at AS createdAt
       FROM reviews WHERE photographer_id = ? ORDER BY created_at DESC`,
    )
    .all(id) as ReviewItem[];
  const reviewCount = reviews.length;
  const avgRating = reviewCount ? reviews.reduce((sum, review) => sum + review.rating, 0) / reviewCount : null;
  return {
    id: row.id,
    name: row.name,
    city: row.city,
    bio: row.bio,
    hourlyRateCents: row.hourlyRateCents,
    sessionLengths: parseLengths(row.sessionLengths),
    calendarToken: row.calendarToken,
    avgRating,
    reviewCount,
    reviews,
  };
}

export function getOwnProfile(userId: string) {
  return getDb()
    .prepare(
      `SELECT bio, city, hourly_rate_cents AS hourlyRateCents, session_lengths AS sessionLengths, calendar_token AS calendarToken
       FROM photographer_profiles WHERE user_id = ?`,
    )
    .get(userId) as
    | { bio: string; city: string; hourlyRateCents: number; sessionLengths: string; calendarToken: string }
    | undefined;
}

export function describeHours(rules: WeeklyRule[]) {
  if (rules.length === 0) return "Hours not published yet.";
  return [...rules]
    .sort((a, b) => a.dayOfWeek - b.dayOfWeek)
    .map((rule) => `${WEEKDAYS[rule.dayOfWeek]} ${formatTime(rule.startTime)}–${formatTime(rule.endTime)}`)
    .join("\n");
}
