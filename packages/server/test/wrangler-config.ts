import { readFileSync } from "node:fs";

/** wrangler.jsonc as the Worker is deployed with it (its comments are whole lines), for tests that check what it sets. */
export const wranglerConfig = () =>
  JSON.parse(
    readFileSync(new URL("../../../wrangler.jsonc", import.meta.url), "utf8")
      .split("\n")
      .filter((l) => !/^\s*\/\//.test(l))
      .join("\n"),
  ) as Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
