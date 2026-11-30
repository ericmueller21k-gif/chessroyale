/**
 * How long his turn holds online, measured (the boss turn hold, Nov 30): battles played through the lobby (the parity test's driver,
 * on its clock), each of his turns from the crowd's move landing (his first thinking message) to each landing (a step's, his move's):
 * the thinking before each, and what landed (a step's kind, or his move). Written to a file, one line a turn with a step or a hold.
 *
 *   BOSS_HOLD_MEASURE=online.txt npx vitest run --config packages/server/test/boss-turn-hold-measure.config.ts
 *
 * Not part of `npm test` (its own config): a check by hand, before and after a change to the boss's turn timing.
 */
import { afterAll, beforeAll, it } from "vitest";
import { writeFileSync } from "node:fs";
import { DEFAULT_SETTINGS, RAID_SETTINGS, mulberry32, type Settings } from "@chessroyale/core";
import { legalMoves, type MatchRunner } from "@chessroyale/chess";
import { fakeEngine, kitBosses, quickSearches } from "../../chess/test/boss-kit-lib.ts";
import { KIT_BALLOON_STAGE, KIT_SEEDS_WAITING, MAX_MOVES, hostBoss, hostScore, library, pickFor, type Msg } from "./boss-kit-parity-lib.ts";
import { LobbyCore, newLobbyRecord } from "../src/lobby.ts";

const OUT = process.env.BOSS_HOLD_MEASURE ?? "boss-hold-measure.txt";
const lines: string[] = [];
let undo: () => void;
beforeAll(() => {
  undo = quickSearches();
});
afterAll(() => {
  undo?.();
  writeFileSync(OUT, lines.join("\n") + "\n");
});

interface Turn {
  at: number;
  since: number;
  thinking: boolean;
  lands: { what: string; think: number; at: number }[];
  step?: string;
}

async function battle(ids: string[], test: string) {
  let now = 1_000_000;
  const inbox = new Map<string, Msg[]>();
  const settings = { ...DEFAULT_SETTINGS, roundsPerStage: 1, firstStageRounds: 1, boardIntroSeconds: 0, ...RAID_SETTINGS, lastStandFrom: 999, bossId: ids[0], bossPowerTest: test, bossUnfinished: true, bossHidden: true, bossMaxMoves: MAX_MOVES, bossSeedTest: KIT_SEEDS_WAITING, bossStageTest: KIT_BALLOON_STAGE, ...(ids.length > 1 ? { bossIds: ids, bossNoStrikes: true, bossMaxMoves: 16 } : {}) } as Settings;
  const core = new LobbyCore(newLobbyRecord("KITPA", now), { now: () => now, send: (id, msg) => inbox.set(id, [...(inbox.get(id) ?? []), msg as Msg]), icon: () => undefined }, library, mulberry32(7), settings);
  for (const [i, id] of ["P1", "P2"].entries()) core.connect(undefined, id, i ? "phone" : "computer", false, 3000, undefined, undefined, null, null, false, {}, false, false, true);
  core.message("p1", { t: "start" });
  const runner = (core as unknown as { runner: MatchRunner }).runner;
  const engine = fakeEngine();
  const picked = new Set<string>();
  const turns: Turn[] = [];
  let turn: Turn | null = null;
  let over = false;
  for (let i = 0; i < 4000 && !over; i++) {
    const msgs = inbox.get("p1") ?? [];
    inbox.set("p1", []);
    inbox.set("p2", []);
    let acted = false;
    for (const m of msgs) {
      if (m.t === "results") over = true;
      if (m.t === "boss") {
        const thinking = !!(m as { thinking?: boolean }).thinking;
        if (!turn && thinking) turns.push((turn = { at: now, since: now, thinking: true, lands: [] }));
        else if (turn) {
          if (thinking && !turn.thinking) turn.since = now;
          if (!thinking && turn.thinking && m.until) turn.lands.push({ what: turn.step ?? "move", think: now - turn.since, at: now - turn.at }), (turn.step = undefined);
          turn.thinking = thinking;
        }
      }
      if (m.t === "round") turn = null;
      if (m.t === "scoreRequest") {
        core.message("p1", { t: "scores", key: m.key, boards: await Promise.all(m.jobs.map((j) => hostScore(engine, runner.settings, j))) });
        acted = true;
      }
      if (m.t === "bossRequest") {
        const step = (m as { step?: { kind?: string } }).step;
        if (turn) turn.step = step?.kind;
        core.message("p1", await hostBoss(engine, runner.settings, m));
        acted = true;
      }
      if (m.t === "round" && m.board && m.boss && !picked.has(m.key)) {
        picked.add(m.key);
        const allowed = m.boss.powers?.allowed ?? null;
        const move = pickFor(m.board.fen, allowed ?? legalMoves(m.board.fen));
        for (const id of ["p1", "p2"]) core.message(id, { t: "pick", key: m.key, move });
        acted = true;
      }
    }
    if (acted || over) continue;
    const next = core.nextAlarm;
    if (next === null) break;
    now = Math.max(now + 1, next);
    core.alarm();
  }
  const s = (ms: number) => (ms / 1000).toFixed(2);
  for (const [k, t] of turns.entries()) {
    // (A turn worth a line: a step in it, or a thinking longer than the plain one.)
    if (t.lands.length < 2 && !t.lands.some((l) => l.what !== "move" || l.think > 1250)) continue;
    // (A step with nothing to ask the host lands with no request: any landing before the last is a step.)
    const what = (l: Turn["lands"][number], i: number) => (l.what === "move" && i < t.lands.length - 1 ? "step" : l.what);
    lines.push(`${ids.join("+")} ?power=${test} turn ${k}: ${t.lands.map((l, i) => `${what(l, i)} think ${s(l.think)} lands ${s(l.at)}`).join(" | ")}`);
  }
}

/** Each boss with a step at his turn's start alone, and the floors where one meets another boss's hold (the review of #1086, S1). */
const SIDES = [["bigboy"], ["alfil"], ["hopper"], ["chandy"], ["smudgy"], ["gardener"], ["hopper", "birdie"], ["alfil", "folio"], ["folio", "chandy"], ["alfil", "birdie"], ["bigboy", "birdie"], ["bigboy", "folio"], ["bigboy", "moo"], ["hopper", "folio"], ["smudgy", "birdie"], ["gardener", "folio"]];

it("his turns online, each side under each of its bosses' test switches", async () => {
  const defs = kitBosses();
  for (const ids of SIDES) for (const id of ids) for (const test of [defs.find((d) => d.id === id)!.powers!.ultimate, defs.find((d) => d.id === id)!.powers!.passive]) await battle(ids, test);
}, 1_800_000);
