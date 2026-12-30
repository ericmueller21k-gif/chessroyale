import base from "../../playwright.config.ts";
export default {
  ...base, testDir: "../..", testMatch: (process.env.FIT_RUN ?? "e2e/fit.spec.ts,.github/fit-tmp/shots.spec.ts").split(","), timeout: 180_000, workers: 1, outputDir: "out",
  webServer: { ...(base.webServer as object), cwd: "../..", timeout: 240_000 },
  projects: [{ name: "webkit", use: { browserName: "webkit" as const, launchOptions: {} } }, { name: "firefox", use: { browserName: "firefox" as const, launchOptions: {} } }],
};
