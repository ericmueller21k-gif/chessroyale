import { writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { adminPage, fileCard } from "/home/user/chessroyale/packages/server/src/admin.ts";
import { fullFile, matchSignals } from "/home/user/chessroyale/packages/anticheat/src/index.ts";
const T = Date.UTC(2027, 0, 1), H = 3_600_000;
const mv = (ply: number, loss: number, human: [number, number]) => ({ ply, move: "a2a3", best: loss ? "b2b3" : "a2a3", loss, rank: loss ? 2 : 1, bestExp: 0.55, gap: 3, near: 1, sound: 3, legal: 30, thinkMs: 4000, human });
const duel = Array.from({ length: 18 }, (_, k) => ({ id: `G${k}`, at: T - k * 9 * H, source: "devices" as const, score: 1, rating: 1500 + k, opp: 1500, rd: 60, level: 1620 - k, deepWait: k < 2,
  moves: Array.from({ length: 24 }, (_, i) => (i % 8 === 0 ? mv(8 + 2 * i, 0, [0.15, 0.3]) : mv(8 + 2 * i, [0, 4, 12, 0, 2, 25, 0, 3, 8, 0][i % 10]!, [0.45, 0.35]))) }));
const crowd = Array.from({ length: 7 }, (_, k) => { const moves = Array.from({ length: 11 }, (_, i) => ({ ply: 14 + 2 * i, fen: "", move: "a", best: "b", loss: (i + k) % 3 ? 0 : 9, bestExp: 0.55, near: 1, gap: 3, crowd: 40, crowdFound: 22, thinkMs: 5000, away: 0, legal: 27 })); return { at: T - k * 20 * H, mode: "crowd", summary: matchSignals(moves, 1500), moves: k > 4 ? null : moves, deepWait: false }; });
const file = fullFile({ duel, crowd, duelWaiting: 1 });
console.log(JSON.stringify(file, null, 1).slice(0, 2500));
const html = await adminPage("Fair play", fileCard({ why: "reported for cheating by 2 people", askedAt: T, builtAt: T + H, file }), "fairplay").text();
const { chromium } = createRequire("/home/user/chessroyale/package.json")("playwright");
const b = await chromium.launch();
const c = await b.newContext({ viewport: { width: 1000, height: 620 } });
const p = await c.newPage(); await p.setContent(html); await p.screenshot({ path: process.argv[2], fullPage: true });
await b.close();
