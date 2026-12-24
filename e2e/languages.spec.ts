import type { Page } from "@playwright/test";
import type { Area } from "../packages/app/src/i18n/areas.ts";
import { measureScreens, type Screen } from "./languages-guard.ts";

/** The languages guard (Eric, Dec 18: docs/rules/eric.md; languages-guard.ts) on the front door: its pages, and what opens over them. */
const scene = (id: string, name: string, ready: string, areas: readonly Area[]): Screen => ({ path: `/?scene=${id}`, name, ready, areas });
/** The landing page with both ways to sign in, as where they're set up. */
const signIn = async (page: Page) => {
  await page.route("**/api/auth/config", async (route) => {
    const res = await route.fetch();
    await route.fulfill({ response: res, json: { ...((await res.json()) as object), google: true, email: true, onlineNeedsSignIn: true } });
  });
  await page.reload();
  await page.locator(".landing-signin input[type=email]").waitFor();
};

measureScreens([
  { path: "/settings", ready: ".fd-settings h1", settled: ".fd-settings[data-settled]" },
  { path: "/handbook", ready: ".fd-faq .faq-toc" },
  { path: "/friends", ready: "#fp-offline" },
  { path: "/?nolanding", ready: ".fd-home" },
  { path: "/boss?nolanding", ready: ".rd-options" },
  { path: "/ladder?nolanding", ready: ".ld-cols" },
  { path: "/profile", ready: ".fd-page .fd-seen" },
  { path: "/", name: "the landing page", ready: ".fd-home, .landing-signin", areas: ["landing", "signin"], open: signIn },
  { path: "/events?nolanding", name: "the Weekly Cup", ready: ".ev-page", areas: ["events"] },
  scene("queue", "the queue", ".fd-queue-panel", ["queue"]),
  scene("crowd-party", "a 50 v 50 party", ".fd-queue-panel", ["party", "queue"]),
  scene("squads-party", "a Squads party", ".sq-party", ["party"]),
  scene("forger-quest", "Daily Quests", ".qo-row.weekly", ["quests"]),
  scene("friend-accepted", "a friend request accepted", ".fr-toast", ["friends", "notices"]),
  scene("trial-ended", "a guest's trial over", ".trial-card", ["signin"]),
]);
