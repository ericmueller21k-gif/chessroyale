/**
 * What the Control Room's pages ask for and get. `Found`, `Act`, `Preview` and `Done` are the server's own (control-catalog.ts, control.ts);
 * the pages read these and nothing else, so when one changes there, the change here is in this file and server.ts.
 */
import type { ItemLook } from "@chessroyale/core";

/** Who did it, as every log line says. */
export type By = "you" | "claude";

type Color = { id: string; name: string; hex: string };
/** Something that can be given. */
export interface Found {
  kind: "item" | "board" | "king" | "chat" | "crate" | "champion" | "tokens" | "keys" | "coins";
  id: string;
  name: string;
  /** What it is ("Rare · Head"). */
  about: string;
  crates?: string[];
  colors?: Color[];
  colors2?: Color[];
  faces?: { id: string; name: string }[];
  /** The color the words typed picked. */
  color?: string;
  neverTrades?: true;
}
export type Given =
  | { kind: "item"; id: string; color?: string; color2?: string; purity?: number; face?: string }
  | { kind: "shop"; id: string }
  | { kind: "champion"; id: string; chroma: string }
  | { kind: "crate"; id: string; n: number }
  | { kind: "tokens"; id: string; n: number }
  | { kind: "keys" | "coins"; n: number };
export type Taken = { kind: "item"; id: string } | { kind: "champion"; id: string; chroma: string } | { kind: "crate" | "tokens"; id: string; n: number } | { kind: "keys" | "coins"; n: number };
export type Act = { do: "give"; thing: Given; tradeable?: true } | { do: "take"; thing: Taken } | { do: "putBack"; op: string; leg: number } | { do: "undo"; id: string };

/** What an act would do. `look` goes back with the yes, so what was shown is what happens. `limit`: it goes past the day's. */
export type Preview = { ok: true; says: string[]; look: string; limit?: string; today?: { gifts: number; of: number } } | { ok: false; message: string };
/** What came of it. `passkey`: past the day's limit, so it needs a second yes. */
export type Done = { ok: true; id: string; says: string } | { ok: false; message: string; passkey?: true };

export interface Need {
  id: string;
  /** What it is, for its picture; `look`: the player it's about. */
  icon: "player" | "message" | "gift" | "question";
  look?: ItemLook;
  title: string;
  about: string;
  due: string;
  tone: "late" | "soon" | "plain";
  waiting: string;
  /** Where it opens. */
  href: string;
}
/** A line of the log: its words name no one, so the player is beside them. `undo`: null can be undone; a sentence says why not. */
export interface Logged {
  id: string;
  by: By;
  at: number;
  says: string;
  player: { id: string; name: string } | null;
  undo: string | null;
}
export interface HomeAnswer {
  needs: Need[];
  lately: Logged[];
  /** The line under each tile. */
  tiles: { fairplay: string; payments: string; requests: string; events: string; testers: string; site: string };
  /** Requests waiting for him. */
  requests: number;
}

export interface PlayerRow {
  id: string;
  name: string;
  look: ItemLook;
  level: number;
}
export interface StoryRow {
  id: string;
  at: number;
  by?: By;
  says: string;
  why?: string;
  /** The other side of a trade. */
  player?: { id: string; name: string };
  /** Its one button. `no`: why it can't be undone. */
  act?: { kind: "back"; op: string; leg: number } | { kind: "undo"; id: string; no: string | null } | { kind: "open"; label: string; href: string };
}
export interface Owned {
  id: string;
  def: string;
  color: string;
  color2?: string | null;
  blemish: number;
  seed: number;
}
export interface PlayerAnswer extends PlayerRow {
  email: string | null;
  joined: number;
  /** Its public page, on the game's address. */
  profile: string;
  standing: { ok: boolean; line: string };
  coins: number;
  bought: number;
  crates: number;
  keys: number;
  ranks: { mode: string; name: string; emblem: string | null }[];
  story: StoryRow[];
  owns: Owned[];
  matches: { id: string; won: boolean | null; what: string; at: number }[];
  purchases: { id: string; what: string; price: string; at: number }[];
  /** What waits at each of its links. */
  waiting: { payments: number; messages: number };
  links: { fairplay: string; payments: string; trades: string; messages: string };
}
