/** The kinds of honest people read, in the order a person who fits two goes to the first (README.md has each one's rule), and a chosen person. */
import type { Game } from "./features.ts";

export const KINDS = ["new and strong", "back", "improver", "one speed", "tactics", "theory", "one opening", "premove", "mouse-slow", "very slow", "very fast", "control"] as const;
export type Kind = (typeof KINDS)[number];
export interface Chosen { p: number; k: string; kind: Kind; also: Kind[]; /** Read as if rated this (one speed: the weaker speed's middle). */ as?: number; /** Back after a break: how many days it was. */ idle?: number; games: Game[] }
