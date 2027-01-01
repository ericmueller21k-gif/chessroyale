/**
 * The Control Room's pages (docs/areas/control-room.md): the guard's own, the sign-in and the devices, and the front end's built page on its
 * way out. Only the page's own styles and scripts run, it talks only to its own address, nothing may frame it, and it's never kept.
 */
import { SECURITY_HEADERS } from "@chessroyale/core";
import { randomToken } from "./accounts.ts";
import { ADMIN_TABS, esc } from "./admin.ts";
import { CONTROL_CLIENT } from "./control-client.ts";

const csp = (run: string, style: string, frame = "") =>
  `default-src 'none'; script-src ${run}; style-src ${style}; img-src 'self' data: blob:; font-src 'self'; connect-src 'self';${frame} form-action 'self'; frame-ancestors 'none'; base-uri 'none'`;
const headers = (policy: string) => ({
  "content-type": "text/html; charset=utf-8",
  "cache-control": "no-store",
  "x-frame-options": "DENY",
  "cross-origin-opener-policy": "same-origin",
  "cross-origin-resource-policy": "same-origin",
  "content-security-policy": policy,
});

/** The guard's script, for the front end's page (`clientFile`). */
const CLIENT = "/control/client.js";
export const clientFile = () => new Response(CONTROL_CLIENT, { headers: { "content-type": "text/javascript; charset=utf-8", "cache-control": "private, no-cache", "cross-origin-resource-policy": "same-origin" } });
/** The front end's built page (control.ts `frontEnd`): only its own files' scripts and styles, and the game's address in a frame (Change a page). */
export function builtPage(html: string, origin: string): Response {
  const own = `${origin}/control/assets/`;
  const policy = csp(`${own} ${origin}${CLIENT}`, own, ` frame-src https://${SECURITY_HEADERS.socketHosts[0]};`);
  return new Response(html.replace("<head>", `<head><script src="${CLIENT}"></script>`), { headers: headers(policy) });
}

const STYLE = `
:root{color-scheme:light dark;--bg:#fafaf7;--fg:#1d1d1b;--muted:#6b6b66;--line:#ddd9cf;--card:#fff;--gold:#b8860b;--bad:#b3261e}
@media (prefers-color-scheme:dark){:root{--bg:#141412;--fg:#ecebe6;--muted:#a3a29b;--line:#34332e;--card:#1d1d1a;--gold:#e0b44c;--bad:#f2867d}}
body{margin:0;background:var(--bg);color:var(--fg);font:17px/1.45 system-ui,sans-serif}main{max-width:560px;margin:0 auto;padding:24px 16px}
h1{font-size:26px;margin:0 0 12px}h2{font-size:19px;margin:28px 0 8px}a{color:var(--gold)}.muted{color:var(--muted);font-size:15px}
.card{background:var(--card);border:1px solid var(--line);border-radius:12px;padding:14px;margin:10px 0;display:flex;gap:12px;align-items:center;justify-content:space-between}
button{font:inherit;min-height:48px;padding:10px 18px;border-radius:10px;border:1px solid var(--line);background:var(--card);color:var(--fg);cursor:pointer}button+button{margin-top:12px}button:disabled{opacity:.45;cursor:default}
button.main{width:100%;background:var(--gold);border-color:var(--gold);color:#141412;font-weight:700}button.bad{border-color:var(--bad);color:var(--bad)}
label{display:block;margin:12px 0}input{font:inherit;box-sizing:border-box;width:100%;min-height:48px;margin-top:4px;padding:10px;border:1px solid var(--line);border-radius:10px;background:var(--bg);color:var(--fg)}
#said{min-height:26px;margin:14px 0}`;

/** One of the guard's own pages. `script` runs after `control` (control-client.ts). */
function controlPage(title: string, body: string, script = ""): Response {
  const nonce = randomToken(16);
  return new Response(
    `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover"><meta name="robots" content="noindex">
<title>${esc(title)} · Control Room</title><style nonce="${nonce}">${STYLE}</style></head><body><main>${body}</main><script nonce="${nonce}">${CONTROL_CLIENT}${script}</script></body></html>`,
    { headers: headers(csp(`'nonce-${nonce}'`, `'nonce-${nonce}'`)) },
  );
}

/** The home while the front end isn't built: what's here today. */
export const plainHome = () =>
  controlPage(
    "Home",
    `<h1>Control Room</h1>${[["Devices", "/control/devices"], ...Object.values(ADMIN_TABS), ["Ops", "/admin/ops"]].map(([name, href]) => `<p class="card"><a href="${href}">${name}</a></p>`).join("")}`,
  );

/** Where the sign-in goes back to: one of this address's own pages, else its home. */
export const backTo = (to: string | null): string => (to && /^\/(control|admin)(\/[A-Za-z0-9_-]+)*$/.test(to) && !to.startsWith("/control/sign-in") ? to : "/control");

/** Runs a button's work: the button waits, and what it says (or what went wrong) goes under the buttons. */
const PRESS = `
var said = document.getElementById("said");
function press(id, run) {
  var b = document.getElementById(id);
  if (b) b.addEventListener("click", async function () {
    b.disabled = true; said.textContent = "";
    try { await run(b); } catch (e) { said.textContent = e.message; }
    b.disabled = false;
  });
}`;

export const signInPage = (to: string | null, known: boolean) =>
  controlPage(
    "Sign in",
    `<h1>Control Room</h1>
<p>${known ? "Sign in with Face ID, Windows Hello or your phone." : "No device is set up yet. Set this one up below."}</p>
<button class="main" id="in"${known ? "" : " disabled"}>Sign in</button>
<p id="said" role="status"></p>
<h2>Set up with a code</h2>
<p class="muted">For your first device, or when you've lost every device. The code is the one you put in Cloudflare as CONTROL_SETUP_CODE. It works once, and it removes every device set up before.</p>
<label>Code<input id="code" type="password" autocomplete="off"></label>
<label>This device's name<input id="name" maxlength="40" placeholder="My iPhone"></label>
<button id="setup">Set up this device</button>`,
    `${PRESS}
var to = ${JSON.stringify(backTo(to))};
press("in", async function () { await control.signIn(); location.replace(to); });
press("setup", async function () { await control.setUp(document.getElementById("code").value, document.getElementById("name").value); location.replace(to); });`,
  );

const timeOf = (t: number) => `${new Intl.DateTimeFormat("en-US", { dateStyle: "medium", timeStyle: "short", timeZone: "UTC" }).format(t)} UTC`;
const dayOf = (t: number) => new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric" }).format(t);

export const devicesPage = (devices: { id: string; name: string; addedAt: number; usedAt: number | null }[], lately: { at: number; what: string }[]) =>
  controlPage(
    "Devices",
    `<h1>Your devices</h1>
<p>These can sign in to the Control Room and approve changes. Keep at least two, so losing one doesn't lock you out.</p>
${devices.map((d) => `<div class="card"><div><b>${esc(d.name)}</b><br><span class="muted">Added ${dayOf(d.addedAt)}${d.usedAt ? `. Last used ${dayOf(d.usedAt)}` : ""}</span></div><button class="bad" data-remove="${esc(d.id)}"${devices.length > 1 ? "" : " disabled"}>Remove</button></div>`).join("")}
<p class="muted">Removing a device also signs your account out everywhere else.</p>
<p id="said" role="status"></p>
<h2>Add this device</h2>
<label>Its name<input id="name" maxlength="40" placeholder="My computer"></label>
<button id="make">1. Set up this device</button>
<button id="add" disabled>2. Approve it with a device you already use</button>
<h2>Lately</h2>
${lately.map((l) => `<p>${esc(l.what)}<br><span class="muted">${timeOf(l.at)}</span></p>`).join("")}
<h2>Sign out</h2>
<button id="out">Sign out of this browser</button>
<p><a href="/control">Back to the Control Room</a></p>`,
    `${PRESS}
press("out", async function () { await control.send("/api/control/sign-out"); location.replace("/control/sign-in"); });
var made = null, add = document.getElementById("add");
press("make", async function () { made = await control.makeDevice(); add.disabled = false; said.textContent = "Now approve it with a device you already use."; });
press("add", async function () {
  if (!made) throw new Error("Press button 1 first.");
  try { await control.change("/api/control/devices/add", { name: document.getElementById("name").value, device: made }); }
  catch (e) { if (!e.canceled) made = null; throw e; }
  location.reload();
});
document.querySelectorAll("[data-remove]").forEach(function (b) {
  b.id = "r" + b.getAttribute("data-remove");
  press(b.id, async function () {
    if (!confirm("Remove this device? It can't sign in anymore.")) return;
    await control.change("/api/control/devices/remove", { id: b.getAttribute("data-remove") });
    location.reload();
  });
});`,
  );
