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
