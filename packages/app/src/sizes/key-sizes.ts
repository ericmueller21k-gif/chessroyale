import LIST from "./key-sizes.json" with { type: "json" };

/**
 * The key sizes every screen change is looked at in (Eric, Dec 4, a standing rule: docs/rules/eric.md, "Every screen"): phones upright
 * (touch), a tablet both ways, and computer windows from a small one to a big one. The one list, in key-sizes.json, read by the app's
 * sizes page (/sizes) and by scripts/key-sizes.mjs's sheet, so a size added there is in both.
 */
export interface KeySize {
  name: string;
  width: number;
  height: number;
  /** A touch screen with no mouse (a phone or a tablet); false: a computer's window. */
  mobile: boolean;
}

export const KEY_SIZES: readonly KeySize[] = LIST;
