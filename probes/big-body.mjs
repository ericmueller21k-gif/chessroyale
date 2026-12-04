// Probe: routes read their JSON body whole, whatever its size, before any check of who is asking. POST /api/auth/age needs no session.
// A body of N MB of "[],[],[],…" parses into about 5 x N million empty arrays. Local `npx wrangler dev` only:
//   node probes/big-body.mjs http://localhost:8799 [MB=40]
import { execSync } from "node:child_process";
const [base, mbArg] = process.argv.slice(2);
const MB = Number(mbArg ?? 40);
const rss = () => {
  try {
    return execSync("ps -o rss= -C workerd").toString().trim().split(/\s+/).map(Number).reduce((a, b) => Math.max(a, b), 0) / 1024;
  } catch {
    return NaN;
  }
};
const body = `{"oldEnough":true,"x":[${"[],".repeat((MB * 1024 * 1024) / 3)}[]]}`;
console.log(`body: ${(body.length / 1024 / 1024).toFixed(1)} MB; the local runtime's memory before: ${rss().toFixed(0)} MB`);
let peak = 0;
const watch = setInterval(() => (peak = Math.max(peak, rss())), 50);
const t = performance.now();
const r = await fetch(base + "/api/auth/age", { method: "POST", headers: { "content-type": "application/json" }, body }).catch((e) => ({ status: `failed (${e.cause?.code ?? e.message})`, text: async () => "" }));
clearInterval(watch);
console.log(`answer: ${r.status} ${(await r.text()).slice(0, 80)} after ${Math.round(performance.now() - t)} ms; memory at its peak: ${Math.max(peak, rss()).toFixed(0)} MB`);
console.log("(A Worker's isolate has 128 MB in production; past it Cloudflare ends the isolate and every request in it.)");
