import { createRequire } from "node:module"; const { build } = createRequire(process.cwd() + "/")("esbuild");
import { writeFileSync } from "node:fs";
const out = process.argv[2];
const r = await build({
  entryPoints: ["src/main.tsx"], bundle: true, splitting: true, format: "esm", minify: true, metafile: true, write: false, outdir: out,
  jsx: "automatic", jsxImportSource: "preact",
  loader: { ".png": "file", ".jpg": "file", ".webp": "file", ".svg": "file", ".woff2": "file", ".mp3": "file", ".wav": "file", ".gif": "file", ".css": "css", ".json": "json" },
  define: { __MAIA_FILE_BYTES__: "{}", __APP_VERSION__: '"x"', __TOWN_PICTURES__: '"x"', __TOWN_TEST_PLAN__: '""', __TOWN_PAGES__: "{}", "import.meta.env.DEV": "false", "import.meta.env.PROD": "true" },
  external: ["/fonts/*", "/icons/*", "/sounds/*", "/music/*", "/engine/*", "/media/*"],
  logLevel: "error",
  plugins: [{ name: "q", setup(b) { b.onResolve({ filter: /\?(url|worker|raw|inline)/ }, (a) => ({ path: a.path, external: true })); } }],
});
const outs = r.metafile.outputs;
const entry = Object.entries(outs).find(([, o]) => o.entryPoint === "src/main.tsx");
const ins = Object.entries(entry[1].inputs).map(([f, v]) => [v.bytesInOutput, f]).sort((a, b) => b[0] - a[0]);
console.log("entry bytes (esbuild min):", entry[1].bytes, "inputs:", ins.length);
const dir = {};
for (const [b, f] of ins) { const k = f.startsWith("src/") ? f.split("/").slice(0, f.split("/").length > 2 ? 2 : 2).join("/") : f.split("/").slice(0, 4).join("/"); dir[k] = (dir[k] ?? 0) + b; }
writeFileSync(out + "/entry-inputs.txt", ins.map(([b, f]) => `${b}\t${f}`).join("\n"));
console.log("--- top 45 files");
for (const [b, f] of ins.slice(0, 45)) console.log((b / 1024).toFixed(0).padStart(6), f);
// The static closure: every chunk the entry loads before it runs.
const seenOut = new Set(); const stack = [entry[0]];
while (stack.length) { const o = stack.pop(); if (seenOut.has(o)) continue; seenOut.add(o); for (const i of outs[o].imports) if (i.kind === "import-statement" && outs[i.path]) stack.push(i.path); }
const all = new Map(); let total = 0;
for (const o of seenOut) { if (!o.endsWith(".js")) continue; total += outs[o].bytes; for (const [f, v] of Object.entries(outs[o].inputs)) all.set(f, (all.get(f) ?? 0) + v.bytesInOutput); }
const list = [...all].sort((a, b) => b[1] - a[1]);
console.log("\n=== static closure:", seenOut.size, "chunks,", (total / 1024).toFixed(0), "kB min,", list.length, "modules");
const group = (f) => f.startsWith("../") ? f.split("/").slice(0, 2).join("/") : f.startsWith("src/") ? (f.split("/").length > 2 ? f.split("/").slice(0, 2).join("/") : "src/*") : f.includes("node_modules") ? "node_modules/" + f.split("node_modules/")[1].split("/")[0] : f;
const g = {}; for (const [f, b] of list) g[group(f)] = (g[group(f)] ?? 0) + b;
console.log("--- by folder"); for (const [k, b] of Object.entries(g).sort((a, b) => b[1] - a[1]).slice(0, 25)) console.log((b / 1024).toFixed(0).padStart(6), k);
console.log("--- top 60 modules"); for (const [f, b] of list.slice(0, 60)) console.log((b / 1024).toFixed(0).padStart(6), f);
writeFileSync(out + "/closure.txt", list.map(([f, b]) => `${b}\t${f}`).join("\n"));
