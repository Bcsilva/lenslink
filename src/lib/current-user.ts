import { cookies } from "next/headers";
import { getUserBySession, SESSION_COOKIE, type User } from "./auth-core";

export async function getCurrentUser(): Promise<User | null> {
  const jar = await cookies();
  const sessionId = jar.get(SESSION_COOKIE)?.value;
  if (!sessionId) return null;
  return getUserBySession(sessionId);
}
