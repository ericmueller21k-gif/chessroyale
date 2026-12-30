import base from "../../playwright.config.ts";
const moz = process.env.MOZ_BIN;
export default {
  ...base, testDir: "../..", testMatch: (process.env.OB_RUN ?? ".github/ob-tmp/walk.spec.ts").split(","), timeout: 180_000, workers: Number(process.env.OB_WORKERS ?? 1), outputDir: process.env.OB_OUT ?? "out", retries: 0,
  webServer: { ...(base.webServer as object), cwd: "../..", timeout: 240_000 },
  projects: [
    { name: "webkit", use: { browserName: "webkit" as const, launchOptions: {} } },
    { name: "firefox", use: { browserName: "firefox" as const, launchOptions: {} } },
    { name: "chromium", use: { browserName: "chromium" as const, launchOptions: process.env.CI ? {} : { executablePath: "/opt/pw-browsers/chromium" } } },
    // Stock Firefox (Mozilla's own build) over WebDriver BiDi.
    { name: "moz", use: { browserName: "_bidiFirefox" as any, trace: "off", headless: !process.env.DISPLAY || !!process.env.OB_HEADLESS, launchOptions: { executablePath: moz, firefoxUserPrefs: { "webgl.force-enabled": true, "webgl.sanitize-unmasked-renderer": false, "webgl.override-unmasked-renderer": "", ...(process.env.OB_AUTOPLAY ? { "media.autoplay.default": 1, "media.autoplay.blocking_policy": 0 } : {}), ...(process.env.OB_NOCSP ? { "security.csp.enable": false } : {}) } } } },
  ],
};
