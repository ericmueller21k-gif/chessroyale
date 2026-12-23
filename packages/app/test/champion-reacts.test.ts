// The champion reacts to the boss's powers and cheers you on (Eric, Dec 23; champion-reacts.ts): what each power is to him, when he
// answers, and that he never talks too much (Eric, Oct 9).
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { BOSS_ROSTER, KING_SPEECH, type PowerEventKind } from "@chessroyale/core";
import { setChampion } from "../src/champion-on.ts";
import { POWER_REACTS, doReact, mayReact, noteMove, notePowers, planReact, reactTo } from "../src/champion-reacts.ts";
import { DEFAULT_CHAMPION } from "../src/characters/champion-voices.ts";
import { KING_POWER_LINES } from "../src/characters/king-power-lines.ts";
import { bossMomentKinds } from "../src/components/BossPowers.tsx";
import type { Moment } from "../src/components/PowerParts.tsx";
import type { BossView } from "../src/game.ts";
import { KING_LINES, REACT_CUES, kingLine, kingMoves, kingSay, resetKingSpeech, setKingFallen, turnCues } from "../src/godKing.ts";
import { LONGEST_LINE } from "../src/power-tips.ts";
import { CRITICAL, bossVoice, holdMs } from "../src/speech.tsx";

const R = KING_SPEECH.react;
const match = {};
const boss = (crowdMoves: number, id = "pig") => ({ id, crowdMoves }) as unknown as BossView;
const moment = (kind: PowerEventKind, more: Partial<Moment> = {}): Moment => ({ kind, key: kind, at: 0, ms: 1000, ...more });
/** A calm board, White to move, a different one each turn; `his`: Black's pieces besides the king. */
const board = (n: number, his = "rnbq", ours = "RNBQ") => `${his}k3/pppp4/8/8/8/8/PPPP4/${ours}K3 w - - 0 ${n}`.replace(/^(\w*)k3/, (_, p: string) => `${p}${p.length < 4 ? 4 - p.length : ""}k3`).replace(/\/(\w*)K3 /, (_, p: string) => `/${p}${p.length < 4 ? 4 - p.length : ""}K3 `);
const always = () => 0;
const never = () => 0.999;
let t = 0;

beforeEach(() => {
  t = 1_000_000;
  setChampion(DEFAULT_CHAMPION);
  resetKingSpeech();
  setKingFallen(false);
  bossVoice.reset();
});
afterEach(() => setChampion(DEFAULT_CHAMPION));

/** One turn: the boss's moments, then yours, `n` the crowd move. The plan, and what came of it. */
function turn(n: number, kinds: PowerEventKind[], opts: { fen?: string; rng?: () => number; ours?: number } = {}) {
  t += 60_000;
  notePowers(match, boss(n), kinds.map((k) => moment(k)), t);
  const fen = opts.fen ?? board(n);
  const plan = planReact(match, n, fen, opts.ours, opts.rng ?? always);
  if (!plan || mayReact(t + 5000, null) !== "yes") return { plan, did: null };
  return { plan, did: doReact(plan, fen, t + 5000, always) };
}

/** Quiet turns, from crowd move `n`: enough for the gap between two reactions. */
const rest = (n: number) => Array.from({ length: R.gapMoves }, (_, i) => turn(n + i, [], { ours: 0 }));

describe("what each power is to him", () => {
  it("answers every boss's powers: each boss has at least one that is answered", () => {
    for (const b of BOSS_ROSTER.filter((x) => x.powers && x.kit)) expect(bossMomentKinds(b.id).filter((k) => POWER_REACTS[k]).length, b.name).toBeGreaterThan(0);
  });
  it("tells a power that landed from one that did little", () => {
    expect(reactTo(moment("trainSmash"))).toBe("hurt");
    expect(reactTo(moment("trainSmash", { missed: true }))).toBe("shrugged");
    expect(reactTo(moment("gnaw", { square: "a2" }))).toBe("hurt");
    expect(reactTo(moment("gnaw"))).toBe("shrugged");
    expect(reactTo(moment("avalanche"))).toBe("shrugged");
    const burnt = (spared: boolean) => ({ powers: { stranger: { scorch: { at: 1, burnt: [{ square: "a2", spared }] } } } }) as unknown as BossView;
    expect(reactTo(moment("stormBurn"), burnt(false))).toBe("hurt");
    expect(reactTo(moment("stormBurn"), burnt(true))).toBe("shrugged");
  });
});

describe("his lines", () => {
  const lines = [...REACT_CUES.flatMap((c) => KING_LINES[c]), ...Object.values(KING_POWER_LINES).flat()];
  it("has at least five for every kind, and none of them twice", () => {
    for (const c of REACT_CUES) expect(KING_LINES[c].length, c).toBeGreaterThanOrEqual(5);
    expect(new Set([...Object.values(KING_LINES).flat(), ...Object.values(KING_POWER_LINES).flat()]).size).toBe(Object.values(KING_LINES).flat().length + Object.values(KING_POWER_LINES).flat().length);
  });
  it("fits the box he has: no line longer than his longest there, no word over 10 characters", () => {
    for (const l of lines) {
      expect(l.length, l).toBeLessThanOrEqual(LONGEST_LINE.length);
      for (const w of l.split(" ")) expect(w.replace(/[^\w']/g, "").length, l).toBeLessThanOrEqual(10);
    }
  });
});

describe("when he answers", () => {
  it("answers the power on your turn, his own line for it first, then his kind's", () => {
    expect(turn(1, ["drag"])).toMatchObject({ plan: { cue: "tricked", words: true }, did: "line" });
    expect(KING_POWER_LINES.drag).toContain(kingLine(t + 5000)!.text);
  });
  it("answers the worst of several in one turn", () => {
    expect(turn(1, ["lockOn", "queenShot", "upgrade"]).plan).toMatchObject({ cue: "hurt" });
  });
  it("leaves a power with a cue of its own to that cue, and a turn with danger to its warning", () => {
    expect(turn(1, ["blizzard", "freeze"]).plan).toBeNull();
    // (Black's queen gives check.)
    expect(turn(2, ["freeze"], { fen: "4k3/8/8/8/8/8/4q3/4K3 w - - 0 1" }).plan).toBeNull();
  });
  it("waits for the boss's words, and says nothing once he has spoken this turn, with the clock low, or fallen", () => {
    notePowers(match, boss(1), [moment("freeze")], t);
    planReact(match, 1, board(1), undefined, always);
    bossVoice.say("Freeze!", "f", CRITICAL, t);
    expect(mayReact(t + 100, null)).toBe("wait");
    const over = t + holdMs("Freeze!") + 10;
    expect(mayReact(over, null)).toBe("yes");
    expect(mayReact(over, R.clockMs - 1)).toBe("no");
    kingSay("queenDanger", "q", t + 50);
    expect(mayReact(over + 60_000, null)).toBe("no");
    resetKingSpeech();
    notePowers(match, boss(1), [], t);
    setKingFallen(true);
    expect(mayReact(over, null)).toBe("no");
  });
  it("keeps the clock's answer for a turn with the time, and drops any other's after its turn", () => {
    notePowers(match, boss(1), [moment("scramble")], t);
    expect(planReact(match, 1, board(1), undefined, always)).toMatchObject({ cue: "rushed" });
    expect(planReact(match, 5, board(5), undefined, always)).toMatchObject({ cue: "rushed" });
    resetKingSpeech();
    notePowers(match, boss(1), [moment("freeze")], t);
    expect(planReact(match, 2, board(2), undefined, always)).toBeNull();
  });
  it("leaves small talk out of a turn he reacts in", () => {
    const cues = (reacts: boolean) => turnCues({ fen: board(30), side: "w", charges: 3, ply: 60, ours: 0.9, reacts }).map((c) => c.cue);
    expect(cues(false)).toEqual(expect.arrayContaining(["winning", "nudge", "idle"]));
    expect(cues(true)).toEqual(["intro"]);
  });
});

describe("how much", () => {
  it("never two close together, no line twice, and never more than a battle's share", () => {
    const at: number[] = [];
    const did: string[] = [];
    const said: string[] = [];
    for (let n = 1; n <= 80; n++) {
      const out = turn(n, ["drag"]);
      if (!out.did) continue;
      at.push(kingMoves());
      did.push(out.did);
      if (out.did === "line") said.push(kingLine(t + 5000)!.text);
    }
    at.slice(1).forEach((m, i) => expect(m - at[i]!).toBeGreaterThanOrEqual(R.gapMoves));
    expect(did.length).toBeGreaterThan(R.linesMax);
    expect(did.filter((d) => d === "line").length).toBeLessThanOrEqual(R.linesMax);
    expect(did.filter((d) => d === "gesture").length).toBeLessThanOrEqual(R.gesturesMax);
    expect(new Set(said).size).toBe(said.length);
  });
  it("answers a power's first use and every ultimate, and any other use only now and then", () => {
    expect(turn(1, ["drag"]).did).toBe("line");
    rest(2);
    expect(turn(6, ["drag"], { rng: never }).plan).toBeNull();
    rest(7);
    expect(turn(10, ["freeze"], { rng: never }).plan).toMatchObject({ cue: "stuck", words: true });
    // (Right after another: a gesture. The ultimate again: always, and mostly a gesture.)
    expect(turn(11, ["bounce"], { rng: never }).did).toBe("gesture");
    rest(12);
    expect(turn(16, ["bounce"], { rng: never }).did).toBe("gesture");
  });
  it("a champion with no line of his own for it answers with a gesture, never the God King's words", () => {
    setChampion("ninja");
    expect(turn(1, ["drag"])).toMatchObject({ plan: { words: false }, did: "gesture" });
    expect(kingLine(t + 5000)).toBeNull();
  });
});

describe("cheering you on", () => {
  it("builds: ahead after you win a piece, his army thin, then the end in sight; never back down", () => {
    expect(turn(1, []).plan).toBeNull();
    expect(turn(5, [], { fen: board(5, "rnb") }).plan).toMatchObject({ cue: "ahead" });
    rest(6);
    expect(turn(10, [], { fen: board(10, "rn") }).plan).toMatchObject({ cue: "thin" });
    rest(11);
    expect(turn(15, [], { fen: board(15, "") }).plan).toMatchObject({ cue: "nearly" });
    rest(16);
    expect(turn(20, [], { fen: board(20, "rn") }).plan).toBeNull();
  });
  it("stays quiet while your chances are poor, whatever the pieces say", () => {
    turn(1, []);
    expect(turn(5, [], { fen: board(5, "rnb"), ours: 0.3 }).plan).toBeNull();
  });
  it("cheers a run of good moves, and a poor one breaks it", () => {
    const play = (losses: number[]) => losses.forEach((l, i) => noteMove(`${kingMoves()}-${i}`, l));
    play([0, 1, 9, 0, 0]);
    expect(turn(1, []).plan).toBeNull();
    play(Array(R.streak).fill(0));
    expect(turn(6, []).plan).toMatchObject({ cue: "streak" });
  });
});
