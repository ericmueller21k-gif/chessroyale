// Puts a D1 database back to how it was at a moment, with D1 Time Travel. RUNBOOK.md, "The database (D1) needs a restore", has the steps.
//
//   npx tsx scripts/restore-db.ts                      how to use it
//
// Without --go it only reads. A real restore of the live game needs --db hunchess, --go, the game paused, and a line typed in a
// terminal. Needs CLOUDFLARE_API_TOKEN with Account, D1, Edit (wrangler reads it; it's never printed). What it does: restore-plan.ts.
import { execFileSync, spawnSync } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import { createInterface } from "node:readline/promises";
import { fileURLToPath } from "node:url";
import { PAUSE_VARIABLES, USAGE, parse, restore, type Io } from "./restore-plan.ts";

const root = fileURLToPath(new URL("..", import.meta.url));

const io: Io = {
  wrangler(...args) {
    try {
      return execFileSync("npx", ["wrangler", ...args], { cwd: root, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"], maxBuffer: 1 << 30 });
    } catch (e) {
      // (With --json, wrangler puts its error on standard output.)
      const err = e as { stdout?: string; stderr?: string; message: string };
      const why = `${err.stderr ?? ""}\n${err.stdout ?? ""}`.split("\n").filter((l) => l.trim() && !/Proxy environment variables/.test(l));
      throw new Error(`wrangler ${args.slice(0, 3).join(" ")} failed:\n${why.join("\n") || err.message}`);
    }
  },
  say: (line) => console.log(line),
  async ask(question) {
    if (!process.stdin.isTTY || !process.stdout.isTTY) return null;
    const rl = createInterface({ input: process.stdin, output: process.stdout });
    const answer = await rl.question(question);
    rl.close();
    return answer;
  },
  async status() {
    // The Access service token where there is one (as ops-report.mjs), sent to this one address and nowhere else. By curl, which uses a
    // proxy where one is set, with the headers on its standard input so they're in no process list.
    const id = process.env.CF_ACCESS_CLIENT_ID2 ?? process.env.CF_ACCESS_CLIENT_ID;
    const secret = process.env.CF_ACCESS_CLIENT_SECRET2 ?? process.env.CF_ACCESS_CLIENT_SECRET;
    const input = id && secret ? `header = "CF-Access-Client-Id: ${id}"\nheader = "CF-Access-Client-Secret: ${secret}"\n` : "";
    const res = spawnSync("curl", ["-sS", "--max-time", "15", "-K", "-", "https://hunchess.com/api/status"], { input, encoding: "utf8" });
    try {
      const s = JSON.parse(res.stdout) as { paused?: unknown };
      return Array.isArray(s.paused) ? { paused: s.paused as string[] } : null;
    } catch {
      return null;
    }
  },
  save(name, record) {
    const dir = `${root}.wrangler/restore`;
    mkdirSync(dir, { recursive: true, mode: 0o700 });
    writeFileSync(`${dir}/${name}.json`, JSON.stringify(record, null, 1), { mode: 0o600 });
    return `.wrangler/restore/${name}.json`;
  },
  now: () => Date.now(),
};

const args = process.argv.slice(2);
if (!args.length || args.includes("--help")) console.log(USAGE);
else if (args.length === 1 && args[0] === "--pauses") console.log(PAUSE_VARIABLES.map((v) => `${v}=1`).join("\n"));
else {
  try {
    const o = parse(args, Date.now());
    if (!o.local && !process.env.CLOUDFLARE_API_TOKEN) throw new Error("CLOUDFLARE_API_TOKEN isn't set. It needs Account, D1, Edit.");
    await restore(o, io);
  } catch (e) {
    console.error(`\n${(e as Error).message}`);
    process.exitCode = 1;
  }
}
