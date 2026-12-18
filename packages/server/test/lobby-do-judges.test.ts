import { afterEach, describe, expect, it, vi } from "vitest";
import { ENGINE_SERVER, JUDGES, modeSettings } from "@chessroyale/core";
import { legalMoves, runJudgeJob, type JudgeJob } from "@chessroyale/chess";
import { createGuest, ensureSchema, signInWithIdentity } from "../src/accounts.ts";
import { checksCap } from "../src/engine.ts";
import type { LobbyRecord } from "../src/lobby.ts";
import { memoryDb } from "./memory-db.ts";
import { honest, truth } from "./judges-ring.ts";

// (The engine container needs the Workers runtime: a stand-in whose warm-up never answers, so the lobby never woke it (engineUp). It holds
// the container's own rule (engine/server.mjs: more than ENGINE_SERVER.movesMax moves is a 400), and answers a search honestly when
// `honest` is set, else not at all (a 503). engine.ts itself is real: its budget, its split, and its word that the day's checks are spent.)
const searched = vi.hoisted(() => ({ n: 0, max: 0, honest: false, sizes: [] as number[] }));
vi.mock("@cloudflare/containers", () => ({
  Container: class {},
  getContainer: () => ({
    fetch: async (url: string, init?: { body: string }) => {
      if (url.endsWith("/ping")) return new Response("", { status: 503 });
      searched.n++;
      const body = JSON.parse(init!.body) as { fen: string; moves: string[] };
      const moves = [...new Set(body.moves)];
      searched.sizes.push(moves.length);
      if (moves.length > searched.max) return new Response("", { status: 400 });
      if (!searched.honest) return new Response("", { status: 503 });
      return new Response(JSON.stringify({ moves: moves.map((move) => ({ move, expected: truth(body.fen, move) })) }));
    },
  }),
}));
import { Lobby } from "../src/lobby-do.ts";
searched.max = ENGINE_SERVER.movesMax;

/**
 * The delta review of #1194, S3 and N2, through the lobby's Durable Object: its LobbyCore tests feed the engine server's answers in by
 * hand, so nothing showed that the Durable Object tells a refusal for the day's budget from a failure (engine.ts serverScoreAt's
 * `refused`, passed on by Lobby.serve), nor that audits are due where the engine server is set up though it never woke (LobbyIO.serverSetUp).
 * A public 50 v 50, two devices judging every job, every agreed job audited: the day's checks spent ends the match's checks (no rest),
 * and a D1 error while counting them rests the server (a failure, never a spent budget). Either way the pair's results fail closed.
 */
class FakeSocket {
  sent: { t: string; [k: string]: unknown }[] = [];
  private attachment: unknown = null;
  serializeAttachment(a: unknown) {
    this.attachment = JSON.parse(JSON.stringify(a));
  }
  deserializeAttachment() {
    return this.attachment;
  }
  send(text: string) {
    this.sent.push(JSON.parse(text));
  }
  close() {}
}

type Stmt = { bind(...p: unknown[]): Stmt; first(): Promise<unknown>; all(): Promise<unknown>; run(): Promise<unknown> };

/**
 * A public 50 v 50 on a fake runtime with the engine server set up; `counting`: D1 counts the engine's searches with the day's checks
 * spent, errs, or counts them with checks left (`healthy`: the container then answers honestly).
 */
async function audited(counting: "spent" | "broken" | "healthy") {
  vi.useFakeTimers({ now: 1_700_000_000_000, toFake: ["Date"] });
  const store = new Map<string, unknown>();
  const sockets: FakeSocket[] = [];
  const background: Promise<unknown>[] = [];
  let alarmAt: number | null = null;
  let loading: Promise<unknown> = Promise.resolve();
  const ctx = {
    storage: {
      get: async (k: string) => store.get(k),
      list: async () => new Map(),
      put: async (k: string | Record<string, unknown>, v?: unknown) => {
        for (const [key, val] of Object.entries(typeof k === "string" ? { [k]: v } : k)) store.set(key, JSON.parse(JSON.stringify(val)));
      },
      setAlarm: async (t: number) => void (alarmAt = t),
      deleteAlarm: async () => void (alarmAt = null),
      deleteAll: async () => store.clear(),
    },
    getWebSockets: () => sockets,
    acceptWebSocket: (ws: FakeSocket) => void sockets.push(ws),
    waitUntil: (p: Promise<unknown>) => void background.push(p.catch(() => undefined)),
    blockConcurrencyWhile: (fn: () => Promise<unknown>) => (loading = fn()),
  };
  const { sql, d1 } = memoryDb();
  await ensureSchema(sql);
  const day = new Date(Date.now()).toISOString().slice(0, 10);
  await sql.run("CREATE TABLE IF NOT EXISTS engine_usage (day TEXT PRIMARY KEY, searches INTEGER NOT NULL)");
  // (The day's checks spent: the row "<day>:audit" at its cap, ENGINE_DAILY_SEARCHES unset, so 3,000 a day.)
  if (counting !== "healthy") await sql.run("INSERT INTO engine_usage (day, searches) VALUES (?, ?)", `${day}:audit`, checksCap(3000));
  searched.honest = counting === "healthy";
  const real = d1 as unknown as { prepare(q: string): Stmt; batch(s: unknown[]): Promise<unknown> };
  const fail = (s: Stmt): Stmt => ({ bind: () => fail(s), first: () => Promise.reject(new Error("D1 is down")), all: () => Promise.reject(new Error("D1 is down")), run: () => Promise.reject(new Error("D1 is down")) });
  const db = counting !== "broken" ? d1 : { prepare: (q: string) => (q.includes("engine_usage") ? fail(real.prepare(q)) : real.prepare(q)), batch: (s: unknown[]) => real.batch(s) };
  const lobby = new Lobby(ctx as unknown as DurableObjectState, { DB: db, ENGINE: {} } as never);
  await loading;
  await lobby.create("AUDIT", JSON.parse(JSON.stringify(modeSettings("crowd", { augments: false }))) as LobbyRecord["overrides"], { fillAt: Date.now() + 60_000 });
  const rec = () => store.get("lobby") as LobbyRecord;
  const settle = async () => {
    while (background.length) await Promise.all(background.splice(0));
  };
  const send = async (ws: FakeSocket, msg: object) => {
    await lobby.webSocketMessage(ws as unknown as WebSocket, JSON.stringify(msg));
    await settle();
  };
  const devices: FakeSocket[] = [];
  for (const name of ["Ann", "Bo"]) {
    const guest = await createGuest(sql, Date.now(), name);
    const userId = (await signInWithIdentity(sql, guest.user, "email", `${name.toLowerCase()}@example.com`, {}, Date.now())).id;
    const ws = new FakeSocket();
    ws.serializeAttachment({ userId, guest: false, banned: false });
    sockets.push(ws);
    await send(ws, { t: "hello", name, device: "phone" });
    await send(ws, { t: "speed", nps: 300_000 });
    devices.push(ws);
  }
  const tick = async () => {
    if (alarmAt === null) return;
    vi.setSystemTime(Math.max(Date.now(), alarmAt) + 1);
    await lobby.alarm();
    await settle();
  };
  for (let i = 0; i < 200 && rec().phase !== "play"; i++) await tick();
  expect(rec().phase).toBe("play");
  expect(rec().auto).toBeTruthy();
  const answered = new Set<string>();
  /**
   * Plays on (both pick, the alarms run, each judge answers its jobs honestly) until the lobby has asked for an audit (or `done`). `outside`:
   * each picks a different one of the position's two worst moves, both outside the judges' top 8, so a job they picked in names more than 8.
   */
  const untilAnAudit = async (outside = false, done = () => !!(rec().judges?.stats.serverAudit || rec().judges?.stats.auditMissed)) => {
    for (let i = 0; i < 400 && !done(); i++) {
      for (const [n, ws] of devices.entries()) {
        const round = [...ws.sent].reverse().find((m) => m.t === "round") as { key: string; board?: { fen: string } } | undefined;
        if (!(rec().phase === "play" && round?.board && rec().round?.key === round.key)) continue;
        const fen = round.board.fen;
        const worst = legalMoves(fen).sort((a, b) => truth(fen, a) - truth(fen, b));
        await send(ws, { t: "pick", key: round.key, move: outside ? worst[n]! : legalMoves(fen)[0] });
      }
      // (Both answer before the clock moves: no grace passes between them.)
      for (const ws of devices) {
        const judge = [...ws.sent].reverse().find((m) => m.t === "judge") as { key: string; jobs: JudgeJob[] } | undefined;
        for (const job of judge?.jobs ?? []) {
          const mine = `${sockets.indexOf(ws)}:${job.id}`;
          if (answered.has(mine) || rec().phase !== "scoring") continue;
          answered.add(mine);
          await send(ws, { t: "judged", key: judge!.key, id: job.id, report: await runJudgeJob(honest, job) });
        }
      }
      await tick();
    }
  };
  return { rec, untilAnAudit, settle, tick, sql, ids: () => rec().humans.map((h) => h.id) };
}

describe("the judges' checks through the lobby's Durable Object (the delta review of #1194, S3 and N2)", () => {
  const share = JUDGES.auditShare;
  afterEach(() => {
    vi.useRealTimers();
    (JUDGES as { auditShare: number }).auditShare = share;
    searched.honest = false;
    searched.sizes = [];
  });

  it("the engine server set up but never woken: audits are due; the day's checks spent is a refusal, so the match's checks end without a rest, and the audit is replayed after the fact", async () => {
    (JUDGES as { auditShare: number }).auditShare = 1;
    const L = await audited("spent");
    await L.untilAnAudit();
    const j = L.rec().judges!;
    expect(j.stats.serverAudit).toBe(1);
    expect(j.checksSpent).toBe(true);
    expect(j.restUntil).toBeUndefined();
    expect(searched.n).toBe(0);
    // (Verify after, Dec 4: nobody is marked for the spent day; the audit waits in D1 for the residents' host, with both accounts.)
    expect(L.rec().unaudited ?? {}).toEqual({});
    expect(j.stats.replayQueued).toBeGreaterThanOrEqual(1);
    await L.settle();
    const rows = await L.sql.all<{ id: string; kind: string; match: string; accounts: string; nodes: number }>("SELECT id, kind, match, accounts, nodes FROM judge_replays");
    expect(rows.length).toBe(j.stats.replayQueued);
    expect(rows[0]!.kind).toBe("audit");
    expect(rows[0]!.match).toBe(`AUDIT:${L.rec().createdAt}`);
    expect((JSON.parse(rows[0]!.accounts) as string[]).sort()).toEqual(L.ids().map((id) => L.rec().accounts![id]!).sort());
    expect(rows[0]!.nodes).toBe(2_000_000);
  });

  it("a D1 error while counting is a failure, never a spent budget: the engine server rests, and the checks aren't spent", async () => {
    (JUDGES as { auditShare: number }).auditShare = 1;
    const L = await audited("broken");
    await L.untilAnAudit();
    const j = L.rec().judges!;
    expect(j.stats.serverAudit).toBe(1);
    expect(j.checksSpent).toBeUndefined();
    expect(j.restUntil).toBeGreaterThan(Date.now());
    expect(searched.n).toBe(0);
    // (No answer, so the audit is owed: made after the rest, its pair's results failing closed only if it's still unmade at the match's
    // end. The delta review 2 of #1194, S1.)
    expect(L.rec().unaudited).toBeUndefined();
    expect(Object.values(j.owed ?? {}).map((o) => [...o.pair].sort())).toEqual([L.ids().sort()]);
  });

  it("an audit over the container's 8 moves goes in groups it takes, every group with the anchor, and is made: no rest, nobody marked (the delta review 3 of #1194, M1)", async () => {
    (JUDGES as { auditShare: number }).auditShare = 1;
    const L = await audited("healthy");
    // (Until an audit needs more than one search: one of a turn the two people picked in. The lobby seeds itself, so which turn varies.)
    await L.untilAnAudit(true, () => searched.n > (L.rec().judges?.stats.serverAudit ?? 0) || !!L.rec().judges?.stats.auditMissed);
    for (let i = 0; i < 20 && L.rec().phase === "scoring"; i++) await L.tick();
    const j = L.rec().judges!;
    expect(j.stats.serverAudit).toBeGreaterThan(0);
    // (Every search the container got fits its rule; an audit needed more than one.)
    expect(searched.n).toBeGreaterThan(j.stats.serverAudit);
    expect(Math.max(...searched.sizes)).toBeLessThanOrEqual(ENGINE_SERVER.movesMax);
    expect(j.stats).toMatchObject({ auditMissed: 0, auditFailed: 0, serverFailed: 0, strikes: 0 });
    expect(j.restUntil).toBeUndefined();
    expect(j.owed ?? {}).toEqual({});
    expect(L.rec().unaudited).toBeUndefined();
  });
});
