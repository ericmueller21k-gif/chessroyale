// Builds the app with an extra plugin that writes each chunk's modules (rendered bytes) to a JSON file.
const { build } = await import("/home/user/chessroyale/node_modules/vite/dist/node/index.js");
import { writeFileSync } from "node:fs";
const out = process.argv[2];
const root = "/home/user/chessroyale/packages/app";
await build({
  root,
  configFile: root + "/vite.config.ts",
  logLevel: "warn",
  build: { outDir: "/tmp/claude-0/s/752003554248/scratchpad/dist-map", emptyOutDir: true },
  plugins: [{
    name: "chunk-map",
    generateBundle(_, bundle) {
      const res = {};
      for (const [name, c] of Object.entries(bundle)) {
        if (c.type !== "chunk") continue;
        res[name] = { isEntry: c.isEntry, isDynamicEntry: c.isDynamicEntry, imports: c.imports, dynamicImports: c.dynamicImports, size: c.code.length,
          modules: Object.fromEntries(Object.entries(c.modules).map(([id, m]) => [id.replace(/^.*chessroyale\//, ""), m.renderedLength])) };
      }
      writeFileSync(out, JSON.stringify(res));
      const graph = {};
      for (const id of this.getModuleIds()) {
        const i = this.getModuleInfo(id); if (!i || id.includes("node_modules") || id.startsWith("\0")) continue;
        const s = (x) => x.replace(/^.*chessroyale\//, "");
        graph[s(id)] = { imports: i.importedIds.map(s), dyn: i.dynamicallyImportedIds.map(s) };
      }
      writeFileSync(out.replace(/\.json$/, "-graph.json"), JSON.stringify(graph));
    },
  }],
});
