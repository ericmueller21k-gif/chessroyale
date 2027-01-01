import { ensureSchema, sha256, signInWithIdentity } from "../src/accounts.ts";
import { forgetAccessKeys } from "../src/access.ts";
import { CONTROL_COOKIE, PASSKEY_HEADER } from "../src/control-passkeys.ts";
import type { ControlEnv, ControlRoute } from "../src/control-call.ts";
import { handleControl, type ControlOpts } from "../src/control.ts";
import { toB64url, type PasskeyAsk } from "../src/passkey.ts";
import { memoryDb } from "./memory-db.ts";

/**
 * The Control Room for tests (control.test.ts, and any file whose rows it runs): Access's signed tokens from a team of the test's own, a
 * passkey in software, and an admin set up and signed in. `you`, `claude` and `helper` ask as each of them would.
 */

export const HOST = "control.hunchess.com";
export const ORIGIN = `https://${HOST}`;
export const TEAM = "team.cloudflareaccess.com";
export const AUD = "control-aud-0123";
export const ADMIN_EMAIL = "boss@example.com";
export const CODE = "a-set-up-code-of-some-length";
export const NOW = Date.UTC(2027, 0, 1, 12);

const enc = (s: string) => new TextEncoder().encode(s);
const json64 = (o: unknown) => toB64url(enc(JSON.stringify(o)));

/** A team's signing key, its published half as `fetcher` answers it, and Access's token for a person or a program. */
export async function accessTeam() {
  forgetAccessKeys();
  const pair = (await crypto.subtle.generateKey({ name: "RSASSA-PKCS1-v1_5", modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: "SHA-256" }, true, ["sign", "verify"])) as CryptoKeyPair;
  const jwk = { ...(await crypto.subtle.exportKey("jwk", pair.publicKey)), kid: "k1" };
  const sign = async (claims: Record<string, unknown>) => {
    const data = `${json64({ alg: "RS256", kid: "k1" })}.${json64(claims)}`;
    return `${data}.${toB64url(new Uint8Array(await crypto.subtle.sign("RSASSA-PKCS1-v1_5", pair.privateKey, enc(data))))}`;
  };
  const base = (now: number) => ({ type: "app", aud: [AUD], iss: `https://${TEAM}`, iat: now / 1000, nbf: now / 1000, exp: now / 1000 + 43_200 });
  const fetcher = (async (url: unknown) => (String(url) === `https://${TEAM}/cdn-cgi/access/certs` ? new Response(JSON.stringify({ keys: [jwk] })) : new Response("{}"))) as typeof fetch;
  return {
    sign,
    fetcher,
    person: (email: string, now = NOW, more: object = {}) => sign({ ...base(now), email, sub: "user-1", ...more }),
    program: (client: string, now = NOW, more: object = {}) => sign({ ...base(now), common_name: client, sub: "", ...more }),
  };
}

/** An ES256 signature in DER, as an authenticator sends it. */
function der(raw: Uint8Array): Uint8Array {
  const int = (b: Uint8Array) => {
    let i = 0;
    while (i < b.length - 1 && b[i] === 0) i++;
    const n = [...b.subarray(i)];
    if (n[0]! & 0x80) n.unshift(0);
    return [0x02, n.length, ...n];
  };
  const body = [...int(raw.subarray(0, 32)), ...int(raw.subarray(32))];
  return new Uint8Array([0x30, body.length, ...body]);
}

/** What a test may make an answer get wrong. */
export interface Wrong {
  origin?: string;
  host?: string;
  challenge?: string;
  type?: string;
  flags?: number;
  counter?: number;
  crossOrigin?: boolean;
}

/** A device: makes its passkey, and says yes with it. */
export class SoftPasskey {
  counter = 0;
  readonly id = toB64url(crypto.getRandomValues(new Uint8Array(16)));
  private constructor(
    readonly alg: -7 | -257,
    private readonly pair: CryptoKeyPair,
  ) {}
  static async new(alg: -7 | -257 = -7): Promise<SoftPasskey> {
    const how = alg === -7 ? { name: "ECDSA", namedCurve: "P-256" } : { name: "RSASSA-PKCS1-v1_5", modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: "SHA-256" };
    return new SoftPasskey(alg, (await crypto.subtle.generateKey(how, true, ["sign", "verify"])) as CryptoKeyPair);
  }
  private async parts(type: string, ask: PasskeyAsk, wrong: Wrong, flags: number) {
    const client = enc(JSON.stringify({ type: wrong.type ?? type, challenge: wrong.challenge ?? ask.challenge, origin: wrong.origin ?? ask.origin, crossOrigin: wrong.crossOrigin ?? false }));
    const head = new Uint8Array(37);
    head.set(new Uint8Array(await crypto.subtle.digest("SHA-256", enc(wrong.host ?? ask.host))));
    head[32] = wrong.flags ?? flags;
    new DataView(head.buffer).setUint32(33, wrong.counter ?? this.counter);
    return { client, head };
  }
  async make(ask: PasskeyAsk, wrong: Wrong = {}) {
    const { client, head } = await this.parts("webauthn.create", ask, wrong, 0x45);
    const id = Uint8Array.from(atob(this.id.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));
    const data = new Uint8Array([...head, ...new Uint8Array(16), 0, id.length, ...id]);
    const spki = new Uint8Array((await crypto.subtle.exportKey("spki", this.pair.publicKey)) as ArrayBuffer);
    return { id: this.id, clientDataJSON: toB64url(client), authenticatorData: toB64url(data), publicKey: toB64url(spki), alg: this.alg };
  }
  async yes(ask: PasskeyAsk, wrong: Wrong = {}) {
    const { client, head } = await this.parts("webauthn.get", ask, wrong, 0x05);
    const over = new Uint8Array([...head, ...new Uint8Array(await crypto.subtle.digest("SHA-256", client))]);
    const raw = new Uint8Array(await crypto.subtle.sign(this.alg === -7 ? { name: "ECDSA", hash: "SHA-256" } : "RSASSA-PKCS1-v1_5", this.pair.privateKey, over));
    return { id: this.id, clientDataJSON: toB64url(client), authenticatorData: toB64url(head), signature: toB64url(this.alg === -7 ? der(raw) : raw) };
  }
}

export interface Answer {
  status: number;
  body: Record<string, any>;
  text: string;
  headers: Headers;
  res: Response;
}
type Send = { access?: string | null; cookie?: string | null; headers?: Record<string, string | null>; body?: unknown; now?: number; env?: Partial<ControlEnv>; origin?: string };

/** The room, with its one admin set up on `phone` and signed in. `routes`: the rows asked (CONTROL_ROUTES without). */
export async function controlKit(routes?: readonly ControlRoute[]) {
  const team = await accessTeam();
  const { db, sql, d1 } = memoryDb();
  await ensureSchema(sql, d1);
  const boss = await signInWithIdentity(sql, null, "email", ADMIN_EMAIL, {}, NOW - 86_400_000);
  const env: ControlEnv = {
    DB: d1,
    ADMIN_EMAILS: `${ADMIN_EMAIL}, other@example.com`,
    ACCESS_TEAM_DOMAIN: TEAM,
    CONTROL_HOST: HOST,
    CONTROL_ACCESS_AUD: AUD,
    CONTROL_CLAUDE_CLIENT_ID: "claude.access",
    CONTROL_HELPER_CLIENT_ID: "helper.access",
    CONTROL_SETUP_CODE: CODE,
  } as ControlEnv;
  const jwt = { you: await team.person(ADMIN_EMAIL), claude: await team.program("claude.access"), helper: await team.program("helper.access") };
  const opts: ControlOpts = { fetcher: team.fetcher, ...(routes ? { routes } : {}) };
  const jar = { session: null as string | null };

  /** One request as a browser on the Control Room's page sends it, or changed by `o` (a header of null isn't sent). */
  const ask = async (method: string, path: string, o: Send = {}): Promise<Answer> => {
    const access = o.access === undefined ? jwt.you : o.access;
    const cookie = o.cookie === undefined ? jar.session && `${CONTROL_COOKIE}=${jar.session}` : o.cookie;
    const headers = new Headers();
    const all: Record<string, string | null> = { "cf-access-jwt-assertion": access, cookie: cookie || null, origin: method === "GET" ? null : ORIGIN, "sec-fetch-site": "same-origin", "content-type": method === "GET" ? null : "application/json", ...o.headers };
    for (const [k, v] of Object.entries(all)) if (v !== null) headers.set(k, v);
    const body = method === "GET" ? undefined : typeof o.body === "string" ? o.body : JSON.stringify(o.body ?? {});
    const res = (await handleControl(new Request((o.origin ?? ORIGIN) + path, { method, headers, body }), { ...env, ...o.env }, { ...opts, now: o.now ?? NOW }))!;
    const text = await res.clone().text();
    let read = {};
    try {
      read = JSON.parse(text) as object;
    } catch {
      // (A page.)
    }
    return { status: res.status, body: read, text, headers: res.headers, res };
  };
  const asking = (a: Answer): PasskeyAsk => ({ challenge: a.body.challenge as string, host: a.body.host as string, origin: ORIGIN });
  const header = (signed: unknown) => toB64url(enc(JSON.stringify(signed)));
  /** The header that says yes to this very request. */
  const yesTo = async (key: SoftPasskey, path: string, raw: string, o: Send = {}, wrong: Wrong = {}) =>
    header(await key.yes(asking(await ask("POST", "/api/control/ask", { now: o.now, body: { path, hash: await sha256(raw) } })), wrong));
  /** A change, approved with `key` as the page does it. */
  const change = async (key: SoftPasskey, path: string, body: unknown = {}, o: Send = {}) => {
    const raw = JSON.stringify(body);
    return ask("POST", path, { ...o, body: raw, headers: { [PASSKEY_HEADER]: await yesTo(key, path, raw, o), ...o.headers } });
  };
  const sessionOf = (a: Answer) => /^__Host-hc_control=([^;]+)/.exec(a.headers.get("set-cookie") ?? "")?.[1] ?? null;
  const signIn = async (key: SoftPasskey, o: Send = {}, wrong: Wrong = {}) => {
    const a = await ask("POST", "/api/control/sign-in", { ...o, body: { passkey: await key.yes(asking(await ask("POST", "/api/control/sign-in/ask", o)), wrong) } });
    if (sessionOf(a)) jar.session = sessionOf(a);
    return a;
  };
  const setUp = async (key: SoftPasskey, code = CODE, o: Send = {}, wrong: Wrong = {}) => {
    const q = asking(await ask("POST", "/api/control/sign-in/ask", { ...o, body: { for: "setup" } }));
    const a = await ask("POST", "/api/control/sign-in/setup", { ...o, body: { code, name: "Phone", device: await key.make(q, wrong) } });
    if (sessionOf(a)) jar.session = sessionOf(a);
    return a;
  };
  /** The set-up rows aren't in a test's own `routes`: the admin is set up through the real ones first. */
  const phone = await SoftPasskey.new();
  const own = opts.routes;
  delete opts.routes;
  const first = await setUp(phone);
  if (first.status !== 200) throw new Error(`the kit's admin didn't get in: ${first.text}`);
  if (own) {
    const { CONTROL_ROUTES } = await import("../src/control-routes.ts");
    opts.routes = [...own, ...CONTROL_ROUTES];
  }
  return {
    db, sql, d1, env, team, jwt, jar, boss, phone, ask, asking, header, yesTo, signIn, setUp,
    /** Every change the database has seen (a refusal leaves it as it was). */
    writes: async () => (await sql.first<{ n: number }>("SELECT total_changes() AS n"))!.n,
    you: { get: (path: string, o?: Send) => ask("GET", path, o), note: (path: string, body?: unknown, o?: Send) => ask("POST", path, { ...o, body }), change: (path: string, body?: unknown, o?: Send) => change(phone, path, body, o), changeWith: change },
    /** A program sends no cookie, no Origin and no passkey. */
    claude: (method: string, path: string, body?: unknown, o: Send = {}) => ask(method, path, { ...o, body, access: jwt.claude, cookie: null, headers: { origin: null, "sec-fetch-site": null, ...o.headers } }),
    helper: (method: string, path: string, body?: unknown, o: Send = {}) => ask(method, path, { ...o, body, access: jwt.helper, cookie: null, headers: { origin: null, "sec-fetch-site": null, ...o.headers } }),
  };
}
