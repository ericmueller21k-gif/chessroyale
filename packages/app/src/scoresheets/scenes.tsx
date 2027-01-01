/**
 * Scoresheets' scenes (scenes.ts `forge-*`, `scoresheet-*`; Dec 17): the walrus's window ready and greyed, the forge's flow at each step,
 * the item card's plate (3/3 and 4/3) and the end page's popup, drawn by the real components with made-up copies, etchings and forges.
 * Nothing here talks to the server.
 */
import { HUNCHESS_FINISH, QUESTS, crateDef, type EtchTier, type ItemInstance, type QuestView, type StreakView } from "@chessroyale/core";
import type { EtchingView, ForgeView } from "../account.ts";
import { FreeCrate } from "../tutorial/crate/FreeCrate.tsx";
import { CrateOpening, ForgeCrateOpening, ItemPreview } from "../screens/Crates.tsx";
import { QuestsOverlay } from "../components/QuestsOverlay.tsx";
import { ItemForgerDone } from "./ItemForger.tsx";
import { ForgeFlow, ForgeWindow, type FlowStep, type ForgeCopy } from "./Forge.tsx";
import type { SheetMoved } from "./EndScoresheets.tsx";
import { t } from "../i18n/index.ts";
import "../town/town.css";

const noop = () => undefined;
const copy = (id: string, def: string, color: string, blemish: number, seed: number, color2?: string): ItemInstance => ({ id, def, color, blemish, seed, ...(color2 ? { color2 } : {}) });
const etch = (id: string, etching: string, tier: EtchTier, slot: number, count: number, moves = 0, checks = 0): EtchingView => ({ id, etching, tier, slot, count, moves, checks, madeAt: 0 });

/** The crown: its crate's Rook captures, and two forged singles (3/3). */
const CROWN = copy("f1", "fire-ice-crown", "pearl", 8, 11);
const CROWN_ON = [etch("e1", "by-rook", "gold", 0, 1235), etch("e2", "knights", "silver", 1, 412), etch("e3", "by-queen", "platinum", 2, 96)];
/** The Moon ride: its crate's Pawns taken and a forged Queen's Guard (4/3). */
const MOON = copy("f2", "moon-ride", "galaxy", 12, 4);
const MOON_ON = [etch("e4", "pawns", "silver", 0, 2087), etch("e5", "queens-guard", "transcendent", 1, 318, 4102, 655)];

/** Your copies in the picker: forgeable first (the crown full, the Moon ride's Transcendent), then a Welcome ride and the rest, greyed. */
const COPIES: ForgeCopy[] = [
  { it: CROWN, on: CROWN_ON, block: null },
  { it: MOON, on: MOON_ON, block: null },
  { it: copy("f3", "tommy-gun", "midnight", 33, 7), on: [etch("e6", "by-bishop", "gold", 1, 57)], block: null },
  { it: copy("f4", "pirate-hat", "red", 41, 8), on: [], block: null },
  { it: copy("f5", "candy-cane", "cobalt", 17, 12), on: [], block: null },
  { it: copy("f11", "moon-ride-hunchess", HUNCHESS_FINISH.color, 0, 3, HUNCHESS_FINISH.color2), on: [], block: "welcome" },
  { it: copy("f6", "santa-hat", "red", 11, 16), on: [], block: "tier" },
  { it: copy("f7", "ski-goggles", "oceanic", 52, 15), on: [], block: "tier" },
  { it: copy("f8", "antlers", "sage", 31, 17), on: [], block: "tier" },
  { it: copy("f9", "scarf", "yellow", 45, 18), on: [], block: "tier" },
  { it: copy("f10", "party-hat", "emerald", 66, 19), on: [], block: "tier" },
];
const forge = (tier: EtchTier): ForgeView => ({ id: `scene-${tier}`, tier, gotAt: 0 });
/** What each tier's forge made in the scenes. */
const MADE: Record<EtchTier, EtchingView> = {
  silver: etch("n1", "knights", "silver", 1, 0),
  gold: etch("n2", "by-knight", "gold", 1, 0),
  platinum: etch("n3", "by-queen", "platinum", 1, 0),
  transcendent: etch("n4", "rooks-rampart", "transcendent", 1, 0),
};

/**
 * The walrus's window as his card shows it in the room (centered, `.town-card.town-mid`), over the shop: `ready` (coins enough, a Gold
 * Forge held), or `greyed` (nothing you own can be forged).
 */
export function ForgeWindowScene({ greyed = false }: { greyed?: boolean }) {
  return (
    <div class="fg-scene-room">
      <div class="town-card town-mid fg-scene-card" role="dialog" aria-label={t("town.forge")}>
        <h2>{t("town.forge")}</h2>
        <ForgeWindow scene={greyed ? { coins: 1240, items: 0, forges: [], why: t("scoresheets.noForgeable") } : { coins: 1240, items: 5, forges: [forge("gold")], why: null }} />
      </div>
    </div>
  );
}

/**
 * The flow held at a step (and, for the hammering, a time; none: it plays over and over): `tier`'s, onto `item` (the crown when none).
 * `fresh`: just bought. `none`: nothing of yours can be etched, the Forge Crate still shut.
 */
export function ForgeFlowScene({ step, tier = "gold", item, at, fresh = false, none = false }: { step: FlowStep; tier?: EtchTier; item?: string; at?: number; fresh?: boolean; none?: boolean }) {
  return (
    <div class="fg-scene-room">
      <ForgeFlow forge={forge(tier)} fresh={fresh} onClose={noop} still={{ step, copies: none ? [] : COPIES, crate: none, item: item ?? (step === "pick" ? "f4" : "f1"), made: MADE[tier], ...(at !== undefined ? { at } : {}) }} />
    </div>
  );
}

/** The item card with its Scoresheet over the Locker: "three" (the crown, 3/3) or "four" (the Moon ride, 4/3). */
export function ItemCardScene({ which }: { which: "three" | "four" }) {
  const it = which === "three" ? CROWN : MOON;
  return <ItemPreview item={{ ...it, color2: it.color2 ?? undefined }} etchings={which === "three" ? CROWN_ON : MOON_ON} onClose={noop} />;
}

/** The end page's popup's made-up game: the crown's Rook captures +2 and Knights taken +1; the Moon ride's Pawns taken +3, its Queen's Guard +1, +14, +2. */
export const END_MOVED: SheetMoved[] = [
  { it: CROWN, on: CROWN_ON, plus: { e1: { count: 2, moves: 0, checks: 0 }, e2: { count: 1, moves: 0, checks: 0 } } },
  { it: MOON, on: MOON_ON, plus: { e4: { count: 3, moves: 0, checks: 0 }, e5: { count: 1, moves: 14, checks: 2 } } },
];

/** The end page's line at its longest: a round number reached by the etching with the longest name. */
export const END_ROUND: SheetMoved[] = [{ it: CROWN, on: [etch("e9", "knights-by-knight", "silver", 1, 1001)], plus: { e9: { count: 2, moves: 0, checks: 0 } } }];

// ---------------- The Item Forger quest (part 4) ----------------

/** A new account's quests: the Item Forger 3 of 5 first among the dailies, two dailies and the weekly (the approved mockup's). */
const FORGER_QUESTS: QuestView[] = [
  { id: "item-forger", period: "once", name: QUESTS.forger.name, goal: QUESTS.forger.goal, progress: 3, target: QUESTS.forger.target, icon: { kind: "forge" }, reward: { xp: QUESTS.forger.xp, forges: 1, forgeCrates: 1 }, canReroll: false },
  { id: "warm-up", period: "daily", name: "Warm Up", goal: "Finish 3 games", progress: 2, target: 3, icon: { kind: "board", piece: "pawn" }, reward: { xp: 300 }, canReroll: true },
  { id: "winner", period: "daily", name: "Winner", goal: "Win 2 online games", progress: 1, target: 2, icon: { kind: "board", piece: "rook" }, reward: { xp: 300, crates: 1 }, canReroll: true },
  { id: "regular", period: "weekly", name: "Regular", goal: "Complete 10 games", progress: 3, target: 10, icon: { kind: "board", piece: "knight" }, reward: { xp: 1500, crates: 1, keys: 1 }, canReroll: false },
];
const NEW_STREAK: StreakView = { days: 1, today: true, forgivenRecently: false, savedYesterday: false, week: 1, played: 1, todayCell: 1, best: 1 };

/**
 * Scene `forger-quest`: the quests card as a new account sees it, the Item Forger 3 of 5 first, its reroll greyed. `plain` (scene `quests`):
 * the ordinary card, its two dailies and the weekly.
 */
export function ForgerQuestScene({ plain = false }: { plain?: boolean }) {
  return <QuestsOverlay quests={plain ? FORGER_QUESTS.slice(1) : FORGER_QUESTS} dailyResetIn="12h" weeklyResetIn="4d" onReroll={noop} onClose={noop} streak={NEW_STREAK} />;
}
/** Scene `forger-done`: the Item Forger's "Quest complete!" pop-up. */
export function ForgerDoneScene() {
  return <ItemForgerDone onOpen={noop} onGo={noop} shut />;
}
/** Scene `forge-crate-reveal`: the Forge Crate opened, its Pirate Hat straight on the reveal card, not tradeable. */
export function ForgeCrateRevealScene() {
  return <ForgeCrateOpening onClose={noop} toSmith={noop} scene={{ item: copy("fc1", "pirate-hat", "red", 41, 8) }} />;
}

/** An item as an opening answers it, for a scene. */
const opened = (id: string, def: string, color: string, seed: number, etched = false) => {
  // (The etched one shiny too: the most a card can hold.)
  const item = { id, def, color, blemish: etched ? 1 : 40, seed };
  return { item, roll: { fischer: false, ...item }, ...(etched ? { etching: { etching: "knights-by-king", tier: "gold" as const } } : {}) };
};
/**
 * Scene `bonus-opening` (Dec 23): a crate opening with a bonus item, playing from its start: the first card, "BONUS!", the bonus crate's
 * own opening and the end card with both items. The longest names, descriptions, an etching, a shine and "Not tradeable" (a crate we gave, Jan 1), so every key size shows the tallest card.
 */
export function BonusOpeningScene() {
  const roll = { ...opened("bo1", "magician-staff", "red", 11), noTrade: true as const, opened: { crate: "boss-tiger", ...opened("bo2", "magician-cape", "blue", 12, true), noTrade: true as const } };
  return <CrateOpening crate={crateDef("beta-001")!} force={{}} opener={() => Promise.resolve(roll)} onClose={noop} />;
}
/** Scene `free-crate` (Dec 27): a finished tutorial's free crate from its start, the longest boss crate's name. */
export const FreeCrateScene = () => <FreeCrate part="duel" onDone={noop} scene={{ crate: "boss-gingerbread", ...opened("fc1", "magician-staff", "red", 11) }} />;
