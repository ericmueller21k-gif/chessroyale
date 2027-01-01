import base from "/home/user/chessroyale/playwright.config.ts";
const R = "/home/user/chessroyale";
export default { ...base, testDir: `${R}/e2e`, outputDir: "/tmp/claude-0/s/569962441250/scratchpad/pw-out", webServer: { ...(base.webServer as object), cwd: R }, use: { ...base.use, launchOptions: { executablePath: "/opt/pw-browsers/chromium" } } };
