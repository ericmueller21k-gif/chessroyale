import { beforeEach, describe, expect, it, vi } from "vitest";
import { ADMIN, CONTROL } from "@chessroyale/core";

// (The Worker itself, for its addresses: its containers stubbed, as the other Worker tests do.)
vi.mock("@cloudflare/containers", () => ({ Container: class {}, getContainer: () => ({ fetch: async () => new Response("{}") }) }));
const { default: worker } = await import("../src/index.ts");

import { createSession, sha256, signInWithIdentity } from "../src/accounts.ts";
import { backTo } from "../src/control-page.ts";
import { CONTROL_COOKIE, PASSKEY_HEADER } from "../src/control-passkeys.ts";
import { CONTROL_ROUTES } from "../src/control-routes.ts";
import { refuse, type ControlEnv, type ControlRoute } from "../src/control-call.ts";
import { checkSigned } from "../src/passkey.ts";
import { ADMIN_EMAIL, AUD, CODE, HOST, NOW, ORIGIN, SoftPasskey, accessTeam, controlKit, type Wrong } from "./control-kit.ts";

/** The Control Room's locks (src/control.ts; docs/areas/control-room.md): each one missing in turn, on every row there is. */

const HOUR = 3_600_000;
const done: string[] = [];
/** Rows of each kind, beside the real ones. */
const SAMPLE: ControlRoute[] = [
  { method: "GET", path: "/control/t/look", kind: "look", you: () => new Response("<p>hi</p>", { headers: { "content-type": "text/html" } }) },
  { method: "GET", path: "/api/control/t/look/:id", kind: "look", you: (c) => ({ id: c.params.id, email: "ann@example.com" }), claude: (c) => ({ id: c.params.id, email: "ann@example.com", deep: [{ said: "mail bob@example.com!", "bob@example.com": 1 }] }) },
  { method: "POST", path: "/api/control/t/note", kind: "note", you: (c) => (done.push(`note by ${c.by}`), {}), helper: (c) => (done.push(`note by ${c.by}`), {}) },
  { method: "POST", path: "/api/control/t/change", kind: "change", you: (c) => (done.push(`${c.body.what} by ${c.by}`), { ok: true }), claude: (c) => (done.push(`prepared ${c.body.what} by ${c.by}`), { prepared: true }) },
  { method: "GET", path: "/api/control/t/page", kind: "look", claude: () => new Response("ann@example.com", { headers: { "content-type": "text/html" } }) },
  { method: "GET", path: "/api/control/t/no", kind: "look", claude: () => refuse(409, "Not for ann@example.com") },
];
const ROWS = [...SAMPLE, ...CONTROL_ROUTES];
const at = (r: ControlRoute) => r.path.replace(/:\w+/g, "x1");

let k: Awaited<ReturnType<typeof controlKit>>;
beforeEach(async () => {
  vi.spyOn(console, "error").mockImplementation(() => undefined);
  done.length = 0;
  k = await controlKit(SAMPLE);
});

describe("the rows", () => {
  it("a GET only looks, a POST never claims to, and each has someone to ask it", () => {
    for (const r of CONTROL_ROUTES) {
      expect([r.path, r.kind === "look"]).toEqual([r.path, r.method === "GET"]);
      expect(r.path).toMatch(/^\/(api\/)?control(\/|$)/);
      expect(r.you ?? r.claude ?? r.helper, r.path).toBeTypeOf("function");
    }
    expect(new Set(CONTROL_ROUTES.map((r) => `${r.method} ${r.path}`)).size).toBe(CONTROL_ROUTES.length);
  });
  it("only the sign-in's own rows come before the session, and only the notes named here go without a passkey", () => {
    const door = ["/api/control/sign-in/ask", "/api/control/sign-in", "/api/control/sign-in/setup"];
    expect(CONTROL_ROUTES.filter((r) => r.door).map((r) => r.path)).toEqual(["/control/sign-in", ...door]);
    // A new note goes here, with why it needs no passkey: it changes no account, and reaches no player.
    const notes: Record<string, string> = {
      "/api/control/ask": "asks the passkey's question",
      "/api/control/sign-out": "ends this browser's own session",
      "/api/control/preview": "says what an act would do, and writes nothing",
      "/api/control/waiting/no": "leaves things as they are: what Claude asked for isn't done",
    };
    expect(CONTROL_ROUTES.filter((r) => r.kind === "note").map((r) => r.path).sort()).toEqual([...door, ...Object.keys(notes)].sort());
  });
  it("no program may sign in, set up, add or remove a device", async () => {
    for (const r of CONTROL_ROUTES.filter((x) => /sign-in|devices|\/ask$/.test(x.path))) {
      expect((await k.claude(r.method, at(r))).status, r.path).toBe(403);
      expect((await k.helper(r.method, at(r))).status, r.path).toBe(403);
    }
  });
});

describe("each lock missing, on every row: shut, and nothing written", () => {
  /** Asks every row with `o`; each must answer `status` and change nothing. */
  const shut = async (o: Parameters<typeof k.ask>[2], status = 404) => {
    const before = await k.writes();
    for (const r of ROWS) {
      const a = await k.ask(r.method, at(r), o);
      expect([r.path, a.status, a.text], r.path).toEqual([r.path, status, JSON.stringify({ message: "Not found" })]);
    }
    expect(await k.writes()).toBe(before);
    expect(done).toEqual([]);
  };
  it("any setting empty or missing", async () => {
    for (const s of ["CONTROL_HOST", "CONTROL_ACCESS_AUD", "ACCESS_TEAM_DOMAIN", "ADMIN_EMAILS", "DB"] as const) for (const v of s === "DB" ? [undefined] : ["", " ", undefined]) await shut({ env: { [s]: v } as Partial<ControlEnv> });
  });
  it("the pause, in any of the ways a switch is set", async () => {
    for (const PAUSE_CONTROL of ["1", "true", "YES", " on "]) await shut({ env: { PAUSE_CONTROL } });
  });
  it("another address, the game's above all", async () => {
    for (const origin of ["https://hunchess.com", "https://www.hunchess.com", "https://control.hunchess.com.example.com"]) await shut({ origin, headers: { origin } });
  });
  it("no token from Access, or one that isn't an admin's for this very application", async () => {
    const t = k.team;
    const other = await accessTeam();
    const bad: (string | null)[] = [
      null,
      "x",
      await t.person("ann@example.com"),
      await t.person(ADMIN_EMAIL, NOW, { aud: ["another-application"] }),
      await t.person(ADMIN_EMAIL, NOW, { iss: "https://other.cloudflareaccess.com" }),
      await t.person(ADMIN_EMAIL, NOW - 13 * HOUR),
      await t.person(ADMIN_EMAIL, NOW + HOUR),
      await t.person(ADMIN_EMAIL, NOW, { type: "org" }),
      // (Says it's a person and a program; and neither.)
      await t.person(ADMIN_EMAIL, NOW, { common_name: "claude.access" }),
      await t.program("", NOW),
      await t.program("someone-elses.access"),
      // (Signed by another team's key under the same name.)
      await other.person(ADMIN_EMAIL),
    ];
    for (const access of bad) await shut({ access });
  });
  it("a page elsewhere: no Origin, another's, or the browser's word that it came from another (the game is the same site, not this page)", async () => {
    const before = await k.writes();
    for (const r of ROWS) {
      const api = r.path.startsWith("/api/");
      for (const origin of ["https://hunchess.com", "https://www.hunchess.com", "null", "http://control.hunchess.com"]) expect((await k.ask(r.method, at(r), { headers: { origin } })).status, `${r.path} from ${origin}`).toBe(404);
      if (r.method === "POST") expect((await k.ask("POST", at(r), { headers: { origin: null } })).status, `${r.path} with no Origin`).toBe(404);
      for (const site of ["same-site", "cross-site"]) if (api) expect((await k.ask(r.method, at(r), { headers: { "sec-fetch-site": site } })).status, `${r.path}, ${site}`).toBe(404);
    }
    expect(await k.writes()).toBe(before);
    expect(done).toEqual([]);
  });
  it("no session of its own: a page goes to the sign-in, anything else is told so", async () => {
    const game = await createSession(k.sql, k.boss.id, NOW);
    const other = await signInWithIdentity(k.sql, null, "email", "other@example.com", {}, NOW);
    // Another admin's session, made here as theirs, under this one's Access sign-in.
    await k.sql.run("INSERT INTO sessions (token_hash, user_id, created_at, expires_at) VALUES (?, ?, ?, ?)", await sha256("control.theirs"), other.id, NOW, NOW + HOUR);
    const cookies = [null, "", `hc_session=${game}`, `${CONTROL_COOKIE}=${game}`, `hc_session=${k.jar.session}`, `${CONTROL_COOKIE}=control.nobodys`, `${CONTROL_COOKIE}=control.theirs`];
    const before = await k.writes();
    for (const cookie of cookies)
      for (const r of ROWS.filter((x) => x.you && !x.door)) {
        const a = await k.ask(r.method, at(r), { cookie });
        if (r.path.startsWith("/api/")) expect([r.path, a.status, a.body.signIn]).toEqual([r.path, 401, true]);
        else expect([r.path, a.status, a.headers.get("location")]).toEqual([r.path, 303, `/control/sign-in?to=${encodeURIComponent(at(r))}`]);
      }
    expect(await k.writes()).toBe(before);
    expect(done).toEqual([]);
  });
  it(`a session over ${ADMIN.sessionHours} hours old`, async () => {
    const later = NOW + ADMIN.sessionHours * HOUR + 1000;
    const access = await k.team.person(ADMIN_EMAIL, later);
    expect((await k.you.get("/api/control/t/look/a", { now: later - 2000, access })).status).toBe(200);
    expect((await k.you.get("/api/control/t/look/a", { now: later, access })).status).toBe(401);
  });
  it("no passkey, on every change", async () => {
    // (A session's first read keeps when its account was last seen.)
    await k.you.get("/api/control/t/look/a");
    const before = await k.writes();
    for (const r of ROWS.filter((x) => x.kind === "change"))
      for (const h of [null, "", "x", k.header({}), k.header(null), k.header(5)]) {
        const a = await k.ask("POST", at(r), { headers: { [PASSKEY_HEADER]: h } });
        expect([r.path, a.status, a.body.passkey]).toEqual([r.path, 403, true]);
      }
    expect(await k.writes()).toBe(before);
    expect(done).toEqual([]);
  });
});

describe("a passkey's yes", () => {
  const PATH = "/api/control/t/change";
  const send = (raw: string, yes: string, path = PATH, now = NOW) => k.ask("POST", path, { body: raw, now, headers: { [PASSKEY_HEADER]: yes } });
  it("does exactly what was asked, once", async () => {
    const raw = JSON.stringify({ what: "a hat" });
    const yes = await k.yesTo(k.phone, PATH, raw);
    expect((await send(JSON.stringify({ what: "a crown" }), yes)).status).toBe(403);
    // (Asked again: a try ends the question, whatever it was for.)
    const again = await k.yesTo(k.phone, PATH, raw);
    const both = await Promise.all([send(raw, again), send(raw, again)]);
    expect(both.map((a) => a.status).sort()).toEqual([200, 403]);
    expect((await send(raw, again)).status).toBe(403);
    expect(done).toEqual([`a hat by admin:${ADMIN_EMAIL}`]);
  });
  it("is for one address, and lasts askSeconds", async () => {
    const raw = "{}";
    expect((await send(raw, await k.yesTo(k.phone, "/api/control/devices/remove", raw))).status).toBe(403);
    expect((await send(raw, await k.yesTo(k.phone, PATH, raw), `${PATH}?x=1`)).status).toBe(403);
    const late = await k.yesTo(k.phone, PATH, raw);
    expect((await send(raw, late, PATH, NOW + CONTROL.askSeconds * 1000 + 1)).status).toBe(403);
    expect(done).toEqual([]);
  });
  it("must come from this very page and address, by a person the device knew, with a key that's ours", async () => {
    const wrong: Wrong[] = [
      { origin: "https://hunchess.com" }, { host: "hunchess.com" }, { host: "www.hunchess.com" }, { type: "webauthn.create" }, { crossOrigin: true }, { challenge: "AAAA" },
      // (There but not proven; proven but not there; neither.)
      { flags: 0x01 }, { flags: 0x04 }, { flags: 0 },
      // (Copied, by a passkey that says it can't be.)
      { flags: 0x15 },
    ];
    for (const w of wrong) expect((await send("{}", await k.yesTo(k.phone, PATH, "{}", {}, w))).status, JSON.stringify(w)).toBe(403);
    expect((await send("{}", await k.yesTo(await SoftPasskey.new(), PATH, "{}"))).status, "a stranger's").toBe(403);
    expect(done).toEqual([]);
    expect((await send("{}", await k.yesTo(k.phone, PATH, "{}"))).status).toBe(200);
  });
  it("the question names the Control Room's own address as the passkey's, never the site's", async () => {
    expect((await k.you.note("/api/control/ask", { for: "add" })).body.host).toBe("control.hunchess.com");
  });
  it("a question for signing in isn't a yes to a change, nor the other way", async () => {
    const q = k.asking(await k.ask("POST", "/api/control/sign-in/ask"));
    expect((await send("{}", k.header(await k.phone.yes(q)))).status).toBe(403);
    const change = k.asking(await k.you.note("/api/control/ask", { path: PATH, hash: await sha256("{}") }));
    expect((await k.ask("POST", "/api/control/sign-in", { body: { passkey: await k.phone.yes(change) } })).status).toBe(400);
  });
  it("is for the session it was asked in", async () => {
    const first = `${CONTROL_COOKIE}=${k.jar.session}`;
    const yes = await k.yesTo(k.phone, PATH, "{}");
    expect((await k.signIn(k.phone)).status).toBe(200);
    expect((await send("{}", yes)).status).toBe(403);
    expect((await k.ask("POST", PATH, { body: "{}", cookie: first, headers: { [PASSKEY_HEADER]: yes } })).status).toBe(200);
  });
  it("a question answered as another kind, or by another account, is still waiting for its own", async () => {
    await signInWithIdentity(k.sql, null, "email", "other@example.com", {}, NOW);
    const access = await k.team.person("other@example.com");
    const waiting = async () => (await k.sql.first<{ n: number }>("SELECT COUNT(*) AS n FROM control_asks"))!.n;
    const before = await waiting();
    const passkey = await k.phone.yes(k.asking(await k.ask("POST", "/api/control/sign-in/ask", { body: { for: "setup" } })));
    expect((await k.ask("POST", "/api/control/sign-in", { body: { passkey } })).status, "a set-up's").toBe(400);
    expect(await waiting()).toBe(before + 1);
    const mine = await k.phone.yes(k.asking(await k.ask("POST", "/api/control/sign-in/ask")));
    expect((await k.ask("POST", "/api/control/sign-in", { access, body: { passkey: mine } })).status).toBe(400);
    expect((await k.ask("POST", "/api/control/sign-in", { body: { passkey: mine } })).status).toBe(200);
  });
  it("a device that counts: each yes is kept, and the same count again is refused, at once or later", async () => {
    const count = async (counter: number) => send("{}", await k.yesTo(k.phone, PATH, "{}", {}, { counter }));
    expect((await count(5)).status).toBe(200);
    expect(await k.sql.first("SELECT counter FROM control_keys WHERE id = ?", k.phone.id)).toEqual({ counter: 5 });
    expect((await count(5)).status).toBe(403);
    const two = [await k.yesTo(k.phone, PATH, "{}", {}, { counter: 6 }), await k.yesTo(k.phone, PATH, "{}", {}, { counter: 6 })];
    expect((await Promise.all(two.map((yes) => send("{}", yes)))).map((a) => a.status).sort()).toEqual([200, 403]);
  });
  it("a device that counts: a count that didn't go up is a copy's", async () => {
    const ask = { challenge: "abc", origin: ORIGIN, host: HOST };
    const made = await k.phone.make(ask);
    const key = (counter: number) => ({ alg: made.alg, publicKey: made.publicKey, counter });
    expect(await checkSigned(await k.phone.yes(ask, { counter: 6 }), key(5), ask)).toBe(6);
    expect(await checkSigned(await k.phone.yes(ask, { counter: 5 }), key(5), ask)).toBeNull();
    expect(await checkSigned(await k.phone.yes(ask, { counter: 0 }), key(5), ask)).toBeNull();
    expect(await checkSigned(await k.phone.yes(ask, { counter: 0 }), key(0), ask), "one that doesn't count").toBe(0);
  });
  it("its signature holds only over what was signed (a hundred of them: their lengths differ), ES256 and Windows' RS256", async () => {
    const ask = { challenge: "abc", origin: ORIGIN, host: HOST };
    for (const [alg, n] of [[-7, 100], [-257, 3]] as const) {
      const dev = await SoftPasskey.new(alg);
      const made = await dev.make(ask);
      const key = { alg, publicKey: made.publicKey, counter: 0 };
      for (let i = 0; i < n; i++) expect(await checkSigned(await dev.yes(ask), key, ask)).toBe(0);
      const s = await dev.yes(ask);
      const swap = `${s.signature.slice(0, 20)}${s.signature[20] === "A" ? "B" : "A"}${s.signature.slice(21)}`;
      for (const signature of [swap, s.signature.slice(0, -4), "", "AAAA"]) expect(await checkSigned({ ...s, signature }, key, ask)).toBeNull();
    }
  });
});

describe("signing in", () => {
  it("by a passkey: a session only this address has, in a cookie no other page can set", async () => {
    k.jar.session = null;
    const a = await k.signIn(k.phone);
    expect(a.status).toBe(200);
    expect(a.headers.get("set-cookie")).toMatch(new RegExp(`^__Host-hc_control=control\\.[\\w-]+; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${ADMIN.sessionHours * 3600}$`));
    expect((await k.you.get("/api/control/t/look/a")).status).toBe(200);
    // And out: this session ends on the server too.
    const cookie = `${CONTROL_COOKIE}=${k.jar.session}`;
    expect((await k.you.note("/api/control/sign-out")).headers.get("set-cookie")).toMatch(/^__Host-hc_control=; .*Max-Age=0$/);
    expect((await k.you.get("/api/control/t/look/a", { cookie })).status).toBe(401);
  });
  it("not by a stranger's passkey, one for the game's address, or one answer sent twice", async () => {
    expect((await k.signIn(await SoftPasskey.new())).status).toBe(400);
    expect((await k.signIn(k.phone, {}, { host: "hunchess.com", origin: "https://hunchess.com" })).status).toBe(400);
    const passkey = await k.phone.yes(k.asking(await k.ask("POST", "/api/control/sign-in/ask")));
    expect((await k.ask("POST", "/api/control/sign-in", { body: { passkey } })).status).toBe(200);
    expect((await k.ask("POST", "/api/control/sign-in", { body: { passkey } })).status).toBe(400);
  });
  it("another admin can't use this one's device, and one with no account is told what to do", async () => {
    const access = await k.team.person("other@example.com");
    expect((await k.ask("POST", "/api/control/sign-in/ask", { access })).body.message).toBe("Make a HunChess account with this email first.");
    await signInWithIdentity(k.sql, null, "email", "other@example.com", {}, NOW);
    const q = await k.ask("POST", "/api/control/sign-in/ask", { access });
    expect(q.body.keys).toEqual([]);
    expect((await k.ask("POST", "/api/control/sign-in", { access, body: { passkey: await k.phone.yes(k.asking(q)) } })).status).toBe(400);
  });
  it("goes back only to a page of this address", () => {
    for (const ok of ["/control", "/control/devices", "/admin/fairplay/case/a_b-1"]) expect(backTo(ok)).toBe(ok);
    for (const no of [null, "", "//example.com", "/\\example.com", "https://example.com", "/control/../x", "/control//x", "/shop", "/control?x", "javascript:alert(1)", "/control/sign-in", '/control/"</script>']) expect(backTo(no)).toBe("/control");
  });
});

describe("the set-up code", () => {
  const phones = async () => (await k.sql.all<{ id: string }>("SELECT id FROM control_keys WHERE removed_at IS NULL")).map((r) => r.id);
  it("works once, whoever asks and however fast", async () => {
    expect((await k.setUp(await SoftPasskey.new())).status).toBe(409);
    const env = { CONTROL_SETUP_CODE: "another-code-of-some-length" };
    const [a, b] = [await SoftPasskey.new(), await SoftPasskey.new()];
    const both = await Promise.all([k.setUp(a, env.CONTROL_SETUP_CODE, { env }), k.setUp(b, env.CONTROL_SETUP_CODE, { env })]);
    expect(both.map((x) => x.status).sort()).toEqual([200, 409]);
    expect(await phones()).toHaveLength(1);
  });
  it("wrong, short or not set: nothing", async () => {
    const before = await phones();
    const env = { CONTROL_SETUP_CODE: "another-code-of-some-length" };
    for (const code of [CODE, "", "x"]) expect((await k.setUp(await SoftPasskey.new(), code, { env })).status).toBe(400);
    for (const set of ["", "short", undefined]) expect((await k.setUp(await SoftPasskey.new(), set ?? "", { env: { CONTROL_SETUP_CODE: set } })).status).toBe(409);
    for (const w of [{ host: "hunchess.com" }, { origin: "https://hunchess.com" }, { flags: 0x41 }, { flags: 0x05 }, { type: "webauthn.get" }] as Wrong[]) expect((await k.setUp(await SoftPasskey.new(), env.CONTROL_SETUP_CODE, { env }, w)).status, JSON.stringify(w)).toBe(400);
    expect(await phones()).toEqual(before);
  });
  it(`after ${CONTROL.wrongCodes} wrong ones, not even the right one for an hour`, async () => {
    const env = { CONTROL_SETUP_CODE: "another-code-of-some-length" };
    const tryIt = async (code: string, now = NOW) => (await k.setUp(await SoftPasskey.new(), code, { env, now })).status;
    for (let i = 0; i < CONTROL.wrongCodes; i++) expect(await tryIt("wrong")).toBe(400);
    expect(await tryIt(env.CONTROL_SETUP_CODE)).toBe(429);
    expect(await tryIt(env.CONTROL_SETUP_CODE, NOW + HOUR + 1)).toBe(200);
  });
  it("starting over: every earlier device is out, and the account is signed out everywhere", async () => {
    const game = await createSession(k.sql, k.boss.id, NOW);
    const old = k.jar.session!;
    const env = { CONTROL_SETUP_CODE: "another-code-of-some-length" };
    const fresh = await SoftPasskey.new();
    expect((await k.setUp(fresh, env.CONTROL_SETUP_CODE, { env })).status).toBe(200);
    expect(await phones()).toEqual([fresh.id]);
    for (const t of [game, old]) expect(await k.sql.first("SELECT 1 FROM sessions WHERE token_hash = ?", await sha256(t))).toBeNull();
    expect((await k.you.changeWith(k.phone, "/api/control/t/change")).status, "the lost phone").toBe(403);
    expect((await k.you.changeWith(fresh, "/api/control/t/change")).status).toBe(200);
  });
});

describe("devices", () => {
  const add = async (dev: SoftPasskey, by = k.phone) => k.you.changeWith(by, "/api/control/devices/add", { name: "Computer <b>", device: await dev.make(k.asking(await k.you.note("/api/control/ask", { for: "add" }))) });
  it("another is added by one already in, and both work", async () => {
    const pc = await SoftPasskey.new(-257);
    expect((await add(pc)).status).toBe(200);
    expect(await k.sql.first("SELECT added_by FROM control_keys WHERE id = ?", pc.id)).toEqual({ added_by: k.phone.id });
    expect((await k.signIn(pc)).status).toBe(200);
    const page = (await k.you.get("/control/devices")).text;
    expect(page).toContain("Computer b");
    expect(page).not.toContain("Computer <b>");
    const stranger = await SoftPasskey.new();
    expect((await add(stranger, stranger)).status, "one can't let itself in").toBe(403);
  });
  it("what happened at the door is kept, with the device that approved it, and listed", async () => {
    const pc = await SoftPasskey.new();
    await add(pc);
    await k.signIn(pc);
    await k.you.changeWith(pc, "/api/control/devices/remove", { id: k.phone.id });
    await k.setUp(await SoftPasskey.new(), "wrong");
    const door = await k.sql.all<{ what: string; device: string | null }>("SELECT what, device FROM control_door ORDER BY id");
    expect(door.map((d) => [d.what, d.device])).toEqual([
      [expect.stringContaining("A set-up code was used: Phone is in"), k.phone.id],
      ["Computer b was added, approved by Phone.", k.phone.id],
      ["Signed in with Computer b.", pc.id],
      ["Phone was removed, approved by Computer b.", pc.id],
      [expect.stringContaining("A wrong set-up code"), null],
    ]);
    expect((await k.you.get("/control/devices")).text).toContain("Phone was removed, approved by Computer b.");
  });
  it("one is removed, never the last, and the account is signed out everywhere else", async () => {
    expect((await k.you.change("/api/control/devices/remove", { id: k.phone.id })).status).toBe(409);
    const pc = await SoftPasskey.new();
    await add(pc);
    const phoneSession = k.jar.session!;
    await k.signIn(pc);
    expect((await k.you.changeWith(pc, "/api/control/devices/remove", { id: k.phone.id })).status).toBe(200);
    expect((await k.you.get("/api/control/t/look/a", { cookie: `${CONTROL_COOKIE}=${phoneSession}` })).status).toBe(401);
    expect((await k.you.get("/api/control/t/look/a")).status).toBe(200);
    expect((await k.signIn(k.phone)).status).toBe(400);
  });
  it(`at most ${CONTROL.keysMax}`, async () => {
    for (let i = 1; i < CONTROL.keysMax; i++) expect((await add(await SoftPasskey.new())).status).toBe(200);
    expect((await add(await SoftPasskey.new())).status).toBe(409);
  });
  it("as many at once as there's room for", async () => {
    const all = [];
    for (let i = 0; i < CONTROL.keysMax + 2; i++) {
      const device = await (await SoftPasskey.new()).make(k.asking(await k.you.note("/api/control/ask", { for: "add" })));
      const raw = JSON.stringify({ name: "One", device });
      all.push({ body: raw, headers: { [PASSKEY_HEADER]: await k.yesTo(k.phone, "/api/control/devices/add", raw) } });
    }
    const got = await Promise.all(all.map((o) => k.ask("POST", "/api/control/devices/add", o)));
    expect(got.filter((a) => a.status === 200)).toHaveLength(CONTROL.keysMax - 1);
    expect((await k.sql.all("SELECT id FROM control_keys WHERE removed_at IS NULL")).length).toBe(CONTROL.keysMax);
  });
  it("a new device's question leaves time for the other one's approval, and says so when it's over", async () => {
    const made = async () => (await SoftPasskey.new()).make(k.asking(await k.you.note("/api/control/ask", { for: "add" })));
    const later = (s: number) => ({ now: NOW + s * 1000 });
    expect((await k.you.change("/api/control/devices/add", { name: "PC", device: await made() }, later(CONTROL.addSeconds - 1))).status).toBe(200);
    const late = await k.you.change("/api/control/devices/add", { name: "PC", device: await made() }, later(CONTROL.addSeconds + 1));
    expect([late.status, late.body.message]).toEqual([400, "This device's passkey wasn't accepted, or it took more than 10 minutes. Start again from button 1."]);
  });
});

describe("the programs' keys", () => {
  it("each does only what a row has a function for, and never Eric's", async () => {
    expect((await k.claude("POST", "/api/control/t/change", { what: "a ban" })).body).toEqual({ prepared: true });
    expect((await k.helper("POST", "/api/control/t/note")).status).toBe(200);
    expect((await k.claude("POST", "/api/control/t/note")).status).toBe(403);
    expect((await k.helper("POST", "/api/control/t/change", { what: "a ban" })).status).toBe(403);
    expect((await k.helper("GET", "/api/control/t/look/a")).status).toBe(403);
    expect(done).toEqual(["prepared a ban by claude", "note by helper"]);
  });
  it("a person's session or passkey changes nothing for a program", async () => {
    const a = await k.ask("POST", "/api/control/t/change", { access: k.jwt.helper, headers: { [PASSKEY_HEADER]: await k.yesTo(k.phone, "/api/control/t/change", "{}") } });
    expect(a.status).toBe(403);
  });
  it("one token set as both keys is neither", async () => {
    for (const env of [{ CONTROL_HELPER_CLIENT_ID: "claude.access" }, { CONTROL_CLAUDE_CLIENT_ID: "", CONTROL_HELPER_CLIENT_ID: "" }]) expect((await k.claude("POST", "/api/control/t/change", {}, { env })).status).toBe(404);
  });
  it("is never told an email, and gets no page", async () => {
    expect((await k.claude("GET", "/api/control/t/look/a")).body).toEqual({ id: "a", email: "[email]", deep: [{ said: "mail [email]", "[email]": 1 }] });
    expect((await k.claude("GET", "/api/control/t/no")).body.message).toBe("Not for [email]");
    await expect(k.claude("GET", "/api/control/t/page")).rejects.toThrow("isn't JSON or a picture");
    expect((await k.you.get("/api/control/t/look/a")).body.email).toBe("ann@example.com");
  });
});

describe("what's sent", () => {
  it("JSON, an object, within its size", async () => {
    for (const body of ["", "x", "[]", "null", "5"]) expect((await k.you.note("/api/control/t/note", body)).status, body).toBe(400);
    expect((await k.you.note("/api/control/t/note", {}, { headers: { "content-type": "text/plain" } })).status).toBe(415);
    expect((await k.you.note("/api/control/t/note", { x: "x".repeat(CONTROL.bodyMax) })).status).toBe(413);
    expect(done).toEqual([]);
  });
  it("every page: only its own scripts by a new nonce, only its own address, never framed or kept", async () => {
    const pages = CONTROL_ROUTES.filter((r) => r.you && r.method === "GET" && !/^\/api\/|:|\.js$/.test(r.path));
    const nonces = new Set<string>();
    for (const r of pages) {
      const a = await k.you.get(r.path);
      const csp = a.headers.get("content-security-policy")!;
      const nonce = /script-src 'nonce-([^']+)'/.exec(csp)![1]!;
      nonces.add(nonce);
      expect(csp).toMatch(/^default-src 'none';/);
      expect(csp).toContain("connect-src 'self'");
      expect(csp).toContain("frame-ancestors 'none'");
      expect(csp).not.toMatch(/unsafe|\*/);
      for (const [tag] of a.text.matchAll(/<(?:script|style)\b[^>]*>/g)) expect(tag).toContain(`nonce="${nonce}"`);
      expect([a.headers.get("cache-control"), a.headers.get("x-frame-options"), a.headers.get("cross-origin-opener-policy")]).toEqual(["no-store", "DENY", "same-origin"]);
    }
    expect(nonces.size).toBe(pages.length);
  });
});

describe("the Worker's addresses", () => {
  const ctx = { waitUntil: () => undefined, passThroughOnException: () => undefined } as unknown as ExecutionContext;
  const asked: string[] = [];
  const ASSETS = { fetch: async (r: Request) => {
    const path = new URL(r.url).pathname;
    asked.push(path);
    if (/^\/control\/assets\/index-1\.js$/.test(path)) return new Response("export {}", { headers: { "content-type": "text/javascript" } });
    return new Response(built && path === "/control/" ? '<html><head><script type="module" src="/control/assets/index-1.js"></script></head></html>' : "<title>The game</title>", { headers: { "content-type": "text/html" } });
  } };
  /** Whether the front end's build is there. */
  let built = true;
  /** Through the whole Worker, at the real time (it reads its own clock). */
  const go = async (origin: string, path: string, o: { method?: string; cookie?: string; access?: string | null } = {}) => {
    vi.stubGlobal("fetch", k.team.fetcher);
    const t = Date.now();
    const headers: Record<string, string> = { ...(o.access === null ? {} : { "cf-access-jwt-assertion": o.access ?? (await k.team.person(ADMIN_EMAIL, t)) }), ...(o.cookie ? { cookie: o.cookie } : {}), ...(o.method === "POST" ? { origin, "content-type": "application/x-www-form-urlencoded" } : {}) };
    const res = await worker.fetch(new Request(origin + path, { method: o.method ?? "GET", headers, redirect: "manual" }), { ...k.env, ASSETS } as never, ctx);
    vi.unstubAllGlobals();
    return { status: res.status, text: await res.text(), location: res.headers.get("location"), csp: res.headers.get("content-security-policy") };
  };
  const mine = async () => {
    const token = "control.for-now";
    await k.sql.run("INSERT OR IGNORE INTO sessions (token_hash, user_id, created_at, expires_at) VALUES (?, ?, ?, ?)", await sha256(token), k.boss.id, Date.now(), Date.now() + HOUR);
    return `${CONTROL_COOKIE}=${token}`;
  };
  it("the game's address has no Control Room: not its pages, its actions or its files", async () => {
    asked.length = 0;
    for (const origin of ["https://hunchess.com", "https://www.hunchess.com"])
      for (const path of ["/control", "/control/devices", "/control/sign-in", "/control/", "/control/players/x", "/control/assets/index-1.js", ...CONTROL_ROUTES.map(at)]) expect([path, (await go(origin, path, { cookie: await mine() })).status]).toEqual([path, 404]);
    expect(asked).toEqual([]);
  });
  it("the Control Room's address has no game: nothing but its own and the admin pages", async () => {
    for (const path of ["/api/me", "/api/status", "/api/admin/health", "/api/e2e/sql", "/admin/nothing", "/tracks/x.mp3", "/"]) expect([path, (await go(ORIGIN, path, { cookie: await mine() })).status]).toEqual([path, 404]);
  });
  it("its front end's page and files are behind the locks too, and run only its own scripts", async () => {
    for (const path of ["/control", "/control/players/u_1"]) {
      const page = await go(ORIGIN, path, { cookie: await mine() });
      expect([path, page.status]).toEqual([path, 200]);
      expect(page.text).toContain('<script src="/control/client.js"></script><script type="module" src="/control/assets/');
      expect(page.csp).toContain(`script-src ${ORIGIN}/control/assets/ ${ORIGIN}/control/client.js; style-src ${ORIGIN}/control/assets/;`);
      expect(page.csp).toContain("frame-src https://hunchess.com;");
      expect(page.csp).toMatch(/frame-ancestors 'none'/);
      expect((await go(ORIGIN, path)).status).toBe(303);
      expect((await go(ORIGIN, path, { cookie: await mine(), access: null })).status).toBe(404);
    }
    expect(await go(ORIGIN, "/control/assets/index-1.js", { cookie: await mine() })).toMatchObject({ status: 200, text: "export {}" });
    expect((await go(ORIGIN, "/control/assets/index-1.js")).text).not.toContain("export");
    expect((await go(ORIGIN, "/control/assets/none.js", { cookie: await mine() })).status, "the game's page, for a name there isn't").toBe(404);
    built = false;
    const plain = await go(ORIGIN, "/control", { cookie: await mine() });
    expect(plain.text).toContain("/control/devices");
    expect(plain.text).not.toContain("The game");
    expect((await go(ORIGIN, "/control/players", { cookie: await mine() })).status).toBe(404);
    built = true;
  });
  it("today's admin pages open there behind the same locks, and not by the game's session", async () => {
    const game = await createSession(k.sql, k.boss.id, Date.now());
    for (const path of ["/admin/fairplay", "/admin/payments", "/admin/events", "/admin/testers"]) {
      expect([path, (await go(ORIGIN, path, { cookie: await mine() })).status]).toEqual([path, 200]);
      expect((await go(ORIGIN, path, { cookie: await mine(), access: null })).status).toBe(404);
      expect(await go(ORIGIN, path, { cookie: `hc_session=${game}` })).toMatchObject({ status: 303, location: `/control/sign-in?to=${encodeURIComponent(path)}` });
    }
    expect((await go(ORIGIN, "/admin/testers/add", { method: "POST", cookie: `hc_session=${game}` })).status).toBe(401);
    expect((await go("https://hunchess.com", "/admin/payments", { cookie: `hc_session=${game}`, access: null })).status, "as before on the game's own").toBe(200);
  });
});
