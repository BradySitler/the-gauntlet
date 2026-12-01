import "server-only";
import { cookies } from "next/headers";
import { createHmac, timingSafeEqual } from "crypto";

const COOKIE = "gm_session";

function secret() {
  return process.env.GM_PASSWORD || "glinda";
}

function token() {
  return createHmac("sha256", secret()).update("finding-glinda-gm").digest("hex");
}

export function checkPassword(pw: string) {
  const a = Buffer.from(pw);
  const b = Buffer.from(secret());
  return a.length === b.length && timingSafeEqual(a, b);
}

export async function isGM() {
  const c = (await cookies()).get(COOKIE)?.value;
  return !!c && c === token();
}

export async function signIn() {
  (await cookies()).set(COOKIE, token(), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 90,
  });
}

export async function signOut() {
  (await cookies()).delete(COOKIE);
}

export function unauthorized() {
  return Response.json({ error: "Game Master sign-in required" }, { status: 401 });
}
