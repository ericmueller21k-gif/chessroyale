// The Crates tab mockups' page (build.mjs starts it): the app's own components and stylesheet, served from this folder.
import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";
import preact from "@preact/preset-vite";

const HERE = fileURLToPath(new URL(".", import.meta.url));
export default defineConfig({
  root: HERE,
  publicDir: fileURLToPath(new URL("../../packages/app/public", import.meta.url)),
  plugins: [preact()],
  server: { port: 5199, strictPort: true, fs: { allow: [fileURLToPath(new URL("../..", import.meta.url))] } },
  logLevel: "warn",
});
