import { t } from "./i18n/index.ts";
import { OPS, TOWN_BAKED_FALLBACK, TOWN_GL_FALLBACK, TOWN_LOAD_LATE, type TownBakedFallback, type TownGlFallback, type TownLoadLate } from "@chessroyale/core";
import { account } from "./account.ts";
import { fromServer } from "./i18n/server-line.ts";

/**
 * Error capture and the feedback sheet (docs/areas/ops.md, "Errors and player reports"). Errors on this device (the
 * page's, its workers', and render errors through the app's error boundary) go to POST /api/problems: each kind once
 * per page load, at most OPS.client.maxErrorsPerPage, a few seconds at a time (sendBeacon when the page is hidden).
 * Each carries the build's version, where the app was (screen and moment, mode, boss, lobby code), the last few app
 * events, device facts and the account id if signed in. Never chat, emails or anything typed (a report's note is
 * the one thing a player types, on purpose). A bug report sends the same diagnostics; feedback and ideas, the note
 * alone.
 */

/** The build's version: its commit's first 12 characters (vite.config.ts), "dev" without one. */
declare const __APP_VERSION__: string | undefined;
export const APP_VERSION = typeof __APP_VERSION__ === "string" ? __APP_VERSION__ : "dev";

/** Where the app is: the screen (a boss battle's moment too), the mode, the boss and the lobby code. */
export interface Where {
  screen: string;
  mode: string | null;
  boss: string | null;
  code: string | null;
}

let where: Where = { screen: "start", mode: null, boss: null, code: null };
const trail: string[] = [];
const started = Date.now();

/** A breadcrumb: an app event (a screen or a moment, a move sent), kept with the last few. Never anything typed. */
export function crumb(event: string) {
  trail.push(`${((Date.now() - started) / 1000).toFixed(1)}s ${event}`.slice(0, 60));
  if (trail.length > OPS.client.breadcrumbs) trail.shift();
}

/** The breadcrumbs kept now, oldest first (`?debug` puts this on `window` for the e2e's failure reports). */
export const breadcrumbs = (): string[] => [...trail];

/** Where the app is now (App calls it after each render); a new screen is a breadcrumb. */
export function noteWhere(w: Where) {
  if (w.screen !== where.screen) crumb(w.screen);
  where = w;
}

interface Captured {
  kind: string;
  message: string;
  stack: string;
  where: Where;
  trail: string[];
}

const seen = new Set<string>();
const queue: Captured[] = [];
/** The last few errors, for a player's report. */
const recent: { kind: string; message: string }[] = [];
/** Errors already captured (the error boundary's, thrown on afterwards), so the page's listener skips them. */
const captured = new WeakSet<object>();
let timer: ReturnType<typeof setTimeout> | null = null;

/** A stack, short and without this site's address: its first 12 lines, 1000 characters in all (what the server keeps). */
const trimStack = (stack: string) =>
  stack
    .split("\n")
    .slice(0, 12)
    .map((l) => l.trim().replaceAll(location.origin, "").slice(0, 160))
    .join("\n")
    .slice(0, 1000);

/**
 * An error to report (`kind`: error, rejection, render, worker:<name>). Each kind of error once per page load, up to
 * the cap; sent with the others within OPS.client.batchMs. `at`: where it came from when there's no stack (a worker's).
 */
export function captureError(kind: string, error: unknown, at = "") {
  const e = error instanceof Error ? error : null;
  if (e) {
    if (captured.has(e)) return;
    captured.add(e);
  }
  const message = (e ? `${e.name}: ${e.message}` : typeof error === "string" ? error : `Not an Error: ${Object.prototype.toString.call(error)}`).slice(0, 300);
  const stack = trimStack(e?.stack ?? at);
  // (A browser extension's error isn't ours.)
  if (/(chrome|moz|safari|safari-web)-extension:/.test(stack)) return;
  const key = `${kind}|${message}|${stack.split("\n").find((l) => l.startsWith("at ") || l.includes("@")) ?? ""}`;
  if (seen.has(key) || seen.size >= OPS.client.maxErrorsPerPage) return;
  seen.add(key);
  recent.push({ kind, message });
  if (recent.length > 3) recent.shift();
  queue.push({ kind, message, stack, where, trail: [...trail] });
  timer ??= setTimeout(() => send(false), OPS.client.batchMs);
}

let fellBack = false;
/**
 * The town asked for WebGL and drew with Canvas 2D instead (Town.tsx): reported once a page, whatever the reason and however
 * often the town opens, as its own kind with the reason as its message (TOWN_GL_FALLBACK), in the same request an error
 * goes in. Nothing shows: it isn't an error to the player.
 */
export function reportTownFallback(why: TownGlFallback) {
  if (fellBack) return;
  fellBack = true;
  captureError(TOWN_GL_FALLBACK.kind, why);
}

let unloaded = false;
/**
 * The town's pictures didn't load (Town.tsx `loadTown`, town/baked.ts; Nov 28): reported once a page with the first reason
 * (TOWN_BAKED_FALLBACK), as the WebGL fallback is. The loading card says so, with Retry.
 */
export function reportBakedFallback(why: TownBakedFallback) {
  if (unloaded) return;
  unloaded = true;
  captureError(TOWN_BAKED_FALLBACK.kind, why);
}

const late = new Set<TownLoadLate>();
/**
 * The town showed before the labels' fonts, the pawns' crate items or the rides were in: nothing of them had arrived for the stall
 * limit (Town.tsx `loadTown`; Nov 28). Reported once a page for each (TOWN_LOAD_LATE). Nothing shows: they appear when they land.
 */
export function reportTownLate(what: TownLoadLate) {
  if (late.has(what)) return;
  late.add(what);
  captureError(TOWN_LOAD_LATE.kind, what);
}

/**
 * A picture the town's picture service couldn't make (town/picture-service.ts: its maker threw; Nov 28, the review of phase 2):
 * reported as `town-picture:<what>` (a tag, a bubble, a look…: its key's first word, never a name or a line), each kind of error
 * once a page as any other. Nothing shows: the picture is left out (on the loading screen, one the first frame needs fails the
 * load: Town.tsx).
 */
export function reportTownPicture(key: string, error: unknown) {
  captureError(`town-picture:${key.split("|", 1)[0]}`, error);
}

/** A worker's error event (Stockfish's, Maia's, the sound worker's): reported as `worker:<name>`. */
export function captureWorkerError(name: string, e: ErrorEvent) {
  captureError(`worker:${name}`, e.error instanceof Error ? e.error : e.message || "Worker error", e.filename ? `${e.filename}:${e.lineno}:${e.colno}` : "");
}

/** What every request says about this device: the build, the device, and the account if signed in. */
function diag() {
  const user = account().profile?.user;
  return {
    version: APP_VERSION,
    device: {
      ua: navigator.userAgent,
      viewport: `${innerWidth}x${innerHeight}@${Math.round(devicePixelRatio * 100) / 100}`,
      memory: (navigator as { deviceMemory?: number }).deviceMemory ?? null,
    },
    account: user?.signedIn ? user.id : null,
  };
}

/** Sends what's waiting (the page being hidden: by sendBeacon, which survives it), a few errors per request. */
function send(hiding: boolean) {
  if (timer) clearTimeout(timer);
  timer = null;
  while (queue.length) {
    const body = JSON.stringify({ kind: "errors", errors: queue.splice(0, OPS.endpoint.maxErrorsPerPost), ...diag() });
    if (hiding && beacon(body)) continue;
    void fetch("/api/problems", { method: "POST", headers: { "content-type": "application/json" }, body, keepalive: true }).catch(() => undefined);
  }
}

/**
 * sendBeacon with the body as JSON (the endpoint takes nothing else); false where the browser won't (an older one
 * refuses a JSON blob): then a fetch with keepalive, which outlives the page too.
 */
function beacon(body: string): boolean {
  try {
    return navigator.sendBeacon?.("/api/problems", new Blob([body], { type: "application/json" })) ?? false;
  } catch {
    return false;
  }
}

/** What a policy refused: "inline", "eval" and the like as they come; an address as its origin and path (this site's: its path alone). */
function refusedWhat(blocked: string): string {
  try {
    const u = new URL(blocked);
    return (u.origin === location.origin ? u.pathname : `${u.origin}${u.pathname}`).slice(0, 160);
  } catch {
    return blocked.slice(0, 40) || "(nothing named)";
  }
}

let crashed: ((error: unknown) => void) | null = null;
/** The error boundary's way to its page ("Something went wrong", Reload), for what fails outside a drawing. */
export function onCrash(show: (error: unknown) => void) {
  crashed = show;
}
/** The game can't go on here: the error boundary's page. */
export function crash(error: unknown) {
  if (crashed) crashed(error);
  else captureError("error", error);
}

/** Starts listening: the page's errors, unhandled rejections and refusals by the site's policy; what's waiting goes as the page is hidden. */
export function watchErrors() {
  addEventListener("error", (e) => {
    // (A cross-origin script's error says nothing more than this.)
    if (!e.error && e.message === "Script error.") return;
    // (The browser's notice that boxes watched for their size settle over two frames, the boss picker's say: nothing failed. Dec 24.)
    if (!e.error && e.message === "ResizeObserver loop completed with undelivered notifications.") return;
    captureError("error", e.error ?? e.message, e.filename ? `${e.filename}:${e.lineno}:${e.colno}` : "");
  });
  addEventListener("unhandledrejection", (e) => captureError("rejection", e.reason));
  // Something the site's Content-Security-Policy refused (Dec 17; server/src/security-headers.ts): reported as `csp`, which rule refused
  // what, so a source the policy misses on some browser shows in /admin/ops. An address goes as its origin and path, never its query.
  addEventListener("securitypolicyviolation", (e) => {
    if (e.disposition === "enforce") captureError("csp", `${e.effectiveDirective} refused ${refusedWhat(e.blockedURI)}`, e.sourceFile ? `${e.sourceFile}:${e.lineNumber}:${e.columnNumber}` : "");
  });
  addEventListener("pagehide", () => send(true));
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden") send(true);
  });
}

/** The feedback sheet's kinds: a bug (sent with this device's diagnostics), feedback and an idea (the note alone). */
export type ReportKind = "bug" | "feedback" | "idea";

/** A player's report from the feedback sheet; the answer is its short id. */
export async function reportProblem(kind: ReportKind, note: string): Promise<{ id: string } | { error: string }> {
  const text = note.trim().slice(0, 500);
  const body = JSON.stringify(kind === "bug" ? { kind, note: text, where, trail, recent, ...diag() } : { kind, note: text });
  try {
    const res = await fetch("/api/problems", { method: "POST", headers: { "content-type": "application/json" }, body });
    const b = (await res.json().catch(() => ({}))) as { id?: string; message?: string };
    return b.id ? { id: b.id } : { error: fromServer(b.message) ?? t("notices.notSent") };
  } catch {
    return { error: t("notices.notSentOffline") };
  }
}
