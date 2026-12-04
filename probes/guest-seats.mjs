// Probe: with sign-in set up, a guest's one public 50 v 50 a day is counted per guest account and per device cookie, and both are free:
// a script with no cookies takes as many seats in PLAY's queue as it asks for. Local `npx wrangler dev` only (RESEND_API_KEY set to a
// dummy, so sign-in counts as set up):
//   node probes/guest-seats.mjs http://localhost:8799 [guests=40]
import { createRequire } from "node:module";
const require = createRequire(process.cwd() + "/");
const WebSocket = require("ws");
const [base, nArg] = process.argv.slice(2);
const N = Number(nArg ?? 40);
const cfg = await (await fetch(base + "/api/auth/config")).json();
console.log("onlineNeedsSignIn:", cfg.onlineNeedsSignIn);
const seat = async () => {
  const me = await fetch(base + "/api/me"); // no cookie: a new guest, a new session
  const cookie = /hc_session=[^;]+/.exec(me.headers.get("set-cookie"))[0]; // (the device cookie it also sets is simply not sent back)
  const play = await fetch(base + "/api/play?mode=crowd", { method: "POST", headers: { cookie } });
  const { code, message } = await play.json();
  if (!code) return { refused: `${play.status} ${message}` };
  return new Promise((res) => {
    const s = new WebSocket(`${base.replace(/^http/, "ws")}/api/lobby/${code}/ws`, { headers: { cookie } });
    s.on("open", () => s.send(JSON.stringify({ t: "hello", name: "guest", device: "computer", seeded: true, steps: true })));
    s.on("message", (m) => {
      const msg = JSON.parse(String(m));
      if (msg.t === "welcome") res({ code, playerId: msg.playerId });
      if (msg.t === "error") res({ refused: msg.message });
    });
    s.on("error", () => res({ refused: "socket error" }));
  });
};
const seats = await Promise.all(Array.from({ length: N }, seat));
const by = {};
for (const s of seats) by[s.code ?? `refused: ${s.refused}`] = (by[s.code ?? `refused: ${s.refused}`] ?? 0) + 1;
console.log(`${N} fresh guests from one machine asked PLAY for a 50 v 50; seats taken, by lobby:`, by);
process.exit(0);
