import { describe, expect, it } from "vitest";
import { FAIRPLAY } from "@chessroyale/core";
import { START_FEN, applyMove, legalMoves, type JudgeReport } from "@chessroyale/chess";
import { duelJudgePlies, duelJudgeVersion, duelPositions } from "@chessroyale/chess/duel";
import { createGuest, ensureSchema } from "../src/accounts.ts";
import { decide, reportPlayer } from "../src/fairplay.ts";
import { acceptJudging, duelRun, residentsDeepList } from "../src/fairplay-duel.ts";
import { recordDuel } from "../src/ranked.ts";
import { memoryDb } from "./memory-db.ts";

const T0 = 1_800_000_000_000, MIN = 60_000, DAY = 86_400_000;
function line(seed: number, plies = 60) {
  let x = seed, fen = START_FEN; const moves: string[] = [];
  for (let i = 0; i < plies; i++) { const l = legalMoves(fen); if (!l.length) break; x = (x * 1103515245 + 12345) % 2147483648; moves.push(l[x % l.length]!); fen = applyMove(fen, moves.at(-1)!); }
  return moves;
}
const hash = (m: string) => [...m].reduce((a, ch) => a + ch.charCodeAt(0), 0);
function reportOf(fen: string, played: string, ply: number): JudgeReport {
  const all = legalMoves(fen).map((m) => ({ move: m, expected: m === played ? (Math.floor(ply / 2) % 2 ? 0.56 : 0.5) : 0.56 - (hash(m) % 30) / 100 }));
  const top = [...all].sort((a, b) => b.expected - a.expected).slice(0, 8);
  return { top, extra: top.some((t) => t.move === played) ? [] : [all.find((a) => a.move === played)!] };
}
async function world() {
  const m = memoryDb(); const { sql } = m; await ensureSchema(sql);
  const p: Awaited<ReturnType<typeof createGuest>>["user"][] = []; for (let i = 0; i < 8; i++) p.push((await createGuest(sql, T0, `P${i}`)).user);
  const game = async (id: string, w: number, b: number, at: number, seed = 5) => {
    const moves = line(seed);
    await recordDuel(sql, { id, players: { w: p[w]!.id, b: p[b]!.id }, control: "blitz", result: "1-0", reason: "resign", moves, times: moves.map(() => 3000), startedAt: at - 5 * MIN, endedAt: at });
    const f = duelPositions(moves), v = { app: "t", engine: duelJudgeVersion() };
    const r = Object.fromEntries(duelJudgePlies(moves).map((q) => [String(q), reportOf(f[q]!, moves[q]!, q)]));
    for (const u of [p[w]!, p[b]!]) await acceptJudging(sql, u, { game: id, reports: r, version: v }, at + MIN);
  };
  /** `src`'s row again at another time, tier (t, 0 to 3) and players. */
  const copy = async (src: string, id: string, at: number, t: number, w?: string, b?: string) => {
    const row = (await sql.first<Record<string, unknown>>("SELECT * FROM ranked_1v1_games WHERE id = ?", src))!;
    const c = JSON.parse(row.checked as string);
    for (const s of ["w", "b"]) { c[s].want = "x"; c[s].t = t; }
    const r = { ...row, id, ended_at: at, checked: JSON.stringify(c), server_wait: t + 1, ...(w ? { white_id: w } : {}), ...(b ? { black_id: b } : {}) };
    const k = Object.keys(r);
    await sql.run(`INSERT INTO ranked_1v1_games (${k.join(", ")}) VALUES (${k.map(() => "?").join(", ")})`, ...(Object.values(r) as never[]));
  };
  return { sql, p, game, copy };
}

describe("probe: the bounded queue", () => {
  for (const how of ["reported after it settled", "at watch by a person", "in review by a person"] as const)
    it(`a waiting game (tier 2) of a player ${how}, past the newest 100 of its tier, is still listed (it was before)`, async () => {
      const { sql, p, game, copy } = await world();
      await game("AAAAA-1", 0, 1, T0);
      for (let i = 0; i < 101; i++) await copy("AAAAA-1", `B${String(i).padStart(4, "0")}-1`, T0 + (i + 1) * MIN, 2, p[2]!.id, p[3]!.id);
      if (how.startsWith("rep")) expect(await reportPlayer(sql, p[1]!, p[0]!.id, "Cheating", "AAAAA", T0 + 60 * MIN)).toMatchObject({ ok: true });
      else expect(await decide(sql, p[0]!.id, how.includes("watch") ? "watch" : "review", "admin", "a person's look", T0 + 60 * MIN)).toMatchObject({ ok: true });
      const now = T0 + 200 * MIN;
      const is = (await residentsDeepList(sql, 20, now)).sides.map((s) => s.game);
      // Days later, with the same inflow (the newest 101 always newer): never expired, still never listed.
      for (let d = 1; d <= 5; d++) {
        for (let i = 0; i < 101; i++) await copy("AAAAA-1", `C${d}${String(i).padStart(3, "0")}-1`, T0 + d * DAY + i * MIN, 2, p[2]!.id, p[3]!.id);
        await duelRun(sql, T0 + d * DAY + 200 * MIN);
      }
      const later = T0 + 5 * DAY + 201 * MIN;
      const in5 = (await residentsDeepList(sql, 20, later)).sides.map((s) => s.game);
      expect(is).toContain("AAAAA-1");
      expect(in5).toContain("AAAAA-1");
    }, 60_000);
});
