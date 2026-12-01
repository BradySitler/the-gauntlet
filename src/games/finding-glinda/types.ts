export type EventType =
  | "hide" // Glinda was found in someone's things; they become the holder
  | "tag" // Overtime tag; ownership passes to the tagged player
  | "set" // GM sets the holder directly (start of a month, corrections)
  | "note"; // GM note for the log (forgot to carry her, rulings, etc.)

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
};

export type NewEvent = Omit<GlindaEvent, "id" | "createdAt">;
