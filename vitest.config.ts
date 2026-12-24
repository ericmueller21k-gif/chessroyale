import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";
export default defineConfig({
  // (The boss battles' words, in every test: a boss's banners and lines are read all over (packages/app/test/words.setup.ts).)
  test: { include: ["packages/*/test/**/*.test.ts"], setupFiles: ["packages/app/test/words.setup.ts"] },
  // The Durable Object base class, for unit tests of the server's objects (the Worker runtime provides the real one).
  resolve: { alias: { "cloudflare:workers": fileURLToPath(new URL("./packages/server/test/cloudflare-workers.ts", import.meta.url)) } },
});
