// Self-check for round transitions. Run: npx tsx scripts/check-rounds.ts
import { effectiveRounds, deriveState } from "../src/games/finding-glinda/derive";
import assert from "node:assert";
const ev = (at: string) => ({ id: at, type: "set" as const, holders: ["A"], actor: null, location: null, photoUrl: null, note: null, occurredAt: at, createdAt: at });
// Default months only: Jan 1 should be Dec's grace period, Jan 2 the January game.
const events = [ev("2026-12-05T12:00:00Z")];
assert.equal(deriveState(events, [], [], new Date("2027-01-01T15:00:00Z")).phase, "grace");
const jan2 = deriveState(events, [], [], new Date("2027-01-02T15:00:00Z"));
assert.equal(jan2.phase, "active"); assert.deepEqual(jan2.holders, ["A"]); assert.equal(jan2.deadline?.label, "Photo due");
// GM game ending mid-month: after its grace, the rest of the month runs as a new round.
const gm = [{ id: "g", name: "Short", startsAt: "2026-12-01T05:00:00Z", overtimeAt: "2026-12-05T00:00:00Z", endsAt: "2026-12-05T04:00:00Z", graceEndsAt: "2026-12-06T04:59:59Z", stored: true }];
const after = deriveState(events, [], gm, new Date("2026-12-07T15:00:00Z"));
assert.equal(after.phase, "active"); assert.equal(after.month, "2026-12"); assert.deepEqual(after.holders, ["A"]);
assert.equal(deriveState(events, [], gm, new Date("2026-12-05T15:00:00Z")).phase, "grace");
console.log("rounds ok", effectiveRounds(gm, events, new Date("2026-12-07T15:00:00Z")).map((r) => r.id + " " + r.startsAt).join(" | "));
