// What town.spec.ts and town-looks.spec.ts share: the canvas, your square, and taps on Babur, his circus and the bots.
import { expect, type Page } from "@playwright/test";
import { tapInTown, townTap, townTapPoint } from "./helpers.ts";

/** Every page error and console error of a test: none may happen. */
export function watchErrors(page: Page) {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  return errors;
}
export const canvas = (p: Page) => p.locator("canvas.town-canvas");
export const you = async (p: Page) => (await canvas(p).getAttribute("data-you"))!.split(",").map(Number) as [number, number];

/** Where to tap Babur (or his circus; or another boss, `id`) now, in the page; null while he isn't drawn. */
async function tapPoint(p: Page, kind: "boss" | "home", id = "tiger") {
  const xy = await p.evaluate(([k, i]) => (window as unknown as { __townAt?: (k: string, id: string) => { x: number; y: number } | null }).__townAt?.(k, i) ?? null, [kind, id] as const);
  if (!xy) return null;
  const cv = (await canvas(p).boundingBox())!;
  return { x: cv.x + xy.x, y: cv.y + xy.y };
}

/**
 * Brings Babur's Circus into view: it's often there from the start; else its chip glides the camera to it. (The click goes to the
 * chip itself, in the page: the chips slide along the edge while the camera follows your walk (after a tap on a table, say), so a
 * click at where the chip was a moment before landed on the map, walked you there and called off the glide: the flaky "the circus
 * comes into view: null", Nov 2.)
 */
export async function toBabur(p: Page, id = "tiger", home = "Babur's Circus") {
  if (await tapPoint(p, "home", id)) return;
  // (A home without its chip on the edge just now, as Folio's on a phone: the camera glides there, as the chip would.)
  // (Found and clicked in one step, Nov 23: counting the chip and then clicking it raced its slide off the edge as the camera moved,
  // and the click waited 15 s for a chip that was gone: the flaky town.spec:1244 on a computer.)
  await p.evaluate(
    ([name, i]) => {
      const chip = document.querySelector<HTMLElement>(`[aria-label="${name}"]`);
      if (chip) chip.click();
      else (window as unknown as { __townGlide?: (id: string) => void }).__townGlide?.(i);
    },
    [`Go to ${home}`, id] as const,
  );
  expect(await townTapPoint(p, "home", id, 20_000), `${home} comes into view (the glide landed)`).not.toBeNull();
}

/**
 * Taps Babur or his circus until its card opens (helpers.ts tapInTown: the view held still; he may stroll a step between the look and the
 * tap; a tap that met someone else first, Babur strolling in front of his home, opened their card: closed first).
 */
export const openCard = (p: Page, kind: "boss" | "home", name: string, id = "tiger") => tapInTown(p, kind, id, p.getByRole("dialog", { name, exact: true }));
export type BotRow = { name: string; at: string; table: number; moving: boolean; home: boolean; anim: "idle" | "walk" | "sit" | "wave" | null };
export const bots = (p: Page) => p.evaluate(() => (window as unknown as { __townBots: () => BotRow[] }).__townBots());

/** A tap on a bot or a table, on the frame its point was read from (`townTap`: a bot strolling past moved off a point read a few frames before). */
export const tapAt = async (p: Page, kind: "bot" | "table", id: number) => {
  expect(await townTap(p, kind, id, 5000), `${kind} ${id} is drawn`).toBe(true);
};
