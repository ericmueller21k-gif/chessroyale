import { availableParallelism } from "node:os";
import { DEFAULT_SETTINGS, FAIRPLAY, cpFromExpected, mulberry32, type Rng } from "@chessroyale/core";
import { HumanUciEngine, START_FEN, applyMove, legalMoves, runQuickJob, type JudgeReport, type UciEngine } from "@chessroyale/chess";
import { createNodeEngine } from "@chessroyale/chess/node";
import { DUEL_PROTOCOL, duelJudgeJob, duelJudgeVersion, type Color, type DuelOutcome, type DuelServerMessage, type DuelView } from "@chessroyale/chess/duel";
import { maiaProcess } from "../packages/sim/src/maia-process.ts";
import { Api, CookieJar, type Answer, type Target } from "../scripts/residents/client.ts";
import { humanPass, humanWork } from "../scripts/residents/human.ts";
import { judgeLoop } from "../scripts/residents/judge.ts";

/**
 * Made-up players for the anti-cheat's own proof (anticheat-v1.spec.ts; docs/areas/anticheat-v1.md), against the local server only: each signs
 * up, queues for ranked 1 v 1 and plays whole games through the app's own messages, then posts its device's numbers as the app does
 * (packages/app/src/duel-judge.ts). Engine users take their moves from the judge's search; the others play as Maia, a model of people.
 * And our residents' program (scripts/residents/judge.ts and human.ts, its own code) scoring, pricing and deep-reading these players' games
 * alone, so the other specs on the same server keep theirs.
 */

/** How a player picks its moves. `best`: the engine's best; `top3`: any of its first three; `second`: its 2nd or 3rd (both skip a bad one, `sane`); a number: a person of that rating. */
export type Style = "best" | "top3" | "second" | number;

type Top = { move: string; expected: number; mate?: number }[];

/** What a move gives away against the engine's first, in centipawns. */
const lost = (top: Top, i: number) => cpFromExpected(top[0]!.expected) - cpFromExpected(top[i]!.expected);
/** The choices a cheater takes, as the 1 v 1 measurement has them (packages/sim, two-games-mixed.ts): none over 100 centipawns worse than the first, and a mate only for a mate. */
const sane = (top: Top) => top.slice(0, 3).filter((t, i) => i === 0 || ((t.mate ?? 0) > 0 === (top[0]!.mate ?? 0) > 0 && lost(top, i) <= 100));

/** The engines everyone shares: one search a position, kept, so the two devices of a game (the same build: the same numbers) cost one. */
export class Engines {
  private readonly free: UciEngine[] = [];
  private readonly all: UciEngine[] = [];
  private readonly waiting: ((e: UciEngine) => void)[] = [];
  private readonly kept = new Map<string, Promise<JudgeReport>>();
  private maia: HumanUciEngine | null = null;
  private asked: Promise<unknown> = Promise.resolve();

  async start(count = Math.max(1, availableParallelism() - 1)): Promise<void> {
    for (let i = 0; i < count; i++) this.all.push(await createNodeEngine({ nodes: DEFAULT_SETTINGS.engineNodes, hashMb: DEFAULT_SETTINGS.engineHashMb }));
    this.free.push(...this.all);
    this.maia = new HumanUciEngine(maiaProcess());
    if (!(await this.maia.init(120_000))) throw new Error(`Maia didn't load: ${this.maia.error ?? "no reason"}`);
  }

  close(): void {
    for (const e of this.all) e.close();
    this.maia?.close();
  }

  /** The judge's report for a move, as a device makes it. */
  report(fen: string, move: string, ply: number): Promise<JudgeReport> {
    const key = `${fen} ${move}`;
    const had = this.kept.get(key);
    if (had) return had;
    const made = (async () => {
      const e = this.free.pop() ?? (await new Promise<UciEngine>((r) => this.waiting.push(r)));
      try {
        return await runQuickJob(e, duelJudgeJob(fen, move, ply));
      } finally {
        const next = this.waiting.shift();
        if (next) next(e);
        else this.free.push(e);
      }
    })();
    this.kept.set(key, made);
    return made;
  }

  /** The engine's first moves here; the report for any of them is the same search, kept for the devices. */
  async top(fen: string, ply: number): Promise<Top> {
    const r = await this.report(fen, legalMoves(fen)[0]!, ply);
    for (const t of r.top) this.kept.set(`${fen} ${t.move}`, Promise.resolve({ ...r, extra: [] }));
    return r.top;
  }

  /** A person's move at `rating`: drawn by Maia's own chances. */
  async person(fen: string, rating: number, rng: Rng): Promise<string> {
    const ask = this.asked.then(() => this.maia!.candidates(fen, rating, null, { temperature: 0, topP: 1, multipv: 20 }));
    this.asked = ask.catch(() => undefined);
    const moves = (await ask)?.moves ?? [];
    let x = rng() * moves.reduce((a, m) => a + m.p, 0);
    for (const m of moves) if ((x -= m.p) <= 0) return m.move;
    return moves[0]?.move ?? legalMoves(fen)[0]!;
  }
}

export interface Played {
  id: string | null;
  code: string;
  you: Color;
  opponent: string;
  result: string;
  reason: string;
  plies: number;
  outcome: DuelOutcome | null;
}

export class Player {
  readonly api: Api;
  id = "";
  readonly games: Played[] = [];
  /** Every answer and message the server gave this player, as text: what they could read. */
  readonly heard: { from: string; text: string }[] = [];
  /** A game's own chances, from the player's seed, how many they've played and their color: the same game every run. */
  /** An engine user's picks so far: how many, how many were the engine's first choice, and the centipawns given away. */
  readonly took = { moves: 0, first: 0, lost: 0 };
  private rng: Rng = Math.random;

  constructor(
    target: Target,
    readonly name: string,
    public style: Style,
    private readonly engines: Engines,
    private readonly seed: number,
  ) {
    const addr = `10.${1 + (seed % 250)}.${1 + Math.floor(Math.random() * 250)}.${1 + Math.floor(Math.random() * 250)}`;
    // (An address each, as every player has: on the real site Cloudflare writes this header itself.)
    this.api = new Api({ ...target, access: { "cf-connecting-ip": addr } }, new CookieJar());
  }

  /** A request as their browser makes it, its answer kept. */
  async ask(method: string, path: string, body?: unknown): Promise<Answer> {
    const a = await this.api.request(method, path, { ...(body !== undefined ? { body } : {}), timeoutMs: 60_000 });
    this.heard.push({ from: `${method} ${path.split("?")[0]}`, text: JSON.stringify(a.body) });
    return a;
  }

  /** A page (no JSON), as their browser opens it; `form`: a button on it, sent as its form is. */
  async text(method: string, path: string, form?: Record<string, string>): Promise<string> {
    const res = await fetch(`${this.api.target.origin}${path}`, { method, headers: { cookie: this.api.jar.header() ?? "", origin: this.api.target.origin }, redirect: "manual", ...(form ? { body: new URLSearchParams(form) } : {}) });
    return res.text();
  }

  /** Makes an account with a username and a password, then opens the app's first page. */
  async signUp(): Promise<void> {
    const r = await this.ask("POST", "/api/auth/signup", { name: this.name, password: `${this.name} seven green lanterns` });
    if (r.status !== 200) throw new Error(`${this.name} couldn't sign up: ${r.status} ${JSON.stringify(r.body)}`);
    this.id = (await this.ask("GET", "/api/me")).body.user.id as string;
  }

  /** The ranked 1 v 1 queue `line` (a test's own, ?pool=; "": the one everyone is in), as the app asks it: the game's code, or null once `ms` have passed (canceled). */
  async search(line: string, ms = 90_000): Promise<string | null> {
    const end = Date.now() + ms;
    const query = (o: Record<string, string | null>) => `?${new URLSearchParams(Object.entries(o).filter((x): x is [string, string] => !!x[1]))}`;
    let ticket: string | null = null;
    while (Date.now() < end) {
      const a = await this.ask("POST", `/api/1v1/play${query({ pool: line, ticket })}`);
      if (typeof a.body?.code === "string") return a.body.code as string;
      if (a.body?.playing || a.status >= 400) throw new Error(`${this.name}'s search: ${a.status} ${JSON.stringify(a.body)}`);
      if (a.body?.expired) ticket = null;
      else if (typeof a.body?.ticket === "string") ticket = a.body.ticket;
    }
    if (ticket) await this.ask("POST", `/api/1v1/cancel${query({ pool: line, ticket })}`);
    return null;
  }

  private async pick(fen: string, ply: number): Promise<string> {
    if (typeof this.style === "number") return this.engines.person(fen, this.style, this.rng);
    const all = await this.engines.top(fen, ply);
    const top = sane(all);
    const any = (from: number) => (top.length > from ? from + Math.floor(this.rng() * (top.length - from)) : 0);
    const at = this.style === "best" ? 0 : any(this.style === "top3" ? 0 : 1);
    this.took.moves++;
    this.took.first += Number(at === 0);
    this.took.lost += lost(all, at);
    return top[at]!.move;
  }

  /** Plays the game to its end; `resignAt`: gives up at this ply if it's still going; `limitMs`: how long the game may take. Then this device scores it and posts its numbers. */
  async play(code: string, resignAt = 160, limitMs = 8 * 60_000): Promise<Played> {
    const ws = this.api.socket(`/api/1v1/game/${code}/ws`);
    let you: Color = "w";
    let game: DuelView | null = null;
    let outcome: DuelOutcome | null = null;
    let sent = -1;
    let picked = false;
    await new Promise<void>((done, no) => {
      const limit = setTimeout(() => no(new Error(`${this.name}'s game ${code} didn't end`)), limitMs);
      const over = (e?: Error) => {
        clearTimeout(limit);
        if (e) no(e);
        else done();
      };
      const act = async () => {
        const g = game;
        if (!g || g.end) return;
        if (!picked && g.phase === "vote") {
          picked = true;
          ws.send(JSON.stringify({ t: "pick", zone: "blitz" }));
        }
        const ply = g.moves.length;
        if (g.phase !== "play" || (ply % 2 === 0) !== (you === "w") || sent === ply) return;
        // (Mate or stalemate: the game's end is on its way.)
        if (!legalMoves(g.fen).length) return;
        sent = ply;
        if (ply >= resignAt) return void ws.send(JSON.stringify({ t: "resign" }));
        const uci = await this.pick(g.fen, ply);
        ws.send(JSON.stringify({ t: "move", uci, ply }));
        // (Scored while the other side thinks; posted only once the game is over.)
        void this.engines.report(g.fen, uci, ply).catch(() => undefined);
      };
      ws.on("open", () => ws.send(JSON.stringify({ t: "hello", v: DUEL_PROTOCOL })));
      ws.on("error", (e) => over(e));
      ws.on("close", () => over(game?.end ? undefined : new Error(`${this.name}'s game ${code} closed early`)));
      ws.on("message", (data) => {
        this.heard.push({ from: "game", text: String(data) });
        const m = JSON.parse(String(data)) as DuelServerMessage;
        if (m.t === "welcome") {
          [you, game] = [m.you, m.game];
          this.rng = mulberry32(this.seed * 1000 + this.games.length * 2 + (you === "w" ? 0 : 1));
        }
        else if (m.t === "game") game = m.game;
        else if (m.t === "moveNo") return over(new Error(`${this.name}'s move refused: ${m.reason}`));
        else if (m.t === "move" && game) game = { ...game, fen: m.fen, moves: [...game.moves.slice(0, m.ply), m.uci] };
        else if (m.t === "outcome") {
          outcome = m.outcome;
          return over();
        }
        act().catch(over);
      });
    });
    ws.close();
    const g = game as unknown as DuelView;
    const o = outcome as DuelOutcome | null;
    const played: Played = { id: o?.judge?.game ?? null, code, you, opponent: g.players[you === "w" ? "b" : "w"].uid, result: g.end!.result, reason: g.end!.reason, plies: g.moves.length, outcome: o };
    this.games.push(played);
    if (o?.judge) await this.post(o.judge, g.moves);
    return played;
  }

  /** The app's judgeDuel: the plies the outcome named, a dozen a post. */
  private async post(req: { game: string; plies: readonly number[] }, moves: readonly string[]): Promise<void> {
    const fens: string[] = [];
    let fen = START_FEN;
    for (const m of moves) {
      fens.push(fen);
      fen = applyMove(fen, m);
    }
    const all = await Promise.all(req.plies.map(async (p) => [String(p), await this.engines.report(fens[p]!, moves[p]!, p)] as const));
    for (let i = 0; i < all.length; i += 12) {
      const r = await this.ask("POST", "/api/1v1/judge", { game: req.game, reports: Object.fromEntries(all.slice(i, i + 12)), version: { app: "proof", engine: duelJudgeVersion() } });
      if (r.status !== 200) throw new Error(`${this.name}'s numbers: ${r.status} ${JSON.stringify(r.body)}`);
    }
  }
}

/**
 * Our residents' program, for these players' games alone (`mine`): what the devices didn't agree on, the human-move check's prices, then the
 * deep check, `deepNodes` a position (the live host's: FAIRPLAY.deep.nodes). It asks again every second, where the live one waits 10 s.
 */
export function program(target: Target, mine: (game: string) => boolean, deepNodes: number = FAIRPLAY.deep.nodes): { errors: string[]; stop: () => Promise<void> } {
  const api = new Api(target, new CookieJar());
  const errors: string[] = [];
  let stopping = false;
  const world = { stopping: () => stopping, error: (kind: string) => void errors.push(kind), log: (line: string) => void errors.push(line), paused: (where: string) => void errors.push(`paused: ${where}`) };
  // (Each list is read whole and cut to ours here: another spec's game waiting first would hide them.)
  const ours: Pick<Api, "request"> = {
    async request(method, path, opts) {
      const a = await api.request(method, method === "GET" ? path.replace(/limit=\d+/, "limit=20") : path, opts);
      if (method !== "GET") return a;
      const most = path.includes("/deep") ? 1 : 3;
      for (const list of ["sides", "games"]) if (Array.isArray(a.body?.[list])) a.body = { [list]: (a.body[list] as { game: string }[]).filter((s) => mine(s.game)).slice(0, most) };
      return a;
    },
  };
  const { work } = humanWork(undefined, deepNodes);
  const tried = new Map<string, number>();
  const pricing = (async () => {
    while (!stopping) {
      const worked = await humanPass(ours, world, work, tried).catch((e: unknown) => {
        errors.push(String(e));
        return false;
      });
      if (!worked && !stopping) await new Promise((r) => setTimeout(r, 1000));
    }
    work.reset("all");
  })();
  const judging = judgeLoop(ours, world, 0, 1, 1000);
  return {
    errors,
    stop: async () => {
      stopping = true;
      await Promise.all([pricing, judging]);
    },
  };
}

/** An answer's fields, as paths: a list's items as one, and a name made of an id, a number or a code as `*`. Not JSON: none. */
export function shapeOf(text: string): Set<string> {
  const out = new Set<string>();
  const walk = (v: unknown, at: string) => {
    if (Array.isArray(v)) for (const x of v) walk(x, `${at}[]`);
    else if (v && typeof v === "object")
      for (const [k, x] of Object.entries(v)) {
        const path = `${at}.${/^\d|[0-9a-f]{8}-/.test(k) ? "*" : k}`;
        out.add(path);
        walk(x, path);
      }
  };
  const v = JSON.parse(text) as Record<string, unknown>;
  // (A game's message by its kind.)
  walk(v, typeof v?.t === "string" ? v.t : "");
  return out;
}
