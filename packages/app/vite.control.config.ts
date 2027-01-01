import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";
import preact from "@preact/preset-vite";

const APP = fileURLToPath(new URL(".", import.meta.url));

/**
 * The Control Room's own build (src/control/), into dist/control/: its index.html, and its scripts, styles, fonts and pictures in assets/. The
 * server answers them only on the Control Room's address, behind its locks (packages/server/src/control.ts frontEnd). Apart from the game's
 * (vite.config.ts) on purpose: nothing of it is in the game's chunks or in what its service worker keeps, which lists dist before this runs.
 * So it runs after the game's build, which empties dist. `npm run dev:control -w @chessroyale/app` shows it alone, with made-up answers.
 */
export default defineConfig(({ command }) => ({
  root: join(APP, "src/control"),
  base: command === "build" ? "/control/" : "/",
  publicDir: command === "build" ? false : join(APP, "public"),
  // (The game's styles name its fonts and icons by their address on the game's site; here each one used is a file of this build.)
  resolve: { alias: command === "build" ? ["fonts", "icons"].map((d) => ({ find: new RegExp(`^/${d}/`), replacement: `${join(APP, "public", d)}/` })) : [] },
  plugins: [preact()],
  server: { port: 5190 },
  build: {
    target: "es2020",
    outDir: join(APP, "dist/control"),
    emptyOutDir: true,
    // (The page's policy takes a picture written into the styles, but no font.)
    assetsInlineLimit: (file: string) => (/\.woff2?$/.test(file) ? false : undefined),
  },
}));
