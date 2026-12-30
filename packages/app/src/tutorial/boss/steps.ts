import { BOSS_CLOCK, BOSS_POWERS, DEFAULT_SETTINGS, SOLO_PARTY, SOLO_PAY } from "@chessroyale/core";
import type { Step } from "../types.ts";
import { musicWanted } from "../../music.ts";
import { FIND, PLY, ROUNDS, type HollowFight, type Scene } from "./fight.ts";

/**
 * The lesson, step by step (the script: Eric's and the director's, Dec 23). `end`: how the battle stands as the step ends, so `&at=` any later
 * step can start there. A move is two steps, the piece and then its square.
 */
type FightStep = Step<HollowFight> & { end: Scene };
const k = (...names: string[]) => names.map((n) => `tutorial.boss.${n}`);
const LOOK = { ply: PLY.start };
const BARE: Scene = { ply: PLY.start, crew: "bare" };

const SAVED: Scene = { ply: PLY.end, saved: true };

/** A move: the piece glows with the line, then its square; `after`, once it's played (your move and his answer, unless it says). */
const move = (id: string, say: string[], from: string, to: string, ply: number, more: Partial<FightStep> = {}, now: Partial<Scene> = {}): FightStep[] => {
  const { before, light, vars, skipAhead, ...rest } = more;
  return [
    { id, say: k(...say), only: `square:${from}`, end: { ply, ...now }, ...(before ? { before } : {}), ...(light ? { light } : {}), ...(vars ? { vars } : {}), ...(skipAhead ? { skipAhead } : {}) },
    { id: `${id}-to`, only: `square:${to}`, light: [`square:${from}`, `square:${to}`], after: (f) => f.move(), end: { ply: ply + 2 }, ...rest },
  ];
};
/** Each of his pieces to find in the slow Lights Out, the round's lines with its first. */
const finds = (round: number, id: string, say: string[], more: Partial<FightStep> = {}): FightStep[] => {
  const before = FIND.slice(0, round).flat().length;
  return FIND[round]!.map((sq, i) => ({
    id: i ? `${id}-${i + 1}` : id,
    ...(i ? {} : { say: k(...say), vars: () => ({ ...ROUNDS[round]!, more: BOSS_POWERS.lightsOutTapMs / 1000 }), ...more }),
    only: `square:${sq}`,
    clear: ["lights-prompt", "lights-meter"],
    after: (f) => f.find(sq),
    end: before + i + 1 === FIND.flat().length ? { ply: PLY.lights + 2 } : { ply: PLY.lights, found: before + i + 1 },
  }));
};

const LIST: readonly FightStep[] = [
  { id: "hollow", before: (f) => f.begin(), say: k("hollow"), end: BARE },
  { id: "song", when: () => musicWanted(), say: k("song"), end: BARE },
  // (Eric, Dec 30: the champions drop onto the board before the pieces are there, and everyone picks the Turtle.)
  { id: "help", say: k("help"), end: BARE },
  { id: "drop", before: (f) => f.drop(), say: k("drop"), end: { ply: PLY.start, crew: "down" } },
  { id: "turtle", before: (f) => f.light(), say: k("turtle"), only: "ally", after: (f) => f.pick(), end: LOOK },
  { id: "ally", say: k("ally"), light: "champion-whole", end: LOOK },
  { id: "crowns", say: k("crowns"), vars: (f) => ({ charges: f.match.boss?.kingCharges ?? 0 }), light: "champion-whole", end: LOOK },
  { id: "bar", say: k("bar"), light: "boss-bar", end: LOOK },
  { id: "rage", say: k("rage"), light: "rage", end: LOOK },
  { id: "bulbs", say: k("bulbs"), vars: () => ({ bulbs: BOSS_POWERS.darkBulbs }), light: "bulbs", end: LOOK },
  { id: "clock", say: k("clock"), vars: () => ({ minutes: BOSS_CLOCK.bankSeconds / 60, seconds: BOSS_CLOCK.incrementSeconds }), light: "clock", end: LOOK },
  ...move("e4", ["e4"], "e2", "e4", 0),
  { id: "dark", say: k("dark", "darkStays"), vars: () => ({ turns: BOSS_POWERS.darkTurns }), light: "square:e5", end: { ply: 2 } },
  ...move("nf3", ["nf3"], "g1", "f3", 2),
  ...move("try", ["try"], "e4", "e5", 4, { after: (f) => f.tryDark(), end: { ply: 4, tried: true } }),
  {
    id: "careful",
    say: k("careful", "cost", "left"),
    vars: (f) => {
      const s = f.match.boss?.powers?.strand;
      return { left: s ? s.of - s.out : 0, first: BOSS_POWERS.darkBulbForced[0]!, second: BOSS_POWERS.darkBulbForced[1]! };
    },
    light: "bulbs",
    end: { ply: 4, tried: true },
  },
  ...move("nxe5", ["nxe5"], "f3", "e5", 4, {}, { tried: true }),
  { id: "in-dark", say: k("inDark"), light: "square:e5", end: { ply: 6 } },
  ...move("queen", ["queen"], "c6", "d8", PLY.queen, { skipAhead: true, before: (f) => f.jump(PLY.queen), light: ["square:c6", "square:d8"] }),
  { id: "meter", say: k("meter", "full"), light: "rage", end: { ply: PLY.lights } },
  { id: "look", say: k("look"), light: "board", end: { ply: PLY.lights } },
  ...move("watch", ["watch"], "d2", "d4", PLY.lights, { after: (f) => f.holdLights(), end: { ply: PLY.lights, held: true } }),
  // (Said before it asks you for anything (Eric, Dec 26). Then Lights Out at its real speed, nobody answering: his rounds, his move and his extra move.)
  { id: "nothing", say: k("nothing"), after: (f) => f.playLights(), end: { ply: PLY.lights, missed: true } },
  { id: "fast", say: k("fast"), end: { ply: PLY.lights, missed: true } },
  { id: "back", skipAhead: true, before: (f) => f.jump(PLY.lights), end: { ply: PLY.lights } },
  { id: "smashed", before: (f) => f.slowLights(), say: k("smashed"), light: "board", end: { ply: PLY.lights, found: 0 } },
  ...finds(0, "king", ["king", "kingTap"]),
  ...finds(1, "two", ["two"], { light: ["lights-meter", "square:a8"] }),
  ...finds(2, "three", ["three"]),
  { id: "held", say: k("held", "rate"), vars: () => ({ rate: Math.round(BOSS_POWERS.lightsOutHold * 100) }), end: { ply: PLY.lights + 2 } },
  { id: "late", skipAhead: true, before: (f) => f.jump(PLY.late), say: k("late"), end: { ply: PLY.late } },
  { id: "champion", say: k("champion"), light: "champion-whole", only: "champion", after: (f) => f.openMenu(), end: { ply: PLY.late, menu: true } },
  { id: "play", say: k("play"), only: "cmd-move", after: (f) => f.playMove(), end: { ply: PLY.end } },
  { id: "block", say: k("block"), light: ["square:a7", "square:b7", "square:a6", "square:b6"], end: { ply: PLY.end } },
  // (The save, by the game's own rule: never while a square is dark, so the dark goes first. It ends your champion, so the winning move is yours.)
  { id: "save", say: k("save", "light"), after: (f) => f.lightsOn(), end: { ply: PLY.end, light: true } },
  ...move("bad", ["bad"], "e2", "g4", PLY.end, { after: (f) => f.blunder(), end: SAVED }, { light: true }),
  { id: "saved", say: k("saved"), end: SAVED },
  { id: "spent", say: k("spent"), light: "champion-fallen", end: SAVED },
  ...move("mate", ["mate"], "g5", "f7", PLY.end, { after: (f) => f.mate(), end: { ply: PLY.mate } }, { saved: true }),
  { id: "won", say: k("won"), end: { ply: PLY.mate } },
  { id: "wins", say: k("wins", "loses"), vars: () => ({ moves: DEFAULT_SETTINGS.bossMaxMoves }), light: "boss-bar", end: { ply: PLY.mate } },
  { id: "others", say: k("others", "earn", "friends"), vars: () => ({ coins: SOLO_PAY.coinsPerDay, bots: SOLO_PARTY.bots }), end: { ply: PLY.mate } },
];

/** Going ahead (a return, `&at=`) plays nothing: the battle is set up once, as the step before the one asked for leaves it (`f.ahead`). */
export const steps: readonly Step<HollowFight>[] = LIST.map(({ end, ...s }) => ({
  ...s,
  before: async (f) => {
    // (Left meanwhile: this never ends, so the step never begins.)
    await f.ctx.wait(0);
    if (f.ctx.ahead()) return void (f.ahead = end);
    const from = f.ahead;
    f.ahead = null;
    if (from && !s.skipAhead) await f.show(from);
    await s.before?.(f);
  },
  after: async (f) => {
    if (!f.ahead) await s.after?.(f);
  },
}));
