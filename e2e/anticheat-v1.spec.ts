import { expect, test } from "@playwright/test";
import { Engines, Player, program, type Played } from "./anticheat-players.ts";
import { targetFrom } from "../scripts/residents/client.ts";

test("probe", async ({ baseURL }) => {
  test.skip(test.info().project.name !== "desktop");
  test.setTimeout(40 * 60_000);
  const t0 = Date.now();
  const say = (x: string) => console.log(`${((Date.now() - t0) / 1000).toFixed(0)}s ${x}`);
  const target = targetFrom(baseURL!, process.env);
  const sql = async (q: string, ...params: (string | number)[]) => {
    const r = await fetch(`${baseURL}/api/e2e/sql`, { method: "POST", headers: { "content-type": "application/json", "x-e2e-sql": process.env.E2E_SQL_KEY! }, body: JSON.stringify({ sql: q, params }) });
    return ((await r.json()) as { rows: any[] }).rows;
  };
  const engines = new Engines();
  await engines.start();
  const ids = new Set<string>();
  const tag = Math.random().toString(36).slice(2, 6);
  const mk = (n: string, style: Player["style"], pool: string, seed: number) => new Player(target, `${n}${tag}`, style, engines, `${pool}${tag}`, seed);
  const ps = { best: mk("Ada", "best", "p", 1), top3: mk("Bix", "top3", "q", 2), sec: mk("Cyd", "second", "r", 3), h1: mk("Hal", 1500, "p", 4), h2: mk("Ivy", 1500, "q", 5), h3: mk("Joy", 1500, "r", 6), w: mk("Wes", "best", "p", 7), h4: mk("Kim", 1500, "p", 8) };
  for (const p of Object.values(ps)) { await p.signUp(); ids.add(p.id); }
  say("signed up");
  const prog = program(target, () => true, Number(process.env.DEEP || 50_000));
  const state = async (p: Player) => {
    const [c] = await sql("SELECT status, reason FROM fairplay_cases WHERE user_id = ?", p.id);
    const [n] = await sql("SELECT at FROM fairplay_duel_noticed WHERE user_id = ?", p.id);
    return `${p.name} ${c?.status ?? "-"}${n ? " noticed" : ""} ${c?.reason?.slice(0, 160) ?? ""}`;
  };
  const game = async (a: Player, b: Player) => {
    const t = Date.now();
    const [x, y] = await Promise.all([a.search(), b.search()]);
    if (!x || x !== y) return say(`NOT PAIRED ${a.name} ${x} ${b.name} ${y}`);
    const s = Date.now();
    const [g] = (await Promise.all([a.play(x), b.play(y)])) as [Played, Played];
    say(`${a.name} v ${b.name}: ${g.you} ${g.result} ${g.reason} ${g.plies} plies, wait ${s - t}, game ${Date.now() - s}`);
    await expect.poll(async () => (await sql("SELECT human_wait AS h FROM ranked_1v1_games WHERE id = ?", g.id!))[0]?.h, { timeout: 120_000, intervals: [500] }).toBe(0);
    say(`priced. ${await state(a)} | ${await state(b)}`);
  };
  const row = async (a: Player, b: Player, n: number) => { for (let i = 0; i < n; i++) await game(a, b); };
  await Promise.all([row(ps.best, ps.h1, 2).then(() => row(ps.w, ps.h4, 2)), row(ps.top3, ps.h2, 3), row(ps.sec, ps.h3, 3)]);
  say("phase 2");
  ps.w.style = 1500;
  for (let i = 0; i < 6; i++) await game(ps.w, ps.best);
  for (const p of Object.values(ps)) say(await state(p));
  say(JSON.stringify(prog.errors));
  await prog.stop();
  engines.close();
});
