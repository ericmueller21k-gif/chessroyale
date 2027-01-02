import { beforeAll, describe, expect, it, vi } from "vitest";
import { deserialize, serialize } from "node:v8";
import { DEFAULT_SETTINGS, modeSettings, mulberry32, type Settings } from "@chessroyale/core";
import { legalMoves, type ServerMessage } from "@chessroyale/chess";
import { LobbyCore, newLobbyRecord, type LobbyRecord } from "../src/lobby.ts";
import { library } from "./lobby-fixture.ts";

// (The engine server is a Container, which needs the Workers runtime: not here.)
vi.mock("../src/engine.ts", () => ({ SERVER_RECHECK_NODES: 2_000_000, serverRecheck: async () => null, serverScoreAt: async () => null, warmEngine: async () => false }));
import { Lobby } from "../src/lobby-do.ts";

/**
 * A lobby's saved copy stays far under what one stored value may be: 8 MB, key and value together (Cloudflare's Limits page, and the
 * runtime we run refuses 8.4 MB; Jan 2). The longest 50 v 50 there can be, through the real lobby and the Durable Object's own `store`:
 * 100 people, "start over" after the first cut, and nobody able to score, so everyone is tied and nobody goes out before the last cut.
 * docs/decisions/2027-01-02-lobby-save-size.md.
 */
const MOST_BYTES = 4_000_000;

/** The Durable Object's storage, copying as the real one does (the structured clone), its keys listed in order. */
function disk() {
  const store = new Map<string, Buffer>();
  const biggest: Record<string, number> = {};
  const count = { rows: 0 };
  const storage = {
    get: async (k: string) => (store.has(k) ? deserialize(store.get(k)!) : undefined),
    list: async ({ prefix }: { prefix: string }) => new Map([...store].filter(([k]) => k.startsWith(prefix)).sort(([a], [b]) => (a < b ? -1 : 1)).map(([k, v]) => [k, deserialize(v)])),
    put: async (entries: Record<string, unknown>) => {
      for (const [k, v] of Object.entries(entries)) {
        const bytes = serialize(v);
        store.set(k, bytes);
        const kind = k.split(":")[0]!;
        biggest[kind] = Math.max(biggest[kind] ?? 0, bytes.length);
        count.rows++;
      }
    },
    setAlarm: async () => undefined,
    deleteAlarm: async () => undefined,
    deleteAll: async () => store.clear(),
  };
  return { store, biggest, count, storage };
}

type Inside = { record: LobbyRecord | null; store(rec: LobbyRecord): Promise<void>; close(reason: string): Promise<void> };
async function boot(d: ReturnType<typeof disk>): Promise<Inside> {
  let loading: Promise<unknown> = Promise.resolve();
  const ctx = { storage: d.storage, getWebSockets: () => [], acceptWebSocket: () => undefined, waitUntil: (p: Promise<unknown>) => void p.catch(() => undefined), blockConcurrencyWhile: (fn: () => Promise<unknown>) => (loading = fn()) };
  const lobby = new Lobby(ctx as never, {} as never);
  await loading;
  return lobby as unknown as Inside;
}

const legal = new Map<string, string[]>();
const movesOf = (fen: string) => legal.get(fen) ?? legal.set(fen, legalMoves(fen)).get(fen)!;

/**
 * A 50 v 50 of `people` in which nobody scores, played to its end, stored after every round by the Durable Object. `evict`: the object is
 * rebuilt from its storage after every so many rounds, and the match goes on from what it read.
 */
async function play(people: number, settings: Partial<Settings>, evict = 0) {
  let now = 1_700_000_000_000;
  const d = disk();
  let lobby = await boot(d);
  const inbox = new Map<string, ServerMessage>();
  const rng = mulberry32(7);
  const picking = mulberry32(3);
  const build = (rec: LobbyRecord) =>
    new LobbyCore(rec, { now: () => now, send: (id, msg) => void inbox.set(`${id} ${msg.t}`, msg as ServerMessage) }, library, rng, { ...DEFAULT_SETTINGS, ...modeSettings("crowd", { augments: true }), ...settings });
  let core = build(newLobbyRecord("SIZES", now));
  const last = <T extends ServerMessage["t"]>(id: string, t: T) => inbox.get(`${id} ${t}`) as Extract<ServerMessage, { t: T }> | undefined;
  const ids = Array.from({ length: people }, (_, i) => `p${i + 1}`);
  ids.forEach((_, i) => core.connect(undefined, `A player's name ${i + 1}`, "phone", false, 1500));
  core.message("p1", { t: "start" });
  let picks = 0;
  let rounds = 0;
  for (let i = 0; i < 5000 && core.record.phase !== "results"; i++) {
    if (core.record.phase === "vote" && core.record.vote?.mid) {
      for (const id of ids) {
        const v = last(id, "midVote")?.vote;
        if (v) core.message(id, { t: "vote", key: v.key, option: v.id === "restart" ? 2 : 0 });
      }
    } else if (core.record.phase === "play") {
      for (const id of ids) {
        const r = last(id, "round");
        if (!r?.board || r.watching || !r.alive || core.record.phase !== "play") continue;
        const ok = movesOf(r.board.fen);
        now += 37;
        core.message(id, { t: "pick", key: r.key, move: ok[Math.floor(picking() * Math.min(ok.length, 15))]! });
        picks++;
      }
    }
    now = Math.max(now + 1, core.nextAlarm ?? now + 1000);
    const before = core.record.fairV;
    core.alarm();
    if (core.record.fairV !== before || (core.record.phase as string) === "results") {
      lobby.record = core.save();
      await lobby.store(lobby.record);
      if (evict && ++rounds % evict === 0) {
        lobby = await boot(d);
        core = build(lobby.record!);
      }
    }
  }
  expect(core.record.phase).toBe("results");
  return { d, lobby, rec: core.save(), picks };
}

describe("a lobby's saved copy, at the longest match there can be", () => {
  let full: Awaited<ReturnType<typeof play>>;
  beforeAll(async () => void (full = await play(100, {})), 120_000);

  it("every pick of the 100 people is kept, and no stored value passes the bar", () => {
    // (Each picks on their own team's turns: 14 moves, the restart's 42, then the two left.)
    expect(full.picks).toBeGreaterThan(5000);
    expect(Object.values(full.rec.fair!).flat()).toHaveLength(full.picks);
    console.log(`biggest stored values: ${Object.entries(full.d.biggest).map(([k, n]) => `${k} ${Math.round(n / 1000)} KB`).join(", ")}; ${full.d.count.rows} rows in round-end stores`);
    for (const [key, bytes] of Object.entries(full.d.biggest)) expect(bytes, key).toBeLessThan(MOST_BYTES);
  });

  it("rebuilt from storage, it's the record as it was", async () => {
    const again = (await boot(full.d)).record!;
    expect(again).toEqual(JSON.parse(JSON.stringify(full.rec)));
    expect(JSON.stringify(again.fair)).toBe(JSON.stringify(full.rec.fair));
  });
});
