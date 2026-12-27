/**
 * Buying and wearing a champion, as the Shop's Champions tab and the locker do it: account.ts's calls with the test switches minded. (Apart
 * from account.ts, which champion-on.ts and test-switches.ts read as the page opens: importing them there makes a circle that stops the app.)
 */
import { CHAMPION_LINES, PAGE_TOO_OLD, SHOP, capsuleRoll, championPool, isChroma, type ChampionCopy, type ChampionWorn } from "@chessroyale/core";
import { buyRandomChampion, championsOwned, wearChampion } from "../account.ts";
import { CHAMPION_VOICES, isChampion, type ChampionId } from "../characters/champion-voices.ts";
import { forgetTestChampion, theTitle } from "../champion-on.ts";
import { lang } from "../i18n/index.ts";
import { fromServer } from "../i18n/server-line.ts";
import { championRollAsked } from "../test-switches.ts";

/** Wears one you own (null: the God King), a tester's pick on this device let go. One that isn't saved puts back what the account has. */
export function wear(on: ChampionWorn | null): Promise<void> {
  forgetTestChampion();
  return wearChampion(on);
}
/** A champion as a sentence names him: "the Ninja" in English; in another language his title alone, as "the" is English's. */
export const named = (id: ChampionId): string => (lang() === "en" ? theTitle(id) : CHAMPION_VOICES[id].title);
/** The champions on sale (`?championRoll=`: the e2e's own, which only a test server sells from). */
export const championRoll = (): readonly string[] => championRollAsked() ?? SHOP.champions.roll;
/** The champions the Welcome Champion Capsule can give (the same test switch). */
export const freeRoll = (): readonly string[] => championRollAsked() ?? capsuleRoll();
export const championsOnSale = (): boolean => championRoll().length > 0;
/** Whether you have every champion on sale in every color. */
export const championsAllYours = (): boolean => championsOnSale() && !championPool(championsOwned(), championRoll()).length;
/** Set once a buy gave one this page can't draw, or was refused as the page is out of date: what to say until it's loaded again (null: nothing). */
let toReload: string | null = null;
export const reloadLine = (): string | null => toReload;
/**
 * Buys one random champion. One this page can't draw, as it was left open over an update that added him or his color, is bought and yours,
 * and throws the line that says to reload: nothing opens, and no other is bought until then. The same for a page whose odds are for other
 * champions than those on sale now, which the server refuses, nothing charged.
 */
export async function buyChampion(): Promise<ChampionCopy> {
  if (toReload) throw new Error(toReload);
  const got = await buyRandomChampion(championRoll(), championRollAsked() ?? undefined).catch((e: Error) => {
    // (The refusal's line comes in the language shown.)
    if (e.message === fromServer(PAGE_TOO_OLD)) toReload = e.message;
    throw e;
  });
  if (!isChampion(got.champion) || !isChroma(got.chroma)) throw new Error((toReload = CHAMPION_LINES.reload));
  return got;
}
