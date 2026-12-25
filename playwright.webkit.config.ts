import { defineConfig } from "@playwright/test";
import base from "./playwright.config.ts";

/** The end pages in WebKit (.github/workflows/webkit.yml), without the config's Chromium launcher, which would start for WebKit too. */
const { launchOptions: _chromium, ...use } = base.use as Record<string, unknown>;
export default defineConfig({ ...base, use, projects: [{ name: "phone", use: {} }] });
