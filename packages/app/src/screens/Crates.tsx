import { pageLocation } from "../fit/page.ts";
import { PageLoading } from "../components/PageLoading.tsx";
import type { ComponentChildren, JSX } from "preact";
import { Fragment } from "preact";
import { memo } from "preact/compat";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "preact/hooks";
import { BackStep, useInnerStep } from "../back-steps.ts";
import { useRedrawOn } from "../hooks.ts";
import {
  BOSS_CRATES,
  WELCOME_CHEST_ID,
  BOSS_TOKENS,
  CRATES,
  LOCKER_ART,
  MYTHIC_CRATE,
  CLAUS_CRATE,
  neverTrades,
  FISCHER,
  CARROT_COLORS,
  EXCLUSIVE_COLORS,
  BOSS_CRATE_RIDERS,
  RIDER,
  landedOn,
  XP,
  levelOf,
  ITEM_COLORS,
  GOD_KING_SHOP,
  PAWN_COLORS,
  PURITY_BANDS,
  PURITY_EXACT,
  sideOfPawn,
  SHOP_ITEMS,
  TIERS,
  bossCrateDef,
  crateDef,
  ownColors,
  fischerOdds,
  isAdminCopy,
  hiddenByOutfit,
  isShiny,
  ownsOutfit,
  itemChance,
  liveStrip,
  presentChance,
  presentItems,
  bannerPlusMs,
  itemDef,
  itemName,
  purity,
  rollBlemish,
  secondColor,
  stackItems,
  tierInfo,
  wornFromLocker,
  isPlayable,
  adminFirst,
  tokenBossName,
  tokenBosses,
  HUNCHESS_FINISH,
  WELCOME_CRATE,
  WELCOME_GIFT,
  isHunchess,
  isWelcomeCrate,
  showsPurity,
  pickableBossCrates,
  CRATE_BONUS,
  bonusPool,
  frameClass,
  CRATES_TAB,
  SHOP_COLORS,
  boostTimes,
  TRACKERS,
  INVENTORY,
  FORGE_EXCLUDED_CRATES,
  FORGE_CRATE_ID,
  FORGE_CRATE_NAME,
  BOARD_SKINS,
  CRATE_BOARDS,
  boardItemId,
  boardNeverTrades,
  crateBoardOf,
  type BossCrateDef,
  type ChampionCopy,
  type CrateDef,
  type CrateLook,
  type ItemInstance,
  type ItemLook,
  type ItemSlot,
  type WornSlot,
  type ItemStack,
  type LockerCopy,
  type PawnColor,
  type PresentTier,
  RANDOM_BOARD,
  type BoardSide,
} from "@chessroyale/core";
import { showChest, useChestShown } from "../tutorial/ChestButton.tsx";
import { WelcomeChestArt } from "../welcome-chest/ChestArt.tsx";
import { chestWaits } from "../welcome-chest/unseen.ts";
import { sayWhy } from "../said.ts";
import { account, answerLost, boardsOn, pickBoard, deleteLockerItems, equipLockerItem, equipShopItem, forgerNoticeSeen, grantSnowman, grantTestItems, myPawnColor, openCrate, openForgeCrate, pickBossCrate, priceNow, putOnBoard, setPawnColor, type EtchingView, type ForgeCrateOpened, type Locker, type OpenForce, type Opened, type OpenedCrate, type OpenedEtching } from "../account.ts";
import { BOARD_COLORS, BOARD_SIDES, boardPick, onPrefsChange } from "../prefs.ts";
import { BoardPlaces, RandomBoard, boardName, sidesOf, type Place } from "../components/BoardPlaces.tsx";
import { adminTools } from "../admin-tools.ts";
import { SnowmanWon } from "../dungeon/holiday/SnowmanWon.tsx";
import { asEnglish, inEnglish, num, t, type Key } from "../i18n/index.ts";
import { Fit, FitWords } from "../components/Fit.tsx";
import { rich } from "../i18n/rich.ts";
import { bonusOddsWords, colorWord, crateBlurb, etchingOdds, everyLevelWords, listed, ownColorsWords, percent, purityOdds, slotWord, tierWord, tradeWords, whose, wordsOf } from "../i18n/shop-parts.tsx";
import { TokenArt } from "../components/TokenArt.tsx";
import { Avatar, BetaCrateArt, ClausCrateArt, EggBoxArt, ForgeCrateArt, HunchessBoxArt, HunchessCrateArt, ItemArt, KeyArt, MythicCrateArt, PresentArt, SpringCrateArt, SupplyBoxArt, TranscendentArt, WinterCrateArt, warmItemArt } from "../components/Items.tsx";
import { warmsAhead } from "../components/item-art-cache.ts";
import { loadRide } from "../components/rides/load.ts";
import { FightBanner } from "../components/FightBanner.tsx";
import { Confirm } from "../components/MatchMenu.tsx";
import { lazyGroup } from "../lazy.tsx";
import { crateSoundsReady, play, unlockAudio, warmCrateSounds } from "../sound.ts";
import { BonusStage, CrateStage, OpenLayer, reducedMotion } from "../crate-open/CrateOpenStage.tsx";
import { BONUS, PICTURE_WAIT_MS, STRIPS } from "../crate-open/timeline.ts";
import { decodePicture, masksDrawn } from "../crate-open/masks.ts";
import { TEASES, rollTease, rollTeaseWay, teasePath, teaseTiles, type Tease } from "../crate-open/tease.ts";
import { useAccount } from "./Profile.tsx";
import { testParams } from "../test-switches.ts";
import { haptic } from "../haptics.ts";
import { welcomeResumeRow, welcomeRows, welcomeRowsShown, type WelcomeRowView } from "../welcome-rows.ts";
import { bossCratesShown, readShowUnowned, saveShowUnowned } from "../boss-crate-rows.ts";
import { BoostCrateDialog, BoostCrateRow } from "../components/BoostCrate.tsx";
import { CoinBoostCrateArt, CrateBonusArt } from "../components/BoostArt.tsx";
import { Glyph } from "../components/Glyph.tsx";
import { drawingSearch } from "../drawing-switches.ts";
import { EtchPlate, EtchRow, SheetMark, tierName } from "../scoresheets/etchings.tsx";

/** The champions' drawings, off the first load (Dec 24): the locker's Champions tab, its list and its window, loaded as the tab opens. */
const wearing = lazyGroup(() => import("../champion-shop/ChampionWear.tsx"));
const LockerChampion = wearing.screen("LockerChampion", null);
/** (A component, so its words are read as it's drawn.) */
export const ChampionsLoading = () => <PageLoading line={t("champions.loading")} />;
const LockerChampions = wearing.screen("LockerChampions", <ChampionsLoading />);
/** The God King in an effect's colors (shown with GOD_KING_SHOP), the same way. */
export const KingEffectPreview = lazyGroup(() => import("../components/Cosmetics.tsx")).screen("KingEffectPreview", null);

const tierIndex = (def: string) => TIERS.findIndex((t) => t.id === itemDef(def)?.tier);
// (An exclusive color, Dec 5, after every ordinary one: the rarest.)
// (The carrot's own colors, Dec 17, by their odds among the ordinary ones: its 80% Orange with the commonest, its 10% Yellow and
// Purple just above it.)
const colorIndex = (c: string) => {
  const i = ITEM_COLORS.findIndex((x) => x.id === c);
  if (i >= 0) return i;
  const own = CARROT_COLORS.findIndex((x) => x.id === c);
  if (own >= 0) return ITEM_COLORS.filter((x) => x.weight > CARROT_COLORS[own]!.weight).length + own / 10;
  return ITEM_COLORS.length + EXCLUSIVE_COLORS.findIndex((x) => x.id === c);
};
/** FISCHER RANDOM!'s banner (ms): 2.5 s since Oct 15, and the banners' extra since Oct 24 (bannerPlusMs). */
const fischerBannerMs = () => 2500 + bannerPlusMs();
/** A chance as a crate's page shows it: "32.5%", "40%", "2.0%", "0.80%" (from 10% up, its tenth unless it's whole: Dec 24). */
export const pct = (x: number) => percent(x >= 0.1 ? String(Number((x * 100).toFixed(1))) : (x * 100).toFixed(x >= 0.01 ? 1 : 2));
/** A copy's purity: "91.5%". */
const purityWord = (blemish: number) => percent(purity(blemish).toFixed(1));

/** An item's one-line finish: "Emerald · Purity 91.5%". */
/** Its color name (both, for a two-color item). */
type Colored = { def: string; color: string; color2?: string | null; seed: number };
/** An item's color, or both (two-color items, and the tube's second stripe color, which its seed gives). */
export const colorName = (it: Colored) => {
  const c2 = secondColor(it);
  return c2 ? t("locker.twoColors", { a: colorWord(it.color), b: colorWord(c2) }) : colorWord(it.color);
};
export const finishLine = (it: Colored & { blemish: number }) => // (A HunChess ride's finish, in place of its color and purity: Eric, Nov 6, "Purity isn't listed for these".)
  showsPurity(it.def) ? t("locker.finish", { color: colorName(it), purity: purityWord(it.blemish) }) : t("locker.hunchessFinish");

/**
 * "Not tradeable" (Eric, Nov 6): on the Welcome Crate and its rides, wherever they show; on the Forge Crate's copy; and on any crate whose
 * items never trade (core neverTrades: the Claus Crate's, Dec 18), on its row, its page and its reveal.
 */
export function NotTradeable({ says = () => t("locker.notTradeable") }: { says?: () => string }) {
  return <span class="not-tradeable"><FitWords words={says()} en={asEnglish(says)} hold /></span>;
}

// ---------------- Crates ----------------

/**
 * How each crate looks: its own box on the crate page, and the box each tier comes in on the strip (Winter's
 * presents, Beta's supply boxes; Eric, Oct 11: only the container is new, everything else is reused).
 */
export const CRATE_LOOKS: Record<CrateLook, { Crate: () => JSX.Element; Box: (p: { color: string }) => JSX.Element; lid: number }> = {
  // (`lid`: where the box's lid ends, as a share of its drawing's height: the opening's lid flies off there. The mockup's, measured.)
  winter: { Crate: WinterCrateArt, Box: PresentArt, lid: 0.46 },
  beta: { Crate: BetaCrateArt, Box: SupplyBoxArt, lid: 0.36 },
  // (The Spring Crate, Dec 17: each tier comes in an Easter egg, which cracks across its middle.)
  spring: { Crate: SpringCrateArt, Box: EggBoxArt, lid: 0.5 },
  hunchess: { Crate: HunchessCrateArt, Box: HunchessBoxArt, lid: 0.38 },
  // (The Mythic Crate, Nov 27: every opening a Transcendent spin, so no tier's box shows; its Box is the HunChess crate's.)
  mythic: { Crate: MythicCrateArt, Box: HunchessBoxArt, lid: 0.38 },
  // (The Claus Crate, Dec 17: the Mythic Crate's shape, every opening a Transcendent spin too.)
  claus: { Crate: ClausCrateArt, Box: HunchessBoxArt, lid: 0.38 },
};

/**
 * A crate opened but not seen yet: the server rolled it, but you left during the spin (Eric, Oct 8). Kept on the
 * device (and in memory, if storage is off) until its reveal shows; coming back to the crates opens straight to it.
 */
type Unseen = { crate: string } & Opened;
/** The Forge Crate's, kept only for an item newer than the page: its row is gone once it's opened. */
type ForgeUnseen = { crate: typeof FORGE_CRATE_ID; roll?: undefined } & ForgeCrateOpened;
const UNSEEN_KEY = "hunchess-crate-unseen";
let unseenHere: Unseen | ForgeUnseen | null = null;
function setUnseen(u: Unseen | ForgeUnseen | null) {
  unseenHere = u;
  try {
    if (u) localStorage.setItem(UNSEEN_KEY, JSON.stringify(u));
    else localStorage.removeItem(UNSEEN_KEY);
  } catch {
    // No storage (private mode): memory alone keeps it while the app is open.
  }
}
function getUnseen(): Unseen | ForgeUnseen | null {
  try {
    const v = localStorage.getItem(UNSEEN_KEY);
    if (v) return JSON.parse(v) as Unseen | ForgeUnseen;
  } catch {
    // Fall back to memory.
  }
  return unseenHere;
}
/** In Done's place when the item is newer than this page (an installed app has no reload of its own): loads the page again at the crates, where its reveal shows. */
export const ReloadGo = ({ cls }: { cls: string }) => (
  <button type="button" class={`ff-button ${cls}`} onClick={() => pageLocation().assign("/shop?crates")}>
    ▶ {t("notices.reload")}
  </button>
);

/** A crate by its id: the Crates tab's own (a series crate: one you hold opens with a crate key, Nov 9), or a boss's (bought in its shop, picked at a level or won, held until you open it). */
const anyCrate = (id: string): CrateDef | undefined => crateDef(id) ?? bossCrateDef(id) ?? (isWelcomeCrate(id) ? WELCOME_CRATE : undefined);
const isBossCrate = (c: CrateDef): c is BossCrateDef => "boss" in c;
/** How many of a crate your locker holds, unopened (a boss crate's, or since Nov 9 a series crate's). */
const heldOf = (locker: { bossCrates?: Record<string, number>; seriesCrates?: Record<string, number> } | undefined, c: CrateDef) =>
  locker?.bossCrates?.[c.id] ?? locker?.seriesCrates?.[c.id] ?? 0;
/** Your crate keys (none before the locker loads). */
const keysOf = (locker: { keys?: number | null } | undefined) => locker?.keys ?? 0;
/**
 * The test switches ?fischer and ?shiny for a crate's roll (Nov 9): only where the server's TEST_SWITCHES is "1" (local, e2e,
 * staging) or on the dev server, never an admin's elsewhere (Eric: no admin special ability for opening). The server checks too.
 */
const crateSwitchesHere = () => import.meta.env.DEV || !!account().config?.testSwitches;
/**
 * `?tease=shoot|back|miss` (a test switch, Dec 6): a boss crate's opening teases that way (where its landing can tease, and a rider landing
 * always). As the page opened (the town's own steps can drop the query later); only where the crate switches apply.
 */
const TEASE_ASKED = (() => {
  const t = new URLSearchParams(drawingSearch()).get("tease");
  return TEASES.find((x) => x === t);
})();

/**
 * The Crates tab's and every crate page's background: plain while the shop's colors are off (`SHOP_COLORS`), else settings'
 * `CRATES_TAB.background` (Eric, Dec 6). `?cratesbg=blue|purple` in the address shows one anyway. As the page opened.
 */
const CRATES_BG = (() => {
  const b = new URLSearchParams(drawingSearch()).get("cratesbg");
  return b === "blue" || b === "purple" ? b : SHOP_COLORS ? CRATES_TAB.background : "plain";
})();

/** A crate's name with its series on a line of its own ("Beta Crate", then "Series 001"): no line ends on the " · ". */
function CrateName({ name }: { name: string }) {
  const [head, series] = name.split(" · ");
  return (
    <>
      {head}
      {series && (
        <>
          {" "}
          <span class="crate-series">{series}</span>
        </>
      )}
    </>
  );
}

/** Your crates and keys, and each crate's page: what's inside and the odds, and the button to open one. */
export function CratesPanel({ at, toSmith }: { /** The Forge Crate's "To the blacksmith" (Dec 30): the shop page's, where Chess Town can open. */ toSmith?: () => void; /** Opened at this crate's page (the reward card's "Open it now"), its Back the screen you came from. */ at?: string }) {
  const { profile } = useAccount();
  const locker = profile?.locker;
  // A crate you left during its spin opens straight to its reveal (unless that item's gone, e.g. deleted, or newer than this page).
  const [resume, setResume] = useState(() => {
    const u = getUnseen();
    if (!u?.roll || !anyCrate(u.crate) || !itemDef(u.item.def) || (locker && !locker.items.some((i) => i.id === u.item.id))) return null;
    return u;
  });
  // (Shown once: closed, its crate's Open opens the next one, never this reveal again. Dec 24.)
  const resumed = () => setResume(null);
  const [open, setOpen] = useState<CrateDef | null>(() => (resume && !isWelcomeCrate(resume.crate) ? anyCrate(resume.crate)! : ((!resume && at && anyCrate(at)) || null)));
  const [direct, setDirect] = useState(!resume && !!open);
  // The Welcome Crate row open (1 or 2); an unseen one's reveal resumes on its own row.
  const [resumeRow] = useState<number | null>(() => (resume && isWelcomeCrate(resume.crate) ? welcomeResumeRow(welcomeRowsNow(profile)) : null));
  const [welcomeOpen, setWelcomeOpen] = useState<number | null>(resumeRow);
  const welcome = welcomeRowsNow(profile);
  const [picking, setPicking] = useState(false);
  // A crate's page, and the boss crate choice, open at their top (you may have scrolled the list down to its row).
  useEffect(() => {
    if (open || welcomeOpen !== null || picking) window.scrollTo(0, 0);
  }, [open, welcomeOpen, picking]);
  const [showUnowned, setShowUnowned] = useState(readShowUnowned);
  // (The coin boost, Nov 26: its crate's dialog over the page.)
  const [boostOpen, setBoostOpen] = useState(false);
  // (The Forge Crate, Dec 17: its straight reveal over the page, once opened.)
  const [forgeOpen, setForgeOpen] = useState(() => {
    const u = getUnseen();
    return u?.crate === FORGE_CRATE_ID && !!itemDef(u.item.def) && !(locker && !locker.items.some((i) => i.id === u.item.id));
  });
  // (The Welcome Chest, Dec 23: drawn again as its page opens and closes, as its cards may have shown there.)
  useChestShown();
  const chest = chestWaits();
  if (picking) return <BossPickPage onBack={() => setPicking(false)} />;
  if (open) return <CratePage crate={open} resume={resume?.crate === open.id ? resume : undefined} direct={direct} onResumed={resumed} onBack={() => (resumed(), setDirect(false), setOpen(null))} />;
  if (welcomeOpen !== null) {
    const row = welcome.find((r) => r.n === welcomeOpen)!;
    return <WelcomePage row={row} resume={resumeRow !== null && welcomeOpen === resumeRow ? (resume ?? undefined) : undefined} onResumed={resumed} onBack={() => (resumed(), setWelcomeOpen(null))} />;
  }
  // The page, top to bottom (Eric, Nov 25: "refactor this page a bit"; docs/decisions/2026-11-25-crates-page-tidy.md): your keys and
  // crates; Ready to open (every crate you can open now: Welcome Crates still to open, the crates you hold, a boss crate to choose); your
  // boss tokens; More crates (the rest: each opens its page, odds and contents); and, admins only, the test grants at the very bottom.
  // Each crate is in one place: Ready to open while you hold it, More crates otherwise.
  const unseen = getUnseen();
  const welcomeShown = welcomeRowsShown(welcome, unseen && isWelcomeCrate(unseen.crate) ? welcomeResumeRow(welcome) : null);
  const bosses = BOSS_CRATES.filter((c) => adminTools() || heldOf(locker, c) > 0 || !adminFirst({ id: c.boss }));
  const heldBoss = bossCratesShown(bosses, (c) => heldOf(locker, c), false);
  // ("Show unowned" (Nov 24; every crate since Dec 2) covers the crates you don't hold, in More crates: the ones you hold are under Ready to open.)
  const moreBoss = showUnowned ? bosses.filter((c) => heldOf(locker, c) === 0) : [];
  const picks = locker?.bossPicks ?? 0;
  const pickRow = <BossPickRow picks={picks} onOpen={() => setPicking(true)} />;
  const readyWelcome = welcomeShown.filter((r) => r.state === "ready");
  // (The Claus Crate, Dec 17: Santa's prize, here only while you hold it; never in More crates, "Show unowned" or not.)
  const heldSeries = [...CRATES, MYTHIC_CRATE, CLAUS_CRATE].filter((c) => heldOf(locker, c) > 0);
  const opens = (c: CrateDef) => !!c.keyless || keysOf(locker) > 0;
  const boostCrates = locker?.boostCrates ?? 0;
  const boostRow = <BoostCrateRow held={boostCrates} onOpen={() => setBoostOpen(true)} />;
  // ("Nothing to open" counts only what opens: a Welcome Crate held below level 5, or a series crate with no key, is listed but can't;
  // reviews of #1012, N4 and D3.)
  // (The Item Forger quest's Forge Crate, Dec 17: under Ready to open while you hold it; once opened it's gone.)
  const forgeCrate = locker?.scoresheets?.crate?.status === "ready";
  const nothingReady = !readyWelcome.some((r) => r.canOpen) && !heldSeries.some(opens) && !heldBoss.length && !picks && !boostCrates && !forgeCrate && !chest;
  const welcomeRow = (row: WelcomeRowView) => <WelcomeRow key={`w${row.n}`} row={row} onOpen={() => setWelcomeOpen(row.n)} />;
  const seriesRow = (c: CrateDef) => <SeriesCrateRow key={c.id} crate={c} held={heldOf(locker, c)} bonus={locker?.bonusCrates?.[c.id] ?? 0} keys={keysOf(locker)} onOpen={() => setOpen(c)} />;
  const bossRow = (c: BossCrateDef) => <BossCrateRow key={c.id} crate={c} held={heldOf(locker, c)} bonus={locker?.bonusCrates?.[c.id] ?? 0} onOpen={() => setOpen(c)} />;
  return (
    // (Dec 6, Eric's pick: the treasure shelf on the arcade card's purple, or the crate room's blue; docs/decisions/2026-12-06-crates-tab-build.md.)
    <div class={`crates crates-tab crates-bg-${CRATES_BG}`} data-bg={CRATES_BG}>
      <CratesScore keys={locker?.keys ?? 0} minutes={locker?.boostMinutes ?? 0} levels={locker?.crateBonus ?? 0} />
      <section class="crates-section crates-ready" aria-label={t("crates.ready")}>
        {/* "Ready to open" centered, "Show unowned" at the row's right, its right edge on the crate rows' (Eric, Dec 6: "move show
            unowned to the top right next to ready to open"). Where the title wouldn't clear the box, it moves left. */}
        <div class="crates-ready-head">
          <h3 class="ff-title">{t("crates.ready")}</h3>
          <label class="show-unowned">
            <input
              type="checkbox"
              checked={showUnowned}
              onChange={(e) => {
                const on = e.currentTarget.checked;
                setShowUnowned(on);
                saveShowUnowned(on);
              }}
            />
            {t("crates.showUnowned")}
          </label>
        </div>
        {/* (What opens now first, then what you hold but can't open yet: a Welcome Crate below level 5, a crate with no key. Dec 23.) */}
        {readyWelcome.filter((r) => r.canOpen).map(welcomeRow)}
        {picks > 0 && pickRow}
        {heldSeries.filter(opens).map(seriesRow)}
        {boostCrates > 0 && boostRow}
        {chest && <WelcomeChestRow onOpen={() => showChest(true)} />}
        {forgeCrate && <ForgeCrateRow onOpen={() => setForgeOpen(true)} />}
        {heldBoss.map(bossRow)}
        {readyWelcome.filter((r) => !r.canOpen).map(welcomeRow)}
        {heldSeries.filter((c) => !opens(c)).map(seriesRow)}
        {nothingReady && <p class="small muted crates-none">{t("crates.nothing")}</p>}
      </section>
      <TokenStock tokens={locker?.tokens ?? {}} admin={adminTools()} />
      {/* More crates has no heading or line of its own since Eric's Dec 6 follow-up: under the tokens, the page's one gap, then the
          Welcome Crates still to earn and, with "Show unowned" ticked, the crates you don't hold. Empty, it takes no room. */}
      <section class="crates-section crates-more" aria-label={t("crates.more")}>
        {/* Welcome Crates still to earn (their meters filling: you're earning into them), then, with "Show unowned" only, every crate you
            don't hold: the series crates and the Mythic Crate (greyed, a padlock; their pages still show what's inside), the Coin Boost
            Crate and the boss crate choice with none (greyed), and the boss crates. (Eric, Dec 2: unticked, it "shouldn't be showing all
            these grayed out crates"; his exception to "nothing hidden" now covers every unowned crate, not only the boss crates of Nov 24.
            docs/decisions/2026-12-02-crates-show-unowned-all.md.) */}
        {welcomeShown.filter((r) => r.state !== "ready").map(welcomeRow)}
        {showUnowned && CRATES.filter((c) => heldOf(locker, c) === 0).map(seriesRow)}
        {showUnowned && heldOf(locker, MYTHIC_CRATE) === 0 && seriesRow(MYTHIC_CRATE)}
        {showUnowned && boostCrates === 0 && boostRow}
        {showUnowned && picks === 0 && pickRow}
        {/* (A boss in the game for admins first, Timber: his crate on an admin's list only, or one you hold.) */}
        {moreBoss.map(bossRow)}
      </section>
      {boostOpen && <BoostCrateDialog held={boostCrates} minutes={locker?.boostMinutes ?? 0} onClose={() => setBoostOpen(false)} />}
      {forgeOpen && <ForgeCrateOpening onClose={() => setForgeOpen(false)} toSmith={toSmith} />}
      {/* (Admins only, at the very bottom: the page above it is what every player sees. Eric, Nov 25.) */}
      {adminTools() && <AdminGrants />}
    </div>
  );
}

/**
 * The Crates tab's scoreboard (Eric, Dec 6: the arcade card's top part): your keys, the coin boost (its minutes, or "Off", greyed while
 * off and always there) and the Crate Bonus's level-ups, each a picture, a number and a label. The long lines are the cells' titles.
 */
function CratesScore({ keys, minutes, levels }: { keys: number; minutes: number; levels: number }) {
  return (
    <div class="crates-score">
      <span class="score-cell" data-testid="keys-stat" title={t("crates.crateKeys")}>
        <span class="score-art">
          <KeyArt />
        </span>
        <b>{keys}</b>
        <small>{t("crates.keys")}</small>
      </span>
      <span class={`score-cell${minutes > 0 ? "" : " off"}`} data-testid="boost-line" title={minutes > 0 ? t("crates.boostLine", { times: boostTimes(), n: minutes }) : t("crates.boostOff")}>
        <span class="score-art">
          <CoinBoostCrateArt />
        </span>
        <b>{minutes > 0 ? t("crates.min", { n: minutes }) : t("crates.off")}</b>
        <small>{t("crates.coinBoost")}</small>
      </span>
      <span class={`score-cell${levels > 0 ? "" : " off"}`} data-testid="crate-bonus-line" title={levels > 0 ? t("crates.bonusLine", { n: levels }) : t("crates.bonusNone")}>
        <span class="score-art">
          <CrateBonusArt />
        </span>
        <b>{levels}</b>
        <small>{t("crates.bonusLevels")}</small>
      </span>
    </div>
  );
}

/** "You have 2 (1 bonus)", "You have none". */
const heldWords = (n: number, bonus: number) => (!n ? t("crates.haveNone") : bonus ? t("crates.haveBonus", { n, bonus }) : t("crates.have", { n }));

/**
 * A series crate's row (Nov 9): how many you hold; a padlock while it can't be opened (none held, or no key but for the Claus Crate), greyed at
 * none. A keyless crate (the Claus Crate) says "No key needed" as the Forge Crate's row does, and a crate whose items never trade says so
 * (Dec 18, #1500's review S1 and N2).
 */
function SeriesCrateRow({ crate: c, held: n, bonus = 0, keys, onOpen }: { crate: CrateDef; held: number; bonus?: number; keys: number; onOpen: () => void }) {
  const { Crate } = CRATE_LOOKS[c.look];
  const locked = !n || (!keys && !c.keyless);
  return (
    <button type="button" class={`ff-window crate-row series-crate-row${n ? "" : " none"}${locked ? " locked" : ""}`} data-crate={c.id} data-held={n} onClick={onOpen}>
      <span class="crate-row-art">
        <Crate />
        {locked && (
          <span class="welcome-lock crate-lock">
            <Padlock />
          </span>
        )}
      </span>
      <span class="crate-row-text">
        <strong>
          <CrateName name={c.name} />
        </strong>
        <span class="crate-row-blurb">{crateBlurb(c)}</span>
        <span class="crate-row-held">{/* (How many are bonus ones, "You have 2 (1 bonus)", here since Dec 2: the crate's page no longer says how many you have.) */}
          {`${heldWords(n, bonus)} · ${c.keyless ? t("crates.noKey") : t("crates.items", { n: c.items.length })}`}</span>
        {/* (Its line says which items trade all the same, if any: the Claus Crate's Santa's Board, Dec 19. core crateTradeLine.) */}
        {neverTrades(c.id) && (
          <span>
            <NotTradeable says={() => tradeWords(c)} />
          </span>
        )}
      </span>
      <span class="ff-cursor" aria-hidden="true">
        ▶
      </span>
    </button>
  );
}

/** A boss crate's row (Eric, Nov 2: bought in its boss's shop, held until opened here): its boss's own crate (Dec 6), greyed at none. */
function BossCrateRow({ crate: c, held: n, bonus = 0, onOpen }: { crate: BossCrateDef; held: number; bonus?: number; onOpen: () => void }) {
  return (
    <button type="button" class={`ff-window crate-row boss-crate-row${n ? "" : " none"}`} data-crate={c.id} data-held={n} onClick={onOpen}>
      <BossCrateArt crate={c} />
      <span class="crate-row-text">
        <strong>{c.name}</strong>
        <span class="crate-row-blurb">{crateBlurb(c)}</span>
        <span class="crate-row-held">{heldWords(n, bonus)}</span>
      </span>
      <span class="ff-cursor" aria-hidden="true">
        ▶
      </span>
    </button>
  );
}

/** Where the Welcome Crates are (the locker's `welcome`; none earned yet for a guest or before the locker loads). */
const welcomeOf = (profile: ReturnType<typeof useAccount>["profile"]) =>
  profile?.locker?.welcome ?? { games: 0, next: WELCOME_GIFT.milestones[0] as number | null, unopened: 0, status: "locked" as const, notice: false };
/** Both Welcome Crate rows (Eric, Nov 6), from the account's locker: the rides in it are the HunChess ones (welcome-rows.ts). */
const welcomeRowsNow = (profile: ReturnType<typeof useAccount>["profile"]): WelcomeRowView[] => {
  const rides = (profile?.locker?.items ?? []).filter((i) => isHunchess(i.def)).map((i) => ({ id: i.id, def: i.def }));
  return welcomeRows(welcomeOf(profile), !!profile?.user.signedIn, rides, levelOf(profile?.xp ?? 0));
};

/** A Welcome Crate you hold but can't open yet (below level 5, Nov 27): greyed, with the padlock, under Ready to open. */
const welcomeHeld = (row: WelcomeRowView) => row.state === "ready" && !row.canOpen;

/** A Welcome Crate's meter: its bar filling, and "3/5" beside it (full at ready and opened). */
function WelcomeMeter({ row }: { row: WelcomeRowView }) {
  return (
    <span class="welcome-meter" role="progressbar" aria-label={t("crates.welcomeProgress", { n: row.n })} aria-valuemin={0} aria-valuemax={row.milestone} aria-valuenow={row.done}>
      <span class="welcome-bar">
        <span class="welcome-bar-fill" style={{ width: `${Math.round(row.fill * 100)}%` }} />
      </span>
      <span class="welcome-meter-text">{row.byLevel ? <Fit k="crates.levelMeter" vars={{ done: row.done, goal: row.milestone }} hold /> : row.meter}</span>
    </span>
  );
}

/** The padlock on a locked crate (drawn in a 24-unit box). */
export function Padlock() {
  return (
    <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" class="welcome-lock-icon">
      <path d="M7 10V7a5 5 0 0 1 10 0v3" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" />
      <rect x="4" y="10" width="16" height="11" rx="2.5" fill="currentColor" />
    </svg>
  );
}

/**
 * One of the two Welcome Crate rows in the Crates tab (Eric, Nov 6), both there from the start for every player (shown, not hidden):
 * the gold-and-black crate, its name, "Thank you for being an early tester!", "Not tradeable", its own meter and its state: locked (a
 * padlock, greyed a little: "Given on your first visit", "Finish 25 games to unlock"; a guest's "Sign in to get it", "Sign in to earn"),
 * ready ("Ready"; held below level 5, greyed with the padlock: "Reach level 5 to open"), or opened ("Opened" and its ride).
 */
function WelcomeRow({ row, onOpen }: { row: WelcomeRowView; onOpen: () => void }) {
  return (
    <button type="button" class={`ff-window crate-row welcome-crate-row ${row.state}${welcomeHeld(row) ? " locked level-locked" : ""}`} data-crate={WELCOME_CRATE.id} data-welcome={row.state} data-welcome-n={row.n} onClick={onOpen}>
      <span class="crate-row-art">
        <HunchessCrateArt />
        {(row.state === "locked" || welcomeHeld(row)) && (
          <span class="welcome-lock">
            <Padlock />
          </span>
        )}
      </span>
      <span class="crate-row-text">
        <strong>{t("crates.welcomeCrate", { n: row.n })}</strong>
        <span class="crate-row-blurb welcome-thanks">{t("crates.thanks")}</span>
        <WelcomeMeter row={row} />
        <span class="crate-row-held welcome-progress">{row.line}</span>
        {row.ride && <span class="small">{itemDef(row.ride.def)?.name}</span>}
        <span>
          <NotTradeable />
        </span>
      </span>
      <span class="ff-cursor" aria-hidden="true">
        ▶
      </span>
    </button>
  );
}

/**
 * How many boss tokens stand in a row: the fewest rows that hold `n` of them in `width` px, each as full as the others, so none is left
 * alone on the last (Dec 24: 13, then the 14th by itself). A coin is 42 px and the gap 4 (styles.css `.crates-tab .token-grid`); a column is
 * 52 px at most, so a count stays on its coin and two rows stand in the middle.
 */
export function tokenColumns(n: number, width: number): number {
  const most = Math.max(1, Math.floor((width + 4) / 46));
  const rows = Math.ceil(n / most);
  return Math.max(1, Math.ceil(n / Math.max(1, rows)));
}

/**
 * Your boss tokens (Nov 2, shops round 2), beside your keys and crates: every live boss's token with how many you have (greyed at
 * none: shown, not hidden), and any other boss's you hold (an admin's: Timber's, for admins first). From boss battles; spent on a
 * boss's crate in its shop in the town.
 */
function TokenStock({ tokens, admin }: { tokens: Record<string, number>; admin: boolean }) {
  const bosses = tokenBosses().filter((b) => admin || !!tokens[b.id] || isPlayable(b));
  const grid = useRef<HTMLDivElement>(null);
  const [cols, setCols] = useState(0);
  // (Before the first paint, and again as the page's width changes.)
  useLayoutEffect(() => {
    const el = grid.current;
    if (!el) return;
    const fit = () => setCols(tokenColumns(bosses.length, el.clientWidth));
    const ro = new ResizeObserver(fit);
    ro.observe(el);
    fit();
    return () => ro.disconnect();
  }, [bosses.length]);
  return (
    <section class="token-stock" aria-label={t("crates.tokens")}>
      <h3 class="ff-title">{t("crates.tokens")}</h3>
      <div class="token-grid" ref={grid} style={cols ? { gridTemplateColumns: `repeat(${cols}, minmax(0, 52px))`, justifyContent: "center" } : undefined}>
        {bosses.map((b) => {
          const n = tokens[b.id] ?? 0;
          return (
            <span key={b.id} class={`token-cell${n ? "" : " none"}`} data-boss={b.id} title={t("crates.tokenOf", { boss: tokenBossName(b.id) })}>
              <TokenArt boss={b.id} />
              <span class="token-count">{n}</span>
            </span>
          );
        })}
      </div>
    </section>
  );
}

/**
 * A level's boss crate to choose (Nov 9: every XP.bossCrateEvery-th level, 20th since Nov 20), always there (shown, not hidden): greyed with none to choose, "Choose your
 * boss crate" when one waits. Its page lists the live bosses' crates.
 */
const pickSays = (picks: number) => (!picks ? t("crates.pickNone") : picks === 1 ? t("crates.pickOne") : t("crates.pickMany", { n: picks }));
const PickTitle = ({ picks }: { picks: number }) => <FitWords words={pickSays(picks)} en={asEnglish(() => pickSays(picks))} />;
function BossPickRow({ picks, onOpen }: { picks: number; onOpen: () => void }) {
  const [first] = pickableBossCrates();
  return (
    <button type="button" class={`ff-window crate-row boss-pick-row${picks ? "" : " none"}`} data-picks={picks} onClick={onOpen}>
      {first ? (
        <BossCrateArt crate={first} />
      ) : (
        <span class="crate-row-art">
          <BetaCrateArt />
        </span>
      )}
      <span class="crate-row-text">
        <strong><PickTitle picks={picks} /></strong>
        <span class="crate-row-blurb">{t("crates.pickBlurb", { n: XP.bossCrateEvery })}</span>
        <span class="crate-row-held">{picks ? t("crates.toChoose", { n: picks }) : t("crates.noneToChoose")}</span>
      </span>
      <span class="ff-cursor" aria-hidden="true">
        ▶
      </span>
    </button>
  );
}

/** Choosing a level's boss crate (Nov 9): every live boss's crate, each a tap (greyed with none to choose); the answer under them. */
function BossPickPage({ onBack }: { onBack: () => void }) {
  // (A screen of its own: Back and the back gesture close it to the Crates list. Dec 21.)
  useInnerStep(onBack);
  const picks = useAccount().profile?.locker?.bossPicks ?? 0;
  const [busy, setBusy] = useState(false);
  const [said, setSaid] = useState<string | null>(null);
  const choose = (c: BossCrateDef) => {
    setBusy(true);
    setSaid(null);
    unlockAudio();
    play("menuSelect");
    void pickBossCrate(c.id)
      .then(() => setSaid(t("crates.picked", { crate: c.name })))
      .catch((e: unknown) => setSaid(wordsOf(e)))
      .finally(() => setBusy(false));
  };
  return (
    <div class={`crate-page boss-pick-page crates-backdrop crates-bg-${CRATES_BG}`}>
      <button type="button" class="btn btn-secondary btn-small" onClick={onBack}>
        <Fit k="crates.back" />
      </button>
      <h3 class="ff-title"><PickTitle picks={picks} /></h3>
      <p class="small boss-pick-said" aria-live="polite">
        {said ?? (picks ? t("crates.toChooseLine", { n: picks }) : t("crates.nextPick", { level: Math.ceil((levelNow() + 1) / XP.bossCrateEvery) * XP.bossCrateEvery }))}
      </p>
      <div class="boss-pick-grid">
        {pickableBossCrates().map((c) => (
          <button type="button" key={c.id} class="ff-window boss-pick" data-crate={c.id} disabled={!picks || busy} onClick={() => choose(c)}>
            <BossCrateArt crate={c} />
            <span class="boss-pick-name">{c.name}</span>
          </button>
        ))}
      </div>
    </div>
  );
}
/** Your level now (the profile's XP). */
const levelNow = () => levelOf(account().profile?.xp ?? 0);

/** Admins only: test grants to yourself (crate keys, any boss's tokens), for trying the boss crates (the server checks it's you). */
function AdminGrants() {
  const [boss, setBoss] = useState("tiger");
  // (Nov 25, Eric: "how do I get more crates?": any series crate or boss crate, 5 at a time.)
  const [crate, setCrate] = useState(CRATES[0]?.id ?? "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  /** The Abominable Snowman as a champion (Eric, Dec 27), as a win over him brings him out. */
  const [him, setHim] = useState<ChampionCopy | null>(null);
  const give = (body: { keys?: number; boss?: string; tokens?: number; crate?: string; crates?: number; boost?: number; crateBonus?: number; coins?: number }) => {
    setBusy(true);
    setError(null);
    void grantTestItems(body)
      .catch((e: unknown) => setError(e instanceof Error ? e.message : "Something went wrong."))
      .finally(() => setBusy(false));
  };
  return (
    <section class="admin-grants" aria-label="Admin test grants">
      <strong>Admin: test grants</strong>
      <div class="admin-grants-row">
        <button type="button" class="btn btn-secondary btn-small" disabled={busy} onClick={() => give({ keys: 1 })}>
          +1 crate key
        </button>
        {/* (Eric, Nov 9: up to 100 keys at once, now that every crate takes one: BOSS_TOKENS.keysGrantMax.) */}
        <button type="button" class="btn btn-secondary btn-small" disabled={busy} onClick={() => give({ keys: 100 })}>
          +100 crate keys
        </button>
        <button type="button" class="btn btn-secondary btn-small" disabled={busy} onClick={() => give({ coins: BOSS_TOKENS.coinsGrantMax })}>
          +{BOSS_TOKENS.coinsGrantMax.toLocaleString("en-US")} coins
        </button>
        <button
          type="button"
          class="btn btn-secondary btn-small"
          disabled={busy}
          onClick={() => {
            setBusy(true);
            setError(null);
            void grantSnowman()
              .then(setHim)
              .catch((e: unknown) => setError(e instanceof Error ? e.message : "Something went wrong."))
              .finally(() => setBusy(false));
          }}
        >
          Snowman champion
        </button>
        {him && <SnowmanWon got={him} up onUp={() => undefined} onSeen={() => setHim(null)} />}
      </div>
      <div class="admin-grants-row">
        <select aria-label="Boss" value={boss} onChange={(e) => setBoss((e.target as HTMLSelectElement).value)}>
          {tokenBosses().map((b) => (
            <option key={b.id} value={b.id}>
              {tokenBossName(b.id)}
            </option>
          ))}
        </select>
        <button type="button" class="btn btn-secondary btn-small" disabled={busy} onClick={() => give({ boss, tokens: 1 })}>
          +1 token
        </button>
        <button type="button" class="btn btn-secondary btn-small" disabled={busy} onClick={() => give({ boss, tokens: 3 })}>
          +3 tokens
        </button>
      </div>
      <div class="admin-grants-row">
        <select aria-label="Crate" value={crate} onChange={(e) => setCrate((e.target as HTMLSelectElement).value)}>
          {[...CRATES, MYTHIC_CRATE, CLAUS_CRATE, ...BOSS_CRATES].map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
        <button type="button" class="btn btn-secondary btn-small" disabled={busy || !crate} onClick={() => give({ crate, crates: 5 })}>
          +5 crates
        </button>
      </div>
      {/* (The coin boost, Nov 26: what a daily quest drops, to test the Crates tab and a boosted game.) */}
      <div class="admin-grants-row">
        <button type="button" class="btn btn-secondary btn-small" disabled={busy} onClick={() => give({ boost: 1 })}>
          +1 Coin Boost Crate
        </button>
        <button type="button" class="btn btn-secondary btn-small" disabled={busy} onClick={() => give({ crateBonus: 1 })}>
          +1 Crate Bonus
        </button>
      </div>
      {error && <p class="shop-error">{error}</p>}
    </section>
  );
}

/**
 * The crate room's tint (Eric, Dec 2: the crate page as a dark crate room in the crate's own color; docs/decisions/2026-12-02-crate-page-v2.md):
 * the series crates' blue, the Mythic Crate's purple, the Welcome Crate's gold, and each boss crate its boss's own. A boss crate not in
 * the list (a new boss) gets the series blue until it's given one.
 */
export const ROOM_TINT: Record<CrateLook, string> = { winter: "#2a3a9a", beta: "#2a3a9a", hunchess: "#6b4c12", mythic: "#5a2296", claus: "#1d5e36", spring: "#2f7d3a" };
const BOSS_ROOM_TINT: Record<string, string> = {
  tiger: "#a2541a",
  gardener: "#2e7a3c",
  alfil: "#8a6826",
  bigboy: "#9a2c2c",
  timber: "#6e4524",
  dash: "#a0761a",
  hollow: "#4c2a72",
  pig: "#9a466a",
  grex: "#22786a",
  gingerbread: "#8c5224",
  folio: "#36497e",
  smudgy: "#4a505e",
  clown: "#8a2a7c",
  birdie: "#24689c",
  bramble: "#a8660f",
};
const roomTint = (c: CrateDef) => (isBossCrate(c) ? (BOSS_ROOM_TINT[c.boss] ?? ROOM_TINT.beta) : ROOM_TINT[c.look]);

/**
 * The crate on its stage (Dec 2): a soft spotlight, faint rays, a glow and three twinkling sparkles behind the crate's real art, all
 * CSS (no frame loop: Eric, Oct 14, simple beats flashy). The back button sits in its top left corner, the gambling ring over its right.
 */
export function RoomStage({ art, onBack, onArt, className = "", back = "crates.back" }: { art: JSX.Element; onBack: () => void; onArt?: () => void; className?: string; back?: "crates.back" | "crates.backGo" }) {
  return (
    <div class={`crate-hero crate-stage${className}`}>
      <span class="stage-rays" aria-hidden="true" />
      <span class="stage-glow" aria-hidden="true" />
      <span class="stage-spark s1" aria-hidden="true">
        ✦
      </span>
      <span class="stage-spark s2" aria-hidden="true">
        ✧
      </span>
      <span class="stage-spark s3" aria-hidden="true">
        ✦
      </span>
      {onArt ? (
        <button type="button" class="crate-hero-art crate-art-btn" aria-label={t("crates.openThis")} onClick={onArt}>
          {art}
        </button>
      ) : (
        <span class="crate-hero-art">{art}</span>
      )}
      <button type="button" class="btn btn-secondary btn-small crate-back" onClick={onBack}>
        <Fit k={back} />
      </button>
    </div>
  );
}

/**
 * A boss crate's line on its boss's rides' colors (Eric, Dec 5): "Balloon Pup from this crate always comes in Pearl, Rainbow, Gold
 * Leaf, Aurora or Galaxy, each color equally likely. Rainbow, Gold Leaf, Aurora and Galaxy come from nowhere else."
 */
export function exclusiveColorsLine(crate: BossCrateDef): string {
  const names = BOSS_CRATE_RIDERS.exclusiveColors.map(colorWord);
  const only = BOSS_CRATE_RIDERS.exclusiveColors.filter((id) => EXCLUSIVE_COLORS.some((c) => c.id === id)).map(colorWord);
  const always = t("crates.exclusive", { ride: listed(crate.rides.map((id) => itemDef(id)!.name)), n: crate.rides.length, colors: listed(names, "or") });
  return only.length ? `${always} ${t("crates.exclusiveOnly", { colors: listed(only), n: only.length })}` : always;
}

/** A tier's row: "Epic present", "Rare supply box", "Common egg". */
const boxWord = (look: CrateLook, tier: PresentTier) => t(look === "winter" || look === "beta" || look === "spring" ? `crates.box.${look}` : "crates.box.other", { tier: tierWord(tier) });

/** A crate's items in one row's grid: by tier, then name (Legendary before Mythic in a Transcendent spin). */
export const byTierThenName = (a: string, b: string) => tierIndex(a) - tierIndex(b) || itemDef(a)!.name.localeCompare(itemDef(b)!.name);

/**
 * What's inside a crate (Eric, Dec 2): one row per tier it holds (its supply boxes or presents, and the Transcendent spin), each with
 * its gem in the tier's color, its chance and how many items it holds. A tap opens the tier's items beneath as tiles (each the item's
 * own art and name; a tap on one previews it), and a second tap closes it. Every row starts closed and nothing is stored, so leaving
 * the page closes them all again ("always reset when you get out of the page").
 */
function CrateInside({ crate, onPeek }: { crate: CrateDef; onPeek: (it: PeekItem) => void }) {
  const [shown, setShown] = useState<ReadonlySet<string>>(() => new Set());
  const toggle = (tier: string) =>
    setShown((s) => {
      const next = new Set(s);
      if (!next.delete(tier)) next.add(tier);
      return next;
    });
  return (
    <section class="crate-inside" aria-label={t("crates.inside")}>
      <h3 class="crate-inside-head">{t("crates.inside")}</h3>
      {liveStrip(crate).map(({ tier }) => {
        const spin = tier === FISCHER;
        // (A boss crate's rider tile, Dec 5: one of its riders, each equally likely.)
        const rider = tier === RIDER;
        const defs = (spin ? fischerOdds(crate).map((x) => x.item) : rider ? crate.riders! : presentItems(crate, tier)).slice().sort(byTierThenName);
        const chance = presentChance(crate, tier);
        const n = defs.length;
        const count = t("crates.items", { n });
        const open = shown.has(tier);
        return (
          <Fragment key={tier}>
            <button
              type="button"
              class={`tier-row${spin ? " tier-spin" : ""}${open ? " open" : ""}`}
              style={{ "--tier": spin ? "#fbbf24" : tierInfo(rider ? "mythic" : (tier as PresentTier)).color }}
              data-tier={tier}
              aria-expanded={open}
              onClick={() => toggle(tier)}
            >
              <span class="tier-gem" aria-hidden="true" />
              <span class="tier-text">
                <strong>{spin ? t("crates.spin") : rider ? t("crates.rider") : boxWord(crate.look, tier as PresentTier)}</strong>
                <span class="tier-line">{spin ? t("crates.spinLine", { items: count }) : n > 1 ? t("crates.each", { items: count, chance: pct(chance / n) }) : count}</span>
              </span>
              <span class="tier-pct">{pct(chance)}</span>
              <span class="tier-chev" aria-hidden="true">
                ›
              </span>
            </button>
            {open && (
              <div class="tier-items" data-tier={tier}>
                {defs.map((def) => {
                  const d = itemDef(def)!;
                  // (A boss crate's own rides in Rainbow, one of the exclusive colors it always comes in: the review, Dec 5.)
                  const ride = (crate as Partial<BossCrateDef>).rides?.includes(def);
                  const finish = { def, color: ride ? "rainbow" : "red", color2: "emerald", blemish: 12, seed: 1 };
                  return (
                    <button type="button" key={def} class={`crate-tile${frameClass(d.tier)}`} aria-label={t("locker.preview", { item: d.name })} onClick={() => onPeek(finish)}>
                      <span class="crate-tile-art">
                        <ItemArt def={def} finish={finish} />
                      </span>
                      <span class="crate-tile-name">{d.name}</span>
                      {/* (A spin's items aren't equally likely, so each says its own chance; a box's are, its row says "each".) */}
                      {spin && <span class="crate-tile-pct">{pct(itemChance(crate, def))}</span>}
                    </button>
                  );
                })}
              </div>
            )}
          </Fragment>
        );
      })}
    </section>
  );
}

/**
 * A crate's page, the crate room (Eric, Dec 2; docs/decisions/2026-12-02-crate-page-v2.md): the crate on its stage, its name, the gold
 * Open (greyed with its reason when it can't open), what's inside by tier, the bonus crate's odds and Colors and purity, closed. With
 * everything closed it fits a phone's screen.
 */
function CratePage({ crate, resume, direct = false, onResumed, onBack }: { crate: CrateDef; resume?: Unseen; direct?: boolean; /** Its opening closed: `resume` has been shown. */ onResumed: () => void; onBack: () => void }) {
  // (A screen of its own: Back and the back gesture close it to the Crates list. Dec 21. `direct`, the same for this page's whole life:
  // the layer opened at it, so Back is the layer's, to the screen you came from.)
  if (!direct) useInnerStep(onBack);
  // A boss crate opens only one you hold (the server's, once each), never with a test switch; a series crate one you hold, with a key.
  const boss = isBossCrate(crate) ? crate : null;
  const { profile } = useAccount();
  const locker = profile?.locker;
  // (An admin's bonus pool has the bosses not yet released too, as the server rolls it: bonusPool(admin). #923's review, Nov 25.)
  const admin = adminTools();
  const held = heldOf(locker, crate);
  const keys = keysOf(locker);
  // (The Claus Crate, Dec 17: Santa's prize opens with no key.)
  const keyless = !boss && !!crate.keyless;
  const canOpen = boss || keyless ? held > 0 : held > 0 && keys > 0;
  const [peek, openPeek] = usePeek();
  // Test switches (the server checks too): ?fischer=1, ?shiny=1 force the roll, until changed with the boxes below; only where the
  // server's TEST_SWITCHES is on (crateSwitchesHere). (Read on every render: whether you may is known once the config is.)
  const [fischerSet, setForceFischer] = useState<boolean | null>(null);
  const [shinySet, setForceShiny] = useState<boolean | null>(null);
  const forceFischer = crateSwitchesHere() && (fischerSet ?? testParams().get("fischer") === "1");
  const forceShiny = crateSwitchesHere() && (shinySet ?? testParams().get("shiny") === "1");
  // (?bonus=1: a bonus crate for sure, its crate rolled; ?bonus=<crate id>: that one; ?bonus=0 or none: no bonus. Nov 24.)
  const [bonusSet, setForceBonus] = useState<boolean | null>(null);
  const bonusParam = testParams().get("bonus") === "0" ? null : testParams().get("bonus");
  const forceBonus: true | string | undefined = !crateSwitchesHere()
    ? undefined
    : bonusSet === false
      ? undefined
      : bonusSet === true
        ? (bonusParam && bonusParam !== "1" ? bonusParam : true)
        : bonusParam === "1"
          ? true
          : bonusParam || undefined;
  const bonusHeld = locker?.bonusCrates?.[crate.id] ?? 0;
  // (How many of them are bonus ones, in the pop-up a boss crate's tap asks: "You have 2 (1 bonus)". Nov 24.)
  const askHave = bonusHeld ? t("crates.askHaveBonus", { n: held, bonus: bonusHeld }) : t("crates.askHave", { n: held });
  // Why Open is greyed, on the button under its label (Dec 2: "You have N" is gone from the page, as the Crates tab shows it).
  const why = canOpen
    ? null
    : boss
      ? t("crates.whyBoss", { boss: whose(tokenBossName(boss.boss)) })
      : !held
        ? crate.id === MYTHIC_CRATE.id
          ? t("crates.whyMythic")
          : keyless
            ? t("crates.whyClaus")
            : t("crates.whyNone")
        : t("crates.whyKey", { every: everyLevelWords(XP.levelRewardEvery), price: priceNow("key") });
  const [opening, setOpening] = useState(!!resume);
  // The pop-up a tap on the crate's art asks first (Open this crate?), shown only when the crate can open.
  const [askOpen, setAskOpen] = useState(false);
  // (The opening's sounds made ahead in the sound worker as its page opens, once sound is on: before the Open's tap.)
  useEffect(() => warmCrateSounds(), []);
  // Escape closes the pop-up, and only it: captured here so the shop's own Escape (back) doesn't also run.
  useLayoutEffect(() => {
    if (!askOpen) return;
    const esc = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      e.stopPropagation();
      setAskOpen(false);
    };
    window.addEventListener("keydown", esc, true);
    return () => window.removeEventListener("keydown", esc, true);
  }, [askOpen]);
  // The Open: a tap on the button or the pop-up's Open, the same.
  const startOpen = () => {
    // (A tap: the moment a phone allows sound, so the strip's clicks are heard.)
    openTap();
    setOpening(true);
  };
  // Only bonus crates from before Dec 23 held: the next opening rolls no bonus, and the page says so. (Ordinary ones open first. Held still
  // while an opening plays: the odds' rows aren't drawn again on its first frames, see CrateOdds.)
  const rollsNone = useRef(false);
  if (!opening) rollsNone.current = held > 0 && bonusHeld === held;
  const look = CRATE_LOOKS[crate.look];
  const label = boss || keyless ? t("crates.openGo") : t("crates.openKey");
  return (
    <div class={`crate-page crate-room crates-backdrop crates-bg-${CRATES_BG}`} style={{ "--room": roomTint(crate) }}>
      {peek}
      {/* (The opening on its own layer over this page, which stays as it is under it: Nov 24.) */}
      {opening && (
        <CrateOpening
          crate={crate}
          force={boss ? {} : { fischer: forceFischer, shiny: forceShiny, ...(forceBonus ? { bonus: forceBonus } : {}) }}
          resume={resume}
          onClose={() => (setOpening(false), onResumed())}
        />
      )}
      <RoomStage art={boss ? <BossCrateArt crate={boss} /> : <look.Crate />} onBack={onBack} onArt={canOpen ? () => setAskOpen(true) : undefined} />
      <h2 class="crate-title">
        <CrateName name={crate.name} />
      </h2>
      {/* (A crate whose items never trade, under its name as on the Welcome Crate's page: the Claus Crate's, Dec 18.) */}
      {neverTrades(crate.id) && <NotTradeable says={() => tradeWords(crate)} />}
      {/* (Greyed with its reason when it can't open: shown, not hidden. Its name is its label; the reason describes it.) */}
      <button type="button" class="ff-button crate-open-btn" disabled={!canOpen} aria-label={label} aria-describedby={why ? "crate-open-why" : undefined} onClick={startOpen}>
        <span class="crate-open-label">{label}</span>
        {why && (
          <span class="crate-open-why" id="crate-open-why">
            {why}
          </span>
        )}
      </button>
      {askOpen && (
        <div class="crate-confirm-overlay" onClick={() => setAskOpen(false)}>
          <Confirm
            heading={t("crates.ask")}
            note={boss || keyless ? askHave : t("crates.askKey")}
            go={t("crates.open")}
            onCancel={() => setAskOpen(false)}
            onGo={() => {
              setAskOpen(false);
              startOpen();
            }}
          />
        </div>
      )}
      <CrateOdds crate={crate} admin={admin} rollsNone={rollsNone.current} onPeek={openPeek} />
      {!boss && crateSwitchesHere() && (
        <div class="test-switches">
          <span class="muted small">Testing:</span>
          <label class="check small">
            <input type="checkbox" checked={forceFischer} onChange={(e) => setForceFischer(e.currentTarget.checked)} /> Land on Transcendent
          </label>
          <label class="check small">
            <input type="checkbox" checked={forceShiny} onChange={(e) => setForceShiny(e.currentTarget.checked)} /> Shiny
          </label>
          <label class="check small">
            <input type="checkbox" checked={!!forceBonus} onChange={(e) => setForceBonus(e.currentTarget.checked)} /> Bonus crate
          </label>
        </div>
      )}
    </div>
  );
}

/** "Purity 90-98.9% ✦: 0.376%": a band's words, kept as wide as the English ones. */
function PurityBand({ low, high, weight }: (typeof PURITY_BANDS)[number]) {
  const star = low >= 90;
  const range = `${low === high ? "" : `${num(low)}-`}${percent(high)}`;
  const vars = { range, odds: purityOdds(weight) };
  const mark = { star: star ? "\0" : "" };
  return (
    <FitWords
      words={t("crates.purityBand", { ...vars, ...mark })}
      en={inEnglish("crates.purityBand", { range, odds: purityOdds(weight, 100, true), ...mark })}
      drawn={star ? rich("crates.purityBand", { star: <Glyph id="sparkle" label={t("locker.shinyMark")} class="glyph-after" /> }, vars) : undefined}
    />
  );
}

/** "Colors and purity", every crate page's last closed row (and the Welcome Chest's). It starts closed, and its choice isn't stored (Eric, Dec 2: every section closes again when you leave the page). */
export function ColorsAndPurity({ crate, admin }: { crate: CrateDef; admin: boolean }) {
  const [colorsOpen, setColorsOpen] = useState(false);
  return (
    <details class="odds-more odds-colors" open={colorsOpen}>
      <summary
        onClick={(e) => {
          e.preventDefault();
          setColorsOpen(!colorsOpen);
        }}
      >
        <span>{t("crates.colors")}</span>
        <span class="tier-chev" aria-hidden="true">
          ›
        </span>
      </summary>
      <p class="small">{rich("crates.colorsAbout", { star: <Glyph id="sparkle" /> }, { odds: purityOdds(PURITY_EXACT) })}</p>
      {isBossCrate(crate) && <p class="small odds-exclusive">{exclusiveColorsLine(crate)}</p>}
      {ownColorsWords(crate) && <p class="small odds-exclusive">{ownColorsWords(crate)}</p>}
      <div class="color-odds">
        {ITEM_COLORS.map((c) => (
          <span key={c.id} class="color-chip">
            <i style={{ background: c.hex2 ? `linear-gradient(135deg, ${c.hex}, ${c.hex2}, ${c.hex})` : c.hex }} />
            <Fit k="crates.colorChance" vars={{ color: colorWord(c.id), odds: percent(c.weight) }} en={`${c.name} ${c.weight}%`} hold="least" room={[2, 4]} />
          </span>
        ))}
      </div>
      <div class="color-odds">
        {PURITY_BANDS.map((b) => (
          <span key={b.low} class="color-chip">
            <PurityBand {...b} />
          </span>
        ))}
      </div>
      {/* Scoresheets (Dec 17): a forgeable item's chance of its own etching, and the tiers' (core crateEtchingOddsLine), where they're open.
          A section of this panel, not a row of its own: one more closed row pushed the closed page past a 390 × 844 phone. */}
      {(TRACKERS.enabled || admin) && !FORGE_EXCLUDED_CRATES.includes(crate.id) && (
        <div class="odds-etchings" data-testid="crate-etching-odds">
          <h4 class="odds-sub">{t("crates.etchings", { chance: percent(Number((TRACKERS.crateChance * 100).toFixed(2))) })}</h4>
          <p class="small">{etchingOdds(crate)}</p>
        </div>
      )}
    </details>
  );
}

/**
 * A crate's odds: what's inside, the bonus crates, and the colors and purity (Dec 2). Memoized by the crate (and whether you're an admin, for the
 * bonus line): the page round it draws again as an opening starts and as its answer brings your locker back, and these rows (an item's
 * picture each) are the same each time. Drawn again then, they took the phone's main thread on the opening's first frames (Eric, Dec 2:
 * "wonky right when the animation starts"; docs/decisions/2026-12-02-crate-open-start.md).
 */
const CrateOdds = memo(
  function CrateOdds({ crate, admin, rollsNone, onPeek }: { crate: CrateDef; admin: boolean; rollsNone: boolean; onPeek: (it: PeekItem) => void }) {
    // (The bonus crate's odds in their own closed row under the tiers, the director's review of the stills, Dec 2: five lines of small print
    // mid-page pushed Colors and purity to the screen's edge. The same words, opened with a tap, and closed again on leaving.)
    const [bonusOpen, setBonusOpen] = useState(false);
    const bonusCrates = bonusPool(admin).length;
    return (
      <>
      <CrateInside crate={crate} onPeek={onPeek} />
      {/* The bonus crate (Nov 24): one plain line, the same as the Handbook's (core bonusOddsLine). */}
      {rollsNone ? (
        <p class="odds-more odds-bonus none">{t("crates.bonusHeld")}</p>
      ) : (
        <details class="odds-more odds-bonus" open={bonusOpen}>
          <summary
            onClick={(e) => {
              e.preventDefault();
              setBonusOpen(!bonusOpen);
            }}
          >
            <span>{bonusCrates > 0 && CRATE_BONUS.chance > 0 ? t("crates.bonusItemAt", { chance: pct(CRATE_BONUS.chance) }) : t("crates.bonusItem")}</span>
            <span class="tier-chev" aria-hidden="true">
              ›
            </span>
          </summary>
          <p class="small crate-bonus-odds">{bonusOddsWords(bonusCrates)}</p>
        </details>
      )}
      <ColorsAndPurity crate={crate} admin={admin} />
      </>
    );
  },
  // (`onPeek` is new each time the page draws, and always opens the same preview: only the crate and the bonus line matter.)
  (a, b) => a.crate === b.crate && a.admin === b.admin && a.rollsNone === b.rollsNone,
);

/**
 * A Welcome Crate's page (Eric, Nov 6): the crate, its name, "Thank you for being an early tester!", "Not tradeable", its meter and state
 * (its row's line: "Finish 25 games to unlock", "Reach level 5 to open", "Ready", "Opened" with its ride), and every ride it can give (each equally likely), in the HunChess colorway,
 * with no purity anywhere. "▶ Open" opens a ready one (greyed until then, and once it's opened), with the Crates tab's own strip and reveal.
 */
function WelcomePage({ row, resume, onResumed, onBack }: { row: WelcomeRowView; resume?: Unseen; onResumed: () => void; onBack: () => void }) {
  // (A screen of its own: Back and the back gesture close it to the Crates list. Dec 21.)
  useInnerStep(onBack);
  const [opening, setOpening] = useState(!!resume);
  const [peek, openPeek] = usePeek();
  useEffect(() => warmCrateSounds(), []);
  return (
    <div class={`crate-page crate-room welcome-page crates-backdrop crates-bg-${CRATES_BG}`} style={{ "--room": ROOM_TINT.hunchess }}>
      {peek}
      {opening && <CrateOpening crate={WELCOME_CRATE} force={{}} resume={resume} onClose={() => (setOpening(false), onResumed())} />}
      {/* (The crate room as every crate's page, Dec 2: the stage, then its name and state in its gold and black.) */}
      <div class={`welcome-crate-hero ${row.state}${welcomeHeld(row) ? " locked level-locked" : ""}`}>
        <RoomStage
          art={
            <>
              <HunchessCrateArt />
              {(row.state === "locked" || welcomeHeld(row)) && (
                <span class="welcome-lock">
                  <Padlock />
                </span>
              )}
            </>
          }
          onBack={onBack}
        />
        <h2 class="crate-title">{t("crates.welcomeCrate", { n: row.n })}</h2>
        <span class="small welcome-thanks">{t("crates.thanks")}</span>
        <NotTradeable />
        <WelcomeMeter row={row} />
        <span class="small crate-held welcome-progress" data-welcome={row.state}>
          {row.line}
        </span>
        {row.ride && <span class="small">{itemDef(row.ride.def)?.name}</span>}
      </div>
      <button
        type="button"
        class="ff-button crate-open-btn"
        disabled={!row.canOpen}
        onClick={() => {
          openTap();
          setOpening(true);
        }}
      >
        {t("crates.openGo")}
      </button>
      <p class="small muted">
        {t("crates.welcomeAbout", { n: WELCOME_GIFT.milestones[1] })}
      </p>
      <h3 class="ff-title">{t("crates.rides")}</h3>
      <div class="odds-list">
        {WELCOME_CRATE.items.map((def) => {
          const d = itemDef(def)!;
          const finish = { def, ...HUNCHESS_FINISH, seed: 1 };
          return (
            <button type="button" key={def} class="odds-row odds-item" style={{ "--tier": "#f2c14e" }} aria-label={t("locker.preview", { item: d.name })} onClick={() => openPeek(finish)}>
              <span class={`odds-art${frameClass(d.tier)}`}>
                <ItemArt def={def} finish={finish} />
                <PeekIcon />
              </span>
              <span class="odds-text">
                <strong>{d.name}</strong>
              </span>
              <span class="odds-pct">{pct(1 / WELCOME_CRATE.items.length)}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

// ---------------- The Forge Crate (the Item Forger quest's, Dec 17) ----------------

/** The Forge Crate's row under Ready to open (Dec 17): its art, its name, what it holds, and that it needs no key. */
function ForgeCrateRow({ onOpen }: { onOpen: () => void }) {
  return (
    <button type="button" class="ff-window crate-row forge-crate-row" data-crate={FORGE_CRATE_ID} onClick={onOpen}>
      <span class="crate-row-art">
        <ForgeCrateArt />
      </span>
      <span class="crate-row-text">
        <strong>{FORGE_CRATE_NAME}</strong>
        <span class="crate-row-blurb">{t("crates.forgeBlurb")}</span>
        <span class="crate-row-held">{t("crates.haveOne")}</span>
      </span>
      <span class="ff-cursor" aria-hidden="true">
        ▶
      </span>
    </button>
  );
}

/** The Welcome Chest's row under Ready to open (Dec 23), while it waits: it opens the chest's own page (welcome-chest/ChestPage.tsx). */
function WelcomeChestRow({ onOpen }: { onOpen: () => void }) {
  return (
    <button type="button" class="ff-window crate-row" data-crate={WELCOME_CHEST_ID} onClick={onOpen}>
      <span class="crate-row-art">
        <WelcomeChestArt />
      </span>
      <span class="crate-row-text">
        <strong>{t("tutorials.chest")}</strong>
        <span class="crate-row-blurb">{t("crates.chestBlurb")}</span>
        <span class="crate-row-held">{t("crates.haveOne")}</span>
      </span>
      <span class="ff-cursor" aria-hidden="true">
        ▶
      </span>
    </button>
  );
}

/**
 * Opening the Forge Crate (Eric, Dec 16 night: "I don't think it needs like a shuffle thing for it"): the server's one item straight on the
 * crate opening's layer as its reveal card, with "Not tradeable" and where it's from. Wear, or Done; no Open another (there's only one).
 * A refusal says the server's line with OK; an answer that never came has Try again too, which shows the same item (the server keeps it).
 */
export function ForgeCrateOpening({ onClose, toSmith, scene }: { onClose: () => void; /** Its third button (Dec 30): on to the blacksmith with the item. */ toSmith?: () => void; /** A scene's (scenes.ts `forge-crate-reveal`): its copy, with no server. */ scene?: ForgeCrateOpened }) {
  const [got, setGot] = useState<ForgeCrateOpened | null>(scene ?? null);
  const [error, setError] = useState<string | null>(null);
  const [lost, setLost] = useState(false);
  const [tries, setTries] = useState(0);
  useEffect(() => {
    if (scene) return;
    openTap();
    let live = true;
    setError(null);
    setLost(false);
    // (`?etch` asks for its etching roll where the server's test switches are on, as a crate's opening does.)
    void openForgeCrate(crateSwitchesHere() && testParams().has("etch"))
      .then((r) => {
        const known = !!itemDef(r.item.def);
        // (Newer than this page: kept, so the crates open it again once the page is loaded again; the server answers the same copy.)
        if (!known) setUnseen({ crate: FORGE_CRATE_ID, ...r });
        else if (getUnseen()?.crate === FORGE_CRATE_ID) setUnseen(null);
        if (!live) return;
        if (!known) return setError(t("crates.reload"));
        setGot(r);
        // (Home's "Quest complete!" is done with, wherever the crate was opened: home, the Shop or the blacksmith's picker.)
        void forgerNoticeSeen();
      })
      .catch((e: unknown) => live && (setError(wordsOf(e, "crates.cantOpenIt")), setLost(answerLost(e))));
    return () => {
      live = false;
    };
  }, [tries]);
  const [held, setHeld] = useState(0);
  const back = () => !!(got || error) && (onClose(), true);
  // (As a crate opening's still reveal: its head (the name, "Opening…" or the server's line), then the card on the stage's room.)
  return (
    <OpenLayer label={FORGE_CRATE_NAME} back={back}>
      {/* (Outside Chess Town too, Dec 30: Back closes it, not the page under it. While its item is on the way there's nothing to close yet, so
          the step Back took is put back: a new BackStep.) */}
      <BackStep key={held} onClose={() => back() || setHeld((n) => n + 1)} />
      <div class="cox-head">
        <h2 class="ff-title">{FORGE_CRATE_NAME}</h2>
        <p class={`cox-status${error ? " error" : ""}`} aria-live="polite">
          {error ?? (got ? "" : t("crates.opening"))}
        </p>
      </div>
      <div class="cox-room" data-testid="forge-crate-open">
        <div class="cox-stages">
          {got && <Reveal item={got.item} etching={got.etching} again={false} forge toSmith={toSmith} onAgain={onClose} onClose={onClose} />}
          {error && (
            <div class="reveal-actions">
              {error === t("crates.reload") ? (
                <ReloadGo cls="small" />
              ) : (
                <>
                  {lost && (
                    <button type="button" class="ff-button small" onClick={() => setTries((n) => n + 1)}>
                      ▶ {t("common.tryAgainButton")}
                    </button>
                  )}
                  <button type="button" class="ff-button small" onClick={onClose}>
                    {t("crates.okGo")}
                  </button>
                </>
              )}
            </div>
          )}
        </div>
      </div>
    </OpenLayer>
  );
}

// ---------------- Opening ----------------

export type Tile =
  | { kind: "item"; def: string; finish: { color: string; color2?: string; blemish: number; seed: number } }
  | { kind: "present"; tier: PresentTier }
  | { kind: "fischer" }
  // (A boss crate's rider tile, Dec 5: a crate rider's shape in shadow; `pawn`, with a pawn on it (the mockup's row B, which the game
  // draws since the review, Dec 5; without it the ride alone, row A); its real colors under the shadow, shown if the strip lands on it.)
  | { kind: "rider"; def: string; pawn: boolean; finish: { color: string; color2?: string; blemish: number; seed: number } };

function pickWeighted<T extends { weight: number }>(list: readonly T[]): T {
  let r = Math.random() * list.reduce((s, x) => s + x.weight, 0);
  for (const x of list) if ((r -= x.weight) < 0) return x;
  return list[list.length - 1]!;
}

/** A decoy's look, by the real color and purity odds (so the strip doesn't make a shiny look common). */
const decoyFinish = () => ({ color: pickWeighted(ITEM_COLORS).id, color2: pickWeighted(ITEM_COLORS).id, blemish: rollBlemish(Math.random), seed: Math.floor(Math.random() * 2 ** 31) });

/** A strip of tiles: decoys drawn by `pick`, the result at `land`. */
function stripTiles(pick: () => Tile, landTile: Tile, length: number, land: number): Tile[] {
  return Array.from({ length }, (_, i) => (i === land ? landTile : pick()));
}

/**
 * A boss crate's rider tile (Dec 5): one of its riders in shadow, with the pawn on it (the mockup's row B; the review, Dec 5: alone, the
 * flat three read as bars), its finish a decoy's unless it's the winner.
 */
const riderTile = (def: string, finish: Extract<Tile, { kind: "rider" }>["finish"] = decoyFinish()): Tile => ({ kind: "rider", def, pawn: true, finish });

/** The crate's strip: presents by the odds, Fischer Random and the rider tile a little more often than they land (to tease). */
const presentTile = (crate: CrateDef) => (): Tile => {
  const { tier } = pickWeighted(liveStrip(crate).map((x) => (x.tier === FISCHER || x.tier === RIDER ? { ...x, weight: x.weight * 3 } : x)));
  if (tier === FISCHER) return { kind: "fischer" };
  if (tier === RIDER) return riderTile(crate.riders![Math.floor(Math.random() * crate.riders!.length)]!);
  return { kind: "present", tier };
};
/** A boss crate's own ride's color in a decoy or a preview: one of its exclusive colors (the review, Dec 5: it comes in no other). */
const bossRideColor = () => BOSS_CRATE_RIDERS.exclusiveColors[Math.floor(Math.random() * BOSS_CRATE_RIDERS.exclusiveColors.length)]!;
/** A second spin's decoys: the crate's Transcendent items by their odds. */
const itemTile = (crate: CrateDef) => {
  const list = fischerOdds(crate);
  const { rides } = crate as Partial<BossCrateDef>;
  return (): Tile => {
    const def = pickWeighted(list).item;
    // (A HunChess ride's decoy in its own finish: no blotches, no other colors. A boss crate's own ride in one of its exclusive colors.)
    if (isHunchess(def)) return { kind: "item", def, finish: { ...HUNCHESS_FINISH, seed: 1 } };
    const finish = decoyFinish();
    // (An item with colors of its own, the Carrot sword: a decoy in one of them, by their odds.)
    const own = ownColors(def);
    return { kind: "item", def, finish: rides?.includes(def) ? { ...finish, color: bossRideColor() } : own ? { ...finish, color: pickWeighted(own).id } : finish };
  };
};

/**
 * One strip tile, drawn again only when its own tile changes (Nov 27, the smoother opening): the server's answer changes only the
 * winning tile, so the other 45 (and their 45 blurred copies) aren't redrawn on the frames just before the spin.
 */
export const TileView = memo(TileDrawing, (a, b) => a.tile === b.tile && a.look === b.look);
function TileDrawing({ tile, look }: { tile: Tile; look: CrateLook }) {
  if (tile.kind === "rider") {
    return (
      <span class="spin-tile rider" style={{ "--tier": tierInfo("mythic").color }}>
        <span class="rider-dark" />
        <span class="rider-art">
          <span class="rider-fill">
            <ItemArt def={tile.def} finish={tile.finish} bare={!tile.pawn} />
          </span>
          <span class="rider-shade">
            <ItemArt def={tile.def} finish={tile.finish} bare={!tile.pawn} />
          </span>
          <span class="rider-flash" />
        </span>
        <span class="spin-tile-name rider-names">
          <span class="rider-q">???</span>
          <span class="rider-n">{itemDef(tile.def)!.name}</span>
        </span>
      </span>
    );
  }
  if (tile.kind === "fischer") {
    return (
      <span class="spin-tile fischer">
        <TranscendentArt />
        <span class="spin-tile-name">{t("crates.transcendent")}</span>
      </span>
    );
  }
  if (tile.kind === "present") {
    const t = tierInfo(tile.tier);
    const { Box } = CRATE_LOOKS[look];
    return (
      <span class="spin-tile present" style={{ "--tier": t.color }}>
        <Box color={t.color} />
        <span class="spin-tile-name">{t.name}</span>
      </span>
    );
  }
  const d = itemDef(tile.def)!;
  return (
    <span class="spin-tile" style={{ "--tier": tierInfo(d.tier).color }}>
      <ItemArt def={tile.def} finish={tile.finish} />
      <span class="spin-tile-name">{d.name}</span>
    </span>
  );
}

/**
 * Opening a crate: the server rolls, the strip spins to a tier's present, which unwraps straight to the reveal; or
 * to Fischer Random, which gets its banner and a second spin among its items before the reveal.
 */
/**
 * Each boss's own crate, as its shop room draws it on the counter, by its boss's id (Eric, Dec 6): its first idle frame, baked to a small
 * picture by scripts/bake-boss-crates.ts (a few hundred bytes each, so the Crates tab never loads a room's art for it).
 */
const BOSS_CRATE_PICS: Readonly<Record<string, string>> = Object.fromEntries(
  Object.entries(import.meta.glob<string>("../town/shops/boss-crates/*.png", { eager: true, query: "?url", import: "default" })).map(([path, url]) => [path.replace(/^.*\/|\.png$/g, ""), url]),
);
/** A boss's own drawn crate, crisp at any size (none: a boss whose room has no crate yet). */
function BossCratePic({ boss }: { boss: string }) {
  const src = BOSS_CRATE_PICS[boss];
  return src ? <img class="boss-crate-pic" src={src} alt="" draggable={false} /> : null;
}

/**
 * A boss crate's picture wherever one boss's crate shows (its Crates tab row, the level's choice, its page's stage, the shop's card
 * without its room's frames): its boss's own drawn crate (Dec 6), with no token, since the crate is his and his name is beside it. A
 * boss whose room has no crate drawn yet keeps the Beta look with his token on its corner.
 */
export function BossCrateArt({ crate }: { crate: BossCrateDef }) {
  if (BOSS_CRATE_PICS[crate.boss])
    return (
      <span class="crate-row-art boss-crate-drawn">
        <BossCratePic boss={crate.boss} />
      </span>
    );
  const { Crate } = CRATE_LOOKS[crate.look];
  return (
    <span class="crate-row-art">
      <Crate />
      <span class="crate-row-token">
        <TokenArt boss={crate.boss} />
      </span>
    </span>
  );
}

/**
 * The tap that starts any crate's opening (its page's Open, the Welcome Crate's, a boss crate's "Open now" in its shop and at the claw
 * machine), one for all (Dec 2): the moment a phone allows sound, so the strip's clicks are heard, the tap's own sound, and the
 * opening's sounds made ahead in the worker.
 */
export function openTap() {
  unlockAudio();
  play("menuSelect");
  warmCrateSounds();
}

/**
 * Every ride drawing the first strip and the item that follows it show (Dec 27: a rider tile came up as the pawn alone, its ride a moment
 * later): the crate's rider tiles', and the item's, but for one won on Transcendent, which the second strip waits for. One that fails or
 * takes longer than PICTURE_WAIT_MS doesn't hold the crate up.
 */
export const stripRides = (crate: CrateDef, got: Pick<Opened, "roll" | "item">): Promise<unknown> =>
  Promise.race([Promise.all([...(crate.riders ?? []), ...(got.roll.fischer ? [] : [got.item.def])].map(loadRide)), new Promise((ok) => setTimeout(ok, PICTURE_WAIT_MS))]);
/** A boss's drawn crate decoded ahead of its card. */
const decodeCrate = (c: CrateDef): void => void (isBossCrate(c) && BOSS_CRATE_PICS[c.boss] && decodePicture(BOSS_CRATE_PICS[c.boss]!));
/** Every boss's crate drawn ahead (a few hundred bytes each), while a tutorial that ends in a crate plays its last step. */
export const warmBossCrates = (): void => Object.values(BOSS_CRATE_PICS).forEach((src) => void decodePicture(src));

/**
 * A crate opening (the Crates tab's, the Welcome Crate's, a boss crate's: from its page, its shop's "Open now" or Boingo's claw machine):
 * the server rolls, then on the opening's own layer (Nov 24: the whole phone screen, a computer's middle column; crate-open/) the strip
 * spins to a tier's box, which drops in, shakes and bursts open with a beam in the item's tier color, the item rising into the reveal
 * card; or to Fischer Random, which gets its banner, then a second strip among its items whose winner's beam comes up without a box.
 * What's rolled, how and what's shown as won are unchanged: only the picture and the sound are new.
 */
export function CrateOpening({
  crate: base,
  force,
  resume,
  onClose,
  opener = openCrate,
  tease,
  free = false,
  only,
  onSeen,
}: {
  crate: CrateDef;
  force: OpenForce;
  /** A crate already opened but not seen (you left during the spin): straight to its reveal. */
  resume?: Unseen;
  onClose: () => void;
  /** The roll (the server's; the dev preview page's own fake one, for its frames). */
  opener?: (crate: string, force: OpenForce) => Promise<Opened>;
  /** The dev preview page's tease, for its frames (a box's landing, or the way a rider landing teases); the game rolls its own. */
  tease?: Tease;
  /** A tutorial's free crate (tutorial/crate/FreeCrate.tsx): its item never trades, and there's no other to open. */
  free?: boolean;
  /** One button on its card in place of Wear and Done, with these words. */
  only?: string;
  /** Its item has shown. */
  onSeen?: () => void;
}) {
  const forceTease = tease ?? (crateSwitchesHere() ? TEASE_ASKED : undefined);
  const [result, setResult] = useState<Opened | null>(resume ?? null);
  // "Open another": only while you hold one more (greyed at none), a series crate also a key (Nov 9) unless it's keyless (the Claus
  // Crate, Dec 18). (A Welcome Crate: another only while a second waits.)
  const lockerNow = useAccount().profile?.locker;
  const welcomeLeft = lockerNow?.welcome?.unopened ?? 0;
  const more = isWelcomeCrate(base.id) ? welcomeLeft > 0 : heldOf(lockerNow, base) > 0 && (isBossCrate(base) || !!base.keyless || keysOf(lockerNow) > 0);
  const [error, setError] = useState<string | null>(null);
  // The strip (and, for a present, its box and the card), Fischer Random's banner, its second strip.
  const [stage, setStage] = useState<"spin" | "fischer" | "spin2">("spin");
  // The card has formed (the reveal is shown: the crate is seen).
  const [shown, setShown] = useState(!!resume);
  // The first strip has shown (Dec 2: it waits unseen under "Opening…" until everything it needs is in, then holds still a beat).
  const [stripUp, setStripUp] = useState(false);
  const [round, setRound] = useState(0);
  const still = round === 0 && !!resume;
  // (A made-up roll, the preview page's or a scene's, never touches the crate you have waiting.)
  const kept = opener === openCrate;
  // The bonus crate (Nov 24; it opens itself since Dec 23): a beat after the item's card has formed, "BONUS!" comes up over it
  // (`bonusUp`), then this same opening runs once more for that crate (`second`: it and its item, rolled and yours with the first).
  // (A crate this app doesn't know, a newer server's: not shown; its item is in the locker.)
  const [second, setSecond] = useState<{ crate: CrateDef; got: OpenedCrate; first: Opened } | null>(null);
  const bonusOf = (r: Opened | null) => {
    const c = r?.opened && itemDef(r.opened.item.def) ? anyCrate(r.opened.crate) : undefined;
    return c ? { crate: c, got: r!.opened!, first: r! } : null;
  };
  const bonus = bonusOf(result);
  const [bonusUp, setBonusUp] = useState<CrateDef | null>(null);
  const crate = second?.crate ?? base;
  // Both items at the end (each a tap away on the card: `at`, the one shown; null: the opening's own card).
  const [at, setAt] = useState<0 | 1 | null>(null);
  // Everything back to the start in the same update as the new round, so the new strip never mounts with the last answer (it would start
  // on it, then be stopped as the answer cleared, and wait for ever: its card never shown).
  const start = (next: typeof second) => {
    setSecond(next);
    setAt(null);
    setResult(null);
    setError(null);
    setStage("spin");
    setShown(false);
    setStripUp(false);
    setRound((r) => r + 1);
  };
  const showBonus = () => setBonusUp(bonus!.crate);
  // (Its picture, its strip's ride drawings and its item's on their way while the first plays: each its own chunk.)
  useEffect(() => void (bonus && (stripRides(bonus.crate, bonus.got), loadRide(bonus.got.item.def), decodeCrate(bonus.crate))), [result]);
  useEffect(() => {
    if (!shown || !bonus || bonusUp || still) return;
    const t = setTimeout(showBonus, BONUS.afterCardMs);
    return () => clearTimeout(t);
  }, [shown, result, bonusUp]);
  // While the first item's card has its moment, every button works (Dec 23): Wear wears it, and Done and Open another bring the bonus at
  // once (it comes first: the review, Nov 25), never closing; the end card has them again.
  const bonusFirst = (): boolean => {
    if (!bonus || still) return false;
    if (!bonusUp) showBonus();
    return true;
  };
  // It's seen once its card has formed (with a bonus, the bonus's item's; leave before that, and both wait for you); and the moment Done,
  // Wear or Open another is tapped (Nov 25): they can be tapped while the card is still forming, before its timer (`shown`) fires, and the
  // next visit to the crates then resumed this reveal over the list.
  const seen = () => {
    if (kept && result && (!bonus || still)) setUnseen(null);
    if (result) onSeen?.();
  };
  useEffect(() => {
    if (shown) seen();
  }, [shown, result]);
  const onAgain = () => {
    if (bonusFirst()) return;
    seen();
    start(null);
  };
  const onDone = () => {
    if (bonusFirst()) return;
    seen();
    onClose();
  };
  // The item's buttons: inert while the bonus card is up (not reachable by tap or keyboard).
  const quiet = !!bonusUp;
  useEffect(() => {
    if (still) return;
    let here = true;
    setResult(null);
    setError(null);
    setStage("spin");
    setShown(false);
    // (Its sounds made ahead in the sound worker, while the server answers: none is made on the opening's frames.)
    warmCrateSounds();
    // (Under "Opening…": the server's answer, the strip's first sounds made in the worker (up to a short wait), the fonts, the light's
    // masks and the ride drawings.)
    const ready = Promise.all([crateSoundsReady(1500), document.fonts?.ready, masksDrawn()]);
    (second ? Promise.resolve<Opened>(second.got) : opener(base.id, force))
      .then(async (r) => {
        // It's yours now: if you leave before the reveal, it waits for you (the reveal clears it). (The bonus crate's is in the first's.)
        if (!second && kept) setUnseen({ crate: base.id, ...r });
        const def = itemDef(r.item.def);
        // (An item newer than this page, an update while it's open: yours, its reveal waiting for the page loaded again. Dec 24.)
        if (!def) throw new Error(t("crates.reload"));
        warmCrateSounds(def.tier);
        await Promise.all([ready, stripRides(crate, r)]);
        if (here) setResult(r);
      })
      .catch((e) => here && setError(wordsOf(e, "crates.cantOpen")));
    return () => {
      here = false;
    };
  }, [round]);
  // The first strip's decoys, drawn as the opening starts (so the strip is set up while the server answers); its winner once it has.
  const decoys = useMemo(() => stripTiles(presentTile(crate), { kind: "present", tier: "common" }, STRIPS.crate.tiles, STRIPS.crate.land), [round]);
  const strips = useMemo(() => {
    if (!result) return null;
    const { roll, item } = result;
    const finish = { color: item.color, color2: item.color2 ?? undefined, blemish: item.blemish, seed: item.seed };
    const tier = itemDef(item.def)!.tier as PresentTier;
    const one = decoys.slice();
    const land = STRIPS.crate.land;
    // Where the first strip lands (core's landedOn: the roll's Fischer Random, a crate rider won on the rider tile, or the item's box).
    const landed = landedOn(crate, roll);
    one[land] = landed === FISCHER ? { kind: "fischer" } : landed === RIDER ? riderTile(item.def, finish) : { kind: "present", tier };
    // A boss crate's tease (Dec 5): a rider tile beside the winning box, the strip teetering on it. A rider landing plays as a tease
    // until its last move (Eric, Dec 5), so it always has one. Never under reduced motion.
    const lands = landed === RIDER;
    const tease = reducedMotion()
      ? null
      : lands
        ? (forceTease ?? rollTeaseWay())
        : forceTease && rollTease(crate, landed, () => 0)
          ? forceTease
          : rollTease(crate, landed);
    if (tease) {
      const { rider, box } = teaseTiles(tease, land, lands);
      if (!lands) one[rider] = riderTile(crate.riders![Math.floor(Math.random() * crate.riders!.length)]!);
      // (The box it goes to, or would have gone to, and that box's other neighbor are boxes, so the tease reads against boxes.)
      for (const k of [box, 2 * box - rider]) if (k !== land && one[k]!.kind !== "present") one[k] = { kind: "present", tier: "common" };
    }
    return {
      tier,
      one,
      rider: lands,
      path: tease ? teasePath(tease, land, undefined, undefined, lands) : undefined,
      // Only Fischer Random spins again; a present opens straight to its item (Eric, Oct 7).
      two: roll.fischer ? stripTiles(itemTile(crate), { kind: "item", def: item.def, finish }, STRIPS.fischer.tiles, STRIPS.fischer.land) : [],
    };
  }, [result]);
  const look = CRATE_LOOKS[crate.look];
  const fischer = !!result?.roll.fischer;
  // (Won on a boss crate's rider tile, Dec 5: no box; its shadow fills in, then the beam comes up out of the tile.)
  const rider = !!strips?.rider;
  // Fischer Random's second strip is set up out of sight while the first spins (its setup off the banner's first frames).
  const [ahead, setAhead] = useState(false);
  useEffect(() => {
    setAhead(false);
    if (!fischer) return;
    const t = setTimeout(() => setAhead(true), 1500);
    return () => clearTimeout(t);
  }, [result]);
  // What the second strip waits for, unseen, before it shows and holds still as the first does (Dec 6, Eric on the Mythic Crate: "it
  // actually waits ... before it spins and properly loads"): its tiles' ride drawings (each its own chunk, loaded on demand), so none
  // comes in mid-spin. A chunk that fails resolves empty; one that hangs is waited on at most PICTURE_WAIT_MS from the answer.
  const [twoReady, setTwoReady] = useState(false);
  // (The first strip stays until the second has shown, in the same frame: between them the room showed empty for a few frames.)
  const [twoUp, setTwoUp] = useState(false);
  useEffect(() => {
    setTwoReady(false);
    setTwoUp(false);
    if (!strips?.two.length) return;
    let here = true;
    const defs = [...new Set(strips.two.flatMap((t) => (t.kind === "item" ? [t.def] : [])))];
    void Promise.race([Promise.all(defs.map(loadRide)), new Promise((ok) => setTimeout(ok, PICTURE_WAIT_MS))]).then(() => here && setTwoReady(true));
    return () => {
      here = false;
    };
  }, [strips]);
  const tier = (result ? itemDef(result.item.def)!.tier : null) as PresentTier | null;
  const art = result && <ItemArt def={result.item.def} finish={result.item} live />;
  // (Its items never trade: "Not tradeable" on the reveal too, as on its row and page. Dec 18. Not on an item that trades all the same: the
  // Claus Crate's Santa's Board, Dec 19.)
  // Both items, at the end of an opening with a bonus crate (or straight away, for one you left part way: its first item's card, then).
  const pair = second ?? (still ? bonus : null);
  const both = pair && [{ crate: base, got: pair.first as OpenedCrate }, { crate: pair.crate, got: pair.got }];
  const on = at ?? (still ? 0 : 1);
  const card = both ? both[on]! : result && { crate, got: result };
  const props = card && {
    ...{ item: card.got.item, etching: card.got.etching, noTrade: free || card.got.noTrade || neverTrades(card.crate.id, card.got.item.def) },
    ...{ free, only, again: more, quiet, onAgain, onClose: onDone, onWear: seen },
    // (A tap while the card is still forming takes the stage away with its timer: the card is up now, so it counts as shown. Dec 30.)
    pair: both ? { items: both.map((b) => b.got.item), at: on, onPick: (i: number) => (setAt(i as 0 | 1), setShown(true)) } : undefined,
  };
  const details = props && <RevealDetails {...props} />;
  const one = strips?.one ?? decoys;
  return (
    <OpenLayer label={crate.name} back={() => (error ? onClose() : (shown || still || at !== null) && !quiet && onDone())}>
      <div class="cox-head">
        <h2 class="ff-title">
          {/* (At the end, the crate of the item shown.) */}
          <CrateName name={(both ? both[on]!.crate : crate).name} />
        </h2>
        <p class={`cox-status${error ? " error" : ""}`} aria-live="polite">
          {/* (And while the second strip waits for its drawings after its banner, Dec 6.) */}
          {error ?? (((!result || !stripUp) && !still) || (stage === "spin2" && !twoReady) ? t("crates.opening") : "")}
        </p>
      </div>
      <div class="cox-room">
        {/* (Paired from the bonus's strip on: its item's path up to the card is measured as the strip is set up.) */}
        <div class={`cox-stages${pair ? " paired" : ""}`}>
          {(still || at !== null) && props && <Reveal key={`r${on}`} {...props} />}
          {!still && at === null && (stage !== "spin2" || !twoUp) && (
            <CrateStage
              // (A tease's path or a rider landing is built at mount, as every strip is: those answers set it up anew, under "Opening…".)
              key={`a${round}${strips?.path ? "t" : ""}${rider ? "r" : ""}`}
              tiles={STRIPS.crate.tiles}
              land={STRIPS.crate.land}
              tile={(i) => <TileView tile={one[i]!} look={crate.look} />}
              ending={result ? (fischer ? "none" : rider ? "beam" : "box") : null}
              pull
              rider={rider}
              path={strips?.path}
              tier={result && !fischer ? tier : null}
              Box={look.Box}
              lid={look.lid}
              item={fischer ? null : art}
              cardClass={result ? revealClass(result.item) : ""}
              cardBody={fischer ? null : details}
              go={!!strips}
              onShown={() => {
                setStripUp(true);
                setBonusUp(null);
              }}
              onStop={
                fischer
                  ? () => {
                      // (Its banner's 2.5 s and a beat: every banner a second longer, Eric, Oct 15; and the banners' extra, Oct 24.)
                      setStage("fischer");
                      setTimeout(() => setStage("spin2"), fischerBannerMs() + 200);
                    }
                  : undefined
              }
              onCard={() => setShown(true)}
            />
          )}
          {/* Fischer Random's second strip: set up under its banner; after it, shown once its drawings are in, held still and pulled back
              as the first is (Dec 6), then spun; its winner's beam comes up without a box. */}
          {!still && at === null && strips && fischer && (ahead || stage !== "spin") && (
            <CrateStage
              key={`b${round}`}
              tiles={STRIPS.fischer.tiles}
              land={STRIPS.fischer.land}
              tile={(i) => <TileView tile={strips.two[i]!} look={crate.look} />}
              ending="beam"
              tier={tier}
              Box={look.Box}
              lid={look.lid}
              item={art}
              cardClass={revealClass(result!.item)}
              cardBody={details}
              pull
              go={stage === "spin2" && twoReady}
              hidden={stage !== "spin2"}
              onShown={() => setTwoUp(true)}
              onCard={() => setShown(true)}
            />
          )}
          {stage === "fischer" && (
            <div class="fischer-stage">
              <FightBanner tone="hero" face={<TranscendentArt />} text={t("crates.transcendentBanner")} sub={isWelcomeCrate(crate.id) ? t("crates.hunchessRide") : t("crates.legendaryOrMythic")} ms={fischerBannerMs()} />
            </div>
          )}
          {error === t("crates.reload") && <ReloadGo cls="cox-done" />}
          {error && error !== t("crates.reload") && (
            <button type="button" class="ff-button cox-done" onClick={onClose}>
              {t("crates.doneGo")}
            </button>
          )}
          {bonusUp && (
            <BonusStage onGone={() => start(bonus)}>
              <BonusCard crate={bonusUp} />
            </BonusStage>
          )}
        </div>
      </div>
    </OpenLayer>
  );
}

/**
 * "BONUS!" (Nov 24; Dec 23): the crate's art (a boss crate with no drawn crate yet: the Beta look and his token) and its name. No
 * button: it opens by itself (docs/decisions/2026-12-23-bonus-crate-opens.md).
 */
export function BonusCard({ crate, says = t("crates.bonusBanner") }: { crate: CrateDef; /** (A tutorial's free crate says so.) */ says?: string }) {
  const { Crate } = CRATE_LOOKS[crate.look];
  const boss = isBossCrate(crate) ? crate.boss : null;
  const drawn = boss && BOSS_CRATE_PICS[boss] ? boss : null;
  return BonusFace({
    says,
    under: <strong class="reveal-name"><CrateName name={crate.name} /></strong>,
    children: [
      drawn ? <BossCratePic boss={drawn} /> : <Crate />,
      !drawn && boss && (
        <span class="crate-row-token">
          <TokenArt boss={boss} />
        </span>
      ),
    ],
  });
}
/** What a card on the short beam holds (`BonusStage`): its line, its picture and what goes under it (a crate's name). (The Welcome Chest's own too.) */
export const BonusFace = ({ says, under, children }: { says: string; under: ComponentChildren; children: ComponentChildren }) => (
  <>
    <span class="reveal-tier">{says}</span>
    <span class="reveal-art cox-bonus-art">{children}</span>
    {under}
  </>
);

/** An opening's two items (a bonus crate's and the first's, Dec 23): which card is up, and a tap for the other. */
type Pair = { items: ItemInstance[]; at: number; onPick: (i: number) => void };

/** The reveal card's classes: shiny (a high purity), special (Legendary and Mythic). (A HunChess ride: no purity, so no shine; Eric, Nov 6.) */
function revealClass(item: ItemInstance) {
  const d = itemDef(item.def)!;
  const shiny = !isHunchess(item.def) && isShiny(item.blemish);
  const special = d.tier === "legendary" || d.tier === "mythic";
  return `${shiny ? "shiny" : ""}${special ? `${shiny ? " " : ""}special` : ""}`;
}

/**
 * The reveal card already opened and not seen (you left during the spin, Oct 8): the card alone, at once, with the game's reveal sound.
 */
export function Reveal({ item, etching, again = true, quiet = false, forge = false, toSmith, free = false, noTrade = false, only, pair, onAgain, onClose, onWear }: { pair?: Pair; item: ItemInstance; etching?: OpenedEtching; again?: boolean; quiet?: boolean; forge?: boolean; toSmith?: () => void; free?: boolean; noTrade?: boolean; only?: string; onAgain: () => void; onClose: () => void; onWear?: () => void }) {
  const d = itemDef(item.def)!;
  const cls = revealClass(item);
  useEffect(() => {
    play(cls ? "bannerStart" : "select");
  }, []);
  return (
    <div class={`ff-window reveal-card cox-card-still${cls ? ` ${cls}` : ""}${only ? " steady" : ""}`} style={{ "--tier": tierInfo(d.tier).color }}>
      <span class="reveal-tier">{tierWord(d.tier)}</span>
      <span class="reveal-art">
        <ItemArt def={item.def} finish={item} live />
      </span>
      <RevealDetails item={item} etching={etching} again={again} quiet={quiet} forge={forge} toSmith={toSmith} free={free} noTrade={noTrade} only={only} pair={pair} onAgain={onAgain} onClose={onClose} onWear={onWear} />
    </div>
  );
}

/**
 * The reveal's words and buttons, under its picture: the item, its tier, color, purity and (if so) its shine; Wear, Open another, Done.
 * `quiet`: its buttons inert (the bonus card over it: CrateOpening). (Its opening clears the unseen record: CrateOpening.)
 * `noTrade`: its crate's items never trade (core neverTrades), so "Not tradeable" shows, as on a HunChess ride or the Forge Crate's copy.
 * `only`: one button in place of the three, with these words (the Welcome Chest's "Next": its items are put on in the walk after it).
 */
function RevealDetails({ item, etching, again, quiet, forge = false, toSmith, free = false, noTrade = false, only, pair, onAgain, onClose, onWear }: { pair?: Pair; item: ItemInstance; etching?: OpenedEtching; again: boolean; quiet: boolean; forge?: boolean; toSmith?: () => void; free?: boolean; noTrade?: boolean; only?: string; onAgain: () => void; onClose: () => void; onWear?: () => void }) {
  const d = itemDef(item.def)!;
  const hc = isHunchess(item.def);
  const shiny = !hc && isShiny(item.blemish);
  // (Worn now, by your locker: the first item worn before its bonus came is still "Wearing it" on the end card, Dec 23.)
  const wearing = useAccount().profile?.locker?.equipped[d.slot as WornSlot] === item.id;
  const [put, setPut] = useState(false);
  const worn = put || wearing;
  // (Quiet: no tap or key does anything, also where `inert` isn't known (Safari before 15.5): the class takes no tap, and each button's
  // own check. #923's re-review, Nov 25.)
  const unlessQuiet = (f: () => void) => () => void (quiet || f());
  return (
    <>
      <strong class="reveal-name">{itemName(item)}</strong>
      <span class="reveal-finish">
        {finishLine(item)}
        {shiny && <Glyph id="sparkle" label={t("locker.shinyMark")} class="glyph-after" />}
      </span>
      <div class="reveal-marks">
        {shiny && <span class="reveal-shiny">{t("crates.shiny")}</span>}
        {(hc || forge || noTrade) && <NotTradeable />}
      </div>
      {/* (Scoresheets, Dec 17: the item's own etching from its crate, on scoresheet paper, at 0.) */}
      {etching && (
        <div class="reveal-etch" data-testid="reveal-etching">
          <span class="reveal-etch-head">{t("crates.cameWith", { tier: tierName(etching.tier) })}</span>
          <EtchRow e={{ etching: etching.etching, tier: etching.tier, count: 0, moves: 0, checks: 0 }} />
        </div>
      )}
      {/* (The Forge Crate's copy, Dec 17: where it's from and what it's for, in place of the item's own line.) */}
      <span class="reveal-desc">{forge ? t("crates.forgeLine") : d.description}</span>
      {pair && (
        <div class="reveal-pair" data-testid="reveal-pair" role="group" aria-label={t("crates.twoItems")}>
          {pair.items.map((it, i) => (
            <button type="button" key={it.id} aria-pressed={i === pair.at} style={{ "--tier": tierInfo(itemDef(it.def)!.tier).color }} onClick={() => i !== pair.at && pair.onPick(i)}>
              <ItemArt def={it.def} finish={it} />
              <span>{itemName(it)}</span>
            </button>
          ))}
        </div>
      )}
      <div class={`reveal-actions${toSmith ? " to-smith" : ""}${quiet ? " quiet" : ""}`} inert={quiet}>
        {only ? (
          <button type="button" class="ff-button small" onClick={unlessQuiet(onClose)}>
            {only}
          </button>
        ) : (
          <>
            {/* (A board, Dec 19, isn't worn: it goes on your boards, as the board keeper's "Put on".) */}
            <button
              type="button"
              class="ff-button small"
              disabled={worn}
              onClick={unlessQuiet(() => {
                onWear?.();
                const slot = d.slot;
                // (Not saved, the connection cut: the button goes back to Wear, for another tap.)
                void (slot === "board" ? putCrateBoard(item.id) : equipLockerItem(slot, item.id)).then(() => setPut(true), sayWhy);
                play("menuSelect");
              })}
            >
              {d.slot === "board" ? (worn ? t("crates.isOn") : t("crates.putOn")) : worn ? t("crates.wearing") : t("crates.wear")}
            </button>
            {/* (Not on the Forge Crate's card, Dec 17: there's one per account, ever; the approved mockup has Wear and Done. A tutorial's free crate, Dec 27, the same.) */}
            {!forge && !free && (
              <button type="button" class="ff-button small" disabled={!again} onClick={unlessQuiet(onAgain)}>
                {t("crates.another")}
              </button>
            )}
            {toSmith && (
              <button type="button" class="ff-button small reveal-smith" onClick={unlessQuiet(toSmith)}>
                {t("crates.toSmith")}
              </button>
            )}
            <button type="button" class="ff-button small" onClick={unlessQuiet(onClose)}>
              {t("crates.doneGo")}
            </button>
          </>
        )}
      </div>
    </>
  );
}

// ---------------- Locker ----------------

/** The locker while your account loads: its preview window (empty), its tabs and, on Boards, the free three (BoardsTab). */
function LockerLoading({ tab, setTab }: { tab: LockerTab; setTab: (t: LockerTab) => void }) {
  return (
    <div class="locker" aria-busy="true">
      <div class="ff-window locker-preview">
        <span class="locker-avatar" />
      </div>
      <div class="shop-tabs locker-tabs" role="tablist">
        {LOCKER_TABS.map((t) => (
          <button type="button" role="tab" key={t} aria-selected={tab === t} class={tab === t ? "on" : ""} onClick={() => setTab(t)}>
            <Fit k={tabKey(t)} hold="least" />
          </button>
        ))}
      </div>
      {tab === "boards" ? <BoardsTab /> : <PageLoading />}
    </div>
  );
}
/** A locker tab: All, a worn slot's, Boards (Dec 19: the board picker, BoardsTab) or Champions (Dec 21: champion-shop/ChampionWear.tsx). */
type LockerTab = WornSlot | "all" | "boards" | "champions";
const LOCKER_TABS: readonly LockerTab[] = ["all", "head", "face", "skin", "weapon", "ride", "boards", "champions"];
const tabKey = (tab: LockerTab): Key => (tab === "all" || tab === "boards" || tab === "champions" ? `locker.tab.${tab}` : `locker.slot.${tab}`);
const topOf = (s: ItemStack) => s.items[0]!;

/**
 * The locker's second row of buttons (Eric, Dec 23): everything, what you can trade, or what you can't (an admin's copies too: nothing's
 * stored); and, where etchings are open to you, what has one (Dec 30).
 */
type TradeFilter = "all" | "yes" | "no" | "etched";
const TRADE_FILTERS: readonly TradeFilter[] = ["all", "yes", "no", "etched"];
/** The line where a filter leaves nothing of a tab's items. */
const NONE_LEFT: Record<TradeFilter, Key> = { all: "locker.empty", yes: "locker.noneTrade", no: "locker.allTrade", etched: "locker.noneEtched" };
const stackNever = (s: ItemStack) => isAdminCopy(topOf(s).id) || isHunchess(topOf(s).def) || (topOf(s) as LockerCopy).noTrade === true;

/** The locker as the walk after the Welcome Chest shows it (tutorial/chest): these items worn this way, whatever the account's own holds. `pick`: the copy it asks you to tap. */
export interface LockerDemo {
  items: readonly LockerCopy[];
  equipped: Partial<Record<WornSlot, string>>;
  look: ItemLook;
  pick: string | null;
}

/**
 * A locker tab's stacks, in the locker's order: rarest first, then by color, the purest first. A copy with etchings (`etched`, Dec 17:
 * scoresheets) never stacks: it's its own tile, its corner mark on it. Copies that never trade (`noTrade`, Dec 18) stack only with each
 * other, so a tile's "Not tradeable" is true of every copy in it.
 */
function lockerStacks(items: readonly LockerCopy[], tab: LockerTab, etched: Readonly<Record<string, unknown>> = {}): ItemStack[] {
  const own = items.filter((i) => etched[i.id]).map((i) => ({ key: `etched|${i.id}`, items: [i] }));
  const rest = items.filter((i) => !etched[i.id]);
  const never = stackItems(rest.filter((i) => i.noTrade)).map((s) => ({ ...s, key: `never|${s.key}` }));
  // (An item this app doesn't know, e.g. one added since it loaded, as an admin's copy of it: left out, not a crash.)
  return [...stackItems(rest.filter((i) => !i.noTrade)), ...never, ...own]
    .filter((s) => itemDef(topOf(s).def) && (tab === "all" || itemDef(topOf(s).def)?.slot === tab))
    .sort((a, b) => tierIndex(topOf(b).def) - tierIndex(topOf(a).def) || colorIndex(topOf(b).color) - colorIndex(topOf(a).color) || topOf(a).blemish - topOf(b).blemish);
}

/**
 * Home's warm-up (Eric, Nov 27: "how about it silently loads when you boot into the website on the main menu?"): the drawings of what
 * you own, in the locker's order, made ahead in home's idle time a few at a time, so the Locker opens with them ready. Only while home
 * shows (no match, no Chess Town over it) and the tab is in view; it stops for good when that ends (home starts it again). Answers a stop.
 */
export function warmLocker(items: readonly ItemInstance[] | undefined): () => void {
  if (!items?.length || !warmsAhead()) return () => undefined;
  const onHome = () => document.visibilityState === "visible" && !!document.querySelector("#app .fd-home") && !document.querySelector("canvas.town-canvas");
  let stop = () => undefined as void;
  const wait = setTimeout(() => (stop = warmItemArt(lockerStacks(items, "all").map(topOf), onHome)), LOCKER_ART.warmAfterMs);
  return () => {
    clearTimeout(wait);
    stop();
  };
}

/**
 * What you own, and the one place to wear it. Crate items, rarest first, with copies of an item in the same color
 * stacked (×3, the purest on top: that's the one you wear). Then what you got in the shop: God King effects. Tap to
 * wear (tap again to take off); with INVENTORY.deleting, hold a crate item (or right-click it) to delete it. Your avatar shows the result (on its ride,
 * if you wear one: Oct 31, in the same box).
 * (The pawn hats are crate items now, from the Beta crate.) An admin's locker has one of everything: an admin copy
 * (core/admin-copies.ts) carries an "Admin" tag, wears like any item and can't be deleted (there's nothing stored).
 * The preview is one pawn in your default color (W or B, bottom right: pawn-color.ts; Eric, Nov 7).
 */
export function LockerPanel({ onShop, onChampions, loading, demo }: { onShop?: () => void; onChampions?: () => void; loading?: boolean; demo?: LockerDemo }) {
  const { profile, lookSave } = useAccount();
  const [tab, setTab] = useState<LockerTab>("all");
  const [picked, setTrade] = useState<TradeFilter>("all");
  const [deleting, setDeleting] = useState<ItemStack | null>(null);
  const [peek, openPeek] = usePeek();
  const locker: Pick<Locker, "equipped" | "look" | "scoresheets"> & { items: readonly LockerCopy[] } | undefined = demo ?? profile?.locker;
  const shop = profile?.shop;
  const pawn = myPawnColor();
  // (Your account still loading (the review of #1569, nit 3): the locker's frame and tabs at once, the same size, and the Boards tab's free
  // three, this device's own pick, so a board can be picked before the account answers. The rest waits on the loading view.)
  if (!locker && loading) return <LockerLoading tab={tab} setTab={setTab} />;
  if (!locker) return <p class="muted">{t("locker.needsAccount")}</p>;
  const top = topOf;
  // (The Outfit slot is secret, Eric, Nov 10: its tab shows only once you own an outfit; his exception to "nothing hidden".)
  const outfits = ownsOutfit(locker.items);
  const etched = locker.scoresheets?.etchings ?? {};
  const inTab = lockerStacks(locker.items, tab, etched);
  // (Etchings are open to you when the server sends your scoresheets: TRACKERS.enabled, or an admin while it's off.)
  const etchOpen = !!profile?.locker?.scoresheets;
  const trade = picked === "etched" && !etchOpen ? "all" : picked;
  const isEtched = (s: ItemStack) => !!etched[topOf(s).id]?.length;
  const stacks = trade === "all" ? inTab : inTab.filter(trade === "etched" ? isEtched : (s) => stackNever(s) === (trade === "no"));
  // What you got in the shop: God King effects (under All; the God King tab is gone, Eric, Nov 7).
  const fromShop = GOD_KING_SHOP ? SHOP_ITEMS.filter((i) => wornFromLocker(i) && shop?.owned.includes(i.id)) : [];
  const shopTab = tab === "all" && GOD_KING_SHOP;
  // (Boards and Champions show their own choices, not items.)
  const ownTab = tab === "boards" || tab === "champions";
  const wornIn = (s: ItemStack) => {
    const id = wornOf(locker, s);
    return s.items.some((i) => i.id === id);
  };
  return (
    <div class="locker">
      <div class="ff-window locker-preview" data-tut="locker-pawn">
        <span class="locker-avatar">
          {tab === "champions" ? <LockerChampion /> : <Avatar look={locker.look} side={sideOfPawn(pawn)} ride outlined live />}
        </span>
        {/* A pick shows at once; this line says it's being saved (Nov 30). Its place is always there, empty when idle: nothing shifts. */}
        <p class={`locker-saving small${lookSave === "failed" ? " failed" : ""}`} role="status">
          {lookSave === "saving" ? t("locker.saving") : lookSave === "failed" ? t("locker.notSaved") : ""}
        </p>
        <div class="locker-pawn-pick" role="group" aria-label={t("locker.pawnColor")}>
          {PAWN_COLORS.map((c) => (
            <button
              type="button"
              key={c}
              class={`locker-pawn-letter ${c}${pawn === c ? " on" : ""}`}
              aria-pressed={pawn === c}
              disabled={tab === "champions"}
              aria-label={t(c === "white" ? "locker.white" : "locker.black")}
              onClick={() => pickPawnColor(c)}
            >
              {t(c === "white" ? "locker.whiteLetter" : "locker.blackLetter")}
            </button>
          ))}
        </div>
      </div>
      {/* (Champions, Dec 21: the ninth place holds the secret Outfit tab once you own an outfit, so nothing moves when it comes.) */}
      <div class={`shop-tabs locker-tabs${outfits ? " with-outfit" : ""}`} role="tablist" data-tut="locker-tabs">
        {(outfits ? [...LOCKER_TABS, "outfit" as const] : LOCKER_TABS).map((x) => (
          <button type="button" role="tab" key={x} aria-selected={tab === x} class={tab === x ? "on" : ""} onClick={() => setTab(x)}>
            <Fit k={tabKey(x)} hold="least" />
          </button>
        ))}
      </div>
      {/* (Part of the items' list: Boards and Champions put their own choices in its place, and the tabs above never move.) */}
      {!ownTab && (
        <div class="shop-tabs locker-trade" role="group" aria-label={t("locker.show")} data-testid="locker-trade">
          {TRADE_FILTERS.filter((f) => f !== "etched" || etchOpen).map((f) => (
            <button type="button" key={f} data-filter={f} aria-pressed={trade === f} class={trade === f ? "on" : ""} data-tut={f === "no" ? "locker-never" : undefined} onClick={() => setTrade(f)}>
              <Fit k={`locker.trade.${f}`} room={[5, 5]} />
            </button>
          ))}
        </div>
      )}
      {tab === "boards" && <BoardsTab />}
      {tab === "champions" && <LockerChampions onShop={onChampions} />}
      {!ownTab && !stacks.length && <p class="muted">{t(inTab.length ? NONE_LEFT[trade] : "locker.empty")}</p>}
      {!ownTab && stacks.length > 0 && (
        <div class="locker-grid" data-tut="locker-items">
          {stacks.map((s) => {
            const it = top(s);
            const d = itemDef(it.def)!;
            const worn = wornIn(s);
            // (An admin copy is never stacked: it's there only for an item you don't own.)
            const admin = isAdminCopy(it.id);
            // (A HunChess ride, the Welcome Crate's: no purity, and "Not tradeable"; Eric, Nov 6.)
            const hc = isHunchess(it.def);
            // (Any other copy that never trades, the Claus Crate's or the Forge Crate's: its color, its purity and "Not tradeable". Dec 18.)
            const never = !hc && (it as LockerCopy).noTrade === true;
            // (An outfit on, Nov 10: every other item but eyewear shows greyed, still wearable underneath; nothing hidden.)
            const covered = hiddenByOutfit(locker.look, it.def);
            const preview = () => openPeek({ ...it, color2: it.color2 ?? undefined });
            return (
              <div key={s.key} class="locker-cell" data-tut={demo && demo.pick === it.id ? "locker-pick" : undefined}>
                <HoldButton
                  class={`locker-item${frameClass(d.tier)}${worn ? " worn" : ""}${covered ? " covered" : ""}${!hc && isShiny(it.blemish) ? " shiny" : ""}${hc ? " hunchess-item" : ""}`}
                  style={{ "--tier": tierInfo(d.tier).color }}
                  label={`${[
                    covered ? t("locker.tileHidden", { item: itemName(it) }) : itemName(it),
                    hc ? t("locker.tileHunchess") : t("locker.tileFinish", { color: colorName(it), purity: purityWord(it.blemish) }),
                    never && t("locker.tileNever"),
                    s.items.length > 1 && t("locker.tileCopies", { n: s.items.length }),
                    isEtched(s) && t("locker.tileSheet"),
                  ]
                    .filter(Boolean)
                    .join(", ")}.${admin ? ` ${t("locker.tileAdmin")}` : INVENTORY.deleting ? ` ${t("locker.tileDelete")}` : ""}`}
                  onTap={() => {
                    play("menuSelect");
                    // (Shown at once; a failed save puts the last look back and the line says so: account.ts. A board, Dec 19, goes on your
                    // boards instead, or comes off them.)
                    const slot = d.slot;
                    if (slot === "board") void (worn ? putCrateBoard(null, placesWith(s.items.map((i) => i.id))) : putCrateBoard(it.id)).catch(sayWhy);
                    else equipLockerItem(slot, worn ? null : it.id).catch(() => undefined);
                  }}
                  onHold={
                    admin || !INVENTORY.deleting
                      ? undefined
                      : () => {
                          play("menuOpen");
                          setDeleting(s);
                        }
                  }
                >
                  <span class="locker-art">
                    <ItemArt def={it.def} finish={it} kept later />
                  </span>
                  <strong>{itemName(it)}</strong>
                  {hc ? (
                    <>
                      <span class="small">HunChess</span>
                      <NotTradeable />
                    </>
                  ) : (
                    <>
                      <span class="small">{colorName(it)}</span>
                      <span class="small muted">
                        {purityWord(it.blemish)}
                        {isShiny(it.blemish) && <Glyph id="sparkle" label={t("locker.shinyMark")} class="glyph-after" />}
                      </span>
                    </>
                  )}
                  {never && <span class="locker-never"><NotTradeable /></span>}
                  {worn && <span class="locker-worn">{t(d.slot === "board" ? "locker.on" : "locker.worn")}</span>}
                  {covered && <span class="locker-covered">{t("locker.hidden")}</span>}
                  {s.items.length > 1 && <span class="locker-count">×{s.items.length}</span>}
                  {admin && <span class="locker-admin">Admin</span>}
                  {isEtched(s) && <SheetMark />}
                </HoldButton>
                {/* The paper (Dec 30) opens the preview too, where its etchings are: this is its tap area, over the mark the tile draws. */}
                {isEtched(s) && <button type="button" class="locker-paper" aria-label={t("locker.etchings", { item: itemName(it) })} onClick={preview} />}
                {/* The preview (Nov 27): a tile's tap wears it, so the preview is this small control of its own. */}
                <button type="button" class="locker-peek" aria-label={t("locker.preview", { item: itemName(it) })} onClick={preview}>
                  <PeekIcon />
                </button>
              </div>
            );
          })}
        </div>
      )}
      {shopTab && shop && !demo && (
        <>
          <h3 class="ff-title locker-subhead">{t("crates.fromShop")}</h3>
          <div class="locker-grid">
            {fromShop.map((item) => {
              const worn = shop.equipped.king === item.id;
              return (
                <button
                  type="button"
                  key={item.id}
                  class={`locker-item default${worn ? " worn" : ""}`}
                  onClick={() => {
                    play("menuSelect");
                    // A God King effect stays on until you pick another (he always has one).
                    if (!worn) void equipShopItem(item.id).catch(sayWhy);
                  }}
                >
                  <span class="locker-default-art">
                    <KingEffectPreview look={item.look} />
                  </span>
                  <strong>{item.name}</strong>
                  <span class="small muted">{t("crates.kingEffect")}</span>
                  {worn && <span class="locker-worn">{t("crates.on")}</span>}
                  {shop.admin?.includes(item.id) && <span class="locker-admin">Admin</span>}
                </button>
              );
            })}
          </div>
          {onShop && (
            <p class="muted small">
              {rich("crates.moreKingEffects", {
                shop: (
                  <button type="button" class="link-button" onClick={onShop}>
                    {t("crates.shopLink")}
                  </button>
                ),
              })}
            </p>
          )}
        </>
      )}
      {peek}
      {deleting && <DeleteDialog stack={deleting} wornId={wornOf(locker, deleting)} onClose={() => setDeleting(null)} />}
    </div>
  );
}

/** The places (White's, Black's) holding one of these copies of a crate board. */
const placesWith = (ids: readonly string[]): BoardSide[] => {
  const on = boardsOn();
  return BOARD_SIDES.filter((s) => ids.includes(on[s] ?? ""));
};
/** Which of a stack's copies is on: a worn slot's (the locker's), or a board's (Dec 19: the one in White's or Black's place). */
function wornOf(locker: { equipped: Partial<Record<WornSlot, string>> }, stack: ItemStack): string | undefined {
  const slot = itemDef(stack.items[0]!.def)!.slot;
  if (slot !== "board") return locker.equipped[slot];
  return stack.items.find((i) => placesWith([i.id]).length)?.id;
}

/**
 * Puts a crate board's copy on your boards (Dec 19), for both colors unless said, or (null) takes them back to your device's free colors.
 * Every board changes at once; a failed save puts the account's back.
 */
export function putCrateBoard(copy: string | null, sides?: readonly BoardSide[]): Promise<void> {
  const colors = copy ? crateBoardOf(account().profile?.locker?.items.find((i) => i.id === copy)?.def)?.id : undefined;
  return colors ? pickBoard(colors, copy, sides) : putOnBoard(null, sides);
}

/** A square of a board preview's four by four, by column and row from its top left. */
const at = (col: number, row: number) => ({ transform: `translate(${col * 100}%, ${row * 100}%)` });

/**
 * The locker's Boards tab (Eric, Dec 19: "remove it from the settings and put it in your locker as one of the clickable things that says
 * ... boards"; Settings' board list before): the two places at its top, White's and Black's (BoardPlaces, Dec 30), then small boards side by
 * side, each a few squares in its own colors with the last move, a piece, its dots and a capture ring (the stylesheet colors each from its
 * own `data-board-colors`), so you see how it will look. "?" first (a random one of yours each game), the free three (this device's pick),
 * then every board you own: the board keeper's in his list's order, then your crate boards (one each, however many copies). Tap one and it
 * goes in the place picked (both, as the tab opens) at once; a small king marks each color it's on for. Saved on your account; a free one is
 * this device's. Only you see your board. "Not tradeable" under every board that never trades (core boardNeverTrades: the free three and
 * the keeper's); a crate board trades as its copy does, so nothing shows under it.
 */
function BoardsTab() {
  const { profile } = useAccount();
  // (A free pick changes only this device's prefs, not the account: drawn again on either.)
  useRedrawOn(onPrefsChange);
  const [place, setPlace] = useState<Place>("both");
  const owned = profile?.shop?.owned ?? [];
  const copies = profile?.locker?.items ?? [];
  const sides = sidesOf(place);
  const on = boardsOn();
  const picks = { w: boardPick("w"), b: boardPick("b") };
  // (`item`: what's saved on the account; null: a free board, this device's.)
  const choices: { id: string; item: string | null; never: boolean }[] = [
    { id: RANDOM_BOARD, item: RANDOM_BOARD, never: false },
    ...BOARD_COLORS.map((id) => ({ id: id as string, item: null, never: boardNeverTrades({}) })),
    ...BOARD_SKINS.filter((b) => owned.includes(boardItemId(b.id))).map((b) => ({ id: b.id, item: boardItemId(b.id), never: boardNeverTrades({}) })),
    ...CRATE_BOARDS.flatMap((b) => {
      const mine = copies.filter((i) => i.def === b.def);
      // (The copy on your boards, else the first: the board looks the same whichever copy it is.)
      const copy = mine.find((i) => i.id === on.w || i.id === on.b) ?? mine[0];
      return copy ? [{ id: b.id, item: copy.id, never: isAdminCopy(copy.id) || boardNeverTrades({ copy }) }] : [];
    }),
  ];
  return (
    <div class="locker-boards">
      <p class="muted small">{t("locker.pickBoard")}</p>
      <BoardPlaces place={place} onPlace={setPlace} />
      <div class="bcol-list" role="radiogroup" aria-label={t("locker.tab.boards")}>
        {choices.map((c) => {
          const chosen = sides.every((s) => picks[s] === c.id);
          return (
            <button
              key={c.id}
              type="button"
              role="radio"
              aria-checked={chosen}
              aria-label={boardName(c.id)}
              data-board-colors={c.id}
              class={`bcol-opt${chosen ? " on" : ""}`}
              onClick={() => {
                play("menuSelect");
                void pickBoard(c.id, c.item, sides).catch(sayWhy);
              }}
            >
              {c.id === RANDOM_BOARD ? (
                <RandomBoard />
              ) : (
                <span class="bcol-preview hb-pieces" aria-hidden="true">
                  <i class="bcol-sq bcol-last" style={at(2, 3)} />
                  <i class="bcol-sq bcol-last" style={at(2, 2)} />
                  <i class="bcol-sq bcol-sel" style={at(1, 2)} />
                  <i class="bcol-sq bcol-dot" style={at(0, 0)} />
                  <i class="bcol-sq bcol-dot" style={at(2, 0)} />
                  <i class="bcol-sq bcol-dot" style={at(3, 1)} />
                  <i class="bcol-sq bcol-ring" style={at(3, 3)} />
                  <piece class="pawn black" style={at(3, 3)} />
                  <piece class="pawn white" style={at(2, 2)} />
                  <piece class="knight white" style={at(1, 2)} />
                </span>
              )}
              {/* (Over the preview's corner, so nothing moves as it comes and goes.) */}
              <span class="bcol-for hb-pieces" aria-hidden="true">
                {BOARD_SIDES.map((s) => picks[s] === c.id && <piece key={s} data-for={s} class={`king ${s === "w" ? "white" : "black"}`} />)}
              </span>
              <strong>{boardName(c.id)}</strong>
              {/* (Its place is always there, so every board's box is the same height.) */}
              <span class="bcol-trade">{c.never ? <NotTradeable /> : null}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

/** The locker's W or B: your default pawn color, saved (the account, or this device as a guest). A tap on the color you have does nothing. */
function pickPawnColor(c: PawnColor) {
  if (c === myPawnColor()) return;
  play("menuSelect");
  void setPawnColor(c).catch(() => undefined);
}

/**
 * A button you can tap, or hold (about half a second; or right-click) for something else (none without `onHold`).
 * Moving the finger (a scroll) cancels the hold, and a hold doesn't also count as a tap.
 */
function HoldButton({
  onTap,
  onHold,
  label,
  children,
  ...rest
}: { onTap: () => void; onHold?: () => void; label: string; children: ComponentChildren; class: string; style: Record<string, string> }) {
  const timer = useRef(0);
  const held = useRef(false);
  const from = useRef<{ x: number; y: number } | null>(null);
  const cancel = () => {
    window.clearTimeout(timer.current);
    timer.current = 0;
  };
  const hold = () => {
    cancel();
    // (Held, with or without anything to do: the click that follows isn't a tap.)
    held.current = true;
    if (!onHold) return;
    haptic("crateHold");
    onHold();
  };
  return (
    <button
      type="button"
      {...rest}
      aria-label={label}
      onPointerDown={(e) => {
        held.current = false;
        from.current = { x: e.clientX, y: e.clientY };
        cancel();
        timer.current = window.setTimeout(hold, 550);
      }}
      onPointerMove={(e) => {
        if (from.current && Math.hypot(e.clientX - from.current.x, e.clientY - from.current.y) > 10) cancel();
      }}
      onPointerUp={cancel}
      onPointerLeave={cancel}
      onPointerCancel={cancel}
      onContextMenu={(e) => {
        e.preventDefault();
        if (!held.current) hold();
      }}
      onClick={(e) => {
        // (A key's click, `detail` 0, is never the end of a hold: Enter after a right-click still wears it.)
        if (held.current && e.detail) held.current = false;
        else onTap();
      }}
    >
      {children}
    </button>
  );
}

export type PeekItem = NonNullable<ItemLook[WornSlot]>;

/** The preview pop-up and its opener, for a screen with item tiles (Nov 27). */
export function usePeek() {
  const [item, setItem] = useState<PeekItem | null>(null);
  const open = (it: PeekItem) => {
    play("menuOpen");
    setItem(it);
  };
  return [item && <ItemPreview item={item} onClose={() => setItem(null)} />, open] as const;
}

/** The small magnifier that says "tap to preview" (the locker's own control; on a crate's rows, where the whole row is the tap). */
function PeekIcon() {
  return (
    <svg class="peek-icon" viewBox="0 0 24 24" aria-hidden="true">
      <circle cx="10" cy="10" r="6" />
      <path d="M14.5 14.5 20 20" />
    </svg>
  );
}

/**
 * An item's preview (Eric, Nov 12: "if you click on them, it should load up like a little box... a preview of like a pawn...
 * utilizing the rider"): your pawn (your default color) wearing only this item, or riding it, in its own framed box. The
 * locker's Avatar draws it, so every item and ride works with no work of its own. Its name, tier and finish, and Close.
 */
export function ItemPreview({ item, onClose, etchings }: { item: PeekItem; onClose: () => void; /** Its etchings (a scene's); none given: your locker's for this copy. */ etchings?: EtchingView[] }) {
  const d = itemDef(item.def)!;
  // (A layout effect and its own Escape, heard first, as the delete dialog's: LESSONS.md, Nov 11.)
  useLayoutEffect(() => {
    const key = (e: KeyboardEvent) => e.key === "Escape" && (e.stopImmediatePropagation(), onClose());
    window.addEventListener("keydown", key, true);
    return () => window.removeEventListener("keydown", key, true);
  }, []);
  return (
    <div class="locker-dialog-back" onClick={onClose}>
      <BackStep onClose={onClose} />
      <div class="ff-window locker-dialog item-preview" role="dialog" aria-modal="true" aria-labelledby="item-preview-title" style={{ "--tier": tierInfo(d.tier).color }} onClick={(e) => e.stopPropagation()}>
        <span class={`item-preview-stage${frameClass(d.tier)}`} data-tier={d.tier}>
          {/* (A board, Dec 19: the board itself; it's never worn.) */}
          {d.slot === "board" ? <ItemArt def={item.def} finish={item} live /> : <Avatar look={{ [d.slot]: item }} side={sideOfPawn(myPawnColor())} ride outlined live />}
        </span>
        <strong id="item-preview-title">{itemName(item)}</strong>
        <span class="small item-preview-tier">
          {tierWord(d.tier)} · {slotWord(d.slot)}
        </span>
        <span class="small">{finishLine(item)}</span>
        {/* (Its Scoresheet, Dec 17: a copy of yours with etchings; a crate's odds' items have no id, so none.) */}
        <EtchPlate list={etchings ?? ("id" in item && typeof item.id === "string" ? account().profile?.locker?.scoresheets?.etchings[item.id] : undefined)} />
        <div class="locker-dialog-actions">
          <button type="button" class="ff-button small" autoFocus onClick={onClose}>
            {t("locker.closeGo")}
          </button>
        </div>
      </div>
    </div>
  );
}

/**
 * Deleting a crate item for good, after a confirmation. A stack offers to delete the extras (keeping the purest) or
 * all of them. If the one you wear goes, the one you keep goes on instead.
 */
function DeleteDialog({ stack, wornId, onClose }: { stack: ItemStack; wornId: string | undefined; onClose: () => void }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const top = stack.items[0]!;
  const d = itemDef(top.def)!;
  const n = stack.items.length;
  // (A layout effect, as every pop-up's: an effect waits for a paint, and an Escape pressed as it opened was lost. LESSONS.md, Nov 11.)
  useLayoutEffect(() => {
    // (Its Escape is its own, heard first: nothing under it (the inventory layer, a screen) acts on it too.)
    const key = (e: KeyboardEvent) => e.key === "Escape" && (e.stopImmediatePropagation(), onClose());
    window.addEventListener("keydown", key, true);
    return () => window.removeEventListener("keydown", key, true);
  }, []);
  const go = async (ids: string[], keep?: ItemInstance) => {
    setBusy(true);
    setError(null);
    try {
      const slot = d.slot;
      const places = placesWith(ids);
      await deleteLockerItems(ids);
      if (keep && wornId && ids.includes(wornId)) await (slot === "board" ? putCrateBoard(keep.id, places) : equipLockerItem(slot, keep.id));
      play("menuClose");
      onClose();
    } catch (e) {
      setError(wordsOf(e, "locker.cantDelete"));
      setBusy(false);
    }
  };
  return (
    <div class="locker-dialog-back" onClick={onClose}>
      <BackStep onClose={onClose} />
      <div class="ff-window locker-dialog" role="dialog" aria-modal="true" aria-labelledby="locker-dialog-title" style={{ "--tier": tierInfo(d.tier).color }} onClick={(e) => e.stopPropagation()}>
        <span class="locker-dialog-art">
          <ItemArt def={top.def} finish={top} />
        </span>
        <strong id="locker-dialog-title">
          {n > 1 ? t("locker.deleteMany", { item: itemName(top), n }) : t("locker.delete", { item: itemName(top) })}
        </strong>
        <span class="small">{n > 1 && showsPurity(top.def) ? t("locker.best", { color: colorName(top), purity: purityWord(top.blemish) }) : finishLine(top)}</span>
        <p class="small">{t("locker.gone")}</p>
        {error && <p class="shop-error">{error}</p>}
        <div class="locker-dialog-actions">
          {n > 1 && (
            <button type="button" class="ff-button small" disabled={busy} onClick={() => void go(stack.items.slice(1).map((i) => i.id), top)}>
              {n === 2 ? t("locker.deleteExtra") : t("locker.deleteExtras", { n: n - 1 })}
            </button>
          )}
          <button type="button" class="ff-button small danger" disabled={busy} onClick={() => void go(stack.items.map((i) => i.id))}>
            {n > 1 ? t("locker.deleteAll", { n }) : t("locker.deleteGo")}
          </button>
          <button type="button" class="ff-button small" disabled={busy} autoFocus onClick={onClose}>
            {t("locker.cancelGo")}
          </button>
        </div>
      </div>
    </div>
  );
}

export { crateDef };
