import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";
// The review's probes (2027-01-01-duel-rescore.md): npx vitest run --config reports/reviews/duel-rescore.vitest.config.ts
const at = (p: string) => fileURLToPath(new URL(p, import.meta.url));
export default defineConfig({
  root: at("../.."),
  test: { include: ["reports/reviews/2027-01-01-duel-rescore.probe.test.ts"], setupFiles: [at("../../packages/app/test/words.setup.ts")] },
  resolve: { alias: { "cloudflare:workers": at("../../packages/server/test/cloudflare-workers.ts") } },
});
