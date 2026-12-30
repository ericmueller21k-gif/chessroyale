/**
 * The security headers (Dec 17, docs/decisions/2026-12-17-security-headers.md; docs/areas/ops.md, "Security headers"): one place for every
 * response the site sends.
 *
 * - The app's pages and files never reach the Worker (wrangler.jsonc runs it first only for /api/*, /admin/* and the soundtrack's /tracks/*):
 *   Cloudflare serves them from the build, with the rules of `dist/_headers`. The build writes that file from `headersFile`
 *   (packages/app/vite.config.ts), with the hashes of the page's own inline scripts, so the policy always matches the page it was built with.
 * - Everything the Worker answers goes through `secured` (index.ts): the API's answers, the admin pages, redirects, errors.
 * - The one app page the Worker does hand on (a path under /admin/ that isn't an admin page) goes through `appFile`, which sets the app's
 *   headers itself: it never counts on Cloudflare having applied `dist/_headers` to a file the Worker fetched.
 *
 * No Node and no Workers-only names here: the app's build loads this file too.
 */
import { SECURITY_HEADERS } from "../../core/src/settings.ts";

/** What every response carries, the app's and the Worker's alike. */
export const BASE_HEADERS: Readonly<Record<string, string>> = {
  // (No `preload`: that list is one-way and Eric's to choose.)
  "strict-transport-security": `max-age=${SECURITY_HEADERS.hstsMaxAgeSeconds}; includeSubDomains`,
  "x-content-type-options": "nosniff",
  "referrer-policy": "strict-origin-when-cross-origin",
  // What the game never uses, off for the page and anything it frames. (Payment too, but on the app's own pages: `appHeaders`. Clipboard
  // and share stay: the invite buttons use them.)
  "permissions-policy": "camera=(), microphone=(), geolocation=(), payment=(), usb=(), serial=(), hid=(), midi=(), display-capture=()",
};
/** Apple Pay's and Google Pay's buttons in Stripe's form need it, for the page and Stripe's frames in it (docs.stripe.com/google-pay). */
const PAYMENT = 'payment=(self "https://js.stripe.com" "https://checkout.stripe.com")';

/** Turnstile's check over the emailed code (components/TurnstileCheck.tsx): its script, and the frame it draws the check in. */
const TURNSTILE = "https://challenges.cloudflare.com";

/**
 * Stripe's form in the checkout's window (Dec 30; the app's stripe-form.ts loads its script only once a checkout opens): the hosts
 * docs.stripe.com/security/guide lists for Stripe.js and Checkout, but Google Maps', which only a form asking for an address uses.
 */
const STRIPE = {
  script: ["https://js.stripe.com", "https://*.js.stripe.com", "https://checkout.stripe.com"],
  connect: ["https://api.stripe.com", "https://checkout.stripe.com"],
  frame: ["https://js.stripe.com", "https://*.js.stripe.com", "https://hooks.stripe.com", "https://checkout.stripe.com"],
  img: ["https://*.stripe.com"],
};

/**
 * The app's Content-Security-Policy, with the sha256 hashes (base64) of the page's inline scripts (`inlineScripts` of the built page).
 * - Scripts: our own files and the page's inline scripts by their hashes; WebAssembly (Stockfish, Maia) without eval; Turnstile's.
 * - Styles: our own and inline. The app puts style elements on the page (the board colors, prefs.ts; the flags font) and markup with style
 *   attributes, and Playwright's own style tags in the e2e. A style can't run code; where it could send something out (url()) the
 *   image, font and connect lists below still decide.
 * - Connections: our own (fetch and the sockets), with the production socket hosts named, as Safari hasn't always counted a wss: socket
 *   to its own host as 'self' (SECURITY_HEADERS.socketHosts).
 * - Framing: the page frames only itself (the admins' /sizes page, the fitted window), Turnstile and Stripe's form, and only this site
 *   may frame it.
 * - Stripe's form: its hosts above, for its script, its frames, its calls and its pictures.
 */
export function appCsp(scriptHashes: readonly string[]): string {
  const hashes = scriptHashes.map((h) => `'sha256-${h}'`);
  const sockets = SECURITY_HEADERS.socketHosts.map((h) => `wss://${h}`);
  return [
    "default-src 'self'",
    ["script-src 'self'", "'wasm-unsafe-eval'", ...hashes, TURNSTILE, ...STRIPE.script].join(" "),
    "style-src 'self' 'unsafe-inline'",
    ["img-src 'self' data: blob:", ...STRIPE.img].join(" "),
    "font-src 'self' data:",
    "media-src 'self' data: blob:",
    ["connect-src 'self'", ...sockets, TURNSTILE, ...STRIPE.connect].join(" "),
    "worker-src 'self'",
    ["frame-src 'self'", TURNSTILE, ...STRIPE.frame].join(" "),
    "manifest-src 'self'",
    "object-src 'none'",
    "base-uri 'none'",
    "form-action 'self'",
    "frame-ancestors 'self'",
  ].join("; ");
}

/** The Worker's own answers (JSON, redirects, files to download): nothing in them may load or run anything, nor be framed. */
export const API_CSP = "default-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'";

/** The app's headers: the base, its policy and its framing (the same site only, for /sizes). */
export const appHeaders = (scriptHashes: readonly string[]): Record<string, string> => ({
  ...BASE_HEADERS,
  "permissions-policy": BASE_HEADERS["permissions-policy"]!.replace("payment=()", PAYMENT),
  "content-security-policy": appCsp(scriptHashes),
  "x-frame-options": "SAMEORIGIN",
});

/**
 * `dist/_headers`, Cloudflare's rules for the app's static files (every path: pages, scripts, the workers' scripts, which a worker's
 * policy comes from, and the service worker's).
 */
export function headersFile(scriptHashes: readonly string[]): string {
  const lines = Object.entries(appHeaders(scriptHashes)).map(([name, value]) => `  ${name}: ${value}`);
  return ["# Written by the build (packages/app/vite.config.ts) from packages/server/src/security-headers.ts: edit that, not this.", "/*", ...lines, ""].join("\n");
}

/**
 * The text of every inline script in a page (a `<script>` with no `src`), as the browser hashes it: everything between the tags.
 * (The page is our own build's: no `<script>` inside a comment or a string.)
 */
export function inlineScripts(html: string): string[] {
  const out: string[] = [];
  for (const m of html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script\s*>/gi)) {
    if (!/(?:^|\s)src\s*=/i.test(m[1]!)) out.push(m[2]!);
  }
  return out;
}

/**
 * The sha256 (base64) of each inline script of a page, as a policy names them. One function for the build's `_headers` and the Worker's
 * `appFile`, so the two can't hash differently. (Web Crypto: the build's Node and the Worker both have it.)
 */
export async function scriptHashes(html: string): Promise<string[]> {
  const out: string[] = [];
  for (const script of inlineScripts(html)) {
    const digest = new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(script)));
    out.push(btoa(String.fromCharCode(...digest)));
  }
  return out;
}

/** Where the Worker gets the app's files: the ASSETS binding (its `fetch` alone, so this file needs no Workers-only name). */
export interface AppFiles {
  fetch(request: Request): Promise<Response>;
}

/**
 * A file of the app's that the Worker hands on (index.ts: a path under /admin/ that isn't an admin page, which Cloudflare answers with
 * the app's page). It always leaves under the app's headers, whatever it arrived with: a page with the policy of its own inline
 * scripts, hashed here exactly as the build hashes them. So an app page never depends on Cloudflare having applied `dist/_headers` to a
 * file the Worker fetched, and `secured` below never puts the API's policy on one: under `default-src 'none'` the page would be blank
 * (Dec 17, the outside review).
 *
 * The file is asked for without the browser's conditions (If-None-Match, If-Modified-Since), so the answer is the page itself and never
 * a bodiless 304: there'd be nothing to hash, and a browser replaces the headers of the page it kept with a 304's.
 */
export async function appFile(assets: AppFiles, request: Request): Promise<Response> {
  const headers = new Headers(request.headers);
  headers.delete("if-none-match");
  headers.delete("if-modified-since");
  const res = await assets.fetch(new Request(request, { headers }));
  const page = (res.headers.get("content-type") ?? "").includes("text/html");
  // (A page with no body, a HEAD's answer: nothing to hash and nothing to show.)
  const html = page ? (await res.text()) || null : null;
  const out = new Response(page ? html : res.body, res);
  // (The page's length is the new body's to state.)
  if (page) out.headers.delete("content-length");
  for (const [name, value] of Object.entries(appHeaders(html === null ? [] : await scriptHashes(html)))) out.headers.set(name, value);
  return out;
}

/**
 * A response of the Worker's with the headers on (index.ts, every answer but a socket's). A policy or framing rule the response already
 * has is kept: the admin pages' (admin.ts: their nonce), and the app's own on a file the Worker hands on (`appFile` above). The rest
 * are set, never added twice. Always a new Response: a redirect's and a fetched one's headers can't be changed.
 */
export function secured(res: Response): Response {
  const out = new Response(res.body, res);
  for (const [name, value] of Object.entries(BASE_HEADERS)) out.headers.set(name, value);
  if (!out.headers.has("content-security-policy")) out.headers.set("content-security-policy", API_CSP);
  if (!out.headers.has("x-frame-options")) out.headers.set("x-frame-options", "DENY");
  return out;
}
