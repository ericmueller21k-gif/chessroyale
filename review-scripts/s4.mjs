// S4: body caps against a local `wrangler dev`.
import net from "node:net";
import { A, user } from "./lib.mjs";
const u = await user(A, "s4", { name: "Ann" });
const MB = 1024 * 1024;
/** A chunked POST of `total` bytes with no content-length; how many bytes had been pulled when the answer came. */
async function chunked(path, total, fill = "a") {
  let sent = 0;
  const piece = new TextEncoder().encode(fill.repeat(65536).slice(0, 65536));
  const body = new ReadableStream({ pull(c) { if (sent >= total) return c.close(); sent += piece.length; c.enqueue(piece); } });
  const t0 = Date.now();
  try {
    const res = await fetch(A + path, { method: "POST", duplex: "half", headers: { cookie: u.cookie(), "content-type": "application/json" }, body });
    const text = (await res.text()).slice(0, 80);
    return `${res.status} ${text} | ${Date.now() - t0} ms, ${(sent / MB).toFixed(1)} of ${(total / MB).toFixed(0)} MB pulled`;
  } catch (e) { return `error ${String(e.cause?.code ?? e.message)} | ${Date.now() - t0} ms, ${(sent / MB).toFixed(1)} MB pulled`; }
}
for (const p of ["/api/town/here", "/api/town/hidden", "/api/town/chat", "/api/chat", "/api/boss/solo/finish", "/api/report", "/api/shop/claw", "/api/results"]) console.log("chunked 50 MB", p, "->", await chunked(p, 50 * MB));
// JSON bombs inside the caps
const deep = (n) => "[".repeat(n);
const nest = (n) => '{"a":'.repeat(n) + "1" + "}".repeat(n);
for (const [what, path, body] of [
  ["8,000 '['", "/api/town/here", deep(8000)],
  ["262,000 '['", "/api/boss/solo/finish", deep(262000)],
  ["40,000 nested objects", "/api/results", nest(40000)],
  ["250 KB of numbers in `log`", "/api/boss/solo/finish", JSON.stringify({ battle: "0".repeat(18), log: Array.from({ length: 40000 }, (_, i) => i) })],
  ["an array body", "/api/shop/buy", "[1,2,3]"],
  ["null", "/api/locker/open", "null"],
  ["a string", "/api/locker/equip", '"x"'],
]) { const t0 = Date.now(); const r = await u.req("POST", path, body); console.log(`bomb: ${what} -> ${path}: ${r.status} ${r.text.slice(0, 70)} (${Date.now() - t0} ms)`); }
// A lying content-length, by hand: says 20 bytes, sends a real beat of 20 and then 1 MB more on the same connection.
const raw = (head, body) => new Promise((done) => {
  const s = net.connect(8791, "127.0.0.1", () => { s.write(head); s.write(body); });
  let got = ""; s.on("data", (d) => (got += d)); s.on("error", () => done("socket error")); setTimeout(() => { s.destroy(); done(got.split("\r\n\r\n").map((x) => x.split("\r\n")[0]).filter((l) => l.startsWith("HTTP")).join(" ; ") || got.slice(0, 80)); }, 1500);
});
const beat = '{"c":22,"r":25}     ';
console.log("content-length 20, 1 MB sent:", await raw(`POST /api/town/here HTTP/1.1\r\nHost: localhost:8791\r\nCookie: ${u.cookie()}\r\nContent-Type: application/json\r\nContent-Length: ${beat.length}\r\n\r\n`, beat + "x".repeat(MB)));
console.log("content-length 9 MB, 20 bytes sent:", await raw(`POST /api/town/here HTTP/1.1\r\nHost: localhost:8791\r\nCookie: ${u.cookie()}\r\nContent-Type: application/json\r\nContent-Length: ${9 * MB}\r\n\r\n`, beat));
console.log("content-length -1:", await raw(`POST /api/town/here HTTP/1.1\r\nHost: localhost:8791\r\nCookie: ${u.cookie()}\r\nContent-Type: application/json\r\nContent-Length: -1\r\n\r\n`, beat));
// A real client's shapes still work
console.log("a real beat:", (await u.post("/api/town/here", { c: 22, r: 25, idleMs: 0, hidden: false })).status, "| a real chat line:", (await u.post("/api/town/chat", { text: "good game everyone" })).status, "| solo start:", JSON.stringify((await u.post("/api/boss/solo/start", {})).json));
console.log("server still up:", (await u.get("/api/me")).status);
