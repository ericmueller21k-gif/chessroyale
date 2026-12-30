import { itemDef, shownLook, type ItemLook, type LockerCopy, type WornSlot } from "@chessroyale/core";
import { account, equipLockerItem } from "../../account.ts";
import { RightPanel, SideMenu, type FrontNav } from "../../components/FrontMenu.tsx";
import { useMedia } from "../../components/QuickChat.tsx";
import { t } from "../../i18n/index.ts";
import { putCrateBoard } from "../../screens/Crates.tsx";
import { ShopScreen } from "../../screens/Shop.tsx";
import { walkItems } from "../../welcome-chest/got.ts";
import type { TutorialContext, TutorialPart } from "../types.ts";
import "./chest.css";

/**
 * The walk through the locker after the first free crate a finished part gives (Eric, Dec 27; with `TUTORIAL.crates` off, after the Welcome
 * Chest, as on Dec 23): the real shop screen on its Locker tab, holding what the tutorials gave you and your real pawn. The item you put on is
 * really on afterwards, whatever its slot. With an outfit on, which hides every other item, it's tried on without the outfit and nothing is saved.
 */
interface Demo {
  ctx: TutorialContext;
  equipped: Partial<Record<WornSlot, string>>;
  look: ItemLook;
}

let walk: Awaited<ReturnType<typeof walkItems>>;
/** The one he asks you to tap: the crate's, or of several the head item, the easiest to see on a pawn. */
const pick = (): LockerCopy => walk.items.find((i) => itemDef(i.def)!.slot === "head") ?? walk.items[0]!;
const slotOf = (i: LockerCopy) => itemDef(i.def)!.slot;
/** Your outfit hides the item you try on (another outfit takes its place instead, and a board isn't worn). */
const underOutfit = () => !!account().profile?.locker?.look.outfit && !["outfit", "board"].includes(slotOf(pick()));

/** Your look as the walk begins: yours, without the outfit and without what you're about to put on. */
function start(ctx: TutorialContext): Demo {
  const locker = account().profile?.locker;
  const off = (s: string) => s === slotOf(pick()) || (s === "outfit" && slotOf(pick()) !== "board");
  const without = <T extends object>(worn: T | undefined): Partial<T> => Object.fromEntries(Object.entries(worn ?? {}).filter(([s]) => !off(s))) as Partial<T>;
  return { ctx, equipped: without(locker?.equipped), look: without(locker?.look) };
}

/** Scrolls what the step is about clear of the narrator's box, if it isn't (chest.css). */
const see = (name: string) => (d: Demo) => {
  document.querySelector(`.tut-stage [data-tut="${name}"]`)?.scrollIntoView({ block: "nearest", behavior: d.ctx.reduced ? "auto" : "smooth" });
};

function putOn(d: Demo): void {
  const { id, noTrade: _n, ...finish } = pick();
  const slot = slotOf(pick());
  // (A save that fails puts the old look back, and the locker says so. A board goes on your boards, and the pawn is as it was.)
  if (slot === "board") {
    if (walk.real) putCrateBoard(id).catch(() => undefined);
  } else {
    d.look = { ...d.look, [slot]: finish };
    d.equipped = { ...d.equipped, [slot]: id };
    if (walk.real && !underOutfit()) equipLockerItem(slot, id).catch(() => undefined);
  }
  d.ctx.redraw();
}

function outfitBack(d: Demo): void {
  if (underOutfit()) Object.assign(d, { look: shownLook(account().profile!.locker!.look), equipped: account().profile!.locker!.equipped });
  d.ctx.redraw();
}

/** What he says once it's on. */
const worn = (): string => {
  const slot = slotOf(pick());
  if (underOutfit()) return "tutorial.chest.wornUnder";
  return slot === "ride" ? "tutorial.chest.wornRide" : slot === "outfit" ? "tutorial.chest.wornOutfit" : slot === "board" ? "tutorial.chest.wornBoard" : "tutorial.chest.worn";
};

const noop = () => undefined;
/** The side menu's taps: nowhere to go in the tutorial. */
const NO_NAV: FrontNav = { home: noop, chessTown: noop, soloBoss: noop, friends: noop, quests: noop, shop: noop, profile: noop, settings: noop, friendsList: noop, ladder: noop, handbook: noop, events: noop };

/** The shop's page as it is from the main menu, a computer's side columns too: FrontFrame's, without its boxes that open by themselves. */
function Locker({ demo: d }: { demo: Demo }) {
  const computer = useMedia("(min-width: 1024px)");
  return (
    <div class="fd-root framed fd-on-shop locker-walk">
      {computer && <SideMenu page="shop" nav={NO_NAV} />}
      <main class="fd-center">
        <ShopScreen initial="locker" onBack={noop} demo={{ items: walk.items, equipped: d.equipped, look: d.look, pick: pick().id }} />
      </main>
      {computer && <RightPanel onFriends={noop} />}
    </div>
  );
}

export const part: TutorialPart<Demo> = {
  id: "chest",
  plainEnd: true,
  // (Your pawn from the beam glides onto the locker's own, in the color you play in: one pawn all the way.)
  keepPawn: true,
  asInTown: true,
  load: async () => void (walk = await walkItems()),
  get opening() {
    return [walk.again ? "tutorial.chest.again" : walk.items.length === 1 ? "tutorial.chest.helloOne" : { k: "tutorial.chest.hello", vars: { items: walk.items.length } }];
  },
  open: start,
  get steps(): TutorialPart<Demo>["steps"] {
    // (A board is on your boards, not your pawn: its own tile says it's on.)
    const shows = slotOf(pick()) === "board" ? "locker-pick" : "locker-pawn";
    return [
      { id: "locker", before: async (d) => (await d.ctx.pawn.flyTo("locker-pawn", 500), see("locker-items")(d)), say: "tutorial.chest.locker", light: "locker-items" },
      { id: "slots", before: see("locker-tabs"), say: "tutorial.chest.slots", light: "locker-tabs" },
      { id: "wear", before: see("locker-pick"), say: "tutorial.chest.wear", vars: () => ({ item: itemDef(pick().def)!.name }), only: "locker-pick", after: putOn },
      { id: "worn", before: see(shows), say: worn(), light: shows, after: outfitBack },
      { id: "off", before: see("locker-pick"), say: "tutorial.chest.off", light: "locker-pick" },
      { id: "keep", before: see("locker-never"), say: "tutorial.chest.keep", light: "locker-never" },
      { id: "find", before: see("shop-locker"), say: "tutorial.chest.find", vars: () => ({ shop: t("menu.shop") }), light: "shop-locker" },
    ];
  },
  View: Locker,
};
