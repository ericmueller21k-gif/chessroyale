/**
 * What a 1 v 1 tells you besides the board (Dec 30; docs/decisions/2026-12-30-1v1-feel.md), read off the session's snapshot so every
 * screen of a game gets it (screens/Duel.tsx DuelFront): the sounds for your own clock running low, a draw offered to you and a drawn game;
 * the last position held a moment as a game is drawn; and the browser tab's title while you're in another tab.
 */
import { useLayoutEffect, useRef, useState } from "preact/hooks";
import { RANKED_1V1, duelControl } from "@chessroyale/core";
import { other, type Color, type DuelReason } from "@chessroyale/chess/duel";
import { clockAt, type DuelSnapshot } from "./duel.ts";
import { pageWindow } from "./fit/page.ts";
import { play, type SoundName } from "./sound.ts";
import { t, type Key } from "./i18n/index.ts";

/** Your clock is low from here down (ms), in the game's time control. */
export function lowTimeMs(control: string | null): number {
  const { bulletSeconds, seconds } = RANKED_1V1.lowTime;
  return (control && duelControl(control)?.name === "Bullet" ? bulletSeconds : seconds) * 1000;
}

/** One game's sounds, each once as it comes: nothing for what was already so when the screen first saw the game (a reload). */
export class DuelCues {
  /** Your clock as it was last seen, above the mark; null once its sound has played. */
  private above: boolean | null = false;
  private offered: boolean | null = null;
  private playing = false;
  private plies: number | null = null;
  /** Whose move, played just now as this screen watched, gave check (mate isn't one): on the one step that first sees it, else null. A check's sound, or a champion's cheer for yours, starts here. */
  check: Color | null = null;

  /** The sounds due as the game stands `now`. */
  step(s: DuelSnapshot, now: number): SoundName[] {
    const due: SoundName[] = [];
    const on = s.phase === "play" && !s.end;
    if (on && s.running && this.above !== null) {
      const high = clockAt(s, s.you, now) > lowTimeMs(s.control);
      if (this.above && !high) {
        due.push("duelLow");
        this.above = null;
      } else this.above = high;
    }
    const played = on && this.plies !== null && s.moves.length > this.plies;
    this.check = played && s.sans.at(-1)?.endsWith("+") ? (s.moves.length % 2 ? "w" : "b") : null;
    this.plies = on ? s.moves.length : null;
    const offered = on && s.drawOffer === other(s.you);
    if (offered && this.offered === false) due.push("duelOffer");
    if (on) this.offered = offered;
    if (this.playing && drawn(s)) due.push("duelDraw");
    this.playing = on || (this.playing && !s.end);
    return due;
  }
}

const drawn = (s: Pick<DuelSnapshot, "end">) => s.end?.result === "1/2-1/2";

/** The tab's title while the page is hidden (null: the page's own): the game just found, until you've looked; then your move. A person's game only. */
export function tabWords(s: DuelSnapshot, looked: boolean): Key | null {
  if (!s.code || s.end || s.gone || s.back) return null;
  if (s.phase === "play") return s.moves.length % 2 === (s.you === "w" ? 0 : 1) && !s.pending ? "duel.yourMove" : !looked && s.moves.length < 2 ? "duel.tabFound" : null;
  return looked || s.phase === "over" ? null : "duel.tabFound";
}

/** The page's own title, kept while a game's words are in its place. (The page's, in a fitted window too: the frame's shows nowhere, fit/page.ts.) */
let own: string | null = null;
function setTab(words: string | null) {
  if (words !== null) {
    const tab = pageWindow().document;
    own ??= tab.title;
    tab.title = words;
  } else if (own !== null) {
    pageWindow().document.title = own;
    own = null;
  }
}

/** The game's sounds and the tab's title, on every drawing of its screen. `game`: the session (another one starts afresh). */
export function useDuelCues(game: object | null, s: DuelSnapshot | undefined, now: number): void {
  const of = useRef<{ game: object | null; cues: DuelCues; looked: boolean }>({ game: null, cues: new DuelCues(), looked: false });
  if (of.current.game !== game) of.current = { game, cues: new DuelCues(), looked: false };
  useLayoutEffect(() => {
    if (!s) return;
    for (const name of of.current.cues.step(s, now)) play(name);
  });
  const latest = useRef(s);
  latest.current = s;
  useLayoutEffect(() => {
    const show = () => {
      const hidden = document.visibilityState === "hidden";
      if (!hidden && latest.current) of.current.looked = true;
      const words = hidden && latest.current ? tabWords(latest.current, of.current.looked) : null;
      setTab(words && t(words));
    };
    show();
    document.addEventListener("visibilitychange", show);
    return () => document.removeEventListener("visibilitychange", show);
  });
  useLayoutEffect(() => () => setTab(null), []);
}

/** A drawn game's reason, short enough for the status line. */
const DRAWN: Partial<Record<DuelReason, Key>> = {
  stalemate: "duel.drawStalemate",
  repetition: "duel.drawRepetition",
  fifty_moves: "duel.drawFifty",
  insufficient_material: "duel.drawNoMate",
  timeout_vs_insufficient: "duel.drawNoMate",
  agreement: "duel.drawAgreed",
};

/**
 * A game this screen saw being played has just been drawn: why, for the status line, while its last position stays on the board
 * (RANKED_1V1.drawHoldMs); null otherwise, and from then on. (A win is held by the finisher: duel-finisher.ts.)
 */
export function useDrawHold(s: DuelSnapshot): string | null {
  const seen = useRef(false);
  const [done, setDone] = useState(false);
  if (s.phase === "play" && !s.end) seen.current = true;
  const held = seen.current && drawn(s) && !done;
  useLayoutEffect(() => {
    if (!held) return;
    const id = setTimeout(() => setDone(true), RANKED_1V1.drawHoldMs);
    return () => clearTimeout(id);
  }, [held]);
  const key = held && DRAWN[s.end!.reason];
  return key ? t(key) : null;
}
