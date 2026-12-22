import { spawn } from "node:child_process";
import { test } from "@playwright/test";
/** Runs watch-scenes.mjs while Playwright's own local server is up. WATCH_ARGS: its arguments. */
test("scenes", async ({ baseURL }) => {
  test.setTimeout(60 * 60_000);
  await new Promise<void>((ok, no) => {
    const p = spawn("node", ["scripts/screen-stills/watch-scenes.mjs", ...(process.env.WATCH_ARGS ?? "").split(" ").filter(Boolean), "--base", baseURL!], { stdio: "inherit" });
    p.on("exit", (c) => (c ? no(new Error(`exit ${c}`)) : ok()));
  });
});
