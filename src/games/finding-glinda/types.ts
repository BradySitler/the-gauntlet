export type EventType =
  | "hide" // Glinda was found in someone's things; they become the holder
  | "tag" // Overtime tag; ownership passes to the tagged player
  | "set" // GM sets the holder directly (start of a month, corrections)
  | "note" // GM note for the log (forgot to carry her, rulings, etc.)
  | "parade"; // Grace-period photo of the final holder parading her around

export type GlindaEvent = {
  id: string;
  type: EventType;
  /** New holder(s) after this event. Two names when she was in a shared spot. Empty for notes. */
  holders: string[];
  /** Who hid her (hide) or who tagged (tag). */
  actor: string | null;
  location: string | null;
  photoUrl: string | null;
  note: string | null;
  /** When it happened in real life (ISO). The GM can backdate this. */
  occurredAt: string;
  createdAt: string;
};

export type Player = {
  id: string;
  name: string;
  active: boolean;
  sort: number;
  /** Email of the account linked to this roster name, if any (GM only). */
  email?: string | null;
};

export type NewEvent = Omit<GlindaEvent, "id" | "createdAt">;

/** One game of Finding Glinda, created by the GM (or a default calendar month). */
export type Round = {
  id: string;
  name: string;
  startsAt: string;
  overtimeAt: string;
  endsAt: string;
  /** After the game ends, the grace period runs until this time. */
  graceEndsAt: string;
  /** False for the automatic calendar-month rounds the app fills in. */
  stored: boolean;
};

export type NewRound = Omit<Round, "id" | "stored">;

export type RequestStatus = "pending" | "accepted" | "rejected";

/** A player's report that they hid Glinda, waiting for the GM. */
export type HideRequest = {
  id: string;
  submitter: string;
  /** Whose things she was hidden in. */
  holders: string[];
  hiddenAt: string;
  location: string | null;
  note: string | null;
  photoUrl: string;
  status: RequestStatus;
  gmNote: string | null;
  eventId: string | null;
  createdAt: string;
  decidedAt: string | null;
};

export type NewRequest = Pick<HideRequest, "submitter" | "holders" | "hiddenAt" | "location" | "note" | "photoUrl">;

/** A login (email + password). Its game seat lives in Membership. */
export type Account = {
  id: string;
  email: string;
  createdAt: string;
};

/** One group playing Finding Glinda. Created by its GM; players join with the code. */
export type Game = {
  id: string;
  name: string;
  /** Join code, up to 10 characters, unique (case-insensitive). */
  code: string;
  createdAt: string;
};

export type Role = "gm" | "player";

/** An account's seat in a game. Each account is in at most one game. */
export type Membership = {
  accountId: string;
  gameId: string;
  role: Role;
  /** Roster name for players; null for the GM. */
  playerName: string | null;
  email?: string;
};
