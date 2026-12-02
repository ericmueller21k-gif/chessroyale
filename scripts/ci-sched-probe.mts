// A one-off look (Dec 2, the live-window flake): CI shard 3's files in Playwright's image on a GitHub runner, as e2e.yml's shard runs them,
// with the server's answer time probed (scripts/ci-probe). Even shards: Docker's defaults (as CI today); odd: --cap-add=SYS_NICE, so the
// server's renice in playwright.config.ts takes. Runs on batch.yml; removed once read.
import { execSync } from "node:child_process";
const i = Number((process.env.SHARD ?? "0/1").split("/")[0]);
const cap = ""; // (Docker's defaults, as CI: the browsers lowered by playwright.config.ts)
const run = (c: string) => { try { execSync(c, { stdio: "inherit" }); } catch { console.log(`failed: ${c.slice(0, 80)}`); } };
console.log(`variant: ${cap || "Docker's defaults"}`);
run("npm run build -w maia-worker > /dev/null && (cd packages/app && TOWN_DOUBLED=1 npx vite build) > /dev/null");
run(`docker run --rm --ipc=host ${cap} -v "$PWD:/w" -w /w -e CI=1 mcr.microsoft.com/playwright:v1.56.1-noble bash scripts/ci-probe/inside.sh`);
run("mkdir -p reports/ci-probe && for f in probe-out/*.log; do cp \"$f\" \"reports/ci-probe/$(basename \"$f\" .log).txt\"; done");
