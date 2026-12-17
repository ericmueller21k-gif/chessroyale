import { SQUADS, optionIndex, type BotVote, type PregameVote, type Rng, type SquadsClock, type SquadsSettings, type VoteOption } from "@chessroyale/core";

/**
 * Squads' pre-game votes: Mode, Start and Clock. Plain data like Crowd's (`core/votes.ts`), so the same machinery runs
 * them: `castPregameVote`, `botVotes`, `closePregameVote` (a tie is drawn, non-voters join the winner). The whole lobby
 * (all 32) votes once, before round 1.
 */

/**
 * Classic: just chess (same-move tokens in Pairs; no blocks, no coins). Mercenary (Eric, Oct 12): coins earned by play,
 * a team shop between rounds, items for the next round, and move blocks as in Squads v2.
 */
export type SquadsMode = "classic" | "mercenary";

/** The normal starting position / every board from the same opening / each board its own random opening. */
export type SquadsStart = "standard" | "same" | "random";

export interface SquadsRules {
  /** Classic or Mercenary (missing in records from before the mode vote, and in tests: Classic). */
  mode?: SquadsMode;
  start: SquadsStart;
  /** The team clock: each squad's starting bank, its top-up a round, the free seconds a move, any increment. */
  clock: SquadsClock;
}

/** The lobby's mode: Classic unless its rules say Mercenary. */
export const modeOf = (rules: Pick<SquadsRules, "mode"> | null | undefined): SquadsMode => rules?.mode ?? "classic";

export type SquadsVoteId = "mode" | "start" | "clock";

export interface SquadsVoteOption extends VoteOption {
  /** What this option sets if it wins (the Crowd `patch` is empty: these aren't Crowd settings). */
  rule: Partial<SquadsRules>;
}

export interface SquadsVote extends PregameVote {
  id: SquadsVoteId;
  options: readonly SquadsVoteOption[];
}

/** A time as chess players write it: "4" (minutes), "1:30", or "0:45". */
export function minutesName(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const sec = Math.round(seconds % 60);
  return sec ? `${m}:${String(sec).padStart(2, "0")}` : `${m}`;
}

/** "4+2": minutes plus the increment in seconds. */
export function clockName(c: { bankSeconds: number; incrementSeconds: number }): string {
  return `${minutesName(c.bankSeconds)}+${c.incrementSeconds}`;
}

/** A time control as chess players name it: "Bullet 2+1". */
export const clockLabel = (c: Pick<SquadsClock, "label" | "bankSeconds" | "incrementSeconds">): string => `${c.label} ${clockName(c)}`;

/** A Clock option in one line, as the 50 v 50's cards say theirs: "2 min + 1 s a move · max 10 s". */
export function teamClockLine(c: SquadsClock): string {
  return `${minutesName(c.bankSeconds)} min + ${c.incrementSeconds} s a move · max ${c.capSeconds} s`;
}

/** The lobby's time control on a match's opening card: "Blitz 3+2 · +2 s a move · max 15 s". */
export function matchClockLine(c: SquadsClock): string {
  return [clockLabel(c), ...(c.incrementSeconds ? [`+${c.incrementSeconds} s a move`] : []), `max ${c.capSeconds} s`].join(" · ");
}

/**
 * The rest of a Clock option, in words, short enough for the vote's banner on a 320 px phone (the cap is in its
 * `teamClockLine` just above): one clock per squad for the tournament, its top-up, the free seconds, the increment and
 * sudden death.
 */
export function teamClockDetail(c: SquadsClock): string {
  const t = c.topUpSeconds;
  const topUp = t ? ` (+${t % 60 ? `${t} s` : `${t / 60} min`} a round)` : "";
  const inc = c.incrementSeconds ? ` each move made in time adds ${c.incrementSeconds} s.` : "";
  return `One clock per squad for the tournament${topUp}. A move's first ${c.delaySeconds} s are free;${inc || " then it runs."} At zero, sudden death: every move within ${c.delaySeconds} s.`;
}

/** Clock options that are gone, by their old ids (Oct 13, 2026: chess time controls): Fast, Normal, Long. */
const OLD_CLOCKS: ReadonlyMap<string, string> = new Map([
  ["fast", "bullet"],
  ["normal", "blitz"],
  ["long", "rapid"],
]);

/** The Clock option if nobody votes (Blitz), by its id. */
export const defaultClock = (s: SquadsSettings = SQUADS): SquadsClock => s.clocks.find((c) => c.id === s.clockDefault) ?? s.clocks[0]!;

/**
 * A Clock option by its id (a test link's ?clock=bullet|blitz|rapid). Old ids map to the new ones (fast → bullet,
 * normal → blitz, long → rapid); an id we don't know gets the default (Blitz), never an error.
 */
export function clockById(id: string | null | undefined, s: SquadsSettings = SQUADS): SquadsClock {
  const key = (id ?? "").trim().toLowerCase();
  return s.clocks.find((c) => c.id === (OLD_CLOCKS.get(key) ?? key)) ?? defaultClock(s);
}

/**
 * A team clock stored by an earlier version in today's shape. One from before the time controls (Fast, Normal, Long,
 * or a test lobby's own) has no cap: it keeps its own numbers, and the one ceiling every option had then
 * (`legacyCapSeconds`), so a lobby in play across the deploy finishes on the clock it voted. Missing numbers (never
 * expected) come from the option its id names.
 */
export function upgradeClock(c: Partial<SquadsClock> | null | undefined, s: SquadsSettings = SQUADS): SquadsClock {
  if (c && typeof c.capSeconds === "number" && typeof c.bankSeconds === "number" && typeof c.topUpSeconds === "number" && typeof c.delaySeconds === "number" && typeof c.incrementSeconds === "number") return c as SquadsClock;
  const base = clockById(c?.id, s);
  const num = (x: unknown, d: number) => (typeof x === "number" && Number.isFinite(x) ? x : d);
  const legacy = !!c && typeof c.capSeconds !== "number";
  return {
    id: c?.id ?? base.id,
    label: c?.label ?? base.label,
    bankSeconds: num(c?.bankSeconds, base.bankSeconds),
    topUpSeconds: num(c?.topUpSeconds, base.topUpSeconds),
    delaySeconds: num(c?.delaySeconds, base.delaySeconds),
    incrementSeconds: num(c?.incrementSeconds, base.incrementSeconds),
    capSeconds: legacy ? s.legacyCapSeconds : num(c?.capSeconds, base.capSeconds),
  };
}

/** Rules stored by an earlier version: their clock in today's shape (`upgradeClock`). */
export function upgradeRules<R extends SquadsRules | null>(r: R, s: SquadsSettings = SQUADS): R {
  if (!r) return r;
  const clock = upgradeClock(r.clock, s);
  return clock === r.clock ? r : { ...r, clock };
}

/**
 * The mode vote's options, left to right (fixed): Classic, Mercenary, and a third mode shown as "Coming soon" (it can't
 * be voted for).
 */
export const MODE_OPTIONS: readonly SquadsVoteOption[] = [
  {
    id: "classic",
    label: "Classic",
    blurb: "Just chess: no coins, no blocks",
    detail: "Same-move tokens in Pairs, as always",
    patch: {},
    rule: { mode: "classic" },
  },
  {
    id: "mercenary",
    label: "Mercenary",
    blurb: "Earn coins, shop between rounds",
    detail: "Coins for captures and wins; spend them between rounds on items for the next one. Blocks are on.",
    patch: {},
    rule: { mode: "mercenary" },
  },
  { id: "soon", label: "Coming soon", blurb: "A third mode is on its way", patch: {}, rule: {}, disabled: true },
];

/**
 * The mode vote players see (Dec 2): Mercenary isn't released, so its card is a second "Coming soon" in its place (the
 * cards keep their size and place). Only a test lobby offers Mercenary (`MODE_OPTIONS`); the server holds the same rule.
 */
export const PLAYER_MODE_OPTIONS: readonly SquadsVoteOption[] = MODE_OPTIONS.map((o) =>
  o.id === "mercenary" ? { id: "soon-mercenary", label: "Coming soon", blurb: "Another mode is on its way", patch: {}, rule: {}, disabled: true } : o,
);

/** The Start vote's options, left to right (fixed). */
const START_OPTIONS: readonly SquadsVoteOption[] = [
  { id: "standard", label: "Normal", blurb: "The usual starting position", patch: {}, rule: { start: "standard" } },
  { id: "same", label: "One opening", blurb: "Every board from the same opening", patch: {}, rule: { start: "same" } },
  {
    id: "random",
    label: "Random openings",
    blurb: "Each board its own opening",
    detail: "Each opening is played on two boards of a match, colors swapped",
    patch: {},
    rule: { start: "random" },
  },
];

/**
 * The votes, left to right, with their numbers from settings: Mode, then Start, then Clock. `mercenary`: the Mode vote
 * offers Mercenary (a test lobby only); otherwise its card is "Coming soon" (`PLAYER_MODE_OPTIONS`).
 */
export function squadsVotes(s: SquadsSettings = SQUADS, mercenary = false): readonly SquadsVote[] {
  const mode = mercenary ? MODE_OPTIONS : PLAYER_MODE_OPTIONS;
  return [
    { id: "mode", title: "Which mode?", defaultOption: optionIndex(mode, "classic"), options: mode },
    {
      id: "start",
      title: "How do the boards start?",
      defaultOption: optionIndex(START_OPTIONS, "standard"),
      options: START_OPTIONS,
    },
    {
      id: "clock",
      title: "How fast?",
      // (By its id: the option a reorder can't move.)
      defaultOption: Math.max(0, s.clocks.indexOf(defaultClock(s))),
      // Bullet on the left, the longest on the right (Eric, Oct 16), in the settings' order.
      options: s.clocks.map((c) => ({
        id: c.id,
        label: clockLabel(c),
        blurb: teamClockLine(c),
        detail: teamClockDetail(c),
        patch: {},
        rule: { clock: c },
      })),
    },
  ];
}

/**
 * The votes a lobby holds: all three, or (a test lobby whose mode is set: `?mode=`) Start and Clock only. `mercenary`:
 * the lobby may vote Mercenary (a test lobby).
 */
export function heldVotes(forcedMode: SquadsMode | null | undefined, s: SquadsSettings = SQUADS, mercenary = false): readonly SquadsVote[] {
  const all = squadsVotes(s, mercenary);
  return forcedMode ? all.filter((v) => v.id !== "mode") : all;
}

/** Whether an option of a vote may be voted for (not "Coming soon"). */
export const votable = (vote: Pick<PregameVote, "options">, option: number): boolean => Number.isInteger(option) && option >= 0 && option < vote.options.length && !vote.options[option]!.disabled;

/**
 * The bots' mode votes: the lobby draws how strongly its bots lean to Classic (a share in `modeVote.classicLean`), and
 * each bot votes Classic with that chance, else Mercenary, at a random moment in the window; a share (`skip`) doesn't
 * vote (they join the winner). Never the third mode. `mercenary` false (a players' lobby: Mercenary isn't offered):
 * every bot that votes votes Classic.
 */
export function botModeVotes(rng: Rng, ids: readonly string[], windowMs: number, skip = 0, s: SquadsSettings = SQUADS, mercenary = true): BotVote[] {
  const [lo, hi] = s.modeVote.classicLean;
  const lean = lo + rng() * (hi - lo);
  const classic = MODE_OPTIONS.findIndex((o) => o.id === "classic");
  const merc = MODE_OPTIONS.findIndex((o) => o.id === "mercenary");
  return ids.flatMap((id) => {
    const option = rng() < lean || !mercenary ? classic : merc;
    const atMs = Math.round((0.1 + 0.8 * rng()) * windowMs);
    return skip > 0 && rng() < skip ? [] : [{ id, option, atMs }];
  });
}

/**
 * The rules from each vote's winning option (a vote not held gives its default). `mode`: a test lobby's mode, set by
 * its link, whatever the vote (it doesn't hold one then). `mercenary`: the lobby may vote Mercenary (a test lobby);
 * otherwise a vote for its place counts as Classic.
 */
export function rulesFromVotes(results: Partial<Record<SquadsVoteId, number>>, s: SquadsSettings = SQUADS, mode?: SquadsMode | null, mercenary = false): SquadsRules {
  const rules: SquadsRules = { mode: "classic", start: "standard", clock: defaultClock(s) };
  for (const vote of squadsVotes(s, mercenary)) {
    let option = vote.options[results[vote.id] ?? vote.defaultOption] ?? vote.options[vote.defaultOption]!;
    if (option.disabled) option = vote.options[vote.defaultOption]!;
    Object.assign(rules, option.rule);
  }
  if (mode) rules.mode = mode;
  return rules;
}
