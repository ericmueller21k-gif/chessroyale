import { readFileSync, readdirSync } from "node:fs";
import { crc32 } from "node:zlib";
import { ADMIN, BOSS_ADMIN_FIRST, CAPACITY } from "@chessroyale/core";
import { describe, expect, it, onTestFinished, vi } from "vitest";
import { createGuest, createSession, ensureSchema, signInWithIdentity } from "../src/accounts.ts";
import { BAN_HEADER } from "../src/ban-gate.ts";
import { decide } from "../src/fairplay.ts";
import { rateLimited } from "../src/limits.ts";
import { type Song, handleSoundtrack, partOf, songIsOut } from "../src/soundtrack.ts";
import SONGS from "../src/soundtrack-songs.json" with { type: "json" };
import { memoryDb } from "./memory-db.ts";

// (The engine server's container needs the Workers runtime; nothing here reaches it.)
vi.mock("@cloudflare/containers", () => ({ Container: class {}, getContainer: () => ({ fetch: async () => new Response("{}") }) }));
const { default: worker } = await import("../src/index.ts");

const TRACKS = new URL("../../app/public/tracks/", import.meta.url);
const songs = SONGS as Song[];
/** The app's files as Cloudflare serves them to the Worker: a path that is no file gets the app's page, 200. */
const ASSETS = {
  fetch: async (r: Request) => {
    const name = new URL(r.url).pathname.replace("/tracks/", "");
    if (!readdirSync(TRACKS).includes(name)) return new Response("<!doctype html>", { headers: { "content-type": "text/html" } });
    return new Response(readFileSync(new URL(name, TRACKS)), { headers: { "content-type": name.endsWith("mp3") ? "audio/mpeg" : "image/jpeg" } });
  },
};
const NOW = Date.UTC(2027, 0, 5);

/** The whole Worker over a fresh database, sign-in set up as on the live site, asked by a player, an admin, and guests: with no session, and with one from before. */
async function setUp() {
  const { sql, d1 } = memoryDb();
  await ensureSchema(sql, d1);
  const env = { DB: d1, ASSETS, ADMIN_EMAILS: "boss@example.com", RESEND_API_KEY: "re_test" };
  const session = async (email: string) => createSession(sql, (await signInWithIdentity(sql, (await createGuest(sql, Date.now(), email.split("@")[0]!)).user, "email", email, {}, Date.now())).id, Date.now());
  const who = { guest: null, before: await createSession(sql, (await createGuest(sql, Date.now(), "Old")).user.id, Date.now()), player: await session("ann@example.com"), admin: await session("boss@example.com") };
  let ip = 0;
  const ask = (path: string, as: keyof typeof who, headers: Record<string, string> = {}, method = "GET") =>
    worker.fetch(
      new Request(`https://hunchess.test${path}`, { method, headers: { "cf-connecting-ip": `10.7.0.${++ip}`, ...(who[as] ? { cookie: `hc_session=${who[as]}` } : {}), ...headers } }),
      env as never,
      { waitUntil: () => {}, passThroughOnException: () => {} } as never,
    ) as Promise<Response>;
  return Object.assign(ask, { env, sql, session, who });
}

describe("the soundtrack", () => {
  it("every listed song's MP3 and cover are in the app's files, its length and CRC as listed, and nothing else is there", () => {
    expect(readdirSync(TRACKS).sort()).toEqual(songs.flatMap((s) => [`${s.id}.jpg`, `${s.id}.mp3`]).sort());
    for (const s of songs) {
      const f = readFileSync(new URL(`${s.id}.mp3`, TRACKS));
      expect([s.id, f.length, crc32(f)]).toEqual([s.id, s.bytes, s.crc]);
    }
  });

  // (As it is today; then with a new boss in the game for admins first (BOSS_ADMIN_FIRST), the last of the players' songs.)
  it.each([{ first: [] as string[] }, { first: ["bramble"] }])("a song a player hasn't met is an admin's alone: not listed, and its files answer as ones that were never there (admins first: $first)", async ({ first }) => {
    const admins = BOSS_ADMIN_FIRST as string[];
    const was = [...admins];
    admins.push(...first);
    onTestFinished(() => void admins.splice(0, admins.length, ...was));
    const ask = await setUp();
    const listed = async (as: "player" | "admin") => ((await (await ask("/tracks/list.json", as)).json()) as { songs: Song[] }).songs.map((s) => s.id);
    expect(await listed("admin")).toEqual(songs.map((s) => s.id));
    const out = await listed("player");
    // (An admin seeing the game as a player: a player's list.)
    expect(((await (await ask("/tracks/list.json?as=player", "admin")).json()) as { songs: Song[] }).songs.map((s) => s.id)).toEqual(out);
    // (By the device's cookie alone too, as every extra of an admin's: admin.ts playsAsAdmin. A song's own address with it.)
    const seen = { cookie: `hc_session=${ask.who.admin}; ${ADMIN.viewCookie}=0` };
    expect(((await (await ask("/tracks/list.json", "admin", seen)).json()) as { songs: Song[] }).songs.map((s) => s.id)).toEqual(out);
    expect([(await ask("/tracks/hidden-boss.mp3", "admin", seen)).status, (await ask("/tracks/hidden-boss.mp3", "admin")).status]).toEqual([(await ask("/tracks/hidden-boss.mp3", "player")).status, 200]);
    for (const id of ["hidden-boss", "hidden-boss-prelude", "stranger", ...BOSS_ADMIN_FIRST]) expect(out).not.toContain(id);
    // (The dungeon's two from its first day, Jan 1, on: the test below has the days before it.)
    for (const id of ["santa", "dungeon-holiday", "timber"]) expect(out).toContain(id);
    // (Their numbers run on from 1: a gap would say a song is missing.)
    expect(songs.filter((s) => out.includes(s.id)).map((s) => s.n)).toEqual(out.map((_, i) => i + 1));
    const never = await ask("/tracks/no-such-song.mp3", "player");
    const words = [never.status, await never.text(), [...never.headers].filter(([k]) => k !== "date" && k !== "server-timing")];
    for (const s of songs)
      for (const kind of ["mp3", "jpg"])
        for (const as of ["player", "admin"] as const) {
          const r = await ask(`/tracks/${s.id}.${kind}`, as);
          if (out.includes(s.id) || as === "admin") {
            expect([s.id, r.status, r.headers.get("content-type")]).toEqual([s.id, 200, kind === "mp3" ? "audio/mpeg" : "image/jpeg"]);
            expect(r.headers.get("cache-control")).toBe(out.includes(s.id) ? "private, max-age=3600" : "private, no-store");
          } else expect([r.status, await r.text(), [...r.headers].filter(([k]) => k !== "date" && k !== "server-timing")]).toEqual(words);
        }
  });

  it("a guest gets nothing: 401 for every address alike, a hidden song's and a made-up one's, and with no session nothing is read", async () => {
    const ask = await setUp();
    const paths = ["list.json", "all.zip", "grex.mp3", "grex.jpg", "hidden-boss.mp3", "hidden-boss.jpg", "no-such-song.mp3", "list.json?as=player"].map((p) => `/tracks/${p}`);
    const answers = (as: "guest" | "before", headers: Record<string, string> = {}) =>
      Promise.all(
        paths.map(async (p) => {
          const r = await ask(p, as, headers);
          return JSON.stringify([r.status, await r.text(), [...r.headers].filter(([k]) => k !== "date" && k !== "server-timing")]);
        }),
      );
    const files = vi.spyOn(ASSETS, "fetch");
    const reads = vi.spyOn(ask.env.DB, "prepare");
    const same = new Set(await answers("guest"));
    expect(files.mock.calls.length + reads.mock.calls.length).toBe(0);
    // A guest's session from before, and one that's no session at all: the same answer, no file read.
    for (const a of [...(await answers("before")), ...(await answers("guest", { cookie: "hc_session=made-up" }))]) same.add(a);
    expect(files).not.toHaveBeenCalled();
    expect([...same]).toHaveLength(1);
    expect(JSON.parse([...same][0]!)[0]).toBe(401);
    // A database that doesn't answer: nobody's word for a session, so no song (a 503, as everywhere: never taken for signed out).
    reads.mockImplementation(() => {
      throw new Error("down");
    });
    expect((await ask("/tracks/grex.mp3", "player")).status).toBe(503);
    expect(files).not.toHaveBeenCalled();
    vi.restoreAllMocks();
    expect((await ask("/tracks/grex.mp3", "player")).status).toBe(200);
  });

  it("who has met what: a boss for admins first, Santa until the dungeon's first day (in Central time) and from then on", () => {
    const at = Date.UTC(2027, 0, 10, 5);
    expect(songIsOut({ id: "santa", only: "dungeon" }, at, { from: "" })).toBe(false);
    expect(songIsOut({ id: "santa", only: "dungeon" }, at, { from: "2027-01-10" })).toBe(false);
    expect(songIsOut({ id: "santa", only: "dungeon" }, at + 3_600_000, { from: "2027-01-10" })).toBe(true);
    expect(songIsOut({ id: "timber" }, at, undefined, ["timber"])).toBe(false);
    expect(songIsOut({ id: "timber" }, at, undefined, [])).toBe(true);
    expect(songIsOut({ id: "stranger", only: "admins" }, at, undefined, [])).toBe(false);
  });

  it("a Range gets its part, as an iPhone asks for it", async () => {
    const ask = await setUp();
    const all = readFileSync(new URL("grex.mp3", TRACKS));
    const r = await ask("/tracks/grex.mp3", "player", { range: "bytes=1000-1999" });
    expect([r.status, r.headers.get("content-range"), r.headers.get("content-length")]).toEqual([206, `bytes 1000-1999/${all.length}`, "1000"]);
    expect(Buffer.from(await r.arrayBuffer()).equals(all.subarray(1000, 2000))).toBe(true);
    // (The first and last bytes, and a part over many of the file's pieces.)
    for (const [from, to] of [[0, 0], [70_000, 900_000], [1000, 2_100_000], [500_000, all.length - 1], [all.length - 10, all.length - 1]] as const)
      expect(Buffer.from(await (await ask("/tracks/grex.mp3", "player", { range: `bytes=${from}-${to}` })).arrayBuffer()).equals(all.subarray(from, to + 1)), `${from}-${to}`).toBe(true);
    // A range that's no range: the whole song.
    const whole = await ask("/tracks/grex.mp3", "player", { range: "bytes=5-2" });
    expect([whole.status, whole.headers.get("content-range"), (await whole.arrayBuffer()).byteLength]).toEqual([200, null, all.length]);
    // Past the end, and a HEAD: answered from the list, the file never asked for.
    const files = vi.spyOn(ASSETS, "fetch");
    expect((await ask("/tracks/grex.mp3", "player", { range: `bytes=${all.length}-` })).status).toBe(416);
    const head = await ask("/tracks/grex.mp3", "player", {}, "HEAD");
    expect([head.status, head.headers.get("content-length"), (await head.arrayBuffer()).byteLength]).toEqual([200, String(all.length), 0]);
    expect(files).not.toHaveBeenCalled();
    vi.restoreAllMocks();
    expect([partOf("bytes=0-1", 10), partOf("bytes=4-", 10), partOf("bytes=-3", 10), partOf("bytes=0-99", 10), partOf("bytes=10-", 10), partOf("bytes=5-2", 10), partOf("bytes=-0", 10), partOf(null, 10), partOf("bytes=-", 10)]).toEqual([[0, 1], [4, 9], [7, 9], [0, 9], "none", null, "none", null, null]);
  });

  it("a song is sent as it's read: a part lets the rest of the file go, and a visitor who leaves the zip ends its reading", async () => {
    let read = 0;
    let gone = 0;
    const assets = { fetch: async () => new Response(new ReadableStream({ type: "bytes", pull: (c: ReadableByteStreamController) => void (read++ < 1000 ? c.enqueue(new Uint8Array(1000)) : c.close()), cancel: () => void gone++ })) };
    const long: Song[] = [{ id: "a", name: "Long", n: 1, seconds: 1, bytes: 1_000_000, crc: 0 }];
    const get = (path: string, headers = {}) => handleSoundtrack(new Request(`https://hunchess.test${path}`, { headers }), path, assets, false, NOW, long);
    expect((await (await get("/tracks/a.mp3", { range: "bytes=2500-4499" })).arrayBuffer()).byteLength).toBe(2000);
    await vi.waitFor(() => expect(gone).toBe(1));
    expect(read).toBeLessThan(20);
    // A part to the song's end: a visitor who leaves ends its reading too.
    read = 0;
    const rest = (await get("/tracks/a.mp3", { range: "bytes=2500-" })).body!.getReader();
    await rest.read();
    await rest.cancel();
    await vi.waitFor(() => expect(gone).toBe(2));
    expect(read).toBeLessThan(80);
    read = 0;
    const zip = (await get("/tracks/all.zip")).body!.getReader();
    for (let i = 0; i < 6; i++) await zip.read(); // (Its header, its name, and into the song itself.)
    await zip.cancel();
    await vi.waitFor(() => expect(gone).toBe(3));
    expect(read).toBeLessThan(20);
  });

  it("the same gates as every other request: a ban, a marked browser, a closed account; and its own rate limit", async () => {
    const ask = await setUp();
    const id = async (email: string) => (await ask.sql.first<{ id: string }>("SELECT id FROM users WHERE email = ?", email))!.id;
    const cookie = (token: string, more = "") => ({ cookie: `hc_session=${token}${more}` });
    // What /api/ answers is what /tracks/ answers. (Each asked with a session of its own: a ban's answer ends it.)
    const same = async (headers: () => Promise<Record<string, string>>) => {
      const [api, song] = [await ask("/api/quests", "guest", await headers()), await ask("/tracks/grex.mp3", "guest", await headers())];
      expect([song.status, song.headers.get(BAN_HEADER), song.headers.getSetCookie(), await song.text()]).toEqual([api.status, api.headers.get(BAN_HEADER), api.headers.getSetCookie(), await api.text()]);
      return song;
    };
    const bad = await ask.session("bad@example.com");
    const badId = await id("bad@example.com");
    expect((await ask("/tracks/grex.mp3", "guest", cookie(bad))).status).toBe(200);
    expect((await decide(ask.sql, badId, "ban", "admin:boss@example.com", "engine moves", Date.now())).ok).toBe(true);
    const banned = await same(async () => cookie(await createSession(ask.sql, badId, Date.now())));
    expect([banned.status, banned.headers.get(BAN_HEADER)]).toEqual([403, "1"]);
    const marked = await same(async () => cookie(await ask.session(`sis${Math.random()}@example.com`), `; hc_banned=${badId}`));
    expect([marked.status, marked.headers.get(BAN_HEADER)]).toEqual([403, "1"]);
    // A closed account: no account behind its session.
    const shut = await ask.session("shut@example.com");
    expect((await ask("/tracks/grex.mp3", "guest", cookie(shut))).status).toBe(200);
    await ask.sql.run("UPDATE users SET closed_at = ? WHERE id = ?", Date.now(), await id("shut@example.com"));
    expect((await ask("/tracks/grex.mp3", "guest", cookie(shut))).status).toBe(401);

    // Its own budget: enough for the page and every song one by one, several times over, and none of it out of the game's.
    const L = CAPACITY.rateLimits;
    expect(L.tracks.limit).toBeGreaterThanOrEqual(5 * (1 + 2 * songs.length));
    const listener = { ip: "10.8.0.1", session: "listener".padEnd(43, "x"), play: false };
    for (let i = 0; i < L.tracks.limit; i++) expect(rateLimited({ ...listener, tracks: true }, NOW)).toBeNull();
    expect(rateLimited({ ...listener, tracks: true }, NOW)).toBeGreaterThan(0);
    for (let i = 0; i < L.perUser.limit; i++) expect(rateLimited(listener, NOW)).toBeNull();
  });

  it("the zip holds the visitor's songs whole, at the length the list says", async () => {
    const file = (id: string) => new TextEncoder().encode(`the song ${id}`.repeat(id.length));
    const few: Song[] = ["a", "bb", "ccc"].map((id, i) => ({ id, name: `Song ${id}`, n: i + 1, seconds: 1, bytes: file(id).length, crc: crc32(file(id)), ...(id === "ccc" ? { only: "admins" } : {}) }));
    const assets = { fetch: async (r: Request) => new Response(file(new URL(r.url).pathname.match(/(\w+)\.mp3/)![1]!)) };
    for (const admin of [false, true]) {
      const get = (path: string) => handleSoundtrack(new Request(`https://hunchess.test${path}`), path, assets, admin, NOW, few);
      const z = Buffer.from(await (await get("/tracks/all.zip")).arrayBuffer());
      expect(z.length).toBe(((await (await get("/tracks/list.json")).json()) as { zipBytes: number }).zipBytes);
      const end = z.length - 22;
      expect(z.readUInt32LE(end)).toBe(0x06054b50);
      const names: string[] = [];
      for (let at = z.readUInt32LE(end + 16); at < end; at += 46 + z.readUInt16LE(at + 28)) {
        expect(z.readUInt32LE(at)).toBe(0x02014b50);
        const [crc, size, nameLen, local] = [z.readUInt32LE(at + 16), z.readUInt32LE(at + 24), z.readUInt16LE(at + 28), z.readUInt32LE(at + 42)];
        const name = z.toString("latin1", at + 46, at + 46 + nameLen);
        names.push(name);
        expect(z.readUInt32LE(local)).toBe(0x04034b50);
        expect(z.toString("latin1", local + 30, local + 30 + nameLen)).toBe(name);
        expect(crc32(z.subarray(local + 30 + nameLen, local + 30 + nameLen + size))).toBe(crc);
      }
      expect(names).toEqual(["01 Song a.mp3", "02 Song bb.mp3", ...(admin ? ["03 Song ccc.mp3"] : [])]);
    }
  });
});
