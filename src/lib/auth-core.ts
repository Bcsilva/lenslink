import bcrypt from "bcryptjs";
import { getDb } from "./db";
import { newId, newToken } from "./ids";
import { parseDollarsToCents, SESSION_LENGTHS, validateEmail, validatePhone } from "./rules";

export const SESSION_COOKIE = "ll_session";
export const SESSION_MAX_AGE = 60 * 60 * 24 * 30;

export type Role = "client" | "photographer";

export type User = {
  id: string;
  email: string;
  role: Role;
  name: string;
  phone: string;
};

export function sessionCookieOptions(secure = false) {
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    path: "/",
    maxAge: SESSION_MAX_AGE,
    secure,
  };
}

export function requestIsSecure(req: Request) {
  return new URL(req.url).protocol === "https:";
}

export function getUserBySession(sessionId: string): User | null {
  const row = getDb()
    .prepare(
      `SELECT u.id, u.email, u.role, u.name, u.phone
       FROM sessions s
       JOIN users u ON u.id = s.user_id
       WHERE s.id = ? AND s.expires_at > ?`,
    )
    .get(sessionId, new Date().toISOString()) as User | undefined;
  return row ?? null;
}

export function createSession(userId: string) {
  const id = newId("ses");
  const expires = new Date(Date.now() + SESSION_MAX_AGE * 1000).toISOString();
  getDb().prepare("INSERT INTO sessions (id, user_id, expires_at) VALUES (?, ?, ?)").run(id, userId, expires);
  return id;
}

export function deleteSession(sessionId: string) {
  getDb().prepare("DELETE FROM sessions WHERE id = ?").run(sessionId);
}

export type LoginAccount = { id: string; name: string; role: Role };

export function loginUser(
  email: string,
  password: string,
  accountId = "",
): { ok: true; sessionId: string; user: User } | { ok: false; error: string; accounts?: LoginAccount[] } {
  const normalized = email.trim().toLowerCase();
  const rows = getDb()
    .prepare("SELECT id, email, password_hash, role, name, phone FROM users WHERE email = ?")
    .all(normalized) as (User & { password_hash: string })[];
  const matches = rows.filter((row) => bcrypt.compareSync(password, row.password_hash));
  if (matches.length === 0) return { ok: false, error: "Email or password is wrong." };
  const chosen = matches.length === 1 ? matches[0] : matches.find((row) => row.id === accountId);
  if (!chosen) {
    return {
      ok: false,
      error: "That email and password match more than one account. Choose which one to open.",
      accounts: matches.map((row) => ({ id: row.id, name: row.name, role: row.role })),
    };
  }
  const user: User = { id: chosen.id, email: chosen.email, role: chosen.role, name: chosen.name, phone: chosen.phone };
  return { ok: true, sessionId: createSession(user.id), user };
}

export type SignupInput = {
  role: string;
  name: string;
  email: string;
  password: string;
  phone: string;
  city: string;
  bio: string;
  hourlyRate: string;
};

export function signup(input: SignupInput): { ok: true; userId: string; role: Role } | { ok: false; error: string } {
  const role = input.role === "photographer" ? "photographer" : input.role === "client" ? "client" : null;
  if (!role) return { ok: false, error: "Choose client or photographer." };
  const name = input.name.trim();
  if (name.length < 2 || name.length > 80) return { ok: false, error: "Enter your name." };
  const email = input.email.trim().toLowerCase();
  if (!validateEmail(email)) return { ok: false, error: "Enter a valid email." };
  if (input.password.length < 8 || input.password.length > 200) {
    return { ok: false, error: "Use a password of at least 8 characters." };
  }
  const phone = input.phone.trim();
  if (phone && validatePhone(phone)) return { ok: false, error: validatePhone(phone) ?? "Enter a valid phone." };

  let city = "";
  let bio = "";
  let rate = 0;
  if (role === "photographer") {
    city = input.city.trim();
    bio = input.bio.trim();
    if (city.length < 2 || city.length > 80) return { ok: false, error: "Enter the city you work in." };
    if (bio.length < 20 || bio.length > 800) {
      return { ok: false, error: "Add a short bio, at least a sentence, so clients know what you shoot." };
    }
    const parsed = parseDollarsToCents(input.hourlyRate);
    if (parsed == null) return { ok: false, error: "Enter an hourly rate between $1 and $10,000." };
    rate = parsed;
  }

  const id = newId("usr");
  const now = new Date().toISOString();
  const hash = bcrypt.hashSync(input.password, 10);
  const run = getDb().transaction(() => {
    getDb()
      .prepare(
        `INSERT INTO users (id, email, password_hash, role, name, phone, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(id, email, hash, role, name, phone, now);
    if (role === "photographer") {
      getDb()
        .prepare(
          `INSERT INTO photographer_profiles
            (user_id, bio, city, hourly_rate_cents, session_lengths, calendar_token)
           VALUES (?, ?, ?, ?, ?, ?)`,
        )
        .run(id, bio, city, rate, JSON.stringify([60, 120]), newToken());
    }
  });
  run.immediate();
  return { ok: true, userId: id, role };
}

export function updateAccount(userId: string, input: { name: string; phone: string }) {
  const name = input.name.trim();
  if (name.length < 2 || name.length > 80) return { ok: false as const, error: "Enter your name." };
  const phone = input.phone.trim();
  if (phone) {
    const phoneError = validatePhone(phone);
    if (phoneError) return { ok: false as const, error: phoneError };
  }
  getDb().prepare("UPDATE users SET name = ?, phone = ? WHERE id = ?").run(name, phone, userId);
  return { ok: true as const };
}

export function updatePhotographerProfile(
  userId: string,
  input: { bio: string; city: string; hourlyRate: string; lengths: number[] },
) {
  const city = input.city.trim();
  const bio = input.bio.trim();
  if (city.length < 2 || city.length > 80) return { ok: false as const, error: "Enter the city you work in." };
  if (bio.length < 20 || bio.length > 800) return { ok: false as const, error: "Bio should be one sentence or a bit more." };
  const rate = parseDollarsToCents(input.hourlyRate);
  if (rate == null) return { ok: false as const, error: "Enter an hourly rate between $1 and $10,000." };
  const lengths = [...new Set(input.lengths.filter((length) => (SESSION_LENGTHS as readonly number[]).includes(length)))].sort(
    (a, b) => a - b,
  );
  if (lengths.length === 0) return { ok: false as const, error: "Choose at least one session length." };
  const info = getDb()
    .prepare(
      `UPDATE photographer_profiles
       SET bio = ?, city = ?, hourly_rate_cents = ?, session_lengths = ?
       WHERE user_id = ?`,
    )
    .run(bio, city, rate, JSON.stringify(lengths), userId);
  if (info.changes !== 1) return { ok: false as const, error: "Photographer profile not found." };
  return { ok: true as const };
}

