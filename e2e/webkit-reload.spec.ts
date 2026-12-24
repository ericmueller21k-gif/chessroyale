import http from "node:http";
import type { AddressInfo } from "node:net";
import { chromium, expect, test, webkit } from "@playwright/test";
/** A file that fails for real (a small server in front of ours drops it), then comes back: does the page's own way of trying again work? */
test.describe.configure({ mode: "parallel" });
for (const how of ["dropped", "404"] as const)
  for (const via of ["location.reload", "Playwright's reload", "no preloads, location.reload", "no preloads, import again", "import again", "fetch when it failed, location.reload", "fetch before, location.reload", "link removed, location.reload"] as const)
    test(`real failure: ${how}; ${via} @reload`, async ({ baseURL }) => {
      test.setTimeout(60_000);
      const to = new URL(baseURL!);
      let failing = true;
      const log: string[] = [];
      const FILE = /\/assets\/Colosseum-[^/]*\.js/;
      const front = http.createServer((q, s) => {
        if (FILE.test(q.url!)) {
          log.push(`asked ${q.url!.slice(-30)} ${q.headers["cache-control"] ?? ""} ${failing ? how : "ok"}`);
          if (failing) {
            if (how === "dropped") return void q.socket.destroy();
            s.writeHead(how === "503" ? 503 : 404, { "content-type": "text/plain", ...(how.includes("no-store") ? { "cache-control": "no-store" } : {}) });
            return void s.end("gone");
          }
        }
        const p = http.request({ host: to.hostname, port: to.port, path: q.url, method: q.method, headers: { ...q.headers, host: to.host } }, (r) => { s.writeHead(r.statusCode!, r.headers); r.pipe(s); });
        p.on("error", () => s.destroy());
        q.pipe(p);
      });
      await new Promise<void>((ok) => front.listen(0, "127.0.0.1", ok));
      const at = `http://localhost:${(front.address() as AddressInfo).port}`;
      const browser = process.env.E2E_CHROMIUM ? await chromium.launch({ executablePath: process.env.E2E_CHROMIUM }) : await webkit.launch();
      const ctx = await browser.newContext({ serviceWorkers: "block", baseURL: at });
      const page = await ctx.newPage();
      page.on("load", () => log.push("load"));
      page.on("console", (m) => m.type() === "error" && log.push(m.text().slice(0, 160)));
      await page.addInitScript((v) => {
        const w = window as any;
        w.__pre = [];
        const put = Node.prototype.appendChild;
        Node.prototype.appendChild = function (this: Node, n: any) {
          if (n?.rel === "modulepreload") { w.__pre.push(n.href); if (v.startsWith("no preloads")) return n; }
          return put.call(this, n) as any;
        } as any;
        addEventListener("error", (e) => {
          const l = e.target as any;
          if (l?.rel !== "modulepreload") return;
          w.__pre.push("failed " + l.href);
          if (v.startsWith("fetch when")) void fetch(l.href, { cache: "reload" }).then((r) => w.__pre.push("fetched " + r.status), (x) => w.__pre.push(String(x)));
          if (v.startsWith("link removed")) l.remove();
        }, true);
      }, via);
      await page.goto("/colosseum");
      await page.waitForTimeout(3500);
      failing = false;
      log.push("-- again");
      const file = await page.evaluate(() => performance.getEntriesByType("resource").map((r) => r.name).find((n) => /Colosseum-[^/]*\.js/.test(n)) ?? "");
      let ok = false;
      log.push("preloads: " + (await page.evaluate(() => (window as any).__pre.filter((x: string) => /Colosseum|fetch/.test(x)).map((x: string) => x.slice(0, 7) + x.slice(-22)).join(" , "))));
      if (via.endsWith("import again")) {
        ok = await page.evaluate(async (f) => import(f).then(() => true, () => false), file);
      } else {
        if (via === "Playwright's reload") await page.reload({ timeout: 15_000 }).catch((e) => log.push(String(e).slice(0, 120)));
        else {
          if (via.startsWith("fetch before")) log.push("fetched " + (await page.evaluate((f) => fetch(f, { cache: "reload" }).then((r) => r.status, String), file)));
          await page.evaluate(() => void setTimeout(() => location.reload(), 50));
        }
        ok = await page.locator(".col-screen .col-bar").waitFor({ timeout: 12_000 }).then(() => true, () => false);
      }
      console.log(`${ok ? "OK  " : "BAD "} ${how} | ${via} | ${file.slice(-24)}\n   ${log.join("\n   ")}`);
      await browser.close(); front.close(); front.closeAllConnections();
      expect(ok).toBe(true);
    });
