/**
 * Solo's boss battles before and after a change to how solo plays the bosses' steps (the boss architecture's phase 1, job C, Nov 29):
 * each played through the app's own solo driver (SoloMatch) on fake timers and the kit's stand-in engine, your inputs scripted from a
 * seed (your moves, tries into the dark, Lights out's taps, the Rush's placements, the Dodge's vote, the admins' trigger):
 * - every boss in Boss alone: his passive's test switch, his ultimate's (with a reload mid-battle: the kept game, resumed), and none;
 * - a Solo raid with bots for each boss with a turn step;
 * - Battle Tower floors of two and three (the tower's settings, a reload mid-floor).
 * Written to a file, one line per update the screens see (its time, the phase, a hash of the whole phase and of the runner's snapshot)
 * and per keep (a hash of what's kept). Run it on the old code and the new, and compare the two files (`cmp`, or `diff` for where they
 * part):
 *
 *   SOLO_STEPS_TRACE=before.txt npx vitest run --config packages/app/test/solo-steps-trace.config.ts
 *
 * Not part of `npm test` (its own config): a check by hand, for a change meant to move nothing. Each battle plays on a fresh module
 * graph (the app's, the rules' and the kit's state new: vi.resetModules) and its own kit clock (quickSearches), so it plays the same
 * alone (SOLO_STEPS_ONLY) as in the list, and a change in one battle never shows in the ones after it (the review of #1086, N1).
 * - SOLO_STEPS_WIDE=1: the tower floors widened as that review did (every pair with a step boss and five threes, two seeds).
 * - SOLO_STEPS_SHARED=1: every battle on one module graph and one kit clock, as before that review: module state of the app or the
 *   rules carries from one battle to the next (not the kit's clock, not the bosses' memos; not found), so most battles play other
 *   games. Its games are the ones that reached a step due while another boss's hold plays (that review's floors).
 * Which runs see a step due while another boss's hold plays (the delta review of #1086, D1): the default run, one floor (`tower 5
 * tiger+birdie+chandy`, seed 923: the canary for this kind of change); the shared tower floors (SOLO_STEPS_WIDE=1 SOLO_STEPS_SHARED=1
 * SOLO_STEPS_ONLY=^tower), five. SOLO_STEPS_WIDE=1 on fresh modules alone reaches none: don't prove a timing change with it alone.
 */
import { afterAll, it, vi } from "vitest";
import { writeFileSync } from "node:fs";
import { BOSS_ROSTER, DEFAULT_SETTINGS, RAID_SETTINGS, mulberry32, type Settings } from "@chessroyale/core";
import { legalMoves, type UciEngine } from "@chessroyale/chess";
import { hash, kitPairs, kitThrees } from "../../chess/test/boss-kit-lib.ts";
import type { SoloMatch } from "../src/solo.ts";
import type { FloorPlay, KeptGame } from "../src/tower.ts";

const OUT = process.env.SOLO_STEPS_TRACE ?? "solo-steps-trace.txt";
const lines: string[] = [];
const h = (v: unknown) => hash(JSON.stringify(v) ?? "").toFixed(10);

const T0 = Date.UTC(2026, 10, 1, 12);
const store = new Map<string, string>();
const page = { listeners: new Map<string, () => void>() };

afterAll(() => {
  writeFileSync(OUT, lines.join("\n") + "\n");
});

const SHARED = !!process.env.SOLO_STEPS_SHARED;
let shared: ReturnType<typeof load> | null = null;
let sharedClock = false;

/** A battle's own modules, loaded fresh (nothing kept from the battles before it; shared: the first battle's). */
async function fresh() {
  if (SHARED) return (shared ??= load());
  vi.resetModules();
  return load();
}

/** The modules a battle plays on, the opening library in them loaded. */
async function load() {
  const [solo, kept, kit] = await Promise.all([import("../src/solo.ts"), import("../src/solo-kept.ts"), import("../../chess/test/boss-kit-lib.ts")]);
  await solo.loadOpenings();
  return { SoloMatch: solo.SoloMatch, SoloKeep: kept.SoloKeep, loadKeptSolo: kept.loadKeptSolo, kit };
}

function globals() {
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout", "setInterval", "clearInterval", "Date"] });
  vi.setSystemTime(T0);
  vi.stubGlobal("fetch", () => Promise.reject(new Error("offline")));
  vi.stubGlobal("location", { search: "" });
  vi.stubGlobal("Worker", class { onmessage = null; onerror = null; postMessage() {} terminate() {} });
  store.clear();
  vi.stubGlobal("localStorage", { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v), removeItem: (k: string) => void store.delete(k) });
  page.listeners.clear();
  vi.stubGlobal("document", { visibilityState: "visible", addEventListener: (t: string, f: () => void) => void page.listeners.set(t, f), removeEventListener: (t: string) => void page.listeners.delete(t) });
}
function undoGlobals() {
  vi.useRealTimers();
  vi.unstubAllGlobals();
}

/** The battle's engine: the kit's stand-in (a pure function of the position), its re-check the same. */
const engine = (kit: Awaited<ReturnType<typeof fresh>>["kit"]) => {
  const e = kit.fakeEngine();
  return { ...e, scoreMovesAt: (fen: string, moves: string[]) => e.scoreMoves(fen, moves) } as unknown as UciEngine;
};

/** What a screen sees of an update: the phase's kind and moments, its whole self as a hash, the match's as another. */
function seen(m: SoloMatch, t0: number): string {
  const p = m.phase as Record<string, unknown> & { kind: string };
  const fen = (p.board as { fen?: string } | undefined)?.fen ?? (p.boss as { board?: { fen?: string } } | undefined)?.board?.fen ?? "";
  const timed = p.lights ? `lights ${(p.lights as { rounds: { answers?: unknown }[] }).rounds.filter((r) => r.answers).length}` : p.rush ? "rush" : p.dodge ? `dodge ${(p.dodge as { round: number }).round}` : "";
  const until = typeof p.until === "number" && p.until ? p.until - t0 : "";
  const snap = m.runner ? h(m.runner.snapshot()) : "-";
  return `${Date.now() - t0} ${p.kind}${p.thinking ? " thinking" : ""}${until !== "" ? ` until ${until}` : ""}${timed ? ` ${timed}` : ""}${m.darkNote ? ` dark ${h(m.darkNote)}` : ""} ${fen} | ${h(p)} ${snap}`;
}

interface Plan {
  name: string;
  settings: Settings;
  seed: number;
  bots?: boolean;
  /** A Battle Tower floor: kept by the floor (a stand-in for FloorPlay), not by the solo battle's keep. */
  tower?: boolean;
  /** Reload once, mid-battle (the kept game resumed on a new match). */
  reload?: boolean;
  /** The admins' trigger as your move of this number goes in. */
  trigger?: number;
}

/** A Battle Tower floor's keep, a stand-in: each keep and the floor's end recorded. */
function towerOf(note: (s: string) => void): FloorPlay & { last: KeptGame | null } {
  const t = {
    last: null as KeptGame | null,
    keep(g: KeptGame) {
      t.last = g;
      note(`tower keep ${h(g)}`);
    },
    done(outcome: string, moves: number) {
      note(`tower done ${outcome} ${moves}`);
    },
  };
  return t as unknown as FloorPlay & { last: KeptGame | null };
}

/** Only the battles whose name matches (SOLO_STEPS_ONLY, a regular expression): for a quick look at one. */
const ONLY = process.env.SOLO_STEPS_ONLY ? new RegExp(process.env.SOLO_STEPS_ONLY) : null;

async function play(plan: Plan) {
  if (ONLY && !ONLY.test(plan.name)) return;
  const { SoloMatch, SoloKeep, loadKeptSolo, kit } = await fresh();
  // (Shared: the kit's clock and cuts once, for the whole run.)
  let undoSearches = () => {};
  if (!SHARED) undoSearches = kit.quickSearches();
  else if (!sharedClock) {
    sharedClock = true;
    kit.quickSearches();
  }
  globals();
  const t0 = Date.now();
  const rng = mulberry32(plan.seed);
  const random = vi.spyOn(Math, "random").mockImplementation(mulberry32(plan.seed * 7919 + 1));
  const out: string[] = [];
  const note = (s: string) => out.push(`  ${Date.now() - t0} ${s}`);
  const tower = plan.tower ? towerOf(note) : null;
  const make = () => {
    const m = new SoloMatch([engine(kit)], "Ann", plan.settings, false, !!plan.bots);
    if (tower) m.tower = tower;
    else {
      m.kept = new SoloKeep({ at: t0, bots: !!plan.bots, settings: () => m.settings, facts: () => ({ mode: "boss" as const, players: 1, team: null, bossId: plan.settings.bossId ?? "", bossElo: 1600 }), boss: () => m.runner?.boss?.id ?? null });
      m.kept.ready("u", "0123456789abcdef01", "battle1");
    }
    m.subscribe(() => out.push(`  ${seen(m, t0)}`));
    return m;
  };
  let m = make();
  m.start();
  let acted = "";
  let tries = 0;
  let timedAt = 0;
  let reloaded = false;
  let lastVote = "";
  for (let i = 0; i < 4000; i++) {
    const p = m.phase as Record<string, unknown> & { kind: string };
    if (p.kind === "results" || p.kind === "simul") break;
    if (p.kind === "play") {
      const key = `${p.startsAt}`;
      const board = p.board as { fen: string };
      if (acted !== key && Date.now() >= (p.startsAt as number) + 400 + Math.floor(rng() * 800)) {
        acted = key;
        if (plan.trigger !== undefined && m.moves.length + 1 === plan.trigger) m.triggerUltimate();
        const dark = m.runner.darkSquares();
        const allowed = m.runner.crowdAllowed() ?? legalMoves(board.fen);
        // (Into the dark now and then, a try that isn't a move: a bulb out, the dark's move at the third.)
        if (dark.length && tries < 3 && rng() < 0.6) {
          tries++;
          const d = dark[Math.floor(rng() * dark.length)]!;
          m.darkTry(`${d}${d === "a1" ? "a2" : "a1"}`);
          acted = "";
        } else {
          const move = allowed[Math.floor(rng() * allowed.length)]!;
          if (dark.some((d) => move.startsWith(d) || move.slice(2, 4) === d)) m.darkTry(move);
          else m.submit(move);
        }
      }
    } else if (p.kind === "boss") {
      const st = m.runner.state.boss?.powers;
      if (p.lights) {
        const l = p.lights as { rounds: { answers?: unknown; pieces: string[] }[] };
        const k = l.rounds.filter((r) => r.answers).length;
        const round = st?.lightsOut?.rounds[k];
        // (Even rounds: the right squares; odd ones: a wrong square first.)
        if (round) for (const sq of k % 2 ? ["a3", ...round.answers] : round.answers) m.lightsTap(sq);
      }
      if (p.rush) {
        const rush = st?.dash?.rush;
        for (const [n, mv] of (rush?.moves ?? []).entries()) if (n % 2 === 0) m.rushPlace(mv.to, mv.from);
      }
      if (p.dodge) {
        const d = st?.chandy?.dodge;
        const r = (p.dodge as { round: number }).round;
        const square = d?.rounds[r]?.safe;
        const vote = `${r}:${square}`;
        if (square && lastVote !== vote && rng() < 0.9) {
          m.dodgeVote(square);
          if ((m.phase as { dodge?: { mine?: string } }).dodge?.mine === square) lastVote = vote;
        }
      }
      if ((p.lights || p.rush || p.dodge) && !timedAt) timedAt = Date.now();
      // (A reload mid-battle: 1.2 s into a timed moment, or else in his thinking after your fifth move.)
      const due = timedAt ? Date.now() - timedAt >= 1200 : p.thinking && m.moves.length >= 5;
      if (plan.reload && !reloaded && due) {
        reloaded = true;
        const kept = tower ? tower.last : loadKeptSolo()?.kept;
        note(`reload ${kept ? h(kept) : "nothing kept"}`);
        m.dispose();
        if (kept) {
          m = make();
          // (Its brain loads again on the clock: the loop's time goes on meanwhile.)
          void m.resume(kept).catch((e) => note(`resume failed ${String(e)}`));
        } else break;
      }
    }
    await vi.advanceTimersByTimeAsync(100);
  }
  const r = m.phase as { kind: string; placement?: number; bossResult?: string };
  lines.push(`${plan.name} seed ${plan.seed}: ${r.kind} ${r.bossResult ?? ""} placement ${r.placement ?? "-"} moves ${m.moves.length} at ${Date.now() - t0}`, ...out);
  m.dispose();
  random.mockRestore();
  undoGlobals();
  undoSearches();
}

const ALONE = { ...DEFAULT_SETTINGS, ...RAID_SETTINGS, bossFixedElo: 1600, bossDifficulty: 0, bossAloneMaia: 0, bossAloneClock: true, bossUnfinished: true, bossHidden: true, bossMaxMoves: 16, lastStandFrom: 999 } as Settings;
const bosses = BOSS_ROSTER.filter((d) => d.powers);
/** The bosses with a step of their own (BossRules.steps), by the kit's sheet: their raids with bots too. */
const STEP_BOSSES = ["hollow", "bigboy", "alfil", "hopper", "smudgy", "gardener", "chandy", "dash", "clown"];

it("every boss alone: his passive's switch, his ultimate's (reloaded mid-battle), none", async () => {
  for (const [i, d] of bosses.entries()) {
    const base = 1 + i * 10;
    await play({ name: `alone ${d.id} ?power=${d.powers!.passive}`, settings: { ...ALONE, bossId: d.id, bossPowerTest: d.powers!.passive }, seed: base, trigger: 6 });
    await play({ name: `alone ${d.id} ?power=${d.powers!.ultimate} reload`, settings: { ...ALONE, bossId: d.id, bossPowerTest: d.powers!.ultimate }, seed: base + 1, reload: true });
    await play({ name: `alone ${d.id} ?power=none`, settings: { ...ALONE, bossId: d.id }, seed: base + 2, trigger: 2 });
  }
}, 1_800_000);

it("a Solo raid with bots, each boss with a step", async () => {
  for (const [i, id] of STEP_BOSSES.entries()) {
    const d = bosses.find((x) => x.id === id)!;
    await play({ name: `raid ${id} ?power=${d.powers!.ultimate}`, settings: { ...ALONE, bossAloneClock: false, lobbySize: 8, bossId: id, bossPowerTest: d.powers!.ultimate }, seed: 500 + i, bots: true, trigger: 4 });
  }
}, 1_800_000);

it("Battle Tower floors of two and three (one reloaded mid-floor)", async () => {
  const wide = !!process.env.SOLO_STEPS_WIDE;
  const pairs = kitPairs().filter((s) => s.some((b) => STEP_BOSSES.includes(b)));
  const sides = [...(wide ? pairs : pairs.filter((_, k) => k % 6 === 0)), ...kitThrees(5)];
  // (Wide: each side again at a second seed, the trigger at your second move.)
  for (const [i, ids] of [...sides, ...(wide ? sides : [])].entries()) {
    const floor = 2 + (i % 10);
    const settings = { ...DEFAULT_SETTINGS, ...RAID_SETTINGS, bossFixedElo: 1600, bossDifficulty: 0, bossAloneMaia: 0, bossHidden: false, bossUnfinished: false, bossMaxMoves: 16, lastStandFrom: 999, towerFloor: floor, bossId: ids[0]!, bossIds: ids, bossAvoid: "" } as Settings;
    await play({ name: `tower ${floor} ${ids.join("+")}${i % 3 === 0 ? " reload" : ""}`, settings, seed: 900 + i, tower: true, reload: i % 3 === 0, trigger: i < sides.length ? 3 : 2 });
  }
}, 3_600_000);
