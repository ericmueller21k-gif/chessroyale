/**
 * Cloudflare Access, for the health view's scripts (`npm run ops:report`; the Control Room reads people too, `accessCaller`, below): a request that came through Access carries
 * Access's own signed token (`Cf-Access-Jwt-Assertion`). It's checked here against the team's public keys (RS256), its
 * audience (the Access application's AUD tag), issuer, expiry and not-before, and it must be a service token's (a
 * person's login doesn't open the view, whoever the application lets in), so the view stays closed even where Access
 * isn't in front of the site. The team domain and the AUD tag are public (`ACCESS_TEAM_DOMAIN`, `ACCESS_AUD` in
 * wrangler.jsonc); no secret is involved. See docs/areas/ops.md, "Health".
 */

export interface AccessEnv {
  /** The Zero Trust team's domain, e.g. "example.cloudflareaccess.com". */
  ACCESS_TEAM_DOMAIN?: string;
  /** The Access application's audience (AUD) tag for the path the scripts read. */
  ACCESS_AUD?: string;
  /**
   * The one service token's client ID the view takes (its token's `common_name`): the ops scripts' (wrangler.jsonc `vars`, since
   * Nov 25: a client ID is an identifier, not a secret). Unset, any service token the application admits would, the residents' too.
   */
  OPS_ACCESS_CLIENT_ID?: string;
}

const b64urlBytes = (s: string) => Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/").padEnd(Math.ceil(s.length / 4) * 4, "=")), (c) => c.charCodeAt(0));
const b64urlJson = (s: string): Record<string, unknown> | null => {
  try {
    return JSON.parse(new TextDecoder().decode(b64urlBytes(s))) as Record<string, unknown>;
  } catch {
    return null;
  }
};

/**
 * The team's signing keys by id, kept an hour. Asked for again (an hour on, or for a key id it doesn't know) at most
 * once a minute, whatever the cache holds: made-up tokens can't make the Worker ask Access's endpoint over and over,
 * even while that endpoint fails. One ask at a time: requests arriving while it's on its way wait for it (a real token
 * arriving with a made-up one, on a cold instance, isn't turned away because the made-up one asked first).
 */
let keys: { team: string; at: number; byKid: Map<string, CryptoKey> } | null = null;
let askedAt = -Infinity;
let asking: Promise<void> | null = null;

async function fetchKeys(team: string, now: number, fetcher: typeof fetch): Promise<void> {
  try {
    const res = await fetcher(`https://${team}/cdn-cgi/access/certs`);
    if (!res.ok) return;
    const body = (await res.json()) as { keys?: (JsonWebKey & { kid?: string })[] };
    const byKid = new Map<string, CryptoKey>();
    for (const jwk of body.keys ?? []) {
      if (!jwk.kid || jwk.kty !== "RSA") continue;
      byKid.set(jwk.kid, await crypto.subtle.importKey("jwk", jwk, { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" }, false, ["verify"]));
    }
    keys = { team, at: now, byKid };
  } catch {
    // The keys it has, if any, still do.
  }
}

/** How long a request waits for an ask already on its way (one whose request was cut short may never finish). */
const ASK_WAIT_MS = 10_000;

async function signingKey(team: string, kid: string, now: number, fetcher: typeof fetch): Promise<CryptoKey | null> {
  const held = () => (keys?.team === team ? (keys.byKid.get(kid) ?? null) : null);
  if (held() && now - keys!.at < 3_600_000) return held();
  if (!asking || now - askedAt >= ASK_WAIT_MS) {
    asking = null;
    // (Within the minute, a key it already has, even past the hour, still does: Access changes its keys every few weeks.)
    if (now - askedAt < 60_000) return held();
    askedAt = now;
    const ask: Promise<void> = fetchKeys(team, now, fetcher).finally(() => {
      if (asking === ask) asking = null;
    });
    asking = ask;
  }
  let timer: ReturnType<typeof setTimeout> | undefined;
  await Promise.race([asking, new Promise((r) => (timer = setTimeout(r, ASK_WAIT_MS)))]);
  clearTimeout(timer);
  return held();
}

/** Forgets the cached keys (tests). */
export const forgetAccessKeys = () => {
  keys = null;
  askedAt = -Infinity;
  asking = null;
};

/**
 * What Access's token on the request says, once it's proven: signed by the team (RS256), for the application `aud`, from the team, unexpired
 * and already valid (`nbf`, with 30 s for clocks). null for anything else, a missing setting included. `wanted`: asked of the claims before
 * the signature is checked, so a token nobody would take never makes the Worker ask for the team's keys.
 */
async function accessClaims(request: Request, team: string | undefined, audience: string | undefined, now: number, fetcher: typeof fetch, wanted: (claims: Record<string, unknown>) => boolean): Promise<Record<string, unknown> | null> {
  const jwt = request.headers.get("cf-access-jwt-assertion");
  if (!team || !audience || !jwt) return null;
  const parts = jwt.split(".");
  if (parts.length !== 3) return null;
  const [head, body, sig] = parts as [string, string, string];
  if (!head || !body || !sig) return null;
  const header = b64urlJson(head);
  const claims = b64urlJson(body);
  if (header?.alg !== "RS256" || typeof header.kid !== "string" || !claims) return null;
  const aud = Array.isArray(claims.aud) ? claims.aud : [claims.aud];
  if (!aud.includes(audience) || claims.iss !== `https://${team}` || typeof claims.exp !== "number" || claims.exp * 1000 <= now) return null;
  if (claims.nbf !== undefined && (typeof claims.nbf !== "number" || claims.nbf * 1000 > now + 30_000)) return null;
  if (!wanted(claims)) return null;
  const key = await signingKey(team, header.kid, now, fetcher);
  if (!key) return null;
  try {
    return (await crypto.subtle.verify("RSASSA-PKCS1-v1_5", key, b64urlBytes(sig), new TextEncoder().encode(`${head}.${body}`))) ? claims : null;
  } catch {
    return null;
  }
}

/** A service token's client ID, from its claims (a person's login carries an email instead). */
const clientOf = (claims: Record<string, unknown>) => (typeof claims.common_name === "string" && claims.common_name !== "" ? claims.common_name : null);

/**
 * Whether the request came through Access for this application with a service token (`accessClaims`), whose `common_name` is a service
 * token's client ID, and the pinned one if `OPS_ACCESS_CLIENT_ID` is set.
 */
export async function viaAccess(request: Request, env: AccessEnv, now = Date.now(), fetcher: typeof fetch = fetch): Promise<boolean> {
  const wanted = (claims: Record<string, unknown>) => {
    const client = clientOf(claims);
    return client !== null && (!env.OPS_ACCESS_CLIENT_ID || client === env.OPS_ACCESS_CLIENT_ID);
  };
  return (await accessClaims(request, env.ACCESS_TEAM_DOMAIN, env.ACCESS_AUD, now, fetcher, wanted)) !== null;
}

/**
 * Who came through the Access application `audience` (the Control Room's, control.ts): a person, by the email Access signed them in with
 * (lower case), or a program, by its service token's client ID. null for anyone else, and for a token that says both or neither.
 */
export async function accessCaller(request: Request, team: string | undefined, audience: string | undefined, now: number, fetcher: typeof fetch = fetch): Promise<{ email: string } | { client: string } | null> {
  const read = (claims: Record<string, unknown>) => {
    const client = clientOf(claims);
    const email = typeof claims.email === "string" && claims.email.includes("@") ? claims.email.trim().toLowerCase() : null;
    if (claims.type !== "app" || (client === null) === (email === null)) return null;
    return client !== null ? { client } : { email: email! };
  };
  const claims = await accessClaims(request, team, audience, now, fetcher, (c) => read(c) !== null);
  return claims && read(claims);
}
