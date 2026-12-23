import { dirname } from "node:path";
import base from "../../playwright.config.ts";

/** The town levels mockup's pictures (Eric, Dec 23): the game's own server and screens, with the mockup laid in. Not a test. */
const root = dirname(dirname(import.meta.dirname));
/** CHROMIUM=<path>: a container whose own Chromium isn't the one this Playwright downloads. */
const use = { ...base.use, ...(process.env.CHROMIUM ? { launchOptions: { executablePath: process.env.CHROMIUM } } : {}) };
export default { ...base, use, testDir: ".", testMatch: "stills.spec.ts", outputDir: `${root}/test-results/town-levels`, webServer: { ...base.webServer, cwd: root }, projects: [{ name: "stills" }], workers: 4, fullyParallel: true };
