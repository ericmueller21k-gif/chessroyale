import { spawn } from "node:child_process";
import { cpSync } from "node:fs";
import { join } from "node:path";
import { expect, test, type APIRequestContext } from "@playwright/test";
import { duelGameOdds, type DuelGameInput } from "@chessroyale/anticheat";
import { RANKED_1V1, RESIDENTS } from "@chessroyale/core";
import { Engines, Player, program, shapeOf, type Played, type Style } from "./anticheat-players.ts";
import { targetFrom } from "../scripts/residents/client.ts";
import { localSql } from "./helpers.ts";

/**
 * Version 1 of the anti-cheat, whole, on the real local server (docs/areas/anticheat-v1.md): made-up players sign up, queue for ranked
 * 1 v 1, play whole games and post their devices' numbers, our own program scores and prices them, and the server decides by itself. The
 * test writes nothing in the database but clocks: it reads the cases to see what the server did, which no player's answer may show.
 * The short one runs in CI; the long ones (ANTICHEAT_LONG=1, each 15 to 60 minutes on four cores) add the other cheaters, the way
 * out, our residents in the pool and a Weekly Cup's prizes: `ANTICHEAT_LONG=1 npx playwright test e2e/anticheat-v1.spec.ts --project desktop --trace off`.
 * A long run keeps its database in its test's results folder (`d1`), passed or failed.
 */

const LONG = process.env.ANTICHEAT_LONG === "1";
test.skip(() => test.info().project.name !== "desktop", "no screen in it: once is enough");

/** The server's own reading of a player's stored games (by name: its types are the Worker's, which these tests don't load). */
const SERVER = "../packages/server/src/fairplay-duel.ts";
type Inputs = (sql: { all: World["sql"] }, userId: string, now: number) => Promise<DuelGameInput[]>;

/** Words that could say a player is noticed, moved or locked. An answer everyone gets may hold one (the data download names fair play's rules). */
const TELLS = /fair.?play|anti.?cheat|cheat|suspic|noticed|\bpool(ed)?\b|\blocked\b|detection|review|holdUntil|"held"|flagged/gi;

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

  /** `engines`: how many score the devices' moves (one on CI, where a browser test runs beside this one); `ours` false: the residents' whole program runs instead. */
  async start(engines?: number, ours = true) {
    await this.engines.start(engines);
    if (!ours) return;
    // (Our players' games alone: the list names every game waiting on this server.)
    this.helper = program(targetFrom(this.url, process.env), (id) => this.seen.has(id), this.deepNodes);
  }

  async stop() {
    await this.helper?.stop();
    this.engines.close();
    // (A long run's database, kept beside its results: the server's own is deleted as it stops, and a red run's games with it. Jan 1.)
    const from = process.env.E2E_STATE_DIR;
    if (!LONG || !from) return;
    const to = test.info().outputPath("d1");
    try {
      cpSync(join(from, "v3/d1/miniflare-D1DatabaseObject"), to, { recursive: true });
      this.say(`the database: ${to}`);
    } catch (e) {
      this.say(`the database wasn't kept: ${String(e)}`);
    }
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
    // (No id: every move was known opening theory, so nothing is scored.)
    if (g.id) this.seen.add(g.id);
    if (g.id) await expect
      .poll(async () => (await this.sql<{ open: number }>("SELECT (fair_at IS NULL OR human_wait > 0) AS open FROM ranked_1v1_games WHERE id = ?", g.id!))[0]?.open, { message: `${a.name} v ${b.name}: scored and priced`, timeout: this.helper ? 150_000 : 400_000, intervals: [500] })
      .toBe(0);
    const [x, y] = [await this.state(a), await this.state(b)];
    const word = (p: Player, s: typeof x) => `${p.name.slice(0, 3)} ${p.games.length}: ${s.status}${s.locked ? " (locked)" : ""}${s.noticed ? ", noticed" : ""}`;
    const [white, black] = g.you === "w" ? [a, b] : [b, a];
    this.say(`${white.name.slice(0, 3)} v ${black.name.slice(0, 3)}: ${g.result} by ${g.reason}, ${g.plies} plies. ${word(a, x)}. ${word(b, y)}`);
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

  /** A day passes for our players: every clock the rules read moves back together (games, the pool, the case, the notice). */
  async nextDay() {
    const DAY = 86_400_000;
    for (const p of this.players) {
      await this.sql("UPDATE ranked_1v1_games SET started_at = started_at - ?1, ended_at = ended_at - ?1, fair_at = fair_at - ?1 WHERE white_id = ?2", DAY, p.id);
      await this.sql("UPDATE anticheat_pool SET since = since - ?1, snap_at = snap_at - ?1, locked_at = locked_at - ?1 WHERE user_id = ?2", DAY, p.id);
      await this.sql("UPDATE fairplay_cases SET opened_at = opened_at - ?1, updated_at = updated_at - ?1, decided_at = decided_at - ?1 WHERE user_id = ?2", DAY, p.id);
      await this.sql("UPDATE fairplay_log SET at = at - ?1 WHERE user_id = ?2", DAY, p.id);
      await this.sql("UPDATE fairplay_duel_noticed SET at = at - ?1 WHERE user_id = ?2", DAY, p.id);
      await this.sql("UPDATE fairplay_duel SET at = at - ?1 WHERE user_id = ?2", DAY, p.id);
    }
  }

  /** How an engine user played, and how much of it the two-game rule could read, game by game (oldest first). */
  async read(p: Player): Promise<string> {
    const { duelInputs } = (await import(SERVER)) as { duelInputs: Inputs };
    const games = (await duelInputs({ all: (q, ...v) => this.sql(q, ...v) }, p.id, Date.now())).reverse();
    const t = p.took;
    return `${t.moves} engine moves, ${Math.round((100 * t.first) / t.moves)}% its first choice, ${(t.lost / t.moves).toFixed(0)} centipawns lost a move; the rule read ${games.map((g) => duelGameOdds(g)?.moves ?? 0).join(" + ")}`;
  }

  /** One cheater against two people in turn, until they're moved or have played `most` games. */
  async hunt(cheat: Player, people: Player[], most = 12) {
    let [noticed, watched] = [0, 0];
    for (let n = 1; n <= most; n++) {
      await this.game(cheat, people[n % people.length]!);
      const s = await this.state(cheat);
      if (s.noticed && !noticed) noticed = n;
      if (s.status === "watch" && !watched) watched = n;
      if (s.status === "pool") return this.say(`== ${cheat.name}: noticed after ${noticed}, pool after ${n}: ${await this.read(cheat)}: ${s.reason}`);
    }
    this.say(`== ${cheat.name}: ${noticed ? `noticed after ${noticed}` : "never noticed"}${watched ? `, at watch after ${watched}` : ""}, not moved in ${most}: ${await this.read(cheat)}: ${(await this.state(cheat)).reason}`);
  }

  /** What a player can open about themselves and others: each answer is kept with the rest they heard. */
  async look(p: Player, others: Player[]) {
    for (const path of ["/api/me", "/api/me/data", "/api/status", "/api/ladder?mode=1v1", "/api/events", ...[p, ...others].map((o) => `/api/profile/${o.id}`)]) {
      const a = await p.ask("GET", path);
      expect([path, a.status]).toEqual([path, 200]);
    }
  }

  /** Nothing in what the server told `cheats` is theirs alone: no telling word and no field that the same answer to `honest` doesn't have. */
  quiet(cheats: Player[], honest: Player[]) {
    const heard = (ps: Player[]) => {
      const all = new Map<string, Set<string>>();
      for (const { from, text } of ps.flatMap((p) => p.heard)) {
        const has = all.get(from) ?? new Set<string>();
        all.set(from, has);
        // (Not the day's quests, drawn by the account's id: who finishes one is luck.)
        for (const f of shapeOf(text)) if (!f.includes(".rewards.quests")) has.add(`field ${f}`);
        for (const m of text.match(TELLS) ?? []) has.add(`word ${m.toLowerCase()}`);
      }
      return all;
    };
    const usual = heard(honest);
    const odd = [...heard(cheats)].flatMap(([from, has]) => [...has].filter((x) => !usual.get(from)?.has(x)).map((x) => `${from}: ${x}`));
    expect(odd, "what only a cheater's answers have").toEqual([]);
  }

  /** Never moved, watched or reviewed. (Being noticed is a guess at one game, about 1 in 150 honest ones: it changes nothing but a search's wait.) */
  async untouched(honest: Player[]) {
    for (const p of honest) {
      const { noticed, ...s } = await this.state(p);
      if (noticed) this.say(`${p.name}, who is honest, is noticed after ${p.games.length} games`);
      expect([p.name, s]).toEqual([p.name, { status: "none", reason: "", locked: false, mode: null }]);
    }
  }
}

test("two accounts that play the engine's best moves are noticed after a game, moved to the silent pool as two games cross the bar, and from then meet only each other, off everyone's ladder; the honest two are never touched, and no answer tells anyone", async ({ request, baseURL }) => {
  test.setTimeout(12 * 60_000);
  const w = new World(request, baseURL!, 20_000);
  await w.start(1);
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
    // All four, to everyone's fifth game (short ones, the last long enough to earn its coins): the pooled two together, the honest two
    // together, every time.
    for (let i = ada.games.length; i < RANKED_1V1.placements.games; i++) {
      met = await Promise.all([ada, wes, hal, kim].map((p) => p.search(line)));
      expect([met[0], met[2]]).toEqual([met[1], met[3]]);
      expect(met[0]).not.toBe(met[2]);
      const plies = i === RANKED_1V1.placements.games - 1 ? 24 : 12;
      await Promise.all([w.play(met[0]!, ada, wes, plies), w.play(met[2]!, hal, kim, plies)]);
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

test("long: two players moved by mistake play their way out", async ({ request, baseURL }) => {
  test.skip(!LONG, "ANTICHEAT_LONG=1 runs it");
  test.setTimeout(90 * 60_000);
  const w = new World(request, baseURL!, Number(process.env.DEEP || 50_000));
  await w.start();
  try {
    const people: Player[] = [];
    for (const [i, n] of ["Hal", "Ivy", "Joy", "Kim"].entries()) people.push(await w.player(n, 1500, 20 + i));
    const [ada, wes, viv] = [await w.player("Ada", "best", 1), await w.player("Wes", "best", 7), await w.player("Viv", "best", 9)];
    await Promise.all([w.hunt(wes, people.slice(2, 4)), w.hunt(viv, people.slice(0, 2))]);
    await w.hunt(ada, [people[0]!, people[2]!]);
    for (const p of [ada, wes, viv]) expect((await w.state(p)).status, p.name).toBe("pool");

    // Moved by mistake, as far as anyone can tell: from here Wes and Viv play as people do, against each other (an even game, as a resident
    // gives them), until the server lets them go. Whoever is left plays Ada, who wins fast.
    wes.style = viv.style = 1500;
    const inside = async (p: Player) => (await w.state(p)).status === "pool";
    for (let n = 1; n <= 20 && (await inside(wes)) && (await inside(viv)); n++) {
      await w.game(wes, viv);
      // (The deep check reads each pool game before anything is decided.)
      for (const p of [wes, viv])
        await expect
          .poll(async () => !(await inside(p)) || (await w.sql<{ n: number }>("SELECT COUNT(*) AS n FROM ranked_1v1_games WHERE server_wait > 0 AND (white_id = ?1 OR black_id = ?1)", p.id))[0]!.n === 0, { timeout: 300_000, intervals: [1000] })
          .toBe(true);
      for (const p of [wes, viv]) if (!(await inside(p))) w.say(`== ${p.name}: out after ${n} pool games: ${(await w.state(p)).reason}`);
    }
    const [out, left] = (await inside(wes)) ? [viv, wes] : [wes, viv];
    expect(await inside(out), "one of the two let go within 20 games").toBe(false);
    for (let n = 1; n <= 6 && (await inside(left)); n++) {
      await w.game(left, ada);
      await expect.poll(async () => !(await inside(left)) || (await w.sql<{ n: number }>("SELECT COUNT(*) AS n FROM ranked_1v1_games WHERE server_wait > 0 AND (white_id = ?1 OR black_id = ?1)", left.id))[0]!.n === 0, { timeout: 300_000, intervals: [1000] }).toBe(true);
    }
    for (const p of [left, ada]) {
      const x = await w.state(p);
      w.say(`== ${p.name}: ${x.status}${x.locked ? ", locked" : ""} after ${p.games.length} games: ${x.reason}`);
    }
    await w.untouched(people);
    // Back with everyone: they meet a person at once, and a pooled player no more.
    const line = `${w.tag}out`;
    const met = await Promise.all([out.search(line), people[0]!.search(line)]);
    expect(met[0]).toBe(met[1]);
    await w.play(met[0]!, out, people[0]!, 12);
    expect(await Promise.all([out.search(line, 12_000), ada.search(line, 12_000)])).toEqual([null, null]);

    await w.untouched(people);
    expect(w.errors).toEqual([]);
  } finally {
    await w.stop();
  }
});

test("long: three who play any of the engine's top 3 and three who play only its 2nd and 3rd choices", async ({ request, baseURL }) => {
  test.skip(!LONG, "ANTICHEAT_LONG=1 runs it");
  test.setTimeout(90 * 60_000);
  const w = new World(request, baseURL!, Number(process.env.DEEP || 50_000));
  await w.start();
  try {
    const pairs: [Player, Player[]][] = [];
    for (let i = 0; i < 6; i++) pairs.push([await w.player(["Bix", "Cyd", "Dov", "Eli", "Fay", "Gus"][i]!, i % 2 ? "second" : "top3", 2 + i), [await w.player(`H${i}a`, 1500, 20 + i), await w.player(`H${i}b`, 1500, 30 + i)]]);
    // (How many are moved is luck over so few, so nothing is asked of it here: the measurement over 114 people says how often.)
    const line = pairs.values();
    await Promise.all([0, 1, 2].map(async () => { for (const [cheat, people] of line) await w.hunt(cheat, people, 6); }));
    await w.untouched(pairs.flatMap(([, people]) => people));
    expect(w.errors).toEqual([]);
  } finally {
    await w.stop();
  }
});

test("long: a player moved by mistake, alone in the pool, meets our residents and plays their way out", async ({ request, baseURL }) => {
  test.skip(!LONG, "ANTICHEAT_LONG=1 runs it");
  test.setTimeout(240 * 60_000);
  const w = new World(request, baseURL!, 0);
  await w.start(1, false);
  // (The residents' own program, whole, as its host runs it: it plays, scores, prices and deep-reads.)
  const residents = spawn("npx", ["tsx", "scripts/residents/run.ts", "--base", baseURL!, "--accounts", "60", "--target-online", String(RESIDENTS.targetOnline), "--flat", "--force"], { stdio: ["ignore", "pipe", "pipe"], detached: true });
  for (const out of [residents.stdout, residents.stderr]) out.on("data", (d: Buffer) => { for (const l of String(d).split("\n")) if (/PERSON|summary|checks:|error|signed in|stopped|failed/.test(l)) w.say(`  residents: ${l.slice(0, 220)}`); });
  try {
    const [wes, hal, ivy] = [await w.player("Wes", "best", 7), await w.player("Hal", 1500, 26), await w.player("Ivy", 1500, 27)];
    await w.hunt(wes, [hal, ivy]);
    wes.style = 1500;
    const inside = async () => (await w.state(wes)).status === "pool";
    let games = 0;
    while (games < 21 && (await inside())) {
      const since = Date.now();
      // (Every resident in a game: searched again, as a person would.)
      const code = (await wes.search("", 6 * 60_000)) ?? (await wes.search("", 6 * 60_000));
      const waited = Math.round((Date.now() - since) / 1000);
      expect(code, "someone to play within twelve minutes").toBeTruthy();
      // (A resident may choose rapid, 10 minutes each.)
      const g = await wes.play(code!, 160, 25 * 60_000);
      games++;
      const [them] = await w.sql<{ resident: number; rating: number }>("SELECT u.resident, r.rating FROM users u LEFT JOIN ranked_1v1 r ON r.user_id = u.id WHERE u.id = (SELECT CASE WHEN white_id = ?1 THEN black_id ELSE white_id END FROM ranked_1v1_games WHERE id = ?2)", wes.id, g.id ?? "");
      w.say(`Wes's pool game ${games}: ${waited} s in line, met ${them?.resident ? "a resident" : "a person"} at ${Math.round(them?.rating ?? 0)}, ${g.you === "w" ? "White" : "Black"}, ${g.result} by ${g.reason}, ${g.plies} plies. ${JSON.stringify(await w.state(wes)).slice(0, 160)}`);
      expect(them?.resident, "only a resident is there to meet").toBe(1);
    }
    // (The last games' deep reads.)
    await expect.poll(async () => !(await inside()) || (await w.sql<{ n: number }>("SELECT COUNT(*) AS n FROM ranked_1v1_games WHERE (server_wait > 0 OR human_wait > 0 OR fair_at IS NULL) AND (white_id = ?1 OR black_id = ?1)", wes.id))[0]!.n === 0, { timeout: 40 * 60_000, intervals: [5000] }).toBe(true);
    w.say(`== Wes after ${games} pool games: ${await w.read(wes)}: ${JSON.stringify(await w.state(wes))}`);
    expect(await inside(), "let go by the server alone").toBe(false);
  } finally {
    if (residents.pid) process.kill(-residents.pid, "SIGTERM");
    await w.stop();
  }
});

test("long: a Weekly Cup with two pooled players in it: the honest winners are paid, a pooled winner's prize waits for a person", async ({ request, baseURL }) => {
  test.skip(!LONG, "ANTICHEAT_LONG=1 runs it");
  test.setTimeout(90 * 60_000);
  const w = new World(request, baseURL!, 20_000);
  await w.start();
  const DAY = 86_400_000;
  const cron = async () => expect((await request.get("/cdn-cgi/local/scheduled")).ok()).toBe(true);
  try {
    const people: Player[] = [];
    for (const [i, n] of ["Hal", "Ivy", "Joy", "Kim", "Lou", "Moe", "Ned", "Oz", "Pam", "Quin"].entries()) people.push(await w.player(n, 1500, 20 + i));
    const [ada, wes] = [await w.player("Ada", "best", 1), await w.player("Wes", "best", 7)];
    await Promise.all([w.hunt(ada, people.slice(0, 2)), w.hunt(wes, people.slice(2, 4))]);

    // Everyone's ten rated games (short ones), then the week's event, its clocks moved up.
    const apart = await Promise.all(w.players.map(async (p) => ((await w.state(p)).status === "pool" ? "pool" : "all")));
    const sides = ["pool", "all"].map((k) => w.players.filter((_, i) => apart[i] === k));
    const rated = async (p: Player) => (await w.sql<{ games: number }>("SELECT games FROM ranked_1v1 WHERE user_id = ?", p.id))[0]?.games ?? 0;
    for (let i = 0; i < 40; i++) {
      const pairs: [Player, Player][] = [];
      for (const side of sides) {
        const counts = await Promise.all(side.map(rated));
        const order = side.map((p, k) => ({ p, n: counts[k]! })).sort((a, b) => a.n - b.n);
        for (let k = 0; k + 1 < order.length; k += 2) if (order[k]!.n < 10) pairs.push([order[k]!.p, order[k + 1]!.p]);
      }
      if (!pairs.length) break;
      if (i % 3 === 0) await w.nextDay();
      await Promise.all(pairs.map(([a, b]) => w.game(a, b, 12)));
    }
    for (const p of w.players) await w.sql("UPDATE users SET created_at = created_at - ? WHERE id = ?", 9 * DAY, p.id);
    await cron();
    const [cup] = await w.sql<{ id: string }>("SELECT id FROM events WHERE status = 'scheduled' ORDER BY starts_at LIMIT 1");
    const at = `/api/events/${cup!.id}`;
    await w.sql("UPDATE events SET starts_at = ? WHERE id = ?", Date.now() + 60_000, cup!.id);
    for (const p of w.players) expect([p.name, (await p.ask("POST", `${at}/register`)).body]).toEqual([p.name, { ok: true }]);
    await w.sql("UPDATE events SET starts_at = ? WHERE id = ?", Date.now() - 1000, cup!.id);
    const wake = () => request.post(`${at}/wake`, { data: {} });
    for (let round = 1; round <= 7; round++) {
      await wake();
      await expect.poll(async () => (await w.sql<{ round: number }>("SELECT round FROM events WHERE id = ?", cup!.id))[0]!.round, { timeout: 30_000 }).toBe(round);
      const boards = new Map<string, Player[]>();
      await expect
        .poll(async () => {
          boards.clear();
          for (const p of w.players) {
            const g = (await p.ask("GET", at)).body.you?.game as { code: string; round: number } | null;
            if (g?.round === round) boards.set(g.code, [...(boards.get(g.code) ?? []), p]);
          }
          return [...boards.values()].filter((b) => b.length === 2).length;
        }, { timeout: 30_000 })
        .toBe(w.players.length / 2);
      w.say(`Weekly Cup, round ${round}`);
      await Promise.all([...boards].map(([code, [a, b]]) => w.play(code, a!, b!, [a!, b!].some((p) => typeof p.style === "string") ? undefined : 40)));
      // (The minute between rounds has passed.)
      await w.sql("UPDATE event_games SET ended_at = ended_at - 61000 WHERE event_id = ?", cup!.id);
      await w.sql("UPDATE events SET round_at = round_at - 300000, round_starts_at = round_starts_at - 300000 WHERE id = ?", cup!.id);
    }
    await wake();
    type Prize = { user_id: string; place: number; coins: number; status: string; paid_coins: number };
    const prizes = () => w.sql<Prize>("SELECT user_id, place, coins, status, paid_coins FROM event_payouts WHERE event_id = ? ORDER BY place", cup!.id);
    const named = (x: Prize) => `${w.players.find((p) => p.id === x.user_id)!.name} ${x.place}: ${x.coins} coins, ${x.status}, ${x.paid_coins} paid`;
    await expect.poll(async () => (await cron(), (await prizes()).map((x) => x.status)), { message: "the prizes checked", timeout: 15 * 60_000, intervals: [5000] }).not.toContain("held");
    for (const x of await prizes()) w.say(named(x));

    // A person signs it off on the admins' page: the honest winners are paid, the pooled ones' prizes wait, and the page says why.
    const boss = await w.player("Boss", 1500, 99);
    w.players.pop();
    // (An admin of this local server by its address, the fair play spec's: this run has the server to itself.)
    await w.sql("UPDATE users SET email = ? WHERE id = ?", `ops-admin-fairplay-${test.info().project.name}@e2e.test`, boss.id);
    const html = await boss.text("GET", "/admin/events");
    for (const m of html.matchAll(/<b>Waits\.<\/b>[^<]*/g)) w.say(m[0]);
    const card = /action="\/admin\/events\/[^"]+\/signoff"[\s\S]*?name="prizes" value="([^"]*)"/.exec(html)![1]!.replaceAll("&quot;", '"').replaceAll("&amp;", "&");
    await boss.text("POST", `/admin/events/${cup!.id}/signoff`, { prizes: card });
    const after = await prizes();
    for (const x of after) w.say(named(x));
    for (const x of after) expect([named(x), x.paid_coins > 0]).toEqual([named(x), (await w.state(w.players.find((p) => p.id === x.user_id)!)).status !== "pool"]);

    for (const p of w.players) await w.look(p, w.players.filter((o) => o !== p));
    for (const p of w.players) await p.ask("GET", at);
    const cheats = [];
    for (const p of w.players) if ((await w.state(p)).status === "pool") cheats.push(p);
    w.quiet(cheats, people);
    await w.untouched(people);
    for (const p of w.players) w.say(`${p.name}: ${JSON.stringify(await w.state(p))}`);
    expect(w.errors).toEqual([]);
  } finally {
    w.say(JSON.stringify(w.errors));
    await w.stop();
  }
});
