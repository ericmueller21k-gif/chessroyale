import { resolve } from "node:path";
import base from "../../playwright.config.ts";

/**
 * The e2e with GitHub's letters (Dec 28): a cloud session's browser starts with font hinting off and has fonts GitHub's image lacks, so a
 * text can be a few px narrower there than on GitHub. When to use it: packages/app/src/i18n/README.md.
 * `npx playwright test -c scripts/github-letters/playwright.config.ts e2e/languages --project phone`; `LETTERS=plain` before it for the
 * session's own letters, as phones and Macs draw them. (The session's browser by its path: Playwright's own version of it isn't there.)
 */
const github = process.env.LETTERS !== "plain";
const root = resolve(import.meta.dirname, "../..");
export default {
  ...base,
  testDir: resolve(root, "e2e"),
  outputDir: resolve(root, "test-results"),
  webServer: { ...base.webServer, cwd: root },
  use: {
    ...base.use,
    launchOptions: {
      executablePath: process.env.E2E_BROWSER ?? "/opt/pw-browsers/chromium_headless_shell",
      ...(github ? { args: ["--font-render-hinting=full"], env: { ...process.env, FONTCONFIG_FILE: resolve(import.meta.dirname, "fonts.conf") } } : {}),
    },
  },
};
