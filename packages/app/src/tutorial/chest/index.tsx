import { itemDef, shownLook, type ItemLook, type LockerCopy, type WornSlot } from "@chessroyale/core";
import { account, equipLockerItem } from "../../account.ts";
import { t } from "../../i18n/index.ts";
import { ShopScreen } from "../../screens/Shop.tsx";
import { walkItems } from "../../welcome-chest/got.ts";
import type { TutorialContext, TutorialPart } from "../types.ts";
import "./chest.css";

/**
 * The walk through the locker after the Welcome Chest (Eric, Dec 23; notes/tutorial/chest.md on claude/director-notes is its script): the
 * real shop screen on its Locker tab, holding the chest's items and your real pawn. The item you put on is really on afterwards. With an
 * outfit on, which hides every other item, it's tried on without the outfit and nothing is saved.
 */
interface Demo {
  ctx: TutorialContext;
  equipped: Partial<Record<WornSlot, string>>;
  look: ItemLook;
}

let walk: Awaited<ReturnType<typeof walkItems>>;
/** The one he asks you to tap: the head item, the easiest to see on a pawn. */
const pick = (): LockerCopy => walk.items.find((i) => itemDef(i.def)!.slot === "head") ?? walk.items[0]!;
const slotOf = (i: LockerCopy) => itemDef(i.def)!.slot as WornSlot;
const hasOutfit = () => !!account().profile?.locker?.look.outfit;

/** Your look as the walk begins: yours, without the outfit and without what you're about to put on. */
function start(ctx: TutorialContext): Demo {
  const locker = account().profile?.locker;
  const { outfit: _o, [slotOf(pick())]: _s, ...look } = locker?.look ?? {};
  const equipped = Object.fromEntries(Object.entries(locker?.equipped ?? {}).filter(([s]) => s !== "outfit" && s !== slotOf(pick())));
  return { ctx, equipped, look };
}

/** Scrolls what the step is about clear of the narrator's box, if it isn't (chest.css). */
const see = (name: string) => (d: Demo) => {
  document.querySelector(`.tut-stage [data-tut="${name}"]`)?.scrollIntoView({ block: "nearest", behavior: d.ctx.reduced ? "auto" : "smooth" });
};

function putOn(d: Demo): void {
  const it = pick();
  const { id, noTrade: _n, ...finish } = it;
  d.look = { ...d.look, [slotOf(it)]: finish };
  d.equipped = { ...d.equipped, [slotOf(it)]: id };
  // (A save that fails puts the old look back, and the locker says so.)
  if (walk.real && !hasOutfit()) equipLockerItem(slotOf(it), id).catch(() => undefined);
  d.ctx.redraw();
}

function outfitBack(d: Demo): void {
  if (hasOutfit()) Object.assign(d, { look: shownLook(account().profile!.locker!.look), equipped: account().profile!.locker!.equipped });
  d.ctx.redraw();
}

export const part: TutorialPart<Demo> = {
  id: "chest",
  plainEnd: true,
  load: async () => void (walk = await walkItems()),
  get opening() {
    return [walk.again ? "tutorial.chest.again" : { k: "tutorial.chest.hello", vars: { items: walk.items.length } }];
  },
  open: start,
  get steps(): TutorialPart<Demo>["steps"] {
    return [
      { id: "locker", before: see("locker-items"), say: "tutorial.chest.locker", light: "locker-items" },
      { id: "slots", before: see("locker-tabs"), say: "tutorial.chest.slots", light: "locker-tabs" },
      { id: "wear", before: see("locker-pick"), say: "tutorial.chest.wear", vars: () => ({ item: itemDef(pick().def)!.name }), only: "locker-pick", after: putOn },
      { id: "worn", before: see("locker-pawn"), say: hasOutfit() ? "tutorial.chest.wornUnder" : "tutorial.chest.worn", light: "locker-pawn", after: outfitBack },
      { id: "off", before: see("locker-pick"), say: "tutorial.chest.off", light: "locker-pick" },
      { id: "keep", before: see("locker-never"), say: "tutorial.chest.keep", light: "locker-never" },
      { id: "find", before: see("shop-locker"), say: "tutorial.chest.find", vars: () => ({ shop: t("menu.shop") }), light: "shop-locker" },
    ];
  },
  View: ({ demo: d }) => (
    <div class="fd-root framed fd-on-shop locker-walk">
      <main class="fd-center">
        <ShopScreen initial="locker" onBack={() => undefined} demo={{ items: walk.items, equipped: d.equipped, look: d.look, pick: pick().id }} />
      </main>
    </div>
  ),
};
