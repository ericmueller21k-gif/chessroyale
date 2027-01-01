/**
 * The Control Room's devices (docs/areas/control-room.md, "Signing in"): an admin signs in with a passkey (Face ID, Windows Hello), and says
 * yes to each change with one. A passkey made on the Control Room's address works on no other, the game's included.
 * - **A question** (`ask`) is random, kept by its hash, for one account and one thing (`what`: for a change, its address and the hash of what's
 *   sent), for CONTROL.askSeconds; `take` ends it as it's read, so it's answered once.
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

/** A new question for this account's passkey, and the devices that may answer it. */
async function ask(c: ControlCall, kind: AskKind, what = ""): Promise<object> {
  const challenge = toB64url(crypto.getRandomValues(new Uint8Array(32)));
  await c.sql.batch([
    stmt("DELETE FROM control_asks WHERE expires_at < ?", c.now),
    stmt("INSERT INTO control_asks (hash, user_id, kind, what, expires_at) VALUES (?, ?, ?, ?, ?)", await sha256(challenge), c.user!.id, kind, what, c.now + CONTROL.askSeconds * 1000),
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

/** Whether one of the account's devices said yes to this very question; its counter and time are kept. */
async function said(sql: Sql, userId: string, kind: AskKind, what: string, signed: PasskeySigned | null, url: URL, now: number): Promise<boolean> {
  const asked = await take(sql, userId, kind, what, signed, url, now);
  if (!asked) return false;
  const key = (await keysOf(sql, userId)).find((k) => k.id === signed!.id);
  const counter = key ? await checkSigned(signed!, { alg: key.alg, publicKey: key.public_key, counter: key.counter }, asked) : null;
  if (counter === null) return false;
  await sql.run("UPDATE control_keys SET counter = ?, used_at = ? WHERE id = ?", counter, now, key!.id);
  return true;
}

const whatOf = (path: string, bodyHash: string) => `POST ${path} ${bodyHash}`;

/** Lock 4 (control.ts): the passkey's yes in the request's header is for this address and exactly what was sent. */
export async function approved(sql: Sql, user: User, header: string | null, url: URL, raw: string, now: number): Promise<boolean> {
  let signed: PasskeySigned | null = null;
  try {
    signed = JSON.parse(atob((header ?? "").replace(/-/g, "+").replace(/_/g, "/"))) as PasskeySigned;
  } catch {
    // (None, or not one.)
  }
  return !!signed && said(sql, user.id, "change", whatOf(url.pathname + url.search, await sha256(raw)), signed, url, now);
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

const NOT_KNOWN = "That passkey didn't work. Try again.";
const deviceName = (v: unknown) => (typeof v === "string" ? v.replace(/[\p{C}<>]/gu, "").trim().slice(0, 40) : "") || "A device";

/** The new device in a request, checked, as the statement that keeps it. */
async function newDevice(c: ControlCall, kind: "setup" | "add", by: string) {
  const made = c.body.device as PasskeyMade | undefined;
  const asked = await take(c.sql, c.user!.id, kind, "", made, c.url, c.now);
  const key: PasskeyKey | null = asked && made ? await checkMade(made, asked) : null;
  return key && stmt("INSERT INTO control_keys (id, user_id, name, alg, public_key, counter, added_at, added_by) VALUES (?, ?, ?, ?, ?, ?, ?, ?)", made!.id, c.user!.id, deviceName(c.body.name), key.alg, key.publicKey, key.counter, c.now, by);
}

async function setUp(c: ControlCall): Promise<Response | Refused> {
  const code = typeof c.env.CONTROL_SETUP_CODE === "string" ? c.env.CONTROL_SETUP_CODE.trim() : "";
  if (code.length < CONTROL.setupCodeMin) return refuse(409, `Set CONTROL_SETUP_CODE in Cloudflare first: ${CONTROL.setupCodeMin} characters or more.`);
  const hash = await sha256(`control-setup:${code}`);
  if (typeof c.body.code !== "string" || (await sha256(`control-setup:${c.body.code.trim()}`)) !== hash) {
    c.tell("**Control Room:** someone past the first lock typed a wrong set-up code.");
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
    if (/UNIQUE constraint failed/.test(String(e))) return refuse(409, used);
    throw e;
  }
  c.tell("**Control Room:** a set-up code was used. A new device is in, and any earlier ones are out. If that wasn't you, sign in to Cloudflare now.");
  return signedIn(c);
}

async function addDevice(c: ControlCall): Promise<object> {
  if ((await keysOf(c.sql, c.user!.id)).length >= CONTROL.keysMax) return refuse(409, "That's as many devices as there can be. Remove one first.");
  const device = await newDevice(c, "add", "device");
  if (!device) return refuse(400, NOT_KNOWN);
  await c.sql.batch([device]);
  c.tell("**Control Room:** a new device was added.");
  return { ok: true };
}

async function removeDevice(c: ControlCall): Promise<object> {
  const [me, id] = [c.user!.id, String(c.body.id ?? "")];
  // (Never the last one, whatever arrives at the same moment: that would leave only the set-up code.)
  const gone = await c.sql.first(
    "UPDATE control_keys SET removed_at = ?1, removed_by = 'device' WHERE id = ?2 AND user_id = ?3 AND removed_at IS NULL AND (SELECT COUNT(*) FROM control_keys WHERE user_id = ?3 AND removed_at IS NULL) > 1 RETURNING id",
    c.now,
    id,
    me,
  );
  if (!gone) return refuse(409, (await keysOf(c.sql, me)).some((k) => k.id === id) ? "This is your only device. Add another one first." : "That device isn't here any more.");
  await c.sql.run("DELETE FROM sessions WHERE user_id = ? AND token_hash <> ?", me, await sha256(controlToken(c.request) ?? ""));
  c.tell("**Control Room:** a device was removed.");
  return { ok: true };
}

export const PASSKEY_ROUTES: readonly ControlRoute[] = [
  { method: "GET", path: "/control/sign-in", kind: "look", door: true, you: async (c) => signInPage(c.url.searchParams.get("to"), (await keysOf(c.sql, c.user!.id)).length > 0) },
  { method: "POST", path: "/api/control/sign-in/ask", kind: "note", door: true, you: (c) => ask(c, c.body.for === "setup" ? "setup" : "sign-in") },
  { method: "POST", path: "/api/control/sign-in", kind: "note", door: true, you: async (c) => ((await said(c.sql, c.user!.id, "sign-in", "", c.body.passkey as PasskeySigned, c.url, c.now)) ? signedIn(c) : refuse(400, NOT_KNOWN)) },
  { method: "POST", path: "/api/control/sign-in/setup", kind: "note", door: true, you: setUp },
  { method: "GET", path: "/control/client.js", kind: "look", you: clientFile },
  { method: "GET", path: "/control/devices", kind: "look", you: async (c) => devicesPage((await keysOf(c.sql, c.user!.id)).map((k) => ({ id: k.id, name: k.name, addedAt: k.added_at, usedAt: k.used_at }))) },
  {
    method: "POST",
    path: "/api/control/ask",
    kind: "note",
    you: (c) =>
      c.body.for === "add"
        ? ask(c, "add")
        : typeof c.body.path === "string" && c.body.path.startsWith("/api/control/") && typeof c.body.hash === "string" && /^[0-9a-f]{64}$/.test(c.body.hash)
          ? ask(c, "change", whatOf(c.body.path, c.body.hash))
          : refuse(400, "Bad request"),
  },
  { method: "POST", path: "/api/control/devices/add", kind: "change", you: addDevice },
  { method: "POST", path: "/api/control/devices/remove", kind: "change", you: removeDevice },
];
