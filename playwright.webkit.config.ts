import { defineConfig, devices } from "@playwright/test";
import base from "./playwright.config.ts";
import "./playwright.webkit-cdp.cjs";

/** The e2e specs in WebKit at an iPhone's size (.github/workflows/webkit.yml). The project keeps the name "phone": the specs read it. */
const { launchOptions: _chromium, ...use } = base.use as Record<string, unknown>;
export default defineConfig({
  ...base,
  timeout: 150_000,
  use: { ...use, screenshot: "only-on-failure" },
  projects: [{ name: "phone", use: { ...devices["iPhone 13"], browserName: "webkit" } }],
});
