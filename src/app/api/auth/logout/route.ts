import { cookies } from "next/headers";
import { deleteSession, requestIsSecure, SESSION_COOKIE, sessionCookieOptions } from "@/lib/auth-core";
import { go } from "@/lib/http";

export async function POST(req: Request) {
  const jar = await cookies();
  const sessionId = jar.get(SESSION_COOKIE)?.value;
  if (sessionId) deleteSession(sessionId);
  const response = go(req, "/");
  response.cookies.set(SESSION_COOKIE, "", { ...sessionCookieOptions(requestIsSecure(req)), maxAge: 0 });
  return response;
}
