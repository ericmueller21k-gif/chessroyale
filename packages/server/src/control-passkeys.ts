/**
 * The Control Room's devices (docs/areas/control-room.md, "Signing in"): an admin signs in with a passkey (Face ID, Windows Hello), and says
 * yes to each change with one. A passkey made on the Control Room's address works on no other, the game's included.
 * - **A question** (`ask`) is random, kept by its hash, for one account and one thing (`what`: for a change, its address and the hash of what's
 *   sent, in this session), for CONTROL.askSeconds; `take` ends it as it's read, so it's answered once.
 * - **The first device**, or starting over with every device lost: a set-up code Eric puts in Cloudflare (CONTROL_SETUP_CODE). A code works
 *   once, removes every device there was and, if there were any, signs the account out everywhere.
 * - **Another device** is approved by one already in; removing one signs the account out everywhere else.
 */
import { ADMIN, CONTROL } from "@chessroyale/core";
import { randomToken, sha256, stmt, type Sql, type User } from "./accounts.ts";
import { readCookie } from "./api.ts";
import { refuse, type ControlCall, type ControlRoute, type Refused } from "./control-call.ts";
import { clientFile, devicesPage, signInPage } from "./control-page.ts";
import { checkMade, checkSigned, toB64url, type PasskeyAsk, type PasskeyKey, type PasskeyMade, type PasskeySigned } from "./passkey.ts";

/** The admin's own HunChess account, by the email Access knows them by. */
export const adminAccount = (sql: Sql, email: string): Promise<User | null> =>
  sql.first<User>("SELECT * FROM users WHERE email = ? AND closed_at IS NULL AND COALESCE(test, 0) = 0", email);

interface KeyRow {
  id: string;
  user_id: string;
  name: string;
  alg: number;
  public_key: string;
  counter: number;
  added_at: number;
  used_at: number | null;
}
const keysOf = (sql: Sql, userId: string) => sql.all<KeyRow>("SELECT id, user_id, name, alg, public_key, counter, added_at, used_at FROM control_keys WHERE user_id = ? AND removed_at IS NULL ORDER BY added_at", userId);

type AskKind = "sign-in" | "setup" | "add" | "change";

/** The session a request is in, by its hash: a question asked in one isn't answered in another. */
const sessionOf = (request: Request) => sha256(controlToken(request) ?? "");

/** A new question for this account's passkey, and the devices that may answer it. */
async function ask(c: ControlCall, kind: AskKind, what = ""): Promise<object> {
  const challenge = toB64url(crypto.getRandomValues(new Uint8Array(32)));
  await c.sql.batch([
    stmt("DELETE FROM control_asks WHERE expires_at < ?", c.now),
    stmt("INSERT INTO control_asks (hash, user_id, kind, what, expires_at) VALUES (?, ?, ?, ?, ?)", await sha256(challenge), c.user!.id, kind, what, c.now + (kind === "add" ? CONTROL.addSeconds : CONTROL.askSeconds) * 1000),
  ]);
  return { challenge, host: c.url.hostname, keys: (await keysOf(c.sql, c.user!.id)).map((k) => k.id), user: { id: toB64url(new TextEncoder().encode(c.user!.id)), name: c.user!.email } };
}

/** The question an answer says it's for, if it's one of ours still waiting for this account and this thing. It's gone from here on. */
async function take(sql: Sql, userId: string, kind: AskKind, what: string, answer: { clientDataJSON?: unknown } | null | undefined, url: URL, now: number): Promise<PasskeyAsk | null> {
  let challenge: unknown;
  try {
    challenge = (JSON.parse(atob(String(answer?.clientDataJSON).replace(/-/g, "+").replace(/_/g, "/"))) as { challenge?: unknown }).challenge;
  } catch {
    return null;
  }
  if (typeof challenge !== "string") return null;
  const row = await sql.first("DELETE FROM control_asks WHERE hash = ? AND user_id = ? AND kind = ? AND what = ? AND expires_at >= ? RETURNING hash", await sha256(challenge), userId, kind, what, now);
  return row ? { challenge, origin: url.origin, host: url.hostname } : null;
}

/** The account's device that said yes to this very question, or null; its counter and time are kept. */
async function said(sql: Sql, userId: string, kind: AskKind, what: string, signed: PasskeySigned | null, url: URL, now: number): Promise<KeyRow | null> {
  const asked = await take(sql, userId, kind, what, signed, url, now);
  if (!asked) return null;
  const key = (await keysOf(sql, userId)).find((k) => k.id === signed!.id);
  const counter = key ? await checkSigned(signed!, { alg: key.alg, publicKey: key.public_key, counter: key.counter }, asked) : null;
  if (counter === null) return null;
  // (From the count just checked: of two answers with one count at the same moment, only the first counts.)
  const first = await sql.first("UPDATE control_keys SET counter = ?, used_at = ? WHERE id = ? AND counter = ? RETURNING id", counter, now, key!.id, key!.counter);
  return first ? key! : null;
}

const whatOf = async (request: Request, path: string, bodyHash: string) => `${await sessionOf(request)} POST ${path} ${bodyHash}`;

/** Where a request carries its passkey's yes. */
export const PASSKEY_HEADER = "x-control-passkey";
/** Lock 4 (control.ts): the passkey's yes in the request's header is for this session, this address and exactly what was sent. The device's id. */
export async function approved(sql: Sql, user: User, request: Request, url: URL, raw: string, now: number): Promise<string | null> {
  let signed: PasskeySigned | null = null;
  try {
    signed = JSON.parse(atob((request.headers.get(PASSKEY_HEADER) ?? "").replace(/-/g, "+").replace(/_/g, "/"))) as PasskeySigned;
  } catch {
    // (None, or not one.)
  }
  return (signed && (await said(sql, user.id, "change", await whatOf(request, url.pathname + url.search, await sha256(raw)), signed, url, now)))?.id ?? null;
}

/**
 * The Control Room's session cookie. `__Host-`: a browser takes it only from this very address, so no page of hunchess.com can set or swap it
 * (the two are one site to SameSite). Its token starts with MADE_HERE: a game's session, whoever holds it, is never one of these.
 */
export const CONTROL_COOKIE = "__Host-hc_control";
const MADE_HERE = "control.";
export function controlToken(request: Request): string | null {
  const token = readCookie(request, CONTROL_COOKIE);
  return token?.startsWith(MADE_HERE) ? token : null;
}

/** Signed in: a session of this account, made by a passkey, that ends when an admin's stops counting. */
async function signedIn(c: ControlCall): Promise<Response> {
  const token = `${MADE_HERE}${randomToken()}`;
  await c.sql.run("INSERT INTO sessions (token_hash, user_id, created_at, expires_at) SELECT ?, id, ?, ? FROM users WHERE id = ?", await sha256(token), c.now, c.now + ADMIN.sessionHours * 3_600_000, c.user!.id);
  const cookie = `${CONTROL_COOKIE}=${token}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${ADMIN.sessionHours * 3600}`;
  return new Response(JSON.stringify({ ok: true }), { headers: { "content-type": "application/json", "cache-control": "no-store", "set-cookie": cookie } });
}

/** What happened at the door, kept for good (Devices lists the latest) and told to Discord. `device`: whose yes it was. */
async function happened(c: ControlCall, what: string, device: string | null): Promise<void> {
  await c.sql.run("INSERT INTO control_door (user_id, at, what, device) VALUES (?, ?, ?, ?)", c.user!.id, c.now, what, device);
  c.tell(`**Control Room:** ${what}`);
}
/** The device that approved this change, by its name. */
const nameOf = async (c: ControlCall) => (await c.sql.first<{ name: string }>("SELECT name FROM control_keys WHERE id = ?", c.device))?.name;
const WRONG_CODE = "A wrong set-up code was typed by someone past the first lock.";

const NOT_KNOWN = "That passkey didn't work. Try again.";
const deviceName = (v: unknown) => (typeof v === "string" ? v.replace(/[\p{C}<>]/gu, "").trim().slice(0, 40) : "") || "A device";

/** The new device in a request, checked, as the statement that keeps it. */
async function newDevice(c: ControlCall, kind: "setup" | "add", by: string) {
  const made = c.body.device as PasskeyMade | undefined;
  const asked = await take(c.sql, c.user!.id, kind, kind === "add" ? await sessionOf(c.request) : "", made, c.url, c.now);
  const key: PasskeyKey | null = asked && made ? await checkMade(made, asked) : null;
  // (Only while there's room, whatever arrives at the same moment.)
  return (
    key &&
    stmt(
      "INSERT INTO control_keys (id, user_id, name, alg, public_key, counter, added_at, added_by) SELECT ?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8 WHERE (SELECT COUNT(*) FROM control_keys WHERE user_id = ?2 AND removed_at IS NULL) < ?9",
      made!.id, c.user!.id, deviceName(c.body.name), key.alg, key.publicKey, key.counter, c.now, by, CONTROL.keysMax,
    )
  );
}

async function setUp(c: ControlCall): Promise<Response | Refused> {
  const code = typeof c.env.CONTROL_SETUP_CODE === "string" ? c.env.CONTROL_SETUP_CODE.trim() : "";
  if (code.length < CONTROL.setupCodeMin) return refuse(409, `Set CONTROL_SETUP_CODE in Cloudflare first: ${CONTROL.setupCodeMin} characters or more.`);
  const wrong = await c.sql.first<{ n: number }>("SELECT COUNT(*) AS n FROM control_door WHERE user_id = ? AND what = ? AND at > ?", c.user!.id, WRONG_CODE, c.now - 3_600_000);
  if (wrong!.n >= CONTROL.wrongCodes) return refuse(429, "Too many wrong codes. Try again in an hour.");
  const hash = await sha256(`control-setup:${code}`);
  if (typeof c.body.code !== "string" || (await sha256(`control-setup:${c.body.code.trim()}`)) !== hash) {
    await happened(c, WRONG_CODE, null);
    return refuse(400, "That isn't the set-up code.");
  }
  const used = "That code has been used. Put a new one in Cloudflare.";
  if (await c.sql.first("SELECT 1 AS x FROM control_codes WHERE hash = ?", hash)) return refuse(409, used);
  const device = await newDevice(c, "setup", "code");
  if (!device) return refuse(400, NOT_KNOWN);
  const me = c.user!.id;
  try {
    // (One transaction, the code first: two at once, and the second finds it used and changes nothing.)
    await c.sql.batch([
      stmt("INSERT INTO control_codes (hash, used_at) VALUES (?, ?)", hash, c.now),
      stmt("DELETE FROM sessions WHERE user_id = ? AND EXISTS (SELECT 1 FROM control_keys WHERE user_id = ?)", me, me),
      stmt("UPDATE control_keys SET removed_at = ?, removed_by = 'code' WHERE user_id = ? AND removed_at IS NULL", c.now, me),
      device,
    ]);
  } catch (e) {
    if (/UNIQUE constraint failed: control_codes/.test(String(e))) return refuse(409, used);
    if (/UNIQUE constraint failed/.test(String(e))) return refuse(409, "This device's passkey is already set up. Press Sign in.");
    throw e;
  }
  await happened(c, `A set-up code was used: ${deviceName(c.body.name)} is in, and any earlier devices are out. If that wasn't you, sign in to Cloudflare now.`, (c.body.device as PasskeyMade).id);
  return signedIn(c);
}

const FULL = "That's as many devices as there can be. Remove one first.";
async function addDevice(c: ControlCall): Promise<object> {
  if ((await keysOf(c.sql, c.user!.id)).length >= CONTROL.keysMax) return refuse(409, FULL);
  const device = await newDevice(c, "add", c.device!);
  if (!device) return refuse(400, `This device's passkey wasn't accepted, or it took more than ${CONTROL.addSeconds / 60} minutes. Start again from button 1.`);
  await c.sql.batch([device]);
  if (!(await keysOf(c.sql, c.user!.id)).some((k) => k.id === (c.body.device as PasskeyMade).id)) return refuse(409, FULL);
  await happened(c, `${deviceName(c.body.name)} was added, approved by ${await nameOf(c)}.`, c.device);
  return { ok: true };
}

async function removeDevice(c: ControlCall): Promise<object> {
  const [me, id] = [c.user!.id, String(c.body.id ?? "")];
  // (Never the last one, whatever arrives at the same moment: that would leave only the set-up code.)
  const gone = await c.sql.first<{ name: string }>(
    "UPDATE control_keys SET removed_at = ?1, removed_by = ?4 WHERE id = ?2 AND user_id = ?3 AND removed_at IS NULL AND (SELECT COUNT(*) FROM control_keys WHERE user_id = ?3 AND removed_at IS NULL) > 1 RETURNING name",
    c.now,
    id,
    me,
    c.device,
  );
  if (!gone) return refuse(409, (await keysOf(c.sql, me)).some((k) => k.id === id) ? "This is your only device. Add another one first." : "That device isn't here anymore.");
  await c.sql.run("DELETE FROM sessions WHERE user_id = ? AND token_hash <> ?", me, await sessionOf(c.request));
  await happened(c, `${gone.name} was removed, approved by ${await nameOf(c)}.`, c.device);
  return { ok: true };
}

async function signIn(c: ControlCall): Promise<Response | Refused> {
  const key = await said(c.sql, c.user!.id, "sign-in", "", c.body.passkey as PasskeySigned, c.url, c.now);
  if (!key) return refuse(400, NOT_KNOWN);
  await happened(c, `Signed in with ${key.name}.`, key.id);
  return signedIn(c);
}

/** The devices page: who can sign in, and what happened at the door lately. */
async function devices(c: ControlCall): Promise<Response> {
  const lately = await c.sql.all<{ at: number; what: string }>("SELECT at, what FROM control_door WHERE user_id = ? ORDER BY id DESC LIMIT ?", c.user!.id, CONTROL.doorShown);
  return devicesPage((await keysOf(c.sql, c.user!.id)).map((k) => ({ id: k.id, name: k.name, addedAt: k.added_at, usedAt: k.used_at })), lately);
}

async function signOut(c: ControlCall): Promise<Response> {
  await c.sql.run("DELETE FROM sessions WHERE token_hash = ?", await sessionOf(c.request));
  return new Response("{}", { headers: { "content-type": "application/json", "cache-control": "no-store", "set-cookie": `${CONTROL_COOKIE}=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0` } });
}

export const PASSKEY_ROUTES: readonly ControlRoute[] = [
  { method: "GET", path: "/control/sign-in", kind: "look", door: true, you: async (c) => signInPage(c.url.searchParams.get("to"), (await keysOf(c.sql, c.user!.id)).length > 0) },
  { method: "POST", path: "/api/control/sign-in/ask", kind: "note", door: true, you: (c) => ask(c, c.body.for === "setup" ? "setup" : "sign-in") },
  { method: "POST", path: "/api/control/sign-in", kind: "note", door: true, you: signIn },
  { method: "POST", path: "/api/control/sign-in/setup", kind: "note", door: true, you: setUp },
  { method: "POST", path: "/api/control/sign-out", kind: "note", you: signOut },
  { method: "GET", path: "/control/client.js", kind: "look", you: clientFile },
  { method: "GET", path: "/control/devices", kind: "look", you: devices },
  {
    method: "POST",
    path: "/api/control/ask",
    kind: "note",
    you: async (c) =>
      c.body.for === "add"
        ? ask(c, "add", await sessionOf(c.request))
        : typeof c.body.path === "string" && c.body.path.startsWith("/api/control/") && typeof c.body.hash === "string" && /^[0-9a-f]{64}$/.test(c.body.hash)
          ? ask(c, "change", await whatOf(c.request, c.body.path, c.body.hash))
          : refuse(400, "Bad request"),
  },
  { method: "POST", path: "/api/control/devices/add", kind: "change", you: addDevice },
  { method: "POST", path: "/api/control/devices/remove", kind: "change", you: removeDevice },
];
