/**
 * The Control Room's guard (Eric, Dec 31: "it would have to be very well protected"; docs/areas/control-room.md). Every page and action under
 * /control and /api/control is a row in CONTROL_ROUTES (control-routes.ts), and only `handleControl` runs a row, so none can be reached
 * around the locks. In order, and shut when any is missing or any setting is empty:
 *   1. the Control Room's own address (CONTROL_HOST), which the game never answers on: the game's code can't reach it;
 *   2. Cloudflare Access's signed token for its application: a person whose email is an admin's, or one of the two programs' keys;
 *   3. for the person: a HunChess admin session of the last ADMIN.sessionHours, of that same email, made here by a passkey (control-passkeys.ts);
 *   4. for each change by the person: a passkey's yes to that exact request, once, within CONTROL.askSeconds.
 * What a program may do is what a row has a function for: `claude` (the director's key) and `helper` (a request's helper) have their own,
 * and a row without one refuses it. Someone who isn't let in is told "Not found", never which lock it was.
 */
import { CONTROL } from "@chessroyale/core";
import { accessCaller, type AccessEnv } from "./access.ts";
import { d1Sql, ensureSchema, type Sql, type User } from "./accounts.ts";
import { adminByToken, isAdmin, noEmails, type AdminEnv } from "./admin.ts";
import { postLine, type AlertEnv } from "./alerts.ts";
import { SESSION_COOKIE } from "./api.ts";
import { readCapped } from "./body.ts";
import { adminAccount, approved, controlToken } from "./control-passkeys.ts";
import { CONTROL_ROUTES } from "./control-routes.ts";

export interface ControlEnv extends AdminEnv, AlertEnv, Pick<AccessEnv, "ACCESS_TEAM_DOMAIN"> {
  /** The Control Room's own address, e.g. "control.example.com" (wrangler.jsonc). Empty: there is no Control Room. */
  CONTROL_HOST?: string;
  /** Its Access application's audience (AUD) tag. Empty: nobody gets in. */
  CONTROL_ACCESS_AUD?: string;
  /** The service tokens' client IDs: the director's, and the requests' helper's. Empty: that key doesn't exist. */
  CONTROL_CLAUDE_CLIENT_ID?: string;
  CONTROL_HELPER_CLIENT_ID?: string;
  /** A Worker secret, there only while Eric sets up his first device or starts over (control-passkeys.ts). */
  CONTROL_SETUP_CODE?: string;
  /** "1": the whole Control Room is shut. */
  PAUSE_CONTROL?: string;
  /** The app's built files: the Control Room's own are under CONTROL_FILES. */
  ASSETS?: Pick<Fetcher, "fetch">;
}

export type ControlWho = "you" | "claude" | "helper";

/** What a row's function gets. */
export interface ControlCall {
  who: ControlWho;
  /** For a log's "by": "admin:<email>", "claude" or "helper". */
  by: string;
  /** Eric's account; null for a program. */
  user: User | null;
  sql: Sql;
  env: ControlEnv;
  now: number;
  url: URL;
  /** The address's `:name` parts. */
  params: Record<string, string>;
  /** The JSON sent (an object); {} for a look. */
  body: Record<string, unknown>;
  request: Request;
  /** A quiet line to Discord: what kind of thing happened, never a player's name. */
  tell(line: string): void;
}
/** What a row's function answers: a page or a file (`Response`), `refuse(...)`, or an object, sent as JSON. */
export type ControlDo = (c: ControlCall) => Promise<Response | Refused | object> | Response | Refused | object;

export interface ControlRoute {
  method: "GET" | "POST";
  /** Under /control (pages) or /api/control/; ":name" is 1 to 64 letters, digits, - or _. */
  path: string;
  /**
   * look: reads only (every GET, and only those). note: writes something that touches no account (a request, an answer). change: anything
   * else, and Eric is asked for his passkey.
   */
  kind: "look" | "note" | "change";
  /** What Eric's tap does. */
  you?: ControlDo;
  /** What the director's key does instead: a small thing done, a big one only prepared (it waits for Eric's tap). None: refused. */
  claude?: ControlDo;
  /** What a request's helper does: read a request, report on it. None: refused. */
  helper?: ControlDo;
  /** The body's most bytes, when more than CONTROL.bodyMax. */
  bodyMax?: number;
  /** Before the session: only the sign-in's own rows (control.test.ts lists them). */
  door?: true;
}

export class Refused {
  constructor(
    readonly status: number,
    readonly message: string,
    readonly more: Record<string, unknown> = {},
  ) {}
}
/** A refusal in plain words (`status` 400, 404, 409 or 429). */
export const refuse = (status: number, message: string, more?: Record<string, unknown>) => new Refused(status, message, more);

export const PASSKEY_HEADER = "x-control-passkey";
const HEADERS = { "content-type": "application/json", "cache-control": "no-store", "cross-origin-resource-policy": "same-origin" };
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: HEADERS });
const notFound = () => json({ message: "Not found" }, 404);
const setting = (v: unknown) => (typeof v === "string" ? v.trim() : "");

/** Whether a request came to the Control Room's own address (never, while there's none). */
export function onControlHost(env: ControlEnv, url: URL): boolean {
  const host = setting(env.CONTROL_HOST).toLowerCase();
  return host !== "" && url.hostname === host;
}
export const isControlPath = (path: string) => path === "/control" || path.startsWith("/control/") || path.startsWith("/api/control/");

/** Any emails taken out of what a program is told, whatever a row's function put in. */
const withoutEmails = (v: unknown): unknown =>
  typeof v === "string" ? noEmails(v) : Array.isArray(v) ? v.map(withoutEmails) : v && typeof v === "object" ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, withoutEmails(x)])) : v;

type Caller = { who: "you"; email: string } | { who: "claude" | "helper" };

/** Locks 1 and 2: who's at the door of the Control Room's own address, by Access's token. */
async function atTheDoor(request: Request, env: ControlEnv, url: URL, now: number, fetcher: typeof fetch): Promise<Caller | null> {
  if (setting(env.PAUSE_CONTROL) === "1" || !onControlHost(env, url)) return null;
  const caller = await accessCaller(request, setting(env.ACCESS_TEAM_DOMAIN), setting(env.CONTROL_ACCESS_AUD), now, fetcher);
  if (!caller) return null;
  if ("email" in caller) return isAdmin(env, { email: caller.email }) ? { who: "you", email: caller.email } : null;
  const [claude, helper] = [setting(env.CONTROL_CLAUDE_CLIENT_ID), setting(env.CONTROL_HELPER_CLIENT_ID)];
  // (One token set as both would be a helper with the director's reach: neither, then.)
  if (claude === helper) return null;
  return caller.client === claude ? { who: "claude" } : caller.client === helper ? { who: "helper" } : null;
}

/** Lock 3: that person's admin session, or what to say without one (a page: the sign-in; anything else: 401). */
async function inside(request: Request, env: ControlEnv, sql: Sql, url: URL, email: string, now: number): Promise<{ user: User } | Response> {
  const session = await adminByToken(sql, env, controlToken(request), now);
  if (session && "user" in session && session.user.email?.toLowerCase() === email) return session;
  if (request.method === "GET" && !url.pathname.startsWith("/api/")) return new Response(null, { status: 303, headers: { location: `/control/sign-in?${new URLSearchParams({ to: url.pathname })}`, "cache-control": "no-store" } });
  return json({ message: "Sign in to the Control Room again.", signIn: true }, 401);
}

/** A browser's request that changes something must say it's from this very page; one that says it's from another is refused whatever it asks. */
function fromElsewhere(request: Request, url: URL, who: ControlWho): boolean {
  const origin = request.headers.get("origin");
  if (origin !== null && origin !== url.origin) return true;
  if (who === "you" && request.method !== "GET" && origin === null) return true;
  const site = request.headers.get("sec-fetch-site");
  return site !== null && site !== "same-origin" && (request.method !== "GET" || url.pathname.startsWith("/api/"));
}

export interface ControlOpts {
  now?: number;
  fetcher?: typeof fetch;
  waitUntil?: (p: Promise<unknown>) => void;
  /** The rows (tests): CONTROL_ROUTES. */
  routes?: readonly ControlRoute[];
}

/**
 * Today's admin pages (/admin/…) on the Control Room's address: the same three locks first. A request: go on to the page with it (the same
 * one, its only cookie the session just checked, under the name those pages read); else the answer. (Their buttons don't ask for a passkey
 * yet: docs/areas/control-room.md.)
 */
export async function controlFront(request: Request, env: ControlEnv, opts: ControlOpts = {}): Promise<Request | Response> {
  const [url, now] = [new URL(request.url), opts.now ?? Date.now()];
  const caller = env.DB ? await atTheDoor(request, env, url, now, opts.fetcher ?? fetch) : null;
  if (caller?.who !== "you" || fromElsewhere(request, url, "you")) return notFound();
  const sql = d1Sql(env.DB!);
  await ensureSchema(sql, env.DB!);
  const session = await inside(request, env, sql, url, caller.email, now);
  if (session instanceof Response) return session;
  const headers = new Headers(request.headers);
  headers.set("cookie", `${SESSION_COOKIE}=${controlToken(request)}`);
  return new Request(request, { headers });
}

/** The front end's own built files (the app's build puts them here): behind the same locks, and never on the game's address. */
export const CONTROL_FILES = "/control/app/";

/** A built file as it's answered here (a name there isn't gives the app's page, whose type gives it away: not found). */
function controlFile(file: Response): Response {
  if (!file.ok || /^text\/html/.test(file.headers.get("content-type") ?? "text/html")) return notFound();
  const out = new Response(file.body, file);
  out.headers.set("cache-control", "private, no-cache");
  out.headers.set("cross-origin-resource-policy", "same-origin");
  return out;
}

/** The row for an address, with its `:name` parts. */
export function controlRoute(routes: readonly ControlRoute[], method: string, path: string): { route: ControlRoute; params: Record<string, string> } | null {
  const parts = path.split("/");
  for (const route of routes) {
    const want = route.path.split("/");
    if (route.method !== method || want.length !== parts.length) continue;
    const params: Record<string, string> = {};
    if (want.every((w, i) => (w.startsWith(":") ? /^[A-Za-z0-9_-]{1,64}$/.test(parts[i]!) && ((params[w.slice(1)] = parts[i]!), true) : w === parts[i]))) return { route, params };
  }
  return null;
}

/** /control, /control/… and /api/control/…: the locks, then the row's function for whoever it is. null for any other address. */
export async function handleControl(request: Request, env: ControlEnv, opts: ControlOpts = {}): Promise<Response | null> {
  const url = new URL(request.url);
  if (!isControlPath(url.pathname)) return null;
  const now = opts.now ?? Date.now();
  const caller = env.DB ? await atTheDoor(request, env, url, now, opts.fetcher ?? fetch) : null;
  if (!caller || fromElsewhere(request, url, caller.who)) return notFound();
  if (url.pathname.startsWith(CONTROL_FILES)) {
    if (caller.who !== "you" || request.method !== "GET" || !env.ASSETS) return notFound();
    const sql = d1Sql(env.DB!);
    await ensureSchema(sql, env.DB!);
    const session = await inside(request, env, sql, url, caller.email, now);
    return session instanceof Response ? notFound() : controlFile(await env.ASSETS.fetch(new Request(url.origin + url.pathname)));
  }
  const found = controlRoute(opts.routes ?? CONTROL_ROUTES, request.method, url.pathname);
  const run = found?.route[caller.who];
  if (!found || !run) return caller.who === "you" || !found ? notFound() : json({ message: "This key can't do that." }, 403);
  const { route, params } = found;

  const sql = d1Sql(env.DB!);
  await ensureSchema(sql, env.DB!);
  let user: User | null = null;
  if (caller.who === "you") {
    if (route.door) {
      user = await adminAccount(sql, caller.email);
      if (!user) return json({ message: "Make a HunChess account with this email first." }, 409);
    } else {
      const session = await inside(request, env, sql, url, caller.email, now);
      if (session instanceof Response) return session;
      user = session.user;
    }
  }

  let raw = "";
  let body: Record<string, unknown> = {};
  if (route.method === "POST") {
    if (!/^application\/json\b/i.test(request.headers.get("content-type") ?? "")) return json({ message: "Send JSON." }, 415);
    const read = await readCapped(request, route.bodyMax ?? CONTROL.bodyMax);
    if (read === null) return json({ message: "That's too large." }, 413);
    raw = read;
    try {
      body = JSON.parse(raw) as Record<string, unknown>;
    } catch {
      body = null as never;
    }
    if (!body || typeof body !== "object" || Array.isArray(body)) return json({ message: "Send JSON." }, 400);
  }
  // Lock 4 (the sign-in's own rows check their passkey themselves: it's what they're for).
  if (caller.who === "you" && route.kind !== "look" && route.kind !== "note" && !(await approved(sql, user!, request.headers.get(PASSKEY_HEADER), url, raw, now)))
    return json({ message: "Approve this with your passkey.", passkey: true }, 403);

  const waitUntil = opts.waitUntil ?? ((p) => void p);
  const answer = await run({
    who: caller.who,
    by: caller.who === "you" ? `admin:${caller.email}` : caller.who,
    user,
    sql,
    env,
    now,
    url,
    params,
    body,
    request,
    tell: (line) => waitUntil(postLine(env, line).catch((e: unknown) => console.error(`the Control Room's line didn't reach Discord (${String(e)})`))),
  });
  const program = caller.who !== "you";
  if (answer instanceof Refused) return json(program ? withoutEmails({ ...answer.more, message: answer.message }) : { ...answer.more, message: answer.message }, answer.status);
  if (!(answer instanceof Response)) return json(program ? withoutEmails(answer) : answer);
  // (A program gets JSON, cleaned above, or a request's picture; a page or a file's text would go out unread.)
  if (program && !/^image\//.test(answer.headers.get("content-type") ?? "")) throw new Error(`${route.method} ${route.path} gives a program something that isn't JSON or a picture`);
  return answer;
}
