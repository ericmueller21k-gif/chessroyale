import { existsSync, readFileSync } from "node:fs";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { join } from "node:path";
import { ensureSchema, signInWithIdentity } from "../src/accounts.ts";
import type { ControlEnv, ControlRoute } from "../src/control-call.ts";
import { handleControl } from "../src/control.ts";
import { CONTROL_ROUTES } from "../src/control-routes.ts";
import { ADMIN_EMAIL, AUD, CODE, TEAM, accessTeam } from "./control-kit.ts";
import { memoryDb } from "./memory-db.ts";

/**
 * The Control Room at http://localhost for a real browser (e2e/control-lock.spec.ts): `handleControl` itself behind a small server, with a
 * stand-in for Access that signs as Cloudflare does, and a one-button page in place of the front end's build. `given`: the changes done.
 * `dist`: the folder of the front end's real build, served in place of that page (e2e/control-pages.spec.ts). `players`: accounts to find.
 */
const PAGE = '<!doctype html><html><head><title>Control Room</title><script type="module" src="/control/assets/a.js"></script></head><body><button>Give</button><p id="said"></p></body></html>';
const SCRIPT = `document.querySelector("button").onclick = async () => {
  const said = document.getElementById("said");
  try { said.textContent = (await control.change("/api/control/test/give", { n: 5 })).said; } catch (e) { said.textContent = e.message; }
};`;

const TYPES: Record<string, string> = { html: "text/html", js: "text/javascript", css: "text/css", woff2: "font/woff2", png: "image/png" };
/** The build's files, as Cloudflare serves them: a folder's address is its index.html. */
const built = (dist: string) => async (r: Request) => {
  const path = new URL(r.url).pathname.replace(/\/$/, "/index.html");
  const file = join(dist, path);
  return existsSync(file) ? new Response(readFileSync(file), { headers: { "content-type": TYPES[path.split(".").pop()!] ?? "application/octet-stream" } }) : new Response("", { status: 404 });
};

export async function controlSite({ dist, players = [] }: { dist?: string; players?: string[] } = {}) {
  const given: unknown[] = [];
  const give: ControlRoute = { method: "POST", path: "/api/control/test/give", kind: "change", you: (c) => (given.push(c.body), { said: `Gave ${String(c.body.n)}` }) };
  const team = await accessTeam();
  const { sql, d1 } = memoryDb();
  await ensureSchema(sql, d1);
  await signInWithIdentity(sql, null, "email", ADMIN_EMAIL, {}, Date.now());
  for (const name of players) {
    const { id } = await signInWithIdentity(sql, null, "email", `${name.toLowerCase()}@example.com`, {}, Date.now());
    await sql.run("UPDATE users SET name = ? WHERE id = ?", name, id);
  }
  const assets = { fetch: dist ? built(dist) : async (r: Request) => (r.url.endsWith("/a.js") ? new Response(SCRIPT, { headers: { "content-type": "text/javascript" } }) : new Response(PAGE, { headers: { "content-type": "text/html" } })) };
  const env = { DB: d1, ADMIN_EMAILS: ADMIN_EMAIL, ACCESS_TEAM_DOMAIN: TEAM, CONTROL_HOST: "localhost", CONTROL_ACCESS_AUD: AUD, CONTROL_SETUP_CODE: CODE, ASSETS: assets } as unknown as ControlEnv;
  const server = createServer((req, res) => {
    void (async () => {
      const parts: Buffer[] = [];
      for await (const p of req) parts.push(p as Buffer);
      const headers = new Headers(Object.entries(req.headers).map(([k, v]) => [k, String(v)] as [string, string]));
      headers.set("cf-access-jwt-assertion", await team.person(ADMIN_EMAIL, Date.now()));
      const request = new Request(`http://${req.headers.host}${req.url}`, { method: req.method, headers, body: req.method === "GET" ? undefined : Buffer.concat(parts) });
      const answer = (await handleControl(request, env, { fetcher: team.fetcher, routes: [give, ...CONTROL_ROUTES] })) ?? new Response("", { status: 404 });
      res.writeHead(answer.status, Object.fromEntries(answer.headers));
      res.end(Buffer.from(await answer.arrayBuffer()));
    })().catch((e: unknown) => res.writeHead(500).end(String(e)));
  });
  await new Promise<void>((done) => server.listen(0, "127.0.0.1", done));
  return { url: `http://localhost:${(server.address() as AddressInfo).port}`, code: CODE, given, close: () => new Promise((done) => (server.closeAllConnections(), server.close(done))) };
}
