import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";
import preact from "@preact/preset-vite";

const APP = fileURLToPath(new URL(".", import.meta.url));

/**
 * The Control Room's own build (src/control/), into dist/control/app/: control.js, control.css and the fonts and pictures they use, which
 * the server answers only on the Control Room's address and behind its locks (control.ts CONTROL_FILES). Apart from the game's
 * (vite.config.ts) on purpose: nothing of it is in the game's chunks or in what its service worker keeps, which lists dist before this runs.
 * So it runs after the game's build, which empties dist. The page itself is the server's (control-page.ts); index.html is the dev server's,
 * `npm run dev:control -w @chessroyale/app`, with made-up answers.
 */
export default defineConfig(({ command }) => ({
  root: join(APP, "src/control"),
  base: command === "build" ? "/control/app/" : "/",
  publicDir: command === "build" ? false : join(APP, "public"),
  // (The game's styles name its fonts and icons by their address on the game's site; here each one used is a file of the build.)
  resolve: { alias: command === "build" ? ["fonts", "icons"].map((d) => ({ find: new RegExp(`^/${d}/`), replacement: `${join(APP, "public", d)}/` })) : [] },
  plugins: [preact()],
  // (Every address is the one page.)
  appType: "spa" as const,
  server: { port: 5190 },
  build: {
    target: "es2020",
    outDir: join(APP, "dist/control/app"),
    emptyOutDir: true,
    cssCodeSplit: false,
    // (The page's policy takes a picture from its own text, but no font.)
    assetsInlineLimit: (file: string) => (/\.woff2?$/.test(file) ? false : undefined),
    rollupOptions: {
      input: join(APP, "src/control/main.tsx"),
      output: {
        // (One script: the page's policy lets the server's own tag load it, and nothing else loads another.)
        inlineDynamicImports: true,
        entryFileNames: "control.js",
        assetFileNames: (a: { name?: string }) => (a.name?.endsWith(".css") ? "control.css" : "[name]-[hash][extname]"),
      },
    },
  },
}));
