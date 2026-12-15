import { randomBytes } from "node:crypto";

export function newId(prefix: string) {
  return `${prefix}_${randomBytes(9).toString("hex")}`;
}

export function newToken() {
  return randomBytes(24).toString("hex");
}
