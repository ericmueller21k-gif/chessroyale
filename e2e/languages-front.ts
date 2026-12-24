import type { Page } from "@playwright/test";
import type { Area } from "../packages/app/src/i18n/areas.ts";
import type { Screen } from "./languages-match.ts";

/** The front door's screens beyond its pages (Dec 24). Each is its own test, so a shard's workers share them. */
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

export const FRONT_SCREENS: readonly Screen[] = [
  { path: "/", name: "the landing page", ready: ".landing-signin", areas: ["landing", "signin"], open: signIn },
  { path: "/events?nolanding", name: "the Weekly Cup", ready: ".ev-page", areas: ["events"] },
  scene("queue", "the queue", ".fd-queue-panel", ["queue"]),
  scene("crowd-party", "a 50 v 50 party", ".fd-queue-panel", ["party", "queue"]),
  scene("squads-party", "a Squads party", ".sq-party", ["party"]),
  scene("forger-quest", "Daily Quests", ".qo-row", ["quests"]),
  scene("friend-accepted", "a friend request accepted", ".fr-toast", ["friends", "notices"]),
  scene("trial-ended", "a guest's trial over", ".trial-card", ["signin"]),
];
