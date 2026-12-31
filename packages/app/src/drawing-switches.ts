import { PREVIEW_TOWN } from "@chessroyale/core";

/**
 * The drawing switches in the address (`?sky=`, `?snow=`, `?town=`, `?fps`, `?report`, `?engine=old`, …: docs/areas/ops.md, "Test switches"):
 * they change only how things are drawn, and count where the test switches do (`ANYONES` everywhere). Most are read as the page opens, before the account is known,
 * so a device keeps whether they counted the last time its account loaded (account.ts), or as the admin's tools were last turned on or off
 * (admin-tools.ts). An admin's first page on a new device ignores them; a test server's and the preview's count them.
 */
const KEY = "hunchess.test.drawing";

/** Anyone's until the public opening (Eric, Oct 30: no admin needed, the site is behind Cloudflare Access): the frame-rate pill, and a busier square to measure it in. */
const ANYONES = ["fps", "crowd"];

/** A switch in the address as the page opened (null: none, or no address to read), for one still followed once the address has changed. */
export function askedAtOpen(name: string): string | null {
  try {
    return new URLSearchParams(globalThis.location?.search ?? "").get(name);
  } catch {
    return null;
  }
}

/** Whether this page is the preview (settings.ts `PREVIEW_TOWN`): its host starts with the preview's worker name and ends in workers.dev. */
export function previewHost(host: string): boolean {
  return host.startsWith(PREVIEW_TOWN.host) && host.endsWith(PREVIEW_TOWN.suffix);
}

/** Kept once the account and the server's settings are known: whether the test switches count here (test-switches.ts `testSwitchesFor`). */
export function keepDrawing(on: boolean): void {
  try {
    if (localStorage.getItem(KEY) !== (on ? "1" : "0")) localStorage.setItem(KEY, on ? "1" : "0");
  } catch {
    // (No storage: they don't count.)
  }
}

function drawingAllowed(): boolean {
  let kept: string | null = null;
  try {
    kept = localStorage.getItem(KEY);
  } catch {
    // (No storage: as a first page.)
  }
  if (kept !== null) return kept === "1";
  const host = location.hostname ?? "";
  return import.meta.env.DEV || host === "localhost" || host === "127.0.0.1" || previewHost(host);
}

/** The address's query where the drawing switches count, else only what's anyone's in it. Read every drawing switch through this. */
export function drawingSearch(): string {
  if (typeof location === "undefined") return "";
  const search = location.search ?? "";
  if (drawingAllowed()) return search;
  const open = [...new URLSearchParams(search)].filter(([k]) => ANYONES.includes(k));
  return open.length ? `?${new URLSearchParams(open)}` : "";
}
