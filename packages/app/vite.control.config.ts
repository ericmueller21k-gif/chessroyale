import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";
import preact from "@preact/preset-vite";

const APP = fileURLToPath(new URL(".", import.meta.url));

/**
 * The Control Room's own build (src/control/), into dist/control/. Apart from the game's (vite.config.ts) on purpose: nothing of it is in the
 * game's chunks or in what its service worker keeps, which lists dist before this runs. So it runs after the game's build, which empties dist.
 * `npm run dev:control -w @chessroyale/app` shows it alone at the address's root, as on its own address.
 */
export default defineConfig(({ command }) => ({
  root: join(APP, "src/control"),
  base: command === "build" ? "/control/" : "/",
  // (The game's fonts and sounds: in the build they're already in dist.)
  publicDir: command === "build" ? false : join(APP, "public"),
  plugins: [preact()],
  server: { port: 5190 },
  build: { target: "es2020", outDir: join(APP, "dist/control"), emptyOutDir: true },
}));
