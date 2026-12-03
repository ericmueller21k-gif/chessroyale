import { afterEach, describe, expect, it, vi } from "vitest";
import { JUDGES, modeSettings } from "@chessroyale/core";
import { legalMoves, runJudgeJob, type JudgeJob } from "@chessroyale/chess";
import { createGuest, ensureSchema, signInWithIdentity } from "../src/accounts.ts";
import { checksCap } from "../src/engine.ts";
import type { LobbyRecord } from "../src/lobby.ts";
import { memoryDb } from "./memory-db.ts";
import { honest } from "./judges-ring.ts";

// (The engine container needs the Workers runtime: a stand-in whose warm-up never answers, so the lobby never woke it (engineUp), and
// that answers any search it's sent honestly. engine.ts itself is real: its budget, and its word that the day's checks are spent.)
const searched = vi.hoisted(() => ({ n: 0 }));
vi.mock("@cloudflare/containers", () => ({
  Container: class {},
  getContainer: () => ({
    fetch: async (url: string) => {
      if (url.endsWith("/ping")) return new Response("", { status: 503 });
      searched.n++;
      return new Response("", { status: 503 });
    },
  }),
}));
import { Lobby } from "../src/lobby-do.ts";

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

/** A public 50 v 50 on a fake runtime with the engine server set up; `counting`: whether D1 counts the engine's searches (else it errs). */
async function audited(counting: "spent" | "broken") {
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
  await sql.run("INSERT INTO engine_usage (day, searches) VALUES (?, ?)", `${day}:audit`, checksCap(3000));
  const real = d1 as unknown as { prepare(q: string): Stmt; batch(s: unknown[]): Promise<unknown> };
  const fail = (s: Stmt): Stmt => ({ bind: () => fail(s), first: () => Promise.reject(new Error("D1 is down")), all: () => Promise.reject(new Error("D1 is down")), run: () => Promise.reject(new Error("D1 is down")) });
  const db = counting === "spent" ? d1 : { prepare: (q: string) => (q.includes("engine_usage") ? fail(real.prepare(q)) : real.prepare(q)), batch: (s: unknown[]) => real.batch(s) };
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
  /** Plays on (both pick, the alarms run, each judge answers its jobs honestly) until the lobby has asked for an audit. */
  const untilAnAudit = async () => {
    for (let i = 0; i < 400 && !(rec().judges?.stats.serverAudit || rec().judges?.stats.auditMissed); i++) {
      for (const ws of devices) {
        const round = [...ws.sent].reverse().find((m) => m.t === "round") as { key: string; board?: { fen: string } } | undefined;
        if (rec().phase === "play" && round?.board && rec().round?.key === round.key) await send(ws, { t: "pick", key: round.key, move: legalMoves(round.board.fen)[0] });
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
  return { rec, untilAnAudit, ids: () => rec().humans.map((h) => h.id) };
}

describe("the judges' checks through the lobby's Durable Object (the delta review of #1194, S3 and N2)", () => {
  const share = JUDGES.auditShare;
  afterEach(() => {
    vi.useRealTimers();
    (JUDGES as { auditShare: number }).auditShare = share;
  });

  it("the engine server set up but never woken: audits are due; the day's checks spent is a refusal, so the match's checks end without a rest", async () => {
    (JUDGES as { auditShare: number }).auditShare = 1;
    const L = await audited("spent");
    await L.untilAnAudit();
    const j = L.rec().judges!;
    expect(j.stats.serverAudit).toBe(1);
    expect(j.checksSpent).toBe(true);
    expect(j.restUntil).toBeUndefined();
    expect(searched.n).toBe(0);
    // (The pair's results fail closed, theirs alone.)
    expect(Object.keys(L.rec().unaudited ?? {}).sort()).toEqual(L.ids().sort());
    expect(Object.values(L.rec().unaudited ?? {})).toEqual([expect.stringMatching(/checks on the engine server are spent/), expect.stringMatching(/checks on the engine server are spent/)]);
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
});
