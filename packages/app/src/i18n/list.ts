import { lang } from "./index.ts";

/** "a, b and c" (or "or"), joined as the language shown does; English has no comma before the "and", as the game writes it. */
export function listed(items: readonly string[], kind: "and" | "or" = "and"): string {
  if (lang() !== "en") return new Intl.ListFormat(lang(), { type: kind === "and" ? "conjunction" : "disjunction" }).format(items);
  return items.length > 1 ? `${items.slice(0, -1).join(", ")} ${kind} ${items.at(-1)}` : (items[0] ?? "");
}
