/**
 * Santa's Ultimate Sleigh Ride in his refereed match (lobby.ts requestStep; docs/areas/santa-match.md): the engine server picks the
 * ride, where a device's engines pick it everywhere else (chess/src/bosses/santa.ts rideFrom). Nothing in the prize match rests on
 * a device's word, and no ride of it goes unsearched (the director, Dec 19: the hop that stood here first is unsearched, and Eric's
 * rule is "a small edge over where he was, never a crushing one"; the cost of the searches is accepted).
 *
 * The same candidates as everywhere (the step's ask: rideCandidates, from the seed), the same pick (pickRide), in the same two
 * looks as rideFrom: a glance at the position before and every candidate (santa.rideScreenNodes), then a proper look
 * (santa.rideNodes) at the position before and the santa.rideConfirm nearest the target. What differs is the engine server's shape:
 * - It scores every legal move of a position (its one request: Phase2SearchRequest), so his expected score in a position is the
 *   best of his moves' there (rideTop).
 * - It never says `mate`: a position at or past EXPECTED_DECIDED's bounds counts as one (a candidate there is never picked, and a
 *   decided position before means no ride, as a forced mate does on a device).
 * - It is one queue for every match (engine/server.mjs: one search at a time), so only santa.rideServerAtOnce positions are out
 *   at once (rideAsks) and another match's searches wait behind a few of his, never behind all of them.
 * - The whole search has one deadline (santa.rideServerMs; the lobby's timer). Past it the pick is made from what is in: the
 *   proper look if all of it is, else the glance, with each number the proper look has already given in place of the glance's.
 *   With no score for the position before (the engine server silent), nobody rides: never the hop, which is no search at all.
 * - A position is one request a group of its legal moves (5 or 6 for a middlegame), so a ride is some 270 to 400 requests: 10 to
 *   17 s on an idle engine server (measured Dec 19), nearly all of it the glance.
 * Each position is counted once on the refereed matches' own row of the day (engine.ts "referee"): up to 49 for the glance (the
 * position before and santa.rideCandidates) and five for the proper look.
 *
 * This file is the search's bookkeeping alone, kept in the lobby's record (RefRide) so it survives the lobby's object going to
 * sleep: it asks nothing itself and plays nothing.
 */
import { BOSS_POWERS, EXPECTED_DECIDED, cpFromExpected } from "@chessroyale/core";
import { RIDE_STAY, legalMoves, pickRide, rideGain, rideSound, type MoveScore, type RideScore } from "@chessroyale/chess";
import type { Phase2SearchRequest } from "./recluse.ts";

type RideSettings = { santa: Pick<(typeof BOSS_POWERS)["santa"], "rideScreenNodes" | "rideNodes" | "rideConfirm" | "rideTarget" | "rideBand" | "rideWorst" | "rideCap" | "rideServerAtOnce"> };

/** A refereed ride's search on the engine server, as the lobby's record keeps it (LobbyRecord.refRide). Positions go by index: 0 the position before, `i` the step's candidate `i - 1`. */
export interface RefRide {
  /** The step's key (LobbyRecord.bossKey): an answer for another step isn't heard. */
  key: string;
  /** The position before the ride (him to move). */
  fen: string;
  /** When the search began (its deadline: santa.rideServerMs on). */
  since: number;
  /** The glance: how many positions have been asked, and his expected score in each that has answered (null: it couldn't). */
  sent: number;
  seen: Record<number, number | null>;
  /** The proper look, once the whole glance is in: the positions looked at (the position before first), how many have been asked, and their answers. */
  near?: number[];
  lookSent?: number;
  looked?: Record<number, number | null>;
}

/** A search's id: the step's key, the look ("g": the glance, "l": the proper look) and the position's index. */
const ID = /^rr-(.+)\.([gl])(\d+)$/;

const count = (o: Record<number, unknown> | undefined): number => Object.keys(o ?? {}).length;
const decided = (expected: number): boolean => expected >= EXPECTED_DECIDED.won || expected <= EXPECTED_DECIDED.lost;
const fenAt = (a: RefRide, candidates: readonly string[], i: number): string => (i === 0 ? a.fen : candidates[i - 1]!);
const scoreOf = (fen: string, his: number): RideScore => ({ fen, his, ...(decided(his) ? { mate: true } : {}) });

/** A new search for the step `key`, from the position before. */
export const rideStart = (key: string, fen: string, now: number): RefRide => ({ key, fen, since: now, sent: 0, seen: {} });

/** His expected score in a position (him to move) from the engine server's answer for it: the best of his legal moves'. Null: no answer he can be read from. */
export function rideTop(fen: string, scores: readonly MoveScore[] | null): number | null {
  if (!scores?.length) return null;
  const legal = new Set(legalMoves(fen));
  let best: number | null = null;
  for (const s of scores) if (legal.has(s.move) && Number.isFinite(s.expected) && (best === null || s.expected > best)) best = s.expected;
  return best;
}

/**
 * The searches to send now (each marked as sent): the next positions of the look that is on, so that at most santa.rideServerAtOnce
 * are out. None: every position of this look is out or in.
 */
export function rideAsks(a: RefRide, candidates: readonly string[], s: RideSettings = BOSS_POWERS): Phase2SearchRequest[] {
  const atOnce = Math.max(1, s.santa.rideServerAtOnce);
  const out: Phase2SearchRequest[] = [];
  if (!a.near) {
    while (a.sent <= candidates.length && a.sent - count(a.seen) < atOnce) {
      const i = a.sent++;
      out.push({ id: `rr-${a.key}.g${i}`, fen: fenAt(a, candidates, i), referee: true, nodes: s.santa.rideScreenNodes });
    }
    return out;
  }
  while ((a.lookSent ?? 0) < a.near.length && (a.lookSent ?? 0) - count(a.looked) < atOnce) {
    const i = a.near[a.lookSent ?? 0]!;
    a.lookSent = (a.lookSent ?? 0) + 1;
    out.push({ id: `rr-${a.key}.l${i}`, fen: fenAt(a, candidates, i), referee: true, nodes: s.santa.rideNodes });
  }
  return out;
}

/** The candidates the proper look is for: the santa.rideConfirm whose gain at the glance is nearest the target (as rideFrom's), by index. */
function nearest(a: RefRide, candidates: readonly string[], s: RideSettings): number[] {
  const b0 = a.seen[0]!;
  const d = (his: number) => Math.abs(rideGain(b0, his) - s.santa.rideTarget);
  return candidates
    .flatMap((fen, k) => {
      const his = a.seen[k + 1];
      return typeof his === "number" && !decided(his) ? [{ i: k + 1, fen, his }] : [];
    })
    .sort((x, y) => d(x.his) - d(y.his) || (x.fen < y.fen ? -1 : 1))
    .slice(0, Math.max(1, s.santa.rideConfirm))
    .map((c) => c.i);
}

/**
 * The engine server's answer to one of the search's requests (`scores` null: it couldn't answer). True: the search is over, and
 * the pick can be made (rideAnswer): every position of the proper look is in, or there is nothing to look at (no score for the
 * position before, a decided one, or no candidate with a score). False: more is to come (rideAsks says what to send next); an
 * answer that isn't this search's, or one already in, changes nothing.
 */
export function rideHeard(a: RefRide, candidates: readonly string[], id: string, scores: readonly MoveScore[] | null, s: RideSettings = BOSS_POWERS): boolean {
  const m = ID.exec(id);
  if (!m || m[1] !== a.key) return false;
  const i = Number(m[3]);
  if (m[2] === "g") {
    if (a.near || i >= a.sent || i in a.seen) return false;
    const his = rideTop(fenAt(a, candidates, i), scores);
    a.seen[i] = his;
    if (i === 0 && (his === null || decided(his))) return true;
    if (count(a.seen) <= candidates.length) return false;
    if (typeof a.seen[0] !== "number") return true;
    const near = nearest(a, candidates, s);
    if (!near.length) return true;
    a.near = [0, ...near];
    a.lookSent = 0;
    a.looked = {};
    return false;
  }
  if (!a.near || !a.looked || !a.near.includes(i) || i in a.looked) return false;
  a.looked[i] = rideTop(fenAt(a, candidates, i), scores);
  return count(a.looked) >= a.near.length;
}

/** What a refereed ride's search came to: the step's answer (a candidate's position, or RIDE_STAY: nobody rides), the gain it found, and which look the pick is from. */
export interface RefRidePick {
  answer: string;
  gain: number | null;
  from: "look" | "glance" | "none";
}

/**
 * The step's answer from what is in, now (the search over, or its deadline passed): pickRide on the proper look when every
 * position of it has a score, else on the glance's candidates so far, each with the proper look's number where it is in. RIDE_STAY (nobody rides) when the position before has no
 * score or is decided, or no ride is small enough. A pick he couldn't play on from (rideSound: applyRide would land the hop in
 * its place, unsearched) is passed over for the next best. Never the hop unless the search picked it: it is the list's last
 * candidate, looked at like the rest.
 */
export function rideAnswer(a: RefRide, candidates: readonly string[], s: RideSettings = BOSS_POWERS): RefRidePick {
  const stay = (from: RefRidePick["from"]): RefRidePick => ({ answer: RIDE_STAY, gain: null, from });
  const b0 = a.seen[0];
  if (typeof b0 !== "number" || decided(b0)) return stay("none");
  const whole = !!a.near && a.near.every((i) => typeof a.looked?.[i] === "number");
  const from = whole ? "look" : "glance";
  // (Cut off inside the proper look: whatever of it is in still counts, the position before's and each candidate's, over the
  // glance's number. A ride the look already found too big is never picked on the glance's word: the review of #1567, S1.)
  const looked = (i: number): number | undefined => (typeof a.looked?.[i] === "number" ? a.looked[i]! : undefined);
  const before = whole ? a.looked![0]! : (looked(0) ?? b0);
  if (decided(before)) return stay(from);
  // (A candidate's look in while the position before's isn't: the two numbers are of different depths, and the glance's
  // before can read high, shrinking the gain. So the look only rules the candidate out, too big against the glance's before
  // or past the cap, and its gain is the glance's. The delta review of #1567, nit 1.)
  const [lo, hi] = s.santa.rideBand;
  const cap = Math.max(s.santa.rideCap, cpFromExpected(before) + lo);
  const tooBig = (his: number) => decided(his) || rideGain(before, his) > hi + 1e-9 || cpFromExpected(his) > cap + 1e-9;
  let left: RideScore[] = whole
    ? a.near!.slice(1).map((i) => scoreOf(candidates[i - 1]!, a.looked![i]!))
    : candidates.flatMap((fen, k) => {
        const look = looked(k + 1);
        const glance = a.seen[k + 1];
        if (look !== undefined && looked(0) === undefined && tooBig(look)) return [];
        const his = looked(0) === undefined ? glance : (look ?? glance);
        return typeof his === "number" ? [scoreOf(fen, his)] : [];
      });
  for (;;) {
    const pick = pickRide(before, left, s as typeof BOSS_POWERS);
    if (!pick) return stay(from);
    if (rideSound(pick.fen)) return { answer: pick.fen, gain: pick.gain, from };
    left = left.filter((c) => c.fen !== pick.fen);
  }
}
