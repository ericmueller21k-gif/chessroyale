import base from "/home/user/chessroyale/playwright.config.ts";
const b = base as any;
export default { ...b, testDir: "/tmp/claude-0/s/240555138388/scratchpad/trace", webServer: { ...b.webServer, cwd: "/home/user/chessroyale" }, retries: 0, workers: 1,
  use: { ...b.use, launchOptions: { executablePath: "/opt/pw-browsers/chromium" } },
  projects: [{ ...b.projects[0], use: { ...b.projects[0].use, launchOptions: { executablePath: "/opt/pw-browsers/chromium" } } }] };
