// Probe: a WebSocket upgrade from another site's page is taken as the player's own. The one Origin check (index.ts crossOrigin) passes
// every GET, and an upgrade is a GET; a POST with the same Origin is refused. Local `npx wrangler dev` only:
//   node probes/ws-origin.mjs http://localhost:8799 "<hc_session cookie of a signed-in local account>"
import { createRequire } from "node:module";
const require = createRequire(process.cwd() + "/");
const WebSocket = require("ws");
const [base, cookie] = process.argv.slice(2);
const evil = "https://evil.example";
const made = await fetch(base + "/api/lobby?mode=crowd", { method: "POST", headers: { cookie } });
const { code } = await made.json();
const post = await fetch(base + "/api/lobby?mode=crowd", { method: "POST", headers: { cookie, origin: evil } });
console.log(`POST /api/lobby with Origin ${evil}: ${post.status} ${await post.text()}`);
const s = new WebSocket(`${base.replace(/^http/, "ws")}/api/lobby/${code}/ws`, { headers: { cookie, origin: evil } });
s.on("unexpected-response", (_q, r) => { console.log("upgrade refused:", r.statusCode); process.exit(0); });
await new Promise((r) => s.once("open", r));
console.log(`WebSocket /api/lobby/${code}/ws with Origin ${evil}: upgraded (101)`);
s.on("message", (m) => {
  const msg = JSON.parse(String(m));
  if (msg.t === "welcome") console.log(`  hello answered: seated as ${msg.playerId} on the cookie's account`);
  if (msg.t === "error") console.log("  hello refused:", msg.message);
});
s.send(JSON.stringify({ t: "hello", name: "x", device: "computer" }));
await new Promise((r) => setTimeout(r, 1500));
process.exit(0);
