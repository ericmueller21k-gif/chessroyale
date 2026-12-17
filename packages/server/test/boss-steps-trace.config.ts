import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";
// The boss battles' trace (boss-steps-trace.ts): its own config, so `npm test` never runs it.
export default defineConfig({
  test: { include: ["packages/server/test/boss-steps-trace.ts"], root: fileURLToPath(new URL("../../..", import.meta.url)) },
  resolve: { alias: { "cloudflare:workers": fileURLToPath(new URL("./cloudflare-workers.ts", import.meta.url)) } },
});
