/**
 * The winner's champion on a ranked 1 v 1's final board (Dec 28; docs/decisions/2026-12-28-finisher-1v1.md): whose he is, and when his part
 * plays. Only a picture: the result, the rank, the rewards and the next search never wait for him, only a phone's end page, which any tap
 * outside the chat opens. components/BoardFinisher.tsx draws him.
 */
import { useEffect, useLayoutEffect, useRef, useState } from "preact/hooks";
import { FINISHER } from "@chessroyale/core";
import type { Color } from "@chessroyale/chess/duel";
import type { MatchChat } from "./chat.ts";
import { askDuelChampion } from "./champion-load.ts";
import { isRetired } from "./champion-on.ts";
import { lookOf } from "./champion-tab/figures.ts";
import { isChampion } from "./characters/champion-voices.ts";
import { championHere, type Champion } from "./characters/champions.ts";
import type { DuelSnapshot } from "./duel.ts";

export interface FinisherWho {
  c: Champion;
  /** The look he's drawn in (sprite.ts `looks`; undefined, his own colors). */
  look: string | undefined;
  /** Whose king falls. */
  loser: Color;
}

type Game = Pick<DuelSnapshot, "code" | "bot" | "town" | "players" | "end">;
/** A game against a person, through the server: never a bot's, a town table's bot's or the tutorial's. */
const counts = (s: Pick<Game, "code" | "bot" | "town">) => !!s.code && !s.bot && !s.town;

/**
 * Who finishes the losing king: the winner's champion as the server read him, in his color; the God King in the winner's armor for none, or
 * one this page doesn't know. Null, nothing plays: a draw, a game called off or never come to, no server's game, or his file isn't here.
 */
export function finisherOf(s: Game): FinisherWho | null {
  if (!counts(s) || !s.end || !["checkmate", "resign", "timeout"].includes(s.end.reason)) return null;
  const winner: Color | null = s.end.result === "1-0" ? "w" : s.end.result === "0-1" ? "b" : null;
  if (!winner) return null;
  const loser: Color = winner === "w" ? "b" : "w";
  const worn = s.players[winner].champion;
  if (!worn || !isChampion(worn.champion) || worn.champion === "god-king") {
    const king = championHere("god-king");
    return king && !isRetired(king.id) ? { c: king, look: winner === "b" ? "black" : undefined, loser } : null;
  }
  const c = championHere(worn.champion);
  return c && !isRetired(c.id) ? { c, look: lookOf(worn.chroma, worn.colors), loser } : null;
}

/** Asks for both players' champions as they meet (or as a game under way is opened), so the winner's is here when it ends. */
export function useDuelChampions(s: Game | undefined): void {
  const on = !!s && counts(s) && !s.end && !!s.players.w.uid && !!s.players.b.uid;
  const [w, b] = on ? [s.players.w.champion?.champion ?? "", s.players.b.champion?.champion ?? ""] : [null, null];
  useEffect(() => {
    if (w !== null && b !== null) void askChampions(w, b);
  }, [w, b]);
}
const askChampions = (w: string, b: string) => Promise.all([...new Set([w, b])].map((id) => askDuelChampion(id || undefined)));

/** Both champions for a game played in Focus mode, asked for as it ends (components/DuelScreen.tsx): settled once they're in, or won't come. */
export async function championsAhead(s: Game): Promise<void> {
  if (counts(s) && s.players.w.uid && s.players.b.uid) await askChampions(s.players.w.champion?.champion ?? "", s.players.b.champion?.champion ?? "");
}

/** He's the winner's, if this screen saw the game being played (or Focus mode's did, `played`): once, as it ends (never for a page opened or loaded again on a finished game). */
export function useFinisher(s: Game & Pick<DuelSnapshot, "phase">, may: () => boolean = () => true, played = false): FinisherWho | null {
  const seen = useRef(played);
  const who = useRef<FinisherWho | null | undefined>(undefined);
  if (s.phase === "play" && !s.end) seen.current = true;
  if (s.phase === "over" && s.end && who.current === undefined) {
    try {
      who.current = seen.current && may() ? finisherOf(s) : null;
    } catch (e) {
      console.warn("finisher", e);
      who.current = null;
    }
  }
  return who.current ?? null;
}

const FIELD = "input, textarea, [contenteditable]";
const WINDOW = '[role="dialog"], [role="alertdialog"]';
/** The player is at the chat's field: typing never loses its place to him. */
const typing = (): boolean => {
  const on = document.activeElement;
  return !!on?.matches(FIELD) && !!on.closest(".dv-chat");
};
/** As the game ends on a phone: no window is open over the board, and the chat's box isn't in use (its field, its words, its emoji or its lines). */
export const boardFree = (chat: Pick<MatchChat, "typeBar"> | null | undefined): boolean => {
  const bar = chat?.typeBar;
  // (Only a window that shows: the "Turn your phone upright" one is always in the page, hidden.)
  const open = [...document.querySelectorAll(WINDOW)].some((w) => w.getClientRects().length > 0);
  return !typing() && !bar?.draft.trim() && !bar?.picker && !bar?.quick && !open;
};

/** A phone's keyboard closes a moment before the tap that closed it is a click: the page waits this long, so that tap never lands on it. */
const BLUR_MS = 300;
/** After a tap or a key in the chat, the page waits this long: the player's next one is likely the chat's too. */
const CHAT_MS = 1_500;

/**
 * A phone's board held for him (`on`), until he's done or a tap: what it takes to open the end page. A tap in the chat or in a window is its
 * own; any other opens the page and does nothing else. Words being typed in the chat when he's done keep the board until they're sent or
 * cleared, or the field is left (its emoji or its lines open count as the field); the field alone, empty, as after a line sent, doesn't.
 */
export function useHold(on: boolean, chat: Pick<MatchChat, "typeBar"> | null | undefined): { held: boolean; done: () => void } {
  const [open, setOpen] = useState(false);
  // (Held once: a tablet turned to a computer's layout has its end page, and keeps it when it's turned back.)
  const from = useRef(0);
  const turned = useRef(false);
  if (from.current && !on) turned.current = true;
  const held = on && !open && !turned.current;
  // (From the first drawing: the listeners can come much later on a busy phone, and a tap was then taken for the last move's own.)
  if (held) from.current ||= performance.now();
  const over = useRef(false);
  const chatUntil = useRef(0);
  const writing = () => !!chat?.typeBar.draft.trim() && (typing() || chat.typeBar.picker || chat.typeBar.quick);
  const done = () => {
    over.current = true;
    if (!writing() && performance.now() >= chatUntil.current) setOpen(true);
  };
  useLayoutEffect(() => {
    if (!held) return;
    // (The chat used, or its field left: looked at a moment later, once its words are in the chat.)
    let look: ReturnType<typeof setTimeout> | undefined;
    const after = (ms: number) => {
      chatUntil.current = performance.now() + ms;
      clearTimeout(look);
      look = setTimeout(() => over.current && !writing() && setOpen(true), ms);
    };
    const tap = (e: MouseEvent) => {
      const at = (e.target as Element | null)?.closest?.(`.dv-chat, ${WINDOW}`);
      if (at) return void (at.matches(".dv-chat") && after(CHAT_MS));
      e.preventDefault();
      e.stopPropagation();
      if (performance.now() - from.current >= FINISHER.board.tapAfterMs) setOpen(true);
    };
    const typed = () => after(CHAT_MS);
    const left = () => after(BLUR_MS);
    // (Whatever becomes of his drawing, a page hidden all along too: the end page opens.)
    const late = setTimeout(done, FINISHER.board.mostMs);
    document.addEventListener("click", tap, true);
    document.addEventListener("input", typed);
    for (const s of ["focusout", "submit"]) document.addEventListener(s, left);
    return () => {
      clearTimeout(late);
      clearTimeout(look);
      document.removeEventListener("click", tap, true);
      document.removeEventListener("input", typed);
      for (const s of ["focusout", "submit"]) document.removeEventListener(s, left);
    };
  }, [held]);
  return { held, done };
}
