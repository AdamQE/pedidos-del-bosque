import { cookies } from "next/headers";
import { createHmac, timingSafeEqual } from "node:crypto";
import { SESSION_COOKIE, getSessionSecret } from "./config";

function sign(value: string) {
  return createHmac("sha256", getSessionSecret()).update(value).digest("hex");
}

export function createSessionValue(adminId: string) {
  const payload = Buffer.from(JSON.stringify({ adminId, createdAt: Date.now() })).toString("base64url");
  return `${payload}.${sign(payload)}`;
}

export function readSessionValue(value?: string) {
  if (!value) return null;
  const [payload, signature] = value.split(".");
  if (!payload || !signature) return null;

  const expected = sign(payload);
  const safe =
    expected.length === signature.length &&
    timingSafeEqual(Buffer.from(expected, "hex"), Buffer.from(signature, "hex"));

  if (!safe) return null;

  try {
    const parsed = JSON.parse(Buffer.from(payload, "base64url").toString("utf8")) as { adminId: string };
    return parsed.adminId;
  } catch {
    return null;
  }
}

export async function requireAdmin() {
  const store = await cookies();
  const adminId = readSessionValue(store.get(SESSION_COOKIE)?.value);

  if (!adminId) {
    throw new Error("UNAUTHORIZED");
  }

  return adminId;
}
