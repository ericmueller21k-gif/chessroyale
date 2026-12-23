import base from "../../playwright.config.ts";
export default { ...base, testDir: ".", testMatch: "*.probe.ts", use: { ...base.use, trace: "off" as const, ...(process.env.PROBE_EXE ? { launchOptions: { executablePath: process.env.PROBE_EXE } } : {}) }, webServer: { ...(base as any).webServer, cwd: new URL("../..", import.meta.url).pathname } };
