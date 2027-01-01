import { it } from "vitest";
import { FAIRPLAY, mulberry32 } from "@chessroyale/core";
import { atRoomWatch, playerLevel, roomPicks, roomReader, roomRecord, type FairMove, type RoomPick } from "../src/index.ts";
import { matchSignals } from "../src/index.ts";
// Review probe (never for merging): honest people drawn from the record's own model, in rooms of n others.
const M = FAIRPLAY.room.model.judge;
const rnd = mulberry32(7);
const gauss = () => Math.sqrt(-2 * Math.log(rnd() + 1e-12)) * Math.cos(2 * Math.PI * rnd());
const sig = (x: number) => 1 / (1 + Math.exp(-x));
const fen = "r1bqkbnr/pppp1ppp/2n5/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R w KQkq - 2 12";
const MOVES = ["f1b5", "d2d4", "b1c3", "a2a3"];
const LOSS = [0, 2, 4, 12];
const cls = (a: number[], r: number) => { const d = (r - 1500) / 400, u = rnd(); let p = 0; for (let k = 0; k < 3; k++) { p = Math.max(p, sig(a[k]! + M.slope[k]! * d)); if (u < p) return k; } return 3; };
/** One match's moves. `shift`: how much easier positions are than the model's middle; `rate(r)`: the rating the room sees for strength r. */
function match(o: { me: number; rated: number; n: number; others: () => [number, number]; shift: number; moves: number; same?: boolean; engine?: number }): FairMove[] {
  return Array.from({ length: o.moves }, (_, i) => {
    const kind = rnd() < 0.3 ? 1 : rnd() < 0.4 ? 2 : 0;
    const x = [1, kind === 1 ? 1 : 0, kind === 2 ? 1 : 0];
    const z = gauss();
    const a = M.prior.map((p, k) => p.reduce((t, v, j) => t + v * x[j]!, 0) + M.sd[k]! * (0.8 * z + 0.6 * gauss()) + o.shift);
    const room: Record<string, [number, number, number]> = {};
    const put = (c: number, r: number) => { const e = (room[MOVES[c]!] ??= [0, 0, LOSS[c]!]); e[0]++; e[1] += r; };
    const mine = o.same ? 0 : rnd() < (o.engine ?? 0) ? 0 : cls(a, o.me);
    put(mine, o.rated);
    for (let j = 0; j < o.n; j++) { const [s, r] = o.others(); put(o.same ? 0 : cls(a, s), r); }
    return { ply: 12 + 2 * i, fen, move: MOVES[mine]!, best: "f1b5", loss: LOSS[mine]!, bestExp: 0.55, near: 2, gap: kind === 1 ? 12 : kind === 2 ? 1 : 3, crowd: o.n, crowdFound: 1, thinkMs: 5000, away: 0, legal: 27, top: ["f1b5", "d2d4", "f1c4"], room, rated: o.rated };
  });
}
const pct = (people: number, mk: () => RoomPick[][]) => { let on = 0, max = 0; for (let i = 0; i < people; i++) { const ms = mk(); let hit = false; for (const n of [5, 10, 20, 30]) { const r = roomRecord(ms.slice(0, n)); max = Math.max(max, r.best, r.both); hit ||= atRoomWatch(r); } if (hit) on++; } return `${((100 * on) / people).toFixed(1)}% at watch by 30 matches (highest ${max.toFixed(1)})`; };
const N = 100;
const pick = (xs: number[]) => xs[Math.floor(rnd() * xs.length)]!;
const PART = process.env.PART ?? "a";
it.runIf(PART === "d")("the sim's own rates", () => {
  for (const me of [1500, 2200]) { const c = [0, 0, 0, 0]; for (let i = 0; i < 400; i++) for (const m of match({ me, rated: me, n: 2, shift: 0, moves: 12, others: () => [me, me] })) c[LOSS.indexOf(m.loss)]!++; console.log(`SIM rates me=${me}`, c.map((x) => (x / 4800).toFixed(3)).join(" ")); }
  const g = Array.from({ length: 20000 }, gauss); console.log("SIM gauss", g.reduce((a, b) => a + b, 0) / g.length, Math.sqrt(g.reduce((a, b) => a + b * b, 0) / g.length));
  const counted = roomPicks(match({ me: 1500, rated: 1500, n: 2, shift: 0, moves: 300, others: () => [1500, 1500] })); console.log("SIM counted of 300", counted.length);
});
it.runIf(PART === "a")("rooms", () => {
  for (const n of (process.env.NS ?? "1").split(",").map(Number)) for (const me of [1500, 2200]) for (const shift of [0, 0.5, 1])
    console.log(`SIM n=${n} me=${me} easier=${shift}:`, pct(N, () => Array.from({ length: 30 }, () => roomPicks(match({ me, rated: me, n, shift, moves: 12, others: () => { const s = pick([1000, 1300, 1500, 1700, 2000]); return [s, s]; } })))));
}, 600000);
it.runIf(PART === "b")("strong rooms, unrated rooms, the same move", () => {
  for (const n of [2, 10, 49]) {
    console.log(`SIM strong room all rated 2200, n=${n}:`, pct(N, () => Array.from({ length: 30 }, () => roomPicks(match({ me: 2200, rated: 2200, n, shift: 0, moves: 12, others: () => [2200, 2200] })))));
    console.log(`SIM strong room all unrated (1500), n=${n}:`, pct(N, () => Array.from({ length: 30 }, () => roomPicks(match({ me: 2200, rated: 1500, n, shift: 0, moves: 12, others: () => [2200, 1500] })))));
    console.log(`SIM weak beginners unrated (1500) really 900, me 2200, n=${n}:`, pct(N, () => Array.from({ length: 30 }, () => roomPicks(match({ me: 2200, rated: 1500, n, shift: 0, moves: 12, others: () => [900, 1500] })))));
  }
  for (const n of [1, 2, 4, 10, 49]) { const ms = Array.from({ length: 30 }, () => roomPicks(match({ me: 1500, rated: 1500, n, shift: 0, moves: 12, same: true, others: () => [1500, 1500] }))); console.log(`SIM all the same best move, n=${n}:`, [1, 2, 3, 5, 10, 30].map((k) => { const r = roomRecord(ms.slice(0, k)); return `${k}: ${r.best}/${r.both}`; }).join("  ")); }
  const none = roomRecord([[], undefined]); console.log("SIM none", JSON.stringify(none));
}, 600000);
it.runIf(PART === "c")("speed and size", () => {
  const mk = (moves: number) => match({ me: 1500, rated: 1500, n: 49, shift: 0, moves, others: () => [1500, 1500] });
  for (const moves of [12, 30, 60]) {
    const ms = Array.from({ length: 31 }, (_, i) => ({ ...matchSignals(mk(moves), null), score: 0, at: 1e12 - i }));
    playerLevel(ms, 1e12 + 1);
    const t = performance.now(); for (let i = 0; i < 20; i++) playerLevel(ms, 1e12 + 1); const each = (performance.now() - t) / 20;
    const games = ms.map((s) => ({ at: s.at, mode: "crowd", summary: s, moves: null, deepWait: false }));
    const hundred = Array.from({ length: 100 }, (_, i) => games[i % games.length]!);
    const t2 = performance.now(); roomReader({ duel: [], crowd: hundred, duelWaiting: 0 });
    console.log(`SIM speed ${moves} picks a match: playerLevel ${each.toFixed(1)} ms, reader of 100 ${(performance.now() - t2).toFixed(1)} ms, summary.room ${JSON.stringify(ms[0]!.room).length} bytes, a match's moves ${JSON.stringify(mk(moves)).length} bytes`);
  }
}, 600000);
