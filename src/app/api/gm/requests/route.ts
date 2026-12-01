import { isGM, unauthorized } from "@/lib/auth";
import { getStore } from "@/lib/store";
import { hideAlert, postToGroupMe } from "@/lib/groupme";
import { after } from "next/server";

export async function GET() {
  if (!(await isGM())) return unauthorized();
  return Response.json(await getStore().listRequests());
}

/** Accept (logs the hide) or reject a request. */
export async function POST(req: Request) {
  if (!(await isGM())) return unauthorized();
  const { id, action, gmNote } = await req.json().catch(() => ({}));
  const store = getStore();
  const r = (await store.listRequests()).find((x) => x.id === id);
  if (!r) return Response.json({ error: "Request not found" }, { status: 404 });
  if (r.status !== "pending") return Response.json({ error: `Already ${r.status}` }, { status: 409 });
  const note = typeof gmNote === "string" && gmNote.trim() ? gmNote.trim().slice(0, 300) : null;
  if (action === "reject") {
    await store.decideRequest(r.id, "rejected", note, null);
    return Response.json({ ok: true });
  }
  if (action !== "accept") return Response.json({ error: "Unknown action" }, { status: 400 });
  const e = await store.addEvent({
    type: "hide",
    holders: r.holders,
    actor: r.submitter,
    location: r.location,
    photoUrl: r.photoUrl,
    note: r.note,
    occurredAt: r.hiddenAt,
  });
  await store.decideRequest(r.id, "accepted", note, e.id);
  after(() => postToGroupMe(hideAlert()));
  return Response.json({ ok: true, event: e });
}
