import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { BOSS_POWERS } from "@chessroyale/core";
import { SAW_SWAP_TEST_CHECK, bossRules, everyBossRules, pieceAt, stepIs, type MatchRunner, type ServerMessage, type StepKinds } from "@chessroyale/chess";
import { kitBosses, pairInSample, quickSearches, sampling } from "../../chess/test/boss-kit-lib.ts";
import { TIMED_STEPS } from "../src/bosses/index.ts";
import { PARITY_SIDE_CAP, online, paritySides, pickFor, solo } from "./boss-kit-parity-lib.ts";

/**
 * The shared boss test kit, solo against online (Oct 18; docs/decisions/2026-10-18-boss-test-kit.md): for every boss in
 * the roster, hidden ones included, one seeded battle through the lobby (the server's rules, a host answering every
 * request as the app's host does, net.ts's handlers on the same stand-in engine) and the same battle through solo's
 * path (a copy of the lobby's runner as the battle starts, driven as solo drives it: the runner's own steps on this
 * device's engine). The crowd plays the same move from the same position on both. Both must reach the same positions,
 * the same power events and the same result: host and server agreeing ("host and server disagreeing", Oct 18).
 *
 * A pull request plays 1 in KIT_PAIR_SHARE of the one-boss battles and of the sides, rotated by its number; main plays every one; the
 * switched-on cases below always play (Nov 30, docs/decisions/2026-11-30-migration-checks.md; pairInSample, boss-kit-lib.ts).
 *
 * Each battle's boss requests are checked as they go (stepCheck; boss-step-answers.test.ts until Nov 30, which replayed these same
 * battles): the host answers a step with the sheet's own `answer` (answerStep; the boss architecture's phase 1, job B), so each step the
 * lobby asks for is the step the runner has due, with his sheet's ask and its pass guard, and none of his own move's fields; his own
 * move is asked only with no step due.
 */

type BossRequest = Extract<ServerMessage, { t: "bossRequest" }>;

/** The kinds of step asked in this run's battles (main's run: every one the host answers). */
const seen: Record<string, number> = {};
/** Each boss request of a battle against the lobby's runner as it stands. */
const stepCheck = (where: string) => async (m: BossRequest, runner: MatchRunner) => {
  const due = runner.nextStep();
  if (!m.step) return void expect(due?.kind ?? null, `${where}: his move asked with a step due`).toBeNull();
  expect(due, `${where}: ${m.step.kind} asked, none due`).not.toBeNull();
  expect(m.step, where).toEqual({ boss: due!.boss, kind: due!.kind, ask: runner.stepAsk(), ...(stepIs(due!.step.passGuard, due!.kind) ? { pass: true } : {}) });
  expect(m.step.ask, `${where}: ${m.step.kind} asked with nothing to ask`).not.toBeNull();
  expect(m.allowed ?? m.brain ?? m.land ?? m.race ?? m.lock ?? m.pull ?? m.beam ?? m.balloon ?? m.hoops ?? m.crease ?? m.storm, `${where}: ${m.step.kind}`).toBeUndefined();
  seen[due!.kind] = (seen[due!.kind] ?? 0) + 1;
};

let undoSearches: () => void;
beforeAll(() => {
  undoSearches = quickSearches();
});
afterAll(() => undoSearches?.());

describe("the boss kit: solo and online agree", () => {
  it("each sheet's pass guard (the request's `pass`: stepCheck) is on kinds of his whole turn, of the step's own kinds", () => {
    // (true: the step's one kind; a list: those kinds of a step of several (Alfil's fusion, not his Slam or cast).)
    const kinds = (flag: StepKinds | undefined, kind: string) => (flag === true ? [kind] : typeof flag === "object" ? [...flag] : []);
    const steps = kitBosses().flatMap((d) => bossRules({ id: d.id })?.steps ?? []);
    for (const x of steps)
      for (const k of [...kinds(x.passGuard, x.kind), ...kinds(x.wholeTurn, x.kind)]) {
        expect(x.kinds ?? [x.kind], `${x.kind}: ${k}`).toContain(k);
        if (stepIs(x.passGuard, k)) expect(kinds(x.wholeTurn, x.kind), `${x.kind}: ${k}`).toContain(k);
      }
  });

  it("every timed step on a sheet starts from the server's list (bosses/index.ts); nothing else is on it", () => {
    const timed = [...everyBossRules()].flatMap((r) => (r.steps ?? []).filter((x) => x.timed).map((x) => x.kind));
    expect(Object.keys(TIMED_STEPS).sort()).toEqual([...new Set(timed)].sort());
  });

  for (const [i, def] of kitBosses().entries()) {
    (pairInSample(i) ? it : it.skip)(`${def.id}: the same battle (his ultimate switched on early) reaches the same positions, power events and result solo and online`, async () => {
      const { trace: net, start } = await online(def.id, def.powers!.ultimate, {}, undefined, stepCheck(def.id));
      expect(start.boss?.id).toBe(def.id);
      const local = await solo(start);
      // (Enough of a battle to mean something.)
      expect(net.turns.length).toBeGreaterThan(4);
      expect(net.result).not.toBeNull();
      const firstDiff = net.turns.findIndex((t, i) => t !== local.turns[i]);
      expect(firstDiff === -1 ? null : { turn: firstDiff + 1, online: net.turns[firstDiff], solo: local.turns[firstDiff] ?? "none" }).toBeNull();
      expect(local.turns.length).toBe(net.turns.length);
      expect({ onlyOnline: [...net.events].filter((e) => !local.events.has(e)), onlySolo: [...local.events].filter((e) => !net.events.has(e)) }).toEqual({ onlyOnline: [], onlySolo: [] });
      expect(local.result).toBe(net.result);
    }, 60_000);
  }

  it("gingerbread, ?power=superfreeze: his Super Freeze (at the start of his turn, while he thinks) is the same solo and online", async () => {
    const { trace: net, start } = await online("gingerbread", "superfreeze");
    const local = await solo(start);
    expect([...net.events].some((e) => e.includes("superFreeze"))).toBe(true);
    expect(local.turns).toEqual(net.turns);
    expect({ onlyOnline: [...net.events].filter((e) => !local.events.has(e)), onlySolo: [...local.events].filter((e) => !net.events.has(e)) }).toEqual({ onlyOnline: [], onlySolo: [] });
    expect(local.result).toBe(net.result);
  }, 60_000);

  it("clown, ?power=stack: his tower (each person's run, the crowd's median, the piece taken off) is the same solo and online", async () => {
    const { trace: net, start } = await online("clown", "stack");
    const local = await solo(start);
    expect([...net.events].some((e) => e.includes("stackResult"))).toBe(true);
    expect(local.turns).toEqual(net.turns);
    expect({ onlyOnline: [...net.events].filter((e) => !local.events.has(e)), onlySolo: [...local.events].filter((e) => !net.events.has(e)) }).toEqual({ onlyOnline: [], onlySolo: [] });
    expect(local.result).toBe(net.result);
  }, 60_000);

  it("sawyer, ?power=sawswap: his Saw Swap (as the crowd's check lands, before his move) is the same solo and online", async () => {
    // (The crowd plays the switch's check when it can, from the position alone: the same on both paths.)
    const pick = (fen: string, allowed: readonly string[]) => Object.values(SAW_SWAP_TEST_CHECK).find((m) => allowed.includes(m)) ?? pickFor(fen, allowed);
    const { trace: net, start } = await online("sawyer", "sawswap", {}, pick);
    const local = await solo(start, pick);
    expect([...net.events].some((e) => e.includes("sawSwap"))).toBe(true);
    expect(local.turns).toEqual(net.turns);
    expect({ onlyOnline: [...net.events].filter((e) => !local.events.has(e)), onlySolo: [...local.events].filter((e) => !net.events.has(e)) }).toEqual({ onlyOnline: [], onlySolo: [] });
    expect(local.result).toBe(net.result);
  }, 60_000);

  it("hopper, the Pawn Bounce: the crowd's first double push knocked back (at the start of his turn, before his move) is the same solo and online", async () => {
    // (The crowd pushes a pawn two squares when it can, from the position alone: the same on both paths.)
    const pick = (fen: string, allowed: readonly string[]) => [...allowed].sort().find((m) => /^[a-h]2[a-h]4$|^[a-h]7[a-h]5$/.test(m) && m[0] === m[2] && pieceAt(fen, m.slice(0, 2))?.type === "p") ?? pickFor(fen, allowed);
    const { trace: net, start } = await online("hopper", "pawnbounce", {}, pick);
    const local = await solo(start, pick);
    expect([...net.events].some((e) => e.includes("pawnBounce"))).toBe(true);
    expect(local.turns).toEqual(net.turns);
    expect({ onlyOnline: [...net.events].filter((e) => !local.events.has(e)), onlySolo: [...local.events].filter((e) => !net.events.has(e)) }).toEqual({ onlyOnline: [], onlySolo: [] });
    expect(local.result).toBe(net.result);
  }, 60_000);

  it("chandy, no switch: his first two captures' locks (the host's move, then the lock moment, then the move) are the same solo and online", async () => {
    const { trace: net, start } = await online("chandy", "");
    const local = await solo(start);
    const firsts = [...net.events].filter((e) => e.includes('"kind":"lockOn"') && e.includes('"first":true'));
    // (His first two captures each locked as the move shows: Eric, Nov 18.)
    expect(firsts.length).toBe(BOSS_POWERS.chandy.teachCaptures);
    expect(local.turns).toEqual(net.turns);
    expect({ onlyOnline: [...net.events].filter((e) => !local.events.has(e)), onlySolo: [...local.events].filter((e) => !net.events.has(e)) }).toEqual({ onlyOnline: [], onlySolo: [] });
    expect(local.result).toBe(net.result);
  }, 60_000);
});

/** A trace's events before the move cap's last crowd turn (`cap`): a moment on it is read by the solo trace but never sent online. */
const beforeCap = (events: ReadonlySet<string>, cap: number) => new Set([...events].filter((e) => !(((JSON.parse(e) as { turn?: number }).turn ?? 0) >= cap)));


/**
 * Several bosses on one side (Battle Tower PR 6): the same battle solo and online, through the lobby's path for the boss to move.
 * Every tower boss in at least one pair, and two threes; the first boss's ultimate by its test switch. Two limits of this harness,
 * not of the side (each shows with one boss too): Timber's scraps run on the server's clock online and on none in the solo copy,
 * so he goes first, with his ultimate's switch, as in his one-boss check; and a moment on the move cap's last crowd turn is read by
 * the solo trace but never sent online, so that turn's events are left out of the comparison (beforeCap; audit 1, finding 5).
 */
describe("the boss kit over several bosses: solo and online agree", () => {
  const CAP = PARITY_SIDE_CAP;
  const sides = paritySides();
  for (const [i, bosses] of sides.entries()) {
    (pairInSample(i) ? it : it.skip)(`${bosses.join(" + ")}: the same positions, power events and result solo and online`, async () => {
      // (The first boss's ultimate by its test switch: it comes at his own turn change.)
      const test = kitBosses().find((d) => d.id === bosses[0])!.powers!.ultimate;
      const { trace: net, start } = await online(bosses[0]!, test, { bossIds: bosses, bossNoStrikes: true, bossMaxMoves: CAP }, undefined, stepCheck(bosses.join("+")));
      expect(start.state.bosses?.map((o) => o.id)).toEqual(bosses);
      const local = await solo(start);
      expect(net.turns.length).toBeGreaterThan(4);
      expect(net.result).not.toBeNull();
      const firstDiff = net.turns.findIndex((t, i) => t !== local.turns[i]);
      expect(firstDiff === -1 ? null : { turn: firstDiff + 1, online: net.turns[firstDiff], solo: local.turns[firstDiff] ?? "none" }).toBeNull();
      expect(local.turns.length).toBe(net.turns.length);
      const [netEvents, localEvents] = [beforeCap(net.events, CAP), beforeCap(local.events, CAP)];
      expect({ onlyOnline: [...netEvents].filter((e) => !localEvents.has(e)), onlySolo: [...localEvents].filter((e) => !netEvents.has(e)) }).toEqual({ onlyOnline: [], onlySolo: [] });
      expect(local.result).toBe(net.result);
    }, 60_000);
  }
});

describe("the boss request's step: the step due, as his sheet asks it", () => {
  // (Every battle above played: main's run. Every step the host answers but the hop, which these battles never ask the host for: one
  // pawn to hop, nothing to weigh.)
  (sampling() ? it.skip : it)("every step the host answers was asked in the parity battles, one boss and several", () => {
    expect(Object.keys(seen).sort()).toEqual(expect.arrayContaining(["bounce", "carrots", "extra", "funhouse", "fuse", "queenlock", "repaint", "slam", "tusks", "water"]));
  });
});
