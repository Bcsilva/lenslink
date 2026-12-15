import { NextResponse } from "next/server";

export function go(req: Request, path: string) {
  if (!path.startsWith("/") || path.startsWith("//")) {
    return NextResponse.redirect(new URL("/", req.url), 303);
  }
  return NextResponse.redirect(new URL(path, req.url), 303);
}

export function withMessage(path: string, key: "error" | "notice", message: string) {
  const url = new URL(path, "http://lenslink.local");
  url.searchParams.set(key, message);
  return `${url.pathname}${url.search}`;
}
