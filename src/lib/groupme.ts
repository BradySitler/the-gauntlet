import { effectiveRounds, holdersAt } from "@/games/finding-glinda/derive";
import type { GlindaEvent, Round } from "@/games/finding-glinda/types";
import { getStore } from "./store";

const SITE = "https://the-gauntlet-dun.vercel.app";

/** Posts to the friends' GroupMe as the bot. No-op until GROUPME_BOT_ID is set. Never throws. */
export async function postToGroupMe(text: string) {
  const botId = process.env.GROUPME_BOT_ID;
  if (!botId) return;
  try {
    const res = await fetch("https://api.groupme.com/v3/bots/post", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ bot_id: botId, text }),
    });
    if (!res.ok) console.error("GroupMe post failed", res.status, await res.text());
  } catch (err) {
    console.error("GroupMe post failed", err);
  }
}

// Names stay out on purpose: whose things she is in is secret until the reveal.
export const hideAlert = () => `🕵️ Glinda has been hidden! The hunt is on. ${SITE}`;

const DAY = 24 * 60 * 60 * 1000;

/**
 * Posts "Round Over" once for each round of this game that ended in the last day.
 * Rounds end on a timer, so this runs whenever someone loads the game.
 * shortcut: if nobody opens the site within a day of the end, that round's message is skipped; add a cron if that matters.
 */
export async function announceRoundEnds(gameId: string, rawEvents: GlindaEvent[], storedRounds: Round[], now = new Date()) {
  if (!process.env.GROUPME_BOT_ID) return;
  const n = now.getTime();
  for (const r of effectiveRounds(storedRounds, rawEvents, now)) {
    const end = new Date(r.endsAt).getTime();
    if (end > n || end < n - DAY) continue;
    if (!(await getStore().claimSetting(`groupme_round_over:${gameId}:${r.id}`))) continue;
    await postToGroupMe(roundOverAlert(holdersAt(rawEvents, new Date(end)).holders));
  }
}

export const roundOverAlert = (holders: string[]) =>
  `🏁 Round Over! The last person in custody was: ${holders.length ? holders.join(" & ") : "nobody"}`;
