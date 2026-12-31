/**
 * What a battle sounds like: the screen (Battle.tsx) passes on what happened, and this says what's heard, how loud, and what gives way to what.
 * Theirs is quieter than yours. The screen calls:
 * - `tapped(piece)` in the tap that sends a piece, so it's heard at once;
 * - `heard(events, met, battle, already)` with each step's events (`already`: your piece among them was heard at the tap);
 * - `clockwork(battle)` on every frame under way and `clockwork(null)` when it isn't (clockwork.ts);
 * - `heroCries(ids)` wherever it asks for heroes' pictures ahead;
 * - `champion(id, "enter" | "ult", side)` as he walks on and as his ult goes off; `championSoundSteps(ids)` (sounds.ts) makes a deck's ahead;
 * - `rushSong(live)` as a battle starts and ends.
 */
import { TICK_MS, type Battle, type PieceId, type RushEvent, type Side, type Unit, type UnitKind } from "@chessroyale/chess/rush";
import { SELECT_SOUND } from "../characters/boss-select.ts";
import { championSound, isChampion } from "../characters/champion-voices.ts";
import { demoMusic } from "../music.ts";
import { gameBus, play, playChampion, warmSounds } from "../sound.ts";
import { CHAMPIONS_HEARD, type ChampionMoment, type Heard } from "./champion-sounds.ts";
import { clockwork as bed, isBig } from "./clockwork.ts";
import type { Met } from "./feel.ts";
import { HERO_LANDS } from "./figures/index.ts";
import { freezes } from "./rules.ts";
import { playRush, type Crier } from "./sounds.ts";
import { trickSounds } from "./tricks.ts";


/** The clockwork under a battle under way, called on every frame; null when it isn't (a pause, the end, the screen gone). */
export const clockwork = (b: Battle | null): void => bed(b, SONG !== null);

/** One cry at a time: ms before the next, and before the same piece's. Yours comes over theirs, never the other way. */
const CRY_GAP = 420;
const SAME_GAP = 1100;
const cried = { at: -1e9, who: "" as string, yours: false };
/** Whether a cry is heard now. Five pawns sent fast crank five times and shout once or twice. */
export function mayCry(who: string, yours: boolean, now: number): boolean {
  const since = now - cried.at;
  if (since < (who === cried.who && yours === cried.yours ? SAME_GAP : CRY_GAP) && !(yours && !cried.yours)) return false;
  Object.assign(cried, { at: now, who, yours });
  return true;
}
const THEIRS = 0.42;

/** A piece goes out: its crank, and its cry over it. */
function sent(kind: Crier, yours: boolean): void {
  const level = yours ? 1 : THEIRS;
  // (A pawnbroker's small pawns slip out by themselves.)
  if (kind !== "tiny") playRush(isBig(kind) ? "sendHeavy" : "send", { level });
  if (mayCry(kind, yours, performance.now())) playRush(`cry:${kind}`, { level: level * (kind === "tiny" ? 0.4 : 1), after: kind === "tiny" ? 0 : 70 });
}
/** Your tap on a piece that can go: heard in the tap itself, before the rules have heard of it. */
export const tapped = (piece: PieceId): void => sent(piece, true);

const heroId = (kind: UnitKind): string | null => (kind.startsWith("hero:") ? kind.slice("hero:".length) : null);
/** A hero's own cry, the one he has as a boss or a champion. */
function heroCry(id: string): void {
  if (!mayCry(id, true, performance.now())) return;
  if (isChampion(id)) playChampion(id, "gkHyuah");
  else if (SELECT_SOUND[id]) play(SELECT_SOUND[id]);
}
const warmed = new Set<string>();
/** Makes these heroes' cries ahead. (The champions' come in a file of their own.) */
export function heroCries(ids: readonly string[]): void {
  const rate = gameBus()?.ctx.sampleRate;
  if (!rate) return;
  for (const id of ids) {
    if (warmed.has(id)) continue;
    warmed.add(id);
    if (!isChampion(id)) SELECT_SOUND[id] && warmSounds([SELECT_SOUND[id]]);
    else if (id !== "god-king")
      void import("../characters/champion-sounds.ts").then((m) => (m.addChampionSounds(), championSound(`${id}:shout`, rate))).catch(() => void warmed.delete(id));
  }
}

/** A champion walks on, or his ult goes off. (`playRush("ready")` is the champion bar filled for a card.) */
export function champion(id: string, moment: ChampionMoment, side: Side): void {
  if (!Object.hasOwn(CHAMPIONS_HEARD, id)) return;
  const level = side === 0 ? 1 : 0.6;
  playRush(`${id as Heard}:${moment}`, { level });
  if (moment === "enter") playRush("hero", { level: 0.5 * level, after: HERO_LANDS });
}

/** Half steps lower for the big ones as they break. */
const DEEP: Partial<Record<UnitKind, number>> = { rook: -6, queen: -4, king: -4, broker: -2, passer: 2, tiny: 5 };
/** A counter's numbers falling over, one a point (at most 6 are heard), the last one locking. */
function count(points: number): void {
  const n = Math.min(6, points);
  for (let i = 1; i < n; i++) playRush("points", { after: 130 + i * 75, level: 0.8 });
  playRush("counted", { after: 130 + n * 75 });
}

/** Turned pieces that wind themselves up to turn forward again: the hand's own winding, a little higher. */
export const coiled = (units: readonly Unit[]): void => units.forEach((u) => playRush("crank", { level: u.side === 1 ? THEIRS : 0.9, notch: isBig(u.kind) ? 0 : 3 }));

/** A step's events, heard. */
export function heard(events: readonly RushEvent[], met: readonly Met[], battle: Battle, already = false): void {
  // (Two pieces meet: the heavier, the louder and the lower.)
  for (const m of met) playRush("shove", { level: 0.35 + 0.6 * m.weight, notch: 4 - 9 * m.weight });
  for (const e of events) {
    const level = "side" in e && e.side === 1 ? THEIRS : 1;
    switch (e.e) {
      case "sent": {
        const hero = heroId(e.kind);
        if (hero) {
          heroCry(hero);
          playRush("hero", { level: 0.55 + 0.45 * level, after: HERO_LANDS });
        } else if (e.side === 1 || !already || e.kind === "tiny") sent(e.kind as Crier, e.side === 0);
        break;
      }
      case "crossed":
        playRush(e.side === 0 ? "cross" : "lost", { notch: -Math.min(5, (e.points - 1) / 2) });
        if (e.side === 0) count(e.points);
        break;
      case "gone": playRush("gone", { level: e.kind === "tiny" ? 0.5 : 0.85, notch: DEEP[e.kind] ?? (heroId(e.kind) ? -7 : 0) }); break;
      case "wound": playRush("crank", { level: battle.units.find((u) => u.id === e.unit)?.side === 1 ? THEIRS : 0.9, notch: isBig(battle.units.find((u) => u.id === e.unit)?.kind ?? "") ? -3 : 0 }); break;
      case "zapped": playRush("zap", { level: 0.4 + 0.5 * level }); break;
      case "acted": for (const s of trickSounds(e)) playRush(s, { level: 0.5 * level }); break;
      case "bumped": if (!met.length) playRush("shove", { level: battle.tick % 10 ? 0.45 : 0.2, notch: -3 }); break;
      case "hopped": {
        playRush("hop", { level: 0.7 });
        // (And its weight as it comes down.)
        const air = battle.units.find((u) => u.id === e.unit)?.on.find((o) => o.effect === "hopping")?.left;
        if (air) playRush("shove", { level: 0.45, notch: -4, after: air * TICK_MS });
        break;
      }
      case "turned": playRush("turn", { level: 0.8 }); break;
      case "stomped": playRush("stomp", { level: 0.8 }); break;
      case "burst": playRush("burst"); break;
      case "stopped": playRush("stopped", { level: 0.5, notch: isBig(battle.units.find((u) => u.id === e.unit)?.kind ?? "") ? -5 : 0 }); break;
      case "card": playRush(freezes(e.card) ? "frost" : "card", { level: 0.4 + 0.6 * level }); break;
      case "drew": if (e.side === 0) playRush("draw"); break;
      case "level": playRush("level"); break;
      case "refused": if (e.side === 0) playRush("refused"); break;
      case "over": playRush(e.winner === 0 ? "win" : "lose", { after: 250 }); break;
    }
  }
}

/**
 * The battle's song, by its name in public/music/themes.json: null until there is one (Eric may bring it). It plays as a boss's theme does, by the
 * Music switch, and the clockwork then sits lower under it (`clockwork`'s `under`).
 */
const SONG: string | null = null;
const songKey = {};
export function rushSong(live: boolean): void {
  if (SONG) demoMusic(live ? { key: songKey, boss: SONG, live } : null);
}
