import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, test } from "vitest";

/** Safari knows `user-select` only as `-webkit-user-select` (the page itself is unselectable), so words to copy need both names. */
test("words a player can select are selectable in Safari too", () => {
  const src = join(import.meta.dirname, "../src");
  const missing = readdirSync(src, { recursive: true, encoding: "utf8" })
    .filter((f) => f.endsWith(".css"))
    .flatMap((f) => [...readFileSync(join(src, f), "utf8").replace(/\/\*[\s\S]*?\*\//g, "").matchAll(/([^{}]+)\{([^{}]*)\}/g)]
      .filter(([, , body]) => /(^|[;\s])user-select: (text|all)/.test(body!) && !/-webkit-user-select: (text|all)/.test(body!))
      .map(([, selector]) => `${f}: ${selector!.trim()}`));
  expect(missing).toEqual([]);
});
