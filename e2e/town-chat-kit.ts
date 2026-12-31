// What town-chat.spec.ts and town-chat-box.spec.ts share: the chat box's places, taps and computed looks.
import { expect, type Page } from "@playwright/test";
export type Box = { x: number; y: number; w: number; h: number };
export const canvas = (p: Page) => p.locator("canvas.town-canvas");
export const log = (p: Page) => p.locator(".tc-log");

export const rectOf = (p: Page, sel: string): Promise<Box> =>
  p.locator(sel).first().evaluate((el) => {
    const r = el.getBoundingClientRect();
    return { x: r.left, y: r.top, w: r.width, h: r.height };
  });
export const meets = (a: Box, b: Box) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
export const you = async (p: Page) => (await canvas(p).getAttribute("data-you"))!;

/** Waits until your pawn has stopped (its square the same for a while). */
export async function settle(p: Page) {
  let last = "";
  for (let n = 0; n < 40; n++) {
    const now = await you(p);
    if (now === last) return;
    last = now;
    await p.waitForTimeout(800);
  }
}
export const say = (p: Page, name: string, text: string, kind = "boss", agoMs = 0) => p.evaluate(([n, t, k, a]) => (window as any).__townSay(n, t, k, a), [name, text, kind, agoMs] as const);

/** The header's chat icon (a tap goes to the next mode) and what it says now. */
export const icon = (p: Page) => p.locator("button.tc-mode");
export const LABEL = { always: "Chat: always on", new: "Chat: new messages only", off: "Chat: off" } as const;

/** Taps the icon until the chat is in `mode`. */
export async function goMode(p: Page, mode: keyof typeof LABEL) {
  for (let n = 0; n < 3 && (await icon(p).getAttribute("aria-label")) !== LABEL[mode]; n++) await icon(p).click();
  await expect(icon(p)).toHaveAttribute("aria-label", LABEL[mode]);
}

/** The alpha of a computed color ("rgba(14, 18, 26, 0)" is 0; "rgb(...)" is 1). */
export const alphaOf = (css: string) => (css.startsWith("rgba") ? Number(css.slice(css.lastIndexOf(",") + 1, -1)) : css === "transparent" ? 0 : 1);

/** A palette color as the browser gives it: "#880b0b" is "rgb(136, 11, 11)". */
export const rgb = (hex: string) => `rgb(${[1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)).join(", ")})`;
export const GRAY = { day: rgb("#4f5561"), night: rgb("#c8ccd2") } as const;

/** The computed color of `sel`'s `pseudo` (or the element). */
export const colorOf = (p: Page, sel: string, pseudo?: string) => p.locator(sel).first().evaluate((el, ps) => getComputedStyle(el, ps ?? null).color, pseudo);

/**
 * Nothing is drawn behind or round `sel` (or its `pseudo`): no background color or image, no border, no outline, no box-shadow, no
 * text-shadow, no backdrop, no mask or gradient (Eric, Oct 28: "clearly a container still showing behind the text"; "I don't want the
 * shadow text period"). Computed styles. (The box's own `--chat-back` backing is a color with alpha 0.)
 */
export async function expectBare(p: Page, sel: string, pseudo?: string) {
  const what = `${sel}${pseudo ?? ""}`;
  const c = await p.locator(sel).first().evaluate((el, ps) => {
    const s = getComputedStyle(el, ps ?? null);
    return { bg: s.backgroundColor, img: s.backgroundImage, border: [s.borderTopWidth, s.borderRightWidth, s.borderBottomWidth, s.borderLeftWidth], outline: s.outlineStyle, box: s.boxShadow, text: s.textShadow, backdrop: s.backdropFilter, mask: s.maskImage, filter: s.filter };
  }, pseudo);
  expect(alphaOf(c.bg), `${what}: no background color`).toBe(0);
  expect(c.img, `${what}: no background image or gradient`).toBe("none");
  expect(c.border, `${what}: no border`).toEqual(["0px", "0px", "0px", "0px"]);
  expect(c.outline, `${what}: no outline`).toBe("none");
  expect(c.box, `${what}: no box-shadow`).toBe("none");
  expect(c.text, `${what}: no text-shadow`).toBe("none");
  expect(c.backdrop, `${what}: no backdrop`).toBe("none");
  expect(c.mask, `${what}: no mask`).toBe("none");
  expect(c.filter, `${what}: no filter`).toBe("none");
}

/** The log's scroll now: how far from its foot (0: at it) and how far it can go. */
export const scrollOf = (p: Page) => p.locator(".tc-log").evaluate((el) => ({ top: el.scrollTop, fromFoot: el.scrollHeight - el.scrollTop - el.clientHeight, room: el.scrollHeight - el.clientHeight }));

/** Whether this page is a touch screen (the phone project's): a tap is a finger, else the mouse. */
const isTouch = (p: Page) => p.evaluate(() => navigator.maxTouchPoints > 0);

/** A tap at (x, y): a finger on a phone, a click on a computer. */
export async function tapAt(p: Page, x: number, y: number) {
  if (await isTouch(p)) await p.touchscreen.tap(x, y);
  else await p.mouse.click(x, y);
}

/** Where a tap on the box lands that is no one's name: the stream's bottom right corner, inside its padding. */
export const empty = (b: Box) => ({ x: b.x + b.w - 14, y: b.y + b.h - 12 });

/** Opens typing with a tap on the box (v4: "to chat you tap the chat box anywhere that isn't someone's name"). */
export async function openTyping(p: Page) {
  const at = empty(await rectOf(p, ".tc-log"));
  await tapAt(p, at.x, at.y);
  await expect(p.locator(".town-chat")).toHaveAttribute("data-typing", "1");
}
