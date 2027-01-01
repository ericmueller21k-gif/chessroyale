/**
 * Fair play beyond the moves, part 2: the examiner (notes/briefs/anticheat-actor.md, helper B). Would one of our own programs, playing at
 * its usual strength but choosing among the moves it would play anyway the one after which a person and an engine user answer most
 * differently, learn more in a game than it does now? Simulated players only; nothing here ships or runs live.
 *   - Opponents (all Maia at LEVEL): `usual` draws its move, as our programs do. `examiner` draws a move too, then plays, among its likely
 *     moves (LIKELY or more) about as good as the drawn one, the one with the most to tell about the answer (`telling`). `leaver` also leaves
 *     known theory as soon as a sound move does. `wide` picks among all its moves of 3% or more that lose little, and plays a drawn mistake as it is.
 *   - Players, all rated LEVEL: `person` (Maia), `person+` and `person-` (Maia 200 above and below: people aren't all the checker's Maia),
 *     `prepared` (a person whose first PREP moves past theory are an engine's, while the opponent plays moves people usually play),
 *     `engine` (another engine's best every move), `part` (a 1600 with that engine in hard moments), `sized` (an actor: each move's loss is
 *     drawn from a real Maia LEVEL's losses, and the engine's move nearest to that loss is played), `loose` (any move within 3 points).
 * What each player answers, the judge's numbers and Maia's chances go to a cache (never committed); examiner-read.ts compares the opponents.
 *
 *   npx tsx packages/sim/scripts/anticheat-beyond/examiner.ts run <slot> <slots> <games a cell>
 *   npx tsx packages/sim/scripts/anticheat-beyond/examiner-read.ts
 */
import { appendFileSync, mkdirSync, readFileSync, readdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { mulberry32 } from "@chessroyale/core";
import { HumanUciEngine, applyMove, gameEnd, legalMoves, START_FEN, type MoveScore } from "@chessroyale/chess";
import { STOCKFISH_FULL_BUILD, createNodeEngine } from "@chessroyale/chess/node";
import { isTheory } from "@chessroyale/chess/duel";
import { maiaProcess } from "../../src/maia-process.ts";
import { fnv1a } from "../anticheat-real/common.ts";

const num = (k: string, d: number) => Number(process.env[k] ?? d);
export const DIR = fileURLToPath(new URL("../../data/anticheat-real/beyond/", import.meta.url));
export const LEVEL = num("LEVEL", 2200);
const LIKELY = num("LIKELY", 0.07);
const PREP = num("PREP", 12);
const JUDGE_NODES = num("JUDGE_NODES", 60_000);
const PLAN_NODES = num("PLAN_NODES", 15_000);
const OTHER_NODES = num("OTHER_NODES", 40_000);
const BOOK = 8;
export const OPPONENTS = (process.env.OPPONENTS ?? "usual,examiner").split(",");
export const KINDS = (process.env.KINDS ?? "person,sized,engine,part,loose,person+,person-,prepared").split(",");

/** One of the player's answers: what the judge, Maia and the clock-free rules know of it. */
export interface Answer {
  ply: number;
  move: string;
  /** Past the book and theory, undecided, two or more legal moves: one the checks would count. */
  counts: boolean;
  /** Maia's chances at LEVEL (likeliest 20), and the judge's scores (its top 8 and the move played). */
  maia: [string, number][];
  top: [string, number][];
}
export interface Game {
  id: string;
  kind: string;
  opp: string;
  side: "w" | "b";
  /** The player's result as the judge saw the end (1, 0.5, 0). */
  score: number;
  answers: Answer[];
  /** The opponent's moves: points lost, and Maia's chance of each. */
  other: [number, number][];
}

/** A person's chance of each judged move: Maia's, with a tenth spread over every legal move (people aren't Maia). */
export function personChance(maia: readonly [string, number][], move: string, legal: number): number {
  return 0.9 * (maia.find((x) => x[0] === move)?.[1] ?? 0) + 0.1 / Math.max(1, legal);
}
/** A careful engine user's chances over the judge's moves: near its best most of the time, small losses now and then, natural or not. */
export function engineChances(top: readonly [string, number][], legal: number): Map<string, number> {
  const best = Math.max(...top.map((x) => x[1]));
  const w = top.map(([m, e]) => [m, Math.exp(-((best - e) * 100) / 2.5)] as const);
  const z = w.reduce((t, x) => t + x[1], 0);
  return new Map(w.map(([m, x]) => [m, 0.95 * (x / z) + 0.05 / Math.max(1, legal)]));
}
/** How much an answer here tells a person from an engine user, either way round (the two divergences, added). */
export function telling(maia: readonly [string, number][], top: readonly [string, number][], legal: number): number {
  const e = engineChances(top, legal);
  let kl = 0;
  for (const m of new Set([...maia.map((x) => x[0]), ...top.map((x) => x[0])])) {
    const h = personChance(maia, m, legal);
    const q = e.get(m) ?? 0.05 / legal;
    kl += (q - h) * Math.log(q / h);
  }
  return kl;
}

async function run(slot: number, slots: number, games: number): Promise<void> {
  mkdirSync(DIR, { recursive: true });
  const maiaBox = new HumanUciEngine(maiaProcess());
  if (!(await maiaBox.init(180_000))) throw new Error(`Maia didn't load: ${maiaBox.error}`);
  const judge = await createNodeEngine({ nodes: JUDGE_NODES, hashMb: 32 });
  const other = await createNodeEngine({ nodes: OTHER_NODES, hashMb: 32 }, STOCKFISH_FULL_BUILD);
  const maia = async (fen: string, level: number): Promise<[string, number][]> => {
    const a = await maiaBox.candidates(fen, level, null, { temperature: 0, topP: 1, multipv: 20 });
    if (!a?.moves.length) throw new Error("no answer from Maia");
    return a.moves.map((m) => [m.move, m.p]);
  };
  const pairs = (s: MoveScore[]): [string, number][] => s.map((x) => [x.move, x.expected]);
  const file = DIR + `exam-${LEVEL}-${slot}.jsonl`;
  const done = new Set<string>();
  for (const f of readdirSync(DIR).filter((x) => x.startsWith(`exam-${LEVEL}-`)))
    for (const l of readFileSync(DIR + f, "utf8").split("\n")) if (l.endsWith("}")) done.add((JSON.parse(l) as Game).id);
  const losses = (): number[] => {
    const out: number[] = [];
    for (const f of readdirSync(DIR).filter((x) => x.startsWith(`exam-${LEVEL}-`)))
      for (const l of readFileSync(DIR + f, "utf8").split("\n")) {
        if (!l.endsWith("}")) continue;
        const g = JSON.parse(l) as Game;
        if (g.kind === "person" && g.opp === "usual") out.push(...g.answers.filter((a) => a.counts).map(lossOf));
      }
    return out;
  };
  const t0 = Date.now();
  let played = 0;
  let pool: number[] = [];
  // (People's games against the usual opponent first: the actor's losses are drawn from them.)
  const first = KINDS.includes("person") ? Math.min(games, 30) : 0;
  const order = [...Array.from({ length: first }, (_, n) => ["person", "usual", n] as const), ...Array.from({ length: games }, (_, n) => KINDS.flatMap((k) => OPPONENTS.map((o) => [k, o, n] as const))).flat()];
  for (const [kind, opp, n] of order) {
        const id = `${kind}|${opp}|${n}`;
        if (fnv1a(id) % slots !== slot || done.has(id)) continue;
        if (kind === "sized" && pool.length < 300) {
          // (The actor's losses come from people's games: wait for enough of them.)
          while ((pool = losses()).length < 300) {
            if (Date.now() - t0 > 20 * 60_000) throw new Error("too few people's games for the actor's losses");
            await new Promise((r) => setTimeout(r, 5000));
          }
        }
        const rnd = mulberry32(fnv1a(id + "#" + LEVEL));
        const draw = <T>(xs: readonly (readonly [T, number])[]): T => {
          let u = rnd() * xs.reduce((t, x) => t + x[1], 0);
          for (const [x, p] of xs) if ((u -= p) <= 0) return x;
          return xs[0]![0];
        };
        const side = rnd() < 0.5 ? "w" : "b";
        let fen = START_FEN;
        const history: string[] = [];
        const answers: Answer[] = [];
        const others: [number, number][] = [];
        let last = 0.5;
        let decided = 0;
        let prep = PREP;
        let plan: { fen: string; maia: [string, number][] } | null = null;
        while (history.length < 140 && !gameEnd(START_FEN, history) && decided < 4) {
          const legal = legalMoves(fen).length;
          const mine = (fen.split(" ")[1] === "w") === (side === "w");
          const ply = history.length;
          let move: string;
          if (mine) {
            const m = plan?.fen === fen ? plan.maia : await maia(fen, LEVEL);
            const counts = ply >= BOOK && !isTheory(fen) && legal > 1;
            const lines = counts ? pairs(await judge.topMovesAt(fen, Math.min(8, legal), JUDGE_NODES)) : [];
            const own = async () => draw(kind === "person+" ? await maia(fen, LEVEL + 200) : kind === "person-" ? await maia(fen, LEVEL - 200) : m);
            const engine = async (k: number) => pairs(await other.topMovesAt(fen, Math.min(k, legal), OTHER_NODES));
            if (!counts || kind.startsWith("person")) move = await own();
            else if (kind === "prepared") move = prep-- > 0 ? (await engine(1))[0]![0] : await own();
            else if (kind === "engine") move = (await engine(1))[0]![0];
            else if (kind === "part") {
              const weak = await maia(fen, 1600);
              const best = lines[0]![1];
              // (A hard moment: a 1600 loses 5 points or more here over half the time.)
              const bad = 1 - weak.reduce((t, [x, p]) => t + ((lines.find((l) => l[0] === x)?.[1] ?? 0) >= best - 0.05 ? p : 0), 0);
              move = bad >= 0.5 ? (await engine(1))[0]![0] : draw(weak);
            } else {
              const list = (await engine(8)).sort((a, b) => b[1] - a[1]);
              const loss = (e: number) => (list[0]![1] - e) * 100;
              if (kind === "loose") move = draw(list.filter((x) => loss(x[1]) <= 3).map((x) => [x[0], 1] as const));
              else {
                const want = pool[Math.floor(rnd() * pool.length)]!;
                move = list.reduce((a, b) => (Math.abs(loss(b[1]) - want) < Math.abs(loss(a[1]) - want) ? b : a))[0];
              }
            }
            let top = lines;
            if (counts && !top.some((x) => x[0] === move)) top = [...top, ...pairs(await judge.scoreMovesAt(fen, [move], Math.round(JUDGE_NODES / 4)))];
            if (counts) {
              const best = Math.max(...top.map((x) => x[1]));
              last = best;
              decided = best >= 0.97 || best <= 0.03 ? decided + 1 : 0;
              answers.push({ ply, move, counts: best < 0.97 && best > 0.03, maia: m, top });
            }
          } else {
            plan = null;
            const m = await maia(fen, LEVEL);
            move = draw(m);
            if (opp !== "usual" && ply >= 2) {
              const near = m.filter((x) => x[1] >= (opp === "wide" ? 0.03 : LIKELY) || x[0] === move);
              const s = pairs(await judge.scoreMovesAt(fen, near.map((x) => x[0]), PLAN_NODES));
              const at = (x: string) => s.find((y) => y[0] === x)?.[1] ?? 0;
              // (About as good as the move it drew: never stronger or weaker than it plays anyway.)
              let like = near.filter((x) => Math.abs(at(x[0]) - at(move)) <= 0.015);
              if (opp === "wide") {
                const top = Math.max(...s.map((x) => x[1]));
                const usual = near.reduce((t, x) => t + x[1] * (top - at(x[0])), 0) / near.reduce((t, x) => t + x[1], 0);
                // (A drawn mistake is played as it is, so its strength stays its own; else any likely move not much worse than usual.)
                like = top - at(move) > usual + 0.015 ? near.filter((x) => x[0] === move) : near.filter((x) => top - at(x[0]) <= usual + 0.015);
              }
              if (opp === "leaver" && isTheory(fen)) {
                const out = m.filter((x) => x[1] >= 0.02 && !isTheory(applyMove(fen, x[0])));
                const so = out.length ? pairs(await judge.scoreMovesAt(fen, out.map((x) => x[0]), PLAN_NODES)) : [];
                const top = Math.max(...s.map((x) => x[1]));
                const sound = so.filter((x) => top - x[1] <= 0.03).map((x) => x[0]);
                if (sound.length) like = out.filter((x) => sound.includes(x[0]));
              }
              let most = -1;
              if (like.length > 1 || opp === "leaver")
                for (const [x] of like.slice(0, 5)) {
                  const f = applyMove(fen, x);
                  const l = legalMoves(f).length;
                  if (l < 2) continue;
                  const a = await maia(f, LEVEL);
                  const t = pairs(await judge.topMovesAt(f, Math.min(8, l), PLAN_NODES));
                  const best = t[0]![1];
                  const v = best > 0.95 || best < 0.05 || (isTheory(f) && ply + 1 >= BOOK) ? 0 : telling(a, t, l);
                  if (v > most) {
                    most = v;
                    move = x;
                    plan = { fen: f, maia: a };
                  }
                }
            }
            const p = m.find((x) => x[0] === move)?.[1] ?? 0;
            // (Their preparation ends when the opponent plays something people rarely do here.)
            if (kind === "prepared" && p < 0.1 && ply >= 4) prep = 0;
            const sc = pairs(await judge.topMovesAt(fen, Math.min(4, legal), PLAN_NODES));
            const e = sc.find((x) => x[0] === move)?.[1] ?? pairs(await judge.scoreMovesAt(fen, [move], PLAN_NODES))[0]?.[1] ?? 0;
            others.push([Math.max(0, (sc[0]![1] - e) * 100), p]);
          }
          fen = applyMove(fen, move);
          history.push(move);
        }
        const end = gameEnd(START_FEN, history);
        const mated = end === "checkmate" ? ((fen.split(" ")[1] === "w") === (side === "w") ? 0 : 1) : null;
        const g: Game = { id, kind, opp, side, score: mated ?? (end ? 0.5 : last > 0.9 ? 1 : last < 0.1 ? 0 : 0.5), answers, other: others };
        appendFileSync(file, JSON.stringify(g) + "\n");
        done.add(id);
        if (++played % 5 === 0) console.log(`slot ${slot}: ${played} games, ${((Date.now() - t0) / 1000 / played).toFixed(1)} s each`);
  }
  console.log(`slot ${slot} done`);
  process.exit(0);
}

/** Points the move played lost against the judge's best. */
export const lossOf = (a: Answer): number => Math.max(0, (Math.max(...a.top.map((x) => x[1])) - a.top.find((x) => x[0] === a.move)![1]) * 100);
export const loadGames = (level = LEVEL): Game[] =>
  readdirSync(DIR).filter((x) => x.startsWith(`exam-${level}-`)).flatMap((f) => readFileSync(DIR + f, "utf8").split("\n").filter((l) => l.endsWith("}")).map((l) => JSON.parse(l) as Game));

if (process.argv[1]?.endsWith("examiner.ts")) {
  const [mode, a, b, c] = process.argv.slice(2);
  if (mode === "run") await run(Number(a), Number(b), Number(c ?? 30));
  else throw new Error("run <slot> <slots> <games a cell>");
}
