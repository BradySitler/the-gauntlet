import "server-only";
import type { Membership } from "@/games/finding-glinda/types";

const SITE = "https://the-gauntlet-dun.vercel.app";

/** Emails each GM of a game. No-op until RESEND_API_KEY and MAIL_FROM are set. Never throws. */
export async function emailGMs(members: Membership[], subject: string, text: string) {
  const key = process.env.RESEND_API_KEY;
  const from = process.env.MAIL_FROM;
  const to = members.filter((m) => m.role === "gm" && m.email).map((m) => m.email!);
  if (!key || !from || to.length === 0) return;
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({ from, to, subject, text }),
    });
    if (!res.ok) console.error("Email failed", res.status, await res.text());
  } catch (err) {
    console.error("Email failed", err);
  }
}

export const hideRequestEmail = (gameName: string) => ({
  subject: `Hide request in ${gameName}`,
  text: `A player just filed a hide request in ${gameName}. Open the GM page to accept or reject it:\n\n${SITE}\n`,
});
