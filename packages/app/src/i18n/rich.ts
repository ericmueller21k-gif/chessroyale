import type { ComponentChild } from "preact";
import { t, type Key, type Vars } from "./index.ts";

/** `t(key)` with elements in it: each `{name}` of `parts` is drawn where the text has it ("{name} invited you"), so a translation puts it where it belongs. */
export function rich(key: Key, parts: Record<string, ComponentChild>, vars?: Vars): ComponentChild[] {
  return t(key, vars)
    .split(/(\{\w+\})/)
    .filter(Boolean)
    .map((bit) => parts[bit.slice(1, -1)] ?? bit);
}
