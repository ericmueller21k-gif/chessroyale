import { nameOf, type ElementNote } from "./find-element.ts";

/**
 * What a request to change a page holds (the Control Room, Dec 31; docs/areas/control-room.md): the screen, and everything drawn on it or
 * tried on it, as facts. Everything is in the shown screen's own pixels (a phone's 390 × 844), never the pixels of the page that shows it.
 */

/** Where the marks were made: a key size's name, light or dark. */
export interface Shown {
  /** The scene (scenes.ts) it was opened from, if it was one. */
  scene?: string;
  /** The address the game was at when he sent it, and its step (front-steps.ts), so a screen walked to can be opened again. */
  path: string;
  front?: unknown;
  size: string;
  theme: "light" | "dark";
}

/** The element a mark was made on, so the mark follows it and the reader knows what it points at. */
export interface On {
  el: ElementNote;
}
export type Pt = [number, number];

export type Mark =
  | { id: number; kind: "pen"; size: string; pts: Pt[]; on?: On }
  | { id: number; kind: "arrow" | "box"; size: string; from: Pt; to: Pt; on?: On }
  | { id: number; kind: "note"; size: string; at: Pt; text: string; on?: On };

export type Edit =
  /** New words in place of a text: which text of the element (0 the first). */
  | { id: number; kind: "words"; el: ElementNote; nth: number; was: string; now: string }
  /** A thing moved (px), made bigger or smaller (1 as it is) or hidden, with what he says about it. */
  | { id: number; kind: "thing"; el: ElementNote; dx: number; dy: number; scale: number; hidden: boolean; say: string };

export interface Changes {
  marks: Mark[];
  edits: Edit[];
}
export const NO_CHANGES: Changes = { marks: [], edits: [] };

const where = (dx: number, dy: number): string =>
  [dx ? `${Math.abs(dx)} px ${dx > 0 ? "right" : "left"}` : "", dy ? `${Math.abs(dy)} px ${dy > 0 ? "down" : "up"}` : ""].filter(Boolean).join(" and ");

/** One change in plain words: his list, and the first thing a helper reads. */
export function sayMark(m: Mark, all: readonly Mark[]): string {
  const on = m.on ? nameOf(m.on.el) : "";
  if (m.kind === "note") return `Note ${all.filter((x) => x.kind === "note").indexOf(m) + 1}${on ? ` on ${on}` : ""}: ${m.text || "(empty)"}`;
  if (m.kind === "arrow") return `An arrow${on ? ` to ${on}` : ""}`;
  if (m.kind === "box") return `A box${on ? ` around ${on}` : ""}`;
  return `A drawing${on ? ` on ${on}` : ""}`;
}
export function sayEdit(e: Edit): string {
  if (e.kind === "words") return `New words: “${e.was.trim()}” becomes “${e.now.trim()}”`;
  const did = [
    e.hidden ? "hidden" : "",
    e.scale !== 1 ? `${e.scale > 1 ? "bigger" : "smaller"} (${Math.round(e.scale * 100)}%)` : "",
    e.dx || e.dy ? `moved ${where(e.dx, e.dy)}` : "",
  ].filter(Boolean);
  const name = nameOf(e.el);
  return `${name[0]!.toUpperCase()}${name.slice(1)}: ${did.join(", ") || "picked"}${e.say ? `. ${e.say}` : ""}`;
}
/** An edit that changes nothing any more (made bigger, then smaller again). */
export const isNothing = (e: Edit): boolean => (e.kind === "words" ? e.now === e.was : !e.dx && !e.dy && e.scale === 1 && !e.hidden && !e.say);
