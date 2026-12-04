import net from "node:net";
import { A, user } from "./lib.mjs";
const u = await user(A, "s4r", { name: "Ann" });
const raw = (head, body, wait = 3000) => new Promise((done) => {
  const s = net.connect(8791, "127.0.0.1");
  let got = "";
  s.on("connect", () => { s.write(head); s.write(body, () => {}); });
  s.on("data", (d) => (got += d));
  s.on("error", (e) => (got += ` [socket ${e.code}]`));
  setTimeout(() => { s.destroy(); done(got.split("\r\n").filter((l) => /^HTTP|^\{|socket/.test(l)).join(" ; ").slice(0, 300) || "(no answer)"); }, wait);
});
const head = (cl) => `POST /api/town/here HTTP/1.1\r\nHost: localhost:8791\r\nCookie: ${u.cookie()}\r\nContent-Type: application/json\r\nContent-Length: ${cl}\r\n\r\n`;
const beat = '{"c":22,"r":25}     ';
console.log("says 20, sends 20 + 64 KB more:", await raw(head(20), beat + "x".repeat(65536)));
console.log("says 9 MB, sends 20 bytes:", await raw(head(9 * 1024 * 1024), beat));
console.log("says 3000 (over the 2 KB cap), sends 20:", await raw(head(3000), beat));
console.log("says 20, sends 20:", await raw(head(20), beat));
