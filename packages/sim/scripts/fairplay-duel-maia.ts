/**
 * The human-move check's people (1 v 1 fair play v2; core duel-fairplay.ts `duelHumanClasses`): Maia-3's move probabilities
 * (packages/maia-worker, AGPL-3.0, as its own program: UCI text through src/maia-process.ts) at every 100 from 1000 to 2600 in every
 * position of the fair-play bank (fairplay-bank.ts), so fairplay-duel-sim.ts can draw honest players at any level and score every move
 * against a person of the level the check reads. Any move Maia would play that the bank's judges didn't score is scored here by the same
 * judge search (the browser engine at the game's budget), as the bank scores every other move.
 *
 *   npx tsx packages/sim/scripts/fairplay-duel-maia.ts [processes=3]   # -> packages/sim/data/fairplay-duel-maia.json.gz (about 15 min)
 */
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { gunzipSync, gzipSync } from "node:zlib";
import { fileURLToPath } from "node:url";
import { DEFAULT_SETTINGS } from "@chessroyale/core";
import { HumanUciEngine } from "@chessroyale/chess";
import { createNodeEngine } from "@chessroyale/chess/node";
import { maiaProcess } from "../src/maia-process.ts";
import type { BankGame } from "./fairplay-bank.ts";

const root = fileURLToPath(new URL("../../../", import.meta.url));
export const DUEL_MAIA_FILE = root + "packages/sim/data/fairplay-duel-maia.json.gz";
/** The levels kept: every 100 from 1000 to 2600 (the sim reads between them, in log space). */
export const DUEL_MAIA_GRID = Array.from({ length: 17 }, (_, i) => 1000 + 100 * i);
/** Moves kept per position and level: Maia's likeliest, down to this probability (at most MultiPV's 20). */
const KEEP_P = 0.001;

/** Per position (by FEN): Maia's likeliest moves at each level ([move, probability], likeliest first), and judge scores the bank lacked. */
export interface DuelMaiaEntry {
  r: Record<number, [string, number][]>;
  extra: Record<string, number>;
}

export function loadDuelMaia(): Record<string, DuelMaiaEntry> | null {
  return existsSync(DUEL_MAIA_FILE) ? (JSON.parse(gunzipSync(readFileSync(DUEL_MAIA_FILE)).toString()) as Record<string, DuelMaiaEntry>) : null;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const procs = Math.max(1, Number(process.argv[2] ?? 3));
  const games = JSON.parse(gunzipSync(readFileSync(root + "packages/sim/data/fairplay-bank.json.gz")).toString()) as BankGame[];
  const positions = games.flatMap((g) => g.positions);
  const engines = await Promise.all(
    Array.from({ length: procs }, async () => {
      const m = new HumanUciEngine(maiaProcess());
      if (!(await m.init(180_000))) throw new Error(`Maia didn't load: ${m.error ?? "no reason"}`);
      return m;
    }),
  );
  const out: Record<string, DuelMaiaEntry> = {};
  const t0 = Date.now();
  let next = 0;
  let done = 0;
  await Promise.all(
    engines.map(async (maia) => {
      while (next < positions.length) {
        const p = positions[next++]!;
        const entry: DuelMaiaEntry = { r: {}, extra: {} };
        for (const rating of DUEL_MAIA_GRID) {
          const a = await maia.candidates(p.fen, rating, null, { temperature: 0, topP: 1, multipv: 20 });
          if (!a?.moves.length) throw new Error(`no answer from Maia at ${p.fen}`);
          entry.r[rating] = a.moves.filter((m, i) => i === 0 || m.p >= KEEP_P).map((m) => [m.move, m.p]);
        }
        out[p.fen] = entry;
        if (++done % 100 === 0) console.log(`${done}/${positions.length} positions, ${Math.round((Date.now() - t0) / 1000)} s`);
      }
    }),
  );
  for (const m of engines) m.close();
  // (Moves Maia lists that the bank's judges never scored: scored here, as the bank scores the rest.)
  const judge = await createNodeEngine({ nodes: DEFAULT_SETTINGS.engineNodes, hashMb: DEFAULT_SETTINGS.engineHashMb });
  let scored = 0;
  for (const p of positions) {
    const entry = out[p.fen]!;
    const known = new Set([...p.top.map(([m]) => m), ...Object.keys(p.extra)]);
    const missing = [...new Set(Object.values(entry.r).flatMap((ms) => ms.map(([m]) => m)))].filter((m) => !known.has(m));
    if (missing.length) for (const s of await judge.scoreMoves(p.fen, missing)) entry.extra[s.move] = s.expected;
    scored += missing.length;
  }
  judge.close();
  writeFileSync(DUEL_MAIA_FILE, gzipSync(JSON.stringify(out)));
  console.log(`${positions.length} positions, ${scored} extra moves scored, ${Math.round((Date.now() - t0) / 1000)} s -> ${DUEL_MAIA_FILE}`);
  process.exit(0);
}
