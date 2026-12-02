// A one-off look (Dec 2, the live-window flake): CI shard 3's files in Playwright's image on a GitHub runner, as e2e.yml's shard runs them,
// with the server's answer time probed (scripts/ci-probe). Runs on batch.yml; removed once read.
import { execSync } from "node:child_process";
const run = (c: string) => { try { execSync(c, { stdio: "inherit" }); } catch (e) { console.log(`failed: ${c.slice(0, 80)}`); } };
run("npm run build -w maia-worker && (cd packages/app && npx vite build) > /dev/null");
run(`docker run --rm --ipc=host -v "$PWD:/w" -w /w -e CI=1 mcr.microsoft.com/playwright:v1.56.1-noble bash scripts/ci-probe/inside.sh`);
run("cat probe-out/sample.log | awk '{print}' > /dev/null; mkdir -p reports/ci-probe && cp probe-out/*.log reports/ci-probe/ 2>/dev/null; true");
