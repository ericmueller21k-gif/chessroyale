import { useEffect } from "preact/hooks";
import { TOWER_BANTER_PACE as PACE } from "@chessroyale/core";
import { TOWER_BANTER } from "./characters/tower-banter.ts";
import { sideOf } from "./boss-side.ts";
import { momentsOf, turnMomentsOf } from "./components/BossPowers.tsx";
import type { GameView } from "./game.ts";
import { kingFallen, kingVoice } from "./godKing.ts";
import { pacedLine } from "./paced-line.ts";
import { CHATTER, bossVoice } from "./speech.tsx";

/**
 * The bosses talk to each other on a Battle Tower floor of several (Eric, Nov 21: "they talk amongst each other a bit"; shown since Dec 21,
 * docs/decisions/2026-12-21-boss-banter.md). An exchange is two lines of TOWER_BANTER: one boss's to another, then that one's answer, each
 * in its speaker's own bubble (its key starts with his id: TowerBar's speakerOf). The pace is TOWER_BANTER_PACE.
 *
 * - **When:** only on your own turn, with no line up from a boss or the God King and enough of your clock left (`banterRoom`). So never
 *   over a power's line, a cast, a low clock or a Last Stand. Said at the lowest priority (CHATTER): any other line of the bosses' cuts in
 *   on it, and it's taken off as a power begins (`castOn`).
 * - **Which:** never the same exchange twice in a climb (`BanterMemory`, kept on this device), lines not yet heard first.
 * - Each player's own device picks, alone or in a party: nothing judged or scored reads it.
 */
export interface Exchange {
  /** Its name in the memory: "ginger>clown:0/2" (who opens, to whom, which line, which answer). */
  id: string;
  from: string;
  to: string;
  line: string;
  answer: string;
}

/** How many rows of at most `chars` characters a text wraps to. */
export function rowsOf(text: string, chars: number): number {
  let rows = 1;
  let at = 0;
  for (const word of text.split(" ")) {
    if (at && at + 1 + word.length > chars) [rows, at] = [rows + 1, word.length];
    else at += (at ? 1 : 0) + word.length;
  }
  return rows;
}

/** A line in the boxes a phone's bar says it in: as many whole sentences in each as fit one (PACE.page). A computer's box holds them all. */
export function pagesOf(line: string): string[] {
  const pages: string[] = [];
  for (const s of line.match(/[^.!?]+[.!?]+\)?/g) ?? [line]) {
    const more = pages.length ? `${pages.at(-1)} ${s.trim()}` : "";
    if (more && rowsOf(more, PACE.page.chars) <= PACE.page.rows) pages[pages.length - 1] = more;
    else pages.push(s.trim());
  }
  return pages;
}

/** A line as it's typed and held, and how long it's up (ms). */
const paced = (line: string) => pacedLine(pagesOf(line), PACE.pace);
export const banterMs = (line: string) => paced(line).holdMs;

/** The exchanges heard in the climb under way, and the floor it was on. */
export interface BanterMemory {
  floor: number;
  said: string[];
}

type Table = Readonly<Record<string, Readonly<Record<string, readonly string[]>>>>;

/** An exchange for a floor of `bosses`, none in `said`, those whose lines were heard least first; null once every one was heard. */
export function pickExchange(bosses: readonly string[], said: readonly string[], rng: () => number = Math.random, table: Table = TOWER_BANTER): Exchange | null {
  const heard = new Map<string, number>();
  const hear = (l: string) => heard.set(l, (heard.get(l) ?? 0) + 1);
  const all: (Exchange & { lines: [string, string] })[] = [];
  for (const from of bosses)
    for (const to of bosses) {
      if (from === to) continue;
      (table[from]?.[to] ?? []).forEach((line, i) => (table[to]?.[from] ?? []).forEach((answer, j) => all.push({ id: `${from}>${to}:${i}/${j}`, from, to, line, answer, lines: [`${from}>${to}:${i}`, `${to}>${from}:${j}`] })));
    }
  const had = new Set(said);
  for (const x of all) if (had.has(x.id)) x.lines.forEach(hear);
  const left = all.filter((x) => !had.has(x.id));
  const count = (x: (typeof all)[number]) => (heard.get(x.lines[0]) ?? 0) + (heard.get(x.lines[1]) ?? 0);
  const least = Math.min(...left.map(count));
  const pool = left.filter((x) => count(x) === least);
  if (!pool.length) return null;
  const { lines: _, ...pick } = pool[Math.min(pool.length - 1, Math.floor(rng() * pool.length))]!;
  return pick;
}

/** The time left of your turn (ms) if the bosses may chat now: your own move on a floor of several, settled, nothing else going on; else null. */
export function banterRoom(m: Pick<GameView, "boss" | "phase" | "tower" | "towerParty" | "scripted">, now: number): number | null {
  const p = m.phase;
  // (A tutorial's floor has none: it would cover what's lit, and count as heard in your real climb.)
  if (m.scripted || !m.boss || !(m.tower || m.towerParty) || !sideOf(m.boss) || m.boss.result) return null;
  if (p.kind !== "play" || p.strike || p.stall || now < p.startsAt + PACE.settleMs) return null;
  return Math.max(0, p.deadline - now);
}

/** Whether a power, an ultimate or the God King's own move or strike is on the screen, or about to be on this one: no small talk over it. */
export function castOn(m: Pick<GameView, "boss" | "phase">): boolean {
  const p = m.phase;
  if (p.kind === "reveal") return !!(p.mine.king || p.mine.lastStand);
  if (p.kind !== "boss") return p.kind !== "play" && p.kind !== "scoring";
  if (p.intro || p.lights || p.rush || p.dodge || p.stack || p.fall || p.timeUp) return true;
  return (p.thinking ? turnMomentsOf(p.boss) : momentsOf(p.boss, p.until)).length > 0;
}

/** One floor's banter: when the next line is due, and which. */
export class Banter {
  private count = 0;
  private nextMove: number;
  private answer: { x: Exchange; from: number; until: number } | null = null;

  constructor(
    private readonly bosses: readonly string[],
    private readonly memory: BanterMemory,
    /** Your moves so far on the floor: a floor begun (0) opens with an exchange; one rejoined midway waits its usual gap. */
    moves: number,
    private readonly rng: () => number = Math.random,
  ) {
    this.nextMove = moves > 0 ? moves + this.gap() : 0;
  }

  private gap() {
    return PACE.everyMoves - PACE.jitterMoves + Math.floor(this.rng() * (2 * PACE.jitterMoves + 1));
  }

  /** What's said at `now`, if anything: `room` is banterRoom's answer, `busy` whether anyone's line is up, `moves` yours so far. */
  tick(now: number, room: number | null, busy: boolean, moves: number): { from: string; text: string } | null {
    const a = this.answer;
    if (a && now > a.until) this.answer = null;
    if (room === null || busy) return null;
    if (this.answer) {
      if (now < a!.from || room < banterMs(a!.x.answer) + PACE.clockLeftMs) return null;
      this.answer = null;
      return { from: a!.x.to, text: a!.x.answer };
    }
    if (this.count >= PACE.perFloor || moves < this.nextMove) return null;
    const x = pickExchange(this.bosses, this.memory.said, this.rng);
    if (!x || room < banterMs(x.line) + PACE.beatMs + banterMs(x.answer) + PACE.clockLeftMs) return null;
    this.count++;
    this.nextMove = moves + this.gap();
    this.memory.said.push(x.id);
    const from = now + banterMs(x.line) + PACE.beatMs;
    this.answer = { x, from, until: from + PACE.answerWithinMs };
    return { from: x.from, text: x.line };
  }

  /** The first line was taken off by a power: its answer would answer nothing. */
  drop() {
    this.answer = null;
  }
}

/** The key a climb's memory is kept under: your solo climb's, or a party's. */
const memoryKey = (m: Pick<GameView, "towerParty">) => `brc.tower.banter.${m.towerParty ? "party" : "solo"}`;

/** The memory for floor `floor`: the climb's so far; a lower floor than the last is a new climb. A store that can't be read: a new one. */
export function memoryFor(kept: string | null, floor: number): BanterMemory {
  try {
    const was = JSON.parse(kept ?? "null") as BanterMemory | null;
    if (was && was.floor <= floor && Array.isArray(was.said)) return { floor, said: was.said.filter((s) => typeof s === "string") };
  } catch {
    // (Not ours, or broken: a new one.)
  }
  return { floor, said: [] };
}

const read = (key: string) => {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
};

/** Each match's banter: the split bar draws anew on every screen of a turn (useTowerBanter), the floor's pace goes on. */
const running = new WeakMap<GameView, { banter: Banter; memory: BanterMemory }>();
const isBanter = (key: string) => key.includes(":banter:");
/** How often it looks (ms). */
const TICK_MS = 250;

/** Runs a floor's banter while the split bar shows (TowerBar.tsx). */
export function useTowerBanter(match: GameView) {
  useEffect(() => {
    const look = () => {
      const now = Date.now();
      const floor = (match.tower ?? match.towerParty)?.floor;
      const side = match.boss && sideOf(match.boss);
      if (floor === undefined || !side) return;
      if (castOn(match) && isBanter(bossVoice.line(now)?.key ?? "")) {
        bossVoice.takeOff(isBanter);
        running.get(match)?.banter.drop();
      }
      const room = banterRoom(match, now);
      if (room === null) return;
      const moves = match.boss!.crowdMoves;
      let r = running.get(match);
      if (!r) {
        const memory = memoryFor(read(memoryKey(match)), floor);
        running.set(match, (r = { memory, banter: new Banter(side.bosses.flatMap((b) => (b.id ? [b.id] : [])), memory, moves) }));
      }
      const n = r.memory.said.length;
      const say = r.banter.tick(now, room, !!bossVoice.line(now) || (!kingFallen() && !!kingVoice.line(now)), moves);
      if (!say) return;
      bossVoice.sayPaced(paced(say.text), `${say.from}:banter:${now}`, CHATTER, now);
      if (r.memory.said.length === n) return;
      try {
        localStorage.setItem(memoryKey(match), JSON.stringify(r.memory));
      } catch {
        // (Not kept: this floor's own memory still holds.)
      }
    };
    look();
    const off = match.subscribe(look);
    const id = setInterval(look, TICK_MS);
    return () => {
      off();
      clearInterval(id);
    };
  }, [match]);
}
