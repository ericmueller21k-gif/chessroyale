import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";
// Solo's boss battles' trace (solo-steps-trace.ts): its own config, so `npm test` never runs it.
export default defineConfig({
  test: { include: ["packages/app/test/solo-steps-trace.ts"], pool: "forks", root: fileURLToPath(new URL("../../..", import.meta.url)) },
  resolve: { alias: { "cloudflare:workers": fileURLToPath(new URL("../../server/test/cloudflare-workers.ts", import.meta.url)) } },
});
