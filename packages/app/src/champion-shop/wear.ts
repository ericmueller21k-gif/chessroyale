/**
 * Buying and wearing a champion, as the Shop's Champions tab and the locker do it: account.ts's calls with the test switches minded. (Apart
 * from account.ts, which champion-on.ts and test-switches.ts read as the page opens: importing them there makes a circle that stops the app.)
 */
import { SHOP, type ChampionCopy, type ChampionWorn } from "@chessroyale/core";
import { buyRandomChampion, wearChampion } from "../account.ts";
import { forgetTestChampion } from "../champion-on.ts";
import { championRollAsked } from "../test-switches.ts";

/** Wears one you own (null: the God King), a tester's pick on this device let go. One that isn't saved puts back what the account has. */
export function wear(on: ChampionWorn | null): Promise<void> {
  forgetTestChampion();
  return wearChampion(on);
}
/** Whether any champion is on sale (a test server: or its own roll asked for). */
export const championsOnSale = (): boolean => SHOP.champions.roll.length > 0 || !!championRollAsked()?.length;
/** Buys one random champion (`?championRoll=`: the e2e's own roll, which only a test server takes). */
export const buyChampion = (): Promise<ChampionCopy> => buyRandomChampion(championRollAsked() ?? undefined);
