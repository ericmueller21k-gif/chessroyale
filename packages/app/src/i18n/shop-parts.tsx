import type { ComponentChildren } from "preact";
import { Fragment } from "preact";
import { CAPSULE_TEXT, CHAMPION_LINES, CHROMAS, SHOP, bundleCrates, crateName, itemColor, shopBossCrates, type CrateOffer, type ItemSlot, type ItemTier } from "@chessroyale/core";
import { KEY_LOST_LINE, NEEDS_ACCOUNT_LINE, NO_ANSWER, SIGNED_OUT_LINE } from "../account.ts";
import { lang, locale, t, type Key, type Vars } from "./index.ts";

/**
 * What the texts of the shop, the locker and the other item screens share (docs/areas/languages.md): numbers, lists, and the names of
 * rarities and slots in the language shown. In English each reads exactly as core's own line does (test/shop-words.test.ts). The names of
 * items, crates, boards, champions and bosses stay core's, in English.
 */

/** A US dollar price, always with cents: "$1.99" in English, else as the language shown writes it. */
export const usd = (cents: number): string =>
  lang() === "en" ? `$${(cents / 100).toFixed(2)}` : (cents / 100).toLocaleString(locale(), { style: "currency", currency: "USD", currencyDisplay: "narrowSymbol" });

/** A percentage from its number as English shows it ("47.5", 5), with as many decimals in the language shown: "47.5%", "47,5 %". */
export function percent(x: string | number): string {
  if (lang() === "en") return `${x}%`;
  const digits = String(x).split(".")[1]?.length ?? 0;
  return (Number(x) / 100).toLocaleString(locale(), { style: "percent", minimumFractionDigits: digits, maximumFractionDigits: digits });
}

/** "a, b and c" (or "or"), joined as the language shown does; English has no comma before the "and", as the game writes it. */
export function listed(items: readonly string[], kind: "and" | "or" = "and"): string {
  if (lang() !== "en") return new Intl.ListFormat(lang(), { type: kind === "and" ? "conjunction" : "disjunction" }).format(items);
  return items.length > 1 ? `${items.slice(0, -1).join(", ")} ${kind} ${items.at(-1)}` : (items[0] ?? "");
}

/** A text with something drawn in it (an icon, a bold count): each `{name}` that isn't in `vars` is the element given under that name. */
export function Rich({ k, vars, parts }: { k: Key; vars?: Vars; parts: Record<string, ComponentChildren> }) {
  return (
    <>
      {t(k, vars)
        .split(/\{(\w+)\}/)
        .map((s, i) => (i % 2 ? <Fragment key={i}>{parts[s] ?? `{${s}}`}</Fragment> : s))}
    </>
  );
}

/** A rarity's name: "Legendary". */
export const tierWord = (tier: ItemTier): string => t(`locker.tier.${tier}`);
/** A slot's name: "Head". */
export const slotWord = (slot: ItemSlot): string => t(`locker.slot.${slot}`);

/** An item's color, or a champion's: "Midnight". */
export const colorWord = (color: string): string => t(`locker.color.${CHAMPION_COLORS.has(color) ? color : itemColor(color).id}` as Key);
/** The champions' own colors, which no item comes in. */
const CHAMPION_COLORS: ReadonlySet<string> = new Set(CHROMAS.map((c) => c.id));

/** A crate with its article: "a Winter Crate", or a boss's crate as it's named ("Babur's Boss Crate"). */
export const aCrate = (id: string): string => (id.startsWith("boss-") ? crateName(id) : t("shop.aCrate", { crate: crateName(id) }));

/** What a crate offer gives and its odds: core's offerLine in the language shown. */
export function offerWords(offer: CrateOffer, admin = false): string {
  if (offer === "boss") return t("shop.oddsBoss", { n: shopBossCrates(admin).length });
  if (offer !== "bundle") return t("shop.oddsCrate");
  const rest = bundleCrates().map(aCrate);
  const others = rest.length > 1 ? t("shop.eachAsLikely", { crates: listed(rest, "or") }) : (rest[0] ?? "");
  return t("shop.oddsBundle", { keys: SHOP.bundle.keys, crates: SHOP.bundle.crates, chance: percent(Math.round(SHOP.bundleMythicChance * 1000) / 10), others });
}

/** The app's own lines for a buy or an opening that failed, by their English (account.ts throws them): each has its words here. */
const OURS: Readonly<Record<string, Key>> = {
  [KEY_LOST_LINE]: "shop.lost",
  [CAPSULE_TEXT.lost]: "champions.capsuleLost",
  [CAPSULE_TEXT.noOpening]: "champions.capsuleNoOpening",
  [CHAMPION_LINES.reload]: "champions.reload",
  [SIGNED_OUT_LINE]: "shop.signedOut",
  [NEEDS_ACCOUNT_LINE]: "shop.needsAccount",
  [NO_ANSWER]: "shop.noAnswer",
};
/** What a failure says: the app's own line in the language shown, a line the server sent as it is, or `otherwise` with none. */
export function wordsOf(e: unknown, otherwise: Key = "common.wrong"): string {
  if (!(e instanceof Error)) return t(otherwise);
  if (Object.hasOwn(OURS, e.message)) return t(OURS[e.message]!);
  const code = /^Something went wrong \((\d+)\)\.$/.exec(e.message)?.[1];
  return code ? t("shop.wrongCode", { code }) : e.message;
}
