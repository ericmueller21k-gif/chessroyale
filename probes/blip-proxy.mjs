// A TCP proxy in front of the local server, to stage a bad connection without touching the app or the server.
//   node blip-proxy.mjs [listen=8792] [upstream=8791] [control=8793]
// Control: GET http://localhost:8793/<mode>
//   pass      everything flows.
//   blackhole a half-open connection (a phone between Wi-Fi and cell, a tunnel): open sockets stay open and every byte both ways is
//             dropped; new connections are accepted and never answered. Leaving this mode resets the dead sockets, as a network does.
//   refuse    offline: open sockets are reset, new ones refused at once.
//   cut       resets every open socket once, then passes (a blip).
import net from "node:net";
import http from "node:http";
const [listen = 8792, upstream = 8791, control = 8793] = process.argv.slice(2).map(Number);
let mode = "pass";
const pairs = new Set();
const kill = (p) => { p.client.destroy(); p.server?.destroy(); pairs.delete(p); };
net.createServer((client) => {
  if (mode === "refuse") return client.destroy();
  const p = { client, server: null, dead: mode === "blackhole" };
  pairs.add(p);
  client.on("error", () => kill(p)); client.on("close", () => kill(p));
  if (p.dead) return void client.on("data", () => {});
  const server = (p.server = net.connect(upstream, "127.0.0.1"));
  server.on("error", () => kill(p)); server.on("close", () => kill(p));
  client.on("data", (d) => { if (mode === "blackhole") p.dead = true; if (!p.dead) server.write(d); });
  server.on("data", (d) => { if (mode === "blackhole") p.dead = true; if (!p.dead) client.write(d); });
}).listen(listen, "127.0.0.1");
http.createServer((req, res) => {
  const next = req.url.slice(1);
  if (!["pass", "blackhole", "refuse", "cut"].includes(next)) return void res.writeHead(400).end("pass | blackhole | refuse | cut\n");
  if (next === "blackhole") for (const p of pairs) p.dead = true;
  if (next === "refuse" || next === "cut" || (mode === "blackhole" && next !== "blackhole")) for (const p of [...pairs]) if (next !== "pass" || p.dead) kill(p);
  mode = next === "cut" ? "pass" : next;
  res.end(`${mode} (${pairs.size} open)\n`);
}).listen(control, "127.0.0.1");
console.log(`blip proxy: http://localhost:${listen} -> ${upstream}; control http://localhost:${control}/<pass|blackhole|refuse|cut>`);
