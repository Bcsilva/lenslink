import { getDb } from "./db";
import { buildIcs, type IcsEvent } from "./ics";

export function renderFeed(token: string) {
  if (!/^[a-f0-9]{20,80}$/.test(token)) return null;
  const profile = getDb()
    .prepare(
      `SELECT p.user_id AS userId, u.name AS name
       FROM photographer_profiles p
       JOIN users u ON u.id = p.user_id
       WHERE p.calendar_token = ?`,
    )
    .get(token) as { userId: string; name: string } | undefined;
  if (!profile) return null;
  const rows = getDb()
    .prepare(
      `SELECT id, date, start_time AS startTime, end_time AS endTime, ends_at AS endsAt,
              status, location, note, client_name AS clientName, client_phone AS clientPhone
       FROM bookings
       WHERE photographer_id = ? AND status IN ('requested', 'upcoming')
       ORDER BY starts_at`,
    )
    .all(profile.userId) as Array<{
      id: string;
      date: string;
      startTime: string;
      endTime: string;
      endsAt: string;
      status: "requested" | "upcoming";
      location: string;
      note: string;
      clientName: string;
      clientPhone: string;
    }>;
  const events: IcsEvent[] = rows.map((row) => ({
    id: row.id,
    date: row.date,
    startTime: row.startTime,
    endDate: row.endsAt.slice(0, 10),
    endTime: row.endTime,
    status: row.status,
    summary: `${row.status === "requested" ? "Request" : "Session"} with ${row.clientName}`,
    location: row.location,
    description: `${row.note}\nClient phone: ${row.clientPhone}`,
  }));
  return buildIcs(`Lenslink — ${profile.name}`, events);
}
