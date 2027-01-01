import { expect, test, type APIRequestContext } from "@playwright/test";
import { RANKED_1V1 } from "@chessroyale/core";
import { Engines, Player, program, shapeOf, type Played, type Style } from "./anticheat-players.ts";
import { targetFrom } from "../scripts/residents/client.ts";
import { localSql } from "./helpers.ts";

/**
 * Version 1 of the anti-cheat, whole, on the real local server (docs/areas/anticheat-v1.md): made-up players sign up, queue for ranked
 * 1 v 1, play whole games and post their devices' numbers, our own program scores and prices them, and the server decides by itself. The
 * test writes nothing in the database but clocks: it reads the cases to see what the server did, which no player's answer may show.
 * The short one runs in CI; the long one (ANTICHEAT_LONG=1, about half an hour on four cores) adds the other cheaters, the way out, the
 * lock and a Weekly Cup's prizes: `ANTICHEAT_LONG=1 npx playwright test e2e/anticheat-v1.spec.ts --project desktop --trace off`.
 */

const LONG = process.env.ANTICHEAT_LONG === "1";
test.skip(() => test.info().project.name !== "desktop", "no screen in it: once is enough");

/** Words no answer to a player may hold: they'd say a player is noticed, moved or locked. */
const TELLS = /fair.?play|anti.?cheat|cheat|suspic|noticed|\bpool(ed)?\b|\blocked\b|detection|under review|holdUntil|"held"|flagged/i;

class World {
  readonly engines = new Engines();
  readonly players: Player[] = [];
  readonly tag = Math.random().toString(36).slice(2, 7);
  private readonly t0 = Date.now();
  private helper: ReturnType<typeof program> | null = null;
  private readonly seen = new Set<string>();

  constructor(
    private readonly request: APIRequestContext,
    readonly url: string,
    readonly deepNodes: number,
  ) {}

  say(line: string) {
    console.log(`${String(Math.round((Date.now() - this.t0) / 1000)).padStart(5)}s  ${line}`);
  }

  async start() {
    await this.engines.start();
    // (Our players' games alone: the list names every game waiting on this server.)
    this.helper = program(targetFrom(this.url, process.env), (id) => this.seen.has(id), this.deepNodes);
  }

  async stop() {
    await this.helper?.stop();
    this.engines.close();
  }

  get errors() {
    return this.helper?.errors ?? [];
  }

  async player(name: string, style: Style, seed: number): Promise<Player> {
    const p = new Player(targetFrom(this.url, process.env), `${name}${this.tag}`, style, this.engines, seed);
    await p.signUp();
    this.players.push(p);
    return p;
  }

  sql<T = Record<string, never>>(q: string, ...params: (string | number)[]) {
    return localSql<T>({ request: this.request }, q, ...params);
  }

  /** What the server holds on a player: their case, the pool's row and whether they're noticed. */
  async state(p: Player) {
    const [r] = await this.sql<{ status: string | null; reason: string | null; locked: number | null; mode: string | null; noticed: number }>(
      `SELECT (SELECT status FROM fairplay_cases WHERE user_id = ?1) AS status, (SELECT reason FROM fairplay_cases WHERE user_id = ?1) AS reason,
         (SELECT locked_at FROM anticheat_pool WHERE user_id = ?1) AS locked, (SELECT mode FROM anticheat_pool WHERE user_id = ?1) AS mode,
         EXISTS (SELECT 1 FROM fairplay_duel_noticed WHERE user_id = ?1) AS noticed`,
      p.id,
    );
    return { status: r!.status ?? "none", reason: r!.reason ?? "", locked: r!.locked !== null, mode: r!.mode, noticed: r!.noticed === 1 };
  }

  /** Plays the game the two were paired into, and waits until our program has answered for it. */
  async play(code: string, a: Player, b: Player, resignAt?: number): Promise<Played> {
    const ends = Promise.all([a.play(code, resignAt), b.play(code, resignAt)]);
    const [g] = await ends;
    this.seen.add(g.id!);
    await expect
      .poll(async () => (await this.sql<{ open: number }>("SELECT (fair_at IS NULL OR human_wait > 0) AS open FROM ranked_1v1_games WHERE id = ?", g.id!))[0]?.open, { message: `${a.name} v ${b.name}: scored and priced`, timeout: 150_000, intervals: [500] })
      .toBe(0);
    const [x, y] = [await this.state(a), await this.state(b)];
    const word = (p: Player, s: typeof x) => `${p.name.slice(0, 3)} ${p.games.length}: ${s.status}${s.locked ? " (locked)" : ""}${s.noticed ? ", noticed" : ""}`;
    this.say(`${a.name.slice(0, 3)} v ${b.name.slice(0, 3)}: ${g.result} by ${g.reason}, ${g.plies} plies. ${word(a, x)}. ${word(b, y)}`);
    return g;
  }

  /** The two search the same line alone and play. */
  async game(a: Player, b: Player, resignAt?: number): Promise<Played> {
    const line = `${this.tag}${a.name.slice(0, 3)}${b.name.slice(0, 3)}`.toLowerCase();
    const [x, y] = await Promise.all([a.search(line), b.search(line)]);
    expect(x, `${a.name} and ${b.name} were paired`).toBeTruthy();
    expect(y).toBe(x);
    return this.play(x!, a, b, resignAt);
  }

  /** What a player can open about themselves and others: each answer is kept with the rest they heard. */
  async look(p: Player, others: Player[]) {
    for (const path of ["/api/me", "/api/me/data", "/api/status", "/api/ladder?mode=1v1", "/api/events", ...[p, ...others].map((o) => `/api/profile/${o.id}`)]) {
      const a = await p.ask("GET", path);
      expect([path, a.status]).toEqual([path, 200]);
    }
  }

  /**
   * Nothing any player heard says a thing: no telling word, and every answer to `cheats` has only fields that answers of the same kind to
   * `honest` have too.
   */
  quiet(cheats: Player[], honest: Player[]) {
    for (const p of this.players) for (const h of p.heard) expect(h.text.replaceAll(this.tag, "").match(TELLS)?.[0], `${p.name}, ${h.from}`).toBeUndefined();
    const fields = (ps: Player[]) => {
      const all = new Map<string, Set<string>>();
      for (const h of ps.flatMap((p) => p.heard)) for (const f of shapeOf(h.text)) (all.get(h.from) ?? all.set(h.from, new Set()).get(h.from)!).add(f);
      return all;
    };
    const usual = fields(honest);
    const odd = [...fields(cheats)].flatMap(([from, fs]) => [...fs].filter((f) => !usual.get(from)?.has(f)).map((f) => `${from}: ${f}`));
    expect(odd, "fields only a cheater's answers have").toEqual([]);
  }

  async untouched(honest: Player[]) {
    for (const p of honest) expect([p.name, await this.state(p)]).toEqual([p.name, { status: "none", reason: "", locked: false, mode: null, noticed: false }]);
  }
}

test("two accounts that play the engine's best moves are noticed after a game, moved to the silent pool as two games cross the bar, and from then meet only each other, off everyone's ladder; the honest two are never touched, and no answer tells anyone", async ({ request, baseURL }) => {
  test.setTimeout(12 * 60_000);
  const w = new World(request, baseURL!, 20_000);
  await w.start();
  try {
    const [ada, wes, hal, kim] = [await w.player("Ada", "best", 1), await w.player("Wes", "best", 7), await w.player("Hal", 1500, 4), await w.player("Kim", 1500, 8)];
    // Game 1: noticed, and nothing more. Game 2: the two together cross the bar.
    await Promise.all(
      ([[ada, hal], [wes, kim]] as const).map(async ([cheat, person]) => {
        await w.game(cheat, person);
        expect(await w.state(cheat), `${cheat.name} after game 1`).toMatchObject({ status: "none", noticed: true });
        await w.game(cheat, person);
        const s = await w.state(cheat);
        expect(s, `${cheat.name} after game 2`).toMatchObject({ status: "pool", mode: "1v1", locked: false });
        expect(s.reason).toContain("over 2 games in a row");
      }),
    );
    await w.untouched([hal, kim]);

    // The same line from here. Ada and Hal alone in it: they met twice before, and never again.
    const line = `${w.tag}all`;
    let met: (string | null)[] = await Promise.all([ada.search(line, 12_000), hal.search(line, 12_000)]);
    expect(met).toEqual([null, null]);
    // All four, to everyone's fifth game (short ones): the pooled two together, the honest two together, every time.
    for (let i = ada.games.length; i < RANKED_1V1.placements.games; i++) {
      met = await Promise.all([ada, wes, hal, kim].map((p) => p.search(line)));
      expect([met[0], met[2]]).toEqual([met[1], met[3]]);
      expect(met[0]).not.toBe(met[2]);
      await Promise.all([w.play(met[0]!, ada, wes, 12), w.play(met[2]!, hal, kim, 12)]);
    }
    await w.untouched([hal, kim]);

    // The ladder: the honest two on it for everyone; the pooled two only in their own copy, as they'd expect.
    const rows = async (p: Player) => ((await p.ask("GET", "/api/ladder?mode=1v1")).body.rows as { uid: string }[]).map((r) => r.uid);
    await expect.poll(() => rows(hal), { timeout: 90_000, intervals: [5000] }).toEqual(expect.arrayContaining([hal.id, kim.id]));
    for (const p of [hal, kim]) expect((await rows(p)).filter((id) => id === ada.id || id === wes.id)).toEqual([]);
    expect((await rows(ada)).filter((id) => id === ada.id || id === wes.id)).toEqual([ada.id]);

    for (const p of w.players) await w.look(p, w.players.filter((o) => o !== p));
    w.quiet([ada, wes], [hal, kim]);
    expect(w.errors).toEqual([]);
  } finally {
    await w.stop();
  }
});
