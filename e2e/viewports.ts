/**
 * The known screens (Eric, Dec 2: "we should be able to just fit everything within 4 to 5 different known like ratios"; the director's
 * list the same day). Every layout check and every still uses these, so a screen is built and checked against the same few sizes.
 * Phones are portrait only (Eric, Nov 11; docs/areas/hub.md, "Portrait": a phone on its side is covered by #rotate-lock). The tablet is
 * a sixth, checked where it's cheap. `scale`: the device's own pixel ratio (the board's size is a whole number of device pixels).
 */
export type Viewport = { id: string; label: string; width: number; height: number; scale: number; phone: boolean };

export const VIEWPORTS = {
  smallPhone: { id: "phone-s-360x740", label: "small phone 360×740", width: 360, height: 740, scale: 3, phone: true },
  phone: { id: "phone-390x844", label: "phone 390×844", width: 390, height: 844, scale: 3, phone: true },
  bigPhone: { id: "phone-l-430x932", label: "big phone 430×932", width: 430, height: 932, scale: 3, phone: true },
  laptop: { id: "laptop-1366x768", label: "laptop 1366×768", width: 1366, height: 768, scale: 1, phone: false },
  wide: { id: "wide-2048x1152", label: "wide desktop 2048×1152", width: 2048, height: 1152, scale: 1, phone: false },
  tablet: { id: "tablet-1024x1366", label: "tablet 1024×1366", width: 1024, height: 1366, scale: 2, phone: true },
} as const satisfies Record<string, Viewport>;

/** The five, smallest first. */
export const FIVE: readonly Viewport[] = [VIEWPORTS.smallPhone, VIEWPORTS.phone, VIEWPORTS.bigPhone, VIEWPORTS.laptop, VIEWPORTS.wide];
/** The five and the tablet. */
export const SIX: readonly Viewport[] = [...FIVE, VIEWPORTS.tablet];

/** A browser context at `v`: its size and scale, touch on a phone or tablet, a mouse on a computer. */
export const viewportContext = (browser: import("@playwright/test").Browser, v: Viewport, extra: import("@playwright/test").BrowserContextOptions = {}) =>
  browser.newContext({ viewport: { width: v.width, height: v.height }, deviceScaleFactor: v.scale, isMobile: v.phone, hasTouch: v.phone, ...extra });
