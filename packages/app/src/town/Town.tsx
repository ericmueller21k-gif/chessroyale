/**
 * The town square (hidden page /town; slice 1: the world, five homes, their bosses and a few bots, nothing else). A slim
 * bar with the back button and the title; the world fills the rest of the screen, on a phone and a computer alike, and
 * works its camera out from its box's shape (camera.ts). Tap a square to walk there (around the homes, a square at a
 * time); tap a home, a boss or a bot to walk next to it; drag to look around; "Back to me" (the focus button); −/+ (and the wheel) zoom;
 * the chips at the edge point to the homes off screen, and a tap glides the camera there. Slice 4: a finger presses the
 * square you'd walk to like a button (press.ts), one pawn a square (world.ts), your trail, and the cards: a boss's
 * ("Challenge alone", which leaves for the Boss raid screen, its tile picked, after a confirm) and a home's (its shop, greyed, "Coming soon").
 * Slice 5: the Colosseum in the middle (solid; a tap walks you to the apron at its gate and opens its card: "Raids with
 * people", greyed, "Coming soon": the menu Eric plans will live there), with an edge chip of its own. Slice 6: the park
 * in front of it; a tap on a chess table (or a stool) walks you to its nearest free stool, where you sit, and opens its
 * card ("Casual" and "Ranked" greyed, "Coming soon"; at a table where two others play, "Spectate" greyed); a tap elsewhere
 * closes it and you stand. Each table's board shows who sits there (render.ts, `tableStates`). Oct 27: the bots (`BOTS`,
 * dressed in their crate items): a tap on one opens its card ("<name> (bot)", its rating, Play: you both walk to a free
 * table and the game opens once you sit, `onPlayBot`); a table where a bot waits offers "Play <name> (bot) · <rating>".
 * Back from the game (`seat`), you sit at that table, the bot across.
 * Oct 28 (Eric's mockup): every card is dark with a gold border; a person's card (a bot's, and a real player's when they come) is
 * one row at one size: their picture in a round ring, their name ("(bot)" in gray), a sidekick's line, the rating and, under it, "Tables are
 * full" when they are (that row always there), and Play with crossed swords. A real player's picture is a button for their
 * profile; a bot's isn't.
 *
 * One requestAnimationFrame loop draws everything on one canvas; it stops when the screen closes or the tab is hidden.
 * Test hooks (e2e only): the canvas carries `data-you="c,r"` (your square) and `data-ready="1"` once a frame is drawn;
 * with the test switches on, `window.__townAt("boss" | "home" | "coliseum" | "statue" | "table", id)` gives where to tap a
 * boss, a home, the Colosseum (its gate), a statue or a chess table (by its index) now, `__townAt("lamp", i)` where a
 * park lamp's glass is (by its index in LAMPS) and `__townAt("light", id)` a lit pixel of a home's (or "coliseum") first
 * light with nothing in front of it (the lights at dusk and night); the canvas's `data-sit="1"` while you sit at a table; and
 * `window.__townGather()` sends the three nearest bots to stand beside you; `__townAt("bot", i)`, `__townCall(i)` and
 * `__townBots()` for the bots (docs/areas/town-square.md); `__townGlide(id)` glides the camera to a home, as its chip does;
 * `__townPlayer(uid, name, icon?, rating?)` stands a test player (a pawn with an account id) beside you, and
 * `__townAt("player", uid)` says where to tap it (the real town has no players yet); `__townFull(on)` fills every table's west stool
 * with someone unseen (no table is free for a game: a bot's card greys its Play); `__townTags()` the name tags drawn in the last frame.
 * docs/areas/town-square.md.
 */
import { pageLocation } from "../fit/page.ts";
import { t } from "../i18n/index.ts";
import { roomLoadSlice } from "./shops/load-slice.ts";
import { F as RF, CardWatch, FPS, FpsCount, FrameRec, NP, P, REC, browserOf, reportMs, setFps, setRec, summarize, timerStep, watchLongFrames, watchPrograms } from "./frame-report.ts";
import { reportPanel, reportPill, type Device } from "./frame-report-panel.ts";
import { useEffect, useLayoutEffect, useRef, useState } from "preact/hooks";
import { createPortal } from "preact/compat";
import { RIGHT_SLOT_TOOLS } from "../components/FrontMenu.tsx";
import { UserIcon } from "../components/PixelIcon.tsx";
import { DEFAULT_ICON } from "../glyph-art.ts";
import { openProfile } from "../profile-nav.ts";
import { KEPT_NOT_LOADED, account, askForfeitFirst, onAccountChange, playerName } from "../account.ts";
import { TOWN_ASKED, dungeonAsked, testParams, testSwitchesAllowed } from "../test-switches.ts";
import { setHooks } from "../window-hooks.ts";
import { snowOn } from "./snow.ts";
import { daysLeftLine, dungeonDaysLeft, gateDress, type GateDress } from "./dungeon-gate.ts";
import { ClockIcon } from "../components/QuestsOverlay.tsx";
import { keepSpot, readSpot, spotKey, takeGoTo } from "./spot.ts";
import { play, warmSounds } from "../sound.ts";
import { preloadMusic, roomMusic, roomMusicLoad, splashDone, splashMusic, townMusic } from "../music.ts";
import { AreaBanner, areaBannerOf, type AreaBannerText } from "./AreaBanner.tsx";
import { SELECT_SOUND, TOWN_SOUNDS, townSound } from "../characters/boss-select.ts";
import { TOWN_W, colI, newPt, newXY, proj, rel, rowI, wrapFX, wrapFY, wrapI } from "./camera.ts";
import { HIDDEN_ROOM_FEEL, SHOP_FEEL, TOWN_FEEL } from "./feel.ts";
import { ZEBRA_OUTSIDE_LINES, pickLine } from "./shops/zebra-lines.ts";
import { canChallengeInside, homeTheme, isReturnPoint, roomDef, roomMusicFor, roomMusicOn, shopOf, type RoomId } from "./shops/shops.ts";
import { loadExtras, type RoomCards, type RoomHost } from "./shops/extras.ts";
import type { RoomPart } from "./shops/room.ts";
import type { LoadedRoom, RoomIntro, ShopCtl, ShopRoom } from "./shops/ShopRoom.tsx";
import type { RoomScene } from "./shops/room-kit.ts";
import { CHALLENGE_FEEL, introOf, nextFlow, type ChallengeEvent, type ChallengeFlow } from "./shops/challenge.ts";
import { BarsIcon, SwordsIcon } from "./CardIcons.tsx";
import { TownChat } from "./TownChat.tsx";
import { TownChatTools } from "./TownChatTools.tsx";
import { Press } from "./press.ts";
import { Pinch } from "./pinch.ts";
import { HINT, hasMoved, noteMoved } from "./hint.ts";
import { anyHeld, isHeld, keyWalk, listenKeys, onHeld } from "./arrows.ts";
import { WalkPad } from "./WalkPad.tsx";
import { LookAround, Turn, freshView, lockIn, mod360, nearestTurn, quarterOf, screenStep } from "./turn.ts";
import { FingerRun } from "./run.ts";
import { MAP_DOTS, mapFrame } from "./minimap.ts";
import { TownMap, type MapFace } from "./TownMap.tsx";
import { baseHeading, stripAt } from "./strips.ts";
import { StreetZoom, parkSide } from "./zoom-steps.ts";
import { Renderer, pawnImage, pawnSvg, type Hit, type PlainPawn, type YouArt } from "./render.ts";
import { dropRiders, leaveRider, ridersHeld, shareRider, watchRiderDrops, type Rider } from "./rides.ts";
import { RideSeats } from "./ride-seats.ts";
import { relationTo } from "../friends.ts";
import { rideSpeed } from "../components/rides/scale.ts";
import { rideMoving, rideSoundState, rideStep, warmRideSound } from "../ride-sound.ts";
import { tutorialWaits } from "../tutorial/progress.ts";
import { tookIn, useTakeIn } from "../tutorial/take-in.ts";
import { AREA_BANNER, BATTLE_TOWER, BOSS_ROSTER, HIDDEN_ROOM, HOLIDAY_DUNGEON, ITEM_COLORS, ITEM_DEFS, MUSIC, PREVIEW_TOWN, TOWN_ITEM_FRAMES, TOWN_PICTURES, adminFirst, adminPlayable, bossOfRide, mountOf, shownLook, sideOfPawn, type TownBakedFallback } from "@chessroyale/core";
import { ATLAS, art2d, painter2d, type Backend, type Painter } from "./paint.ts";
import { painterGL } from "./paint-gl.ts";
import { ENGINE_3D, engineModule, lookOn, startBare3D, startTown3D, tagWho, type Town3D } from "./engine3d.ts";
import type { Engine } from "../world/engine.ts";
import type { GlPen } from "../world/pen.ts";
import { AGAIN_LINE, fileLine, LOAD_3D, LOAD_LINES, LOAD_OLD, LOAD_ROOM, LoadBar } from "./load-steps.ts";
import { hurryTowerAhead, towerAheadReady } from "./tower-ahead.ts";
import { lateCard } from "./late-card.ts";
import { reportBakedFallback, reportTownFallback, reportTownLate, reportTownPicture } from "../problems.ts";
import { ADMIN_TOWN } from "./admin-town.ts";
import { TEST_MANIFEST, TOWN_DOUBLED } from "./test-plan.ts";
import { PIC_GROUP } from "./picture-service.ts";
import { loadBaked, settledOrStalled, type Baked, type BakedNet } from "./baked.ts";
import { Districts } from "./district-load.ts";
import { bakedFile, bakedManifest } from "./baked-files.ts";
import { domPageIO } from "./keep-pictures.ts";
import type { TownGlFallback } from "@chessroyale/core";
import { sameWeights, skyOverride, skyWeights, type SkyWeights } from "./sky.ts";
import { hasLeft, newPose, PARK, TOWN_BOTS, COLISEUM_PLACE, SHOP_PLACE, onShop, DUNGEON_PLACE, onDungeonGate, CROWD_MAX, HOMES, addCrowd, figureName, hasFigure, hasTownBoss, walkYou, addTestPlayer, fillTables, homeDoor, inSquare, stayOut, START, STATUES, TABLES, anyTableFree, botLabel, cancelMeet, comeOut, createTown, destFor, holdBot, homeNear, isSprite, spotNear, meet, meetReady, meetSeat, onColiseum, plotAt, ratingLine, ratingText, seated, sidekickText, spriteAnim, statueAt, stoolAt, tableAt, tableFor, tableStates, taken, tdist, tick, townLine, walkable, waitingBot, walkWalker, type HomeId, seatOf, seatText, standOf, matchAt, type Person, type Place, type Seat, type Sq, type Stand, type StatueId, type Table, type Target } from "./world.ts";
import { afterFail, lossWatch } from "./gl-fail.ts";
import { guestLimitMs, watchAway, watchGuest } from "./here-net.ts";
import { FdButton } from "../components/FrontDoor.tsx";
import { LeaveTownConfirm, TOWN_BACK_TO, type LeaveTo, setRequestWaiting } from "./LeaveTown.tsx";
import type { TownPages } from "./TownChatTools.tsx";
import { HiddenRoomClient, type RoomOutcome } from "./hidden-net.ts";
import { keepHiddenFight } from "./hidden-fight.ts";
import { RoomNote } from "./HiddenRoom.tsx";
import { Confirm } from "../components/MatchMenu.tsx";
import { TOWER_WORDS, askFloor, enterTowerFloor, floorAfter, floorTookLife, livesOf, startOver, towerApi, type FloorPlay, type FloorStart, type RunKind, type TowerStripInfo } from "../tower.ts";
import { enterPartyFloor, onPartyFloor, partyFloorInfo, partyMates, rejoinTowerParty, type PartyFloor } from "../tower-party.ts";
import type { FloorScript } from "./shops/tower-floor-scene.ts";
import type { ClerkSay } from "./shops/tower-scene.ts";
import { towerDoor } from "../tutorial/tower/door.ts";
import { clerkClimbLines, clerkFirstVisit, clerkLine, type ClimbEnd } from "../characters/tower-clerk-climb.ts";
import { FLOOR_YOU, TOWER_FLOOR_FEEL, farewellTimes, floorTimes, ownEntrance, whileShown } from "./shops/tower-floor.ts";
import { closeUnlockNotice, farewellDue, showUnlockNotice } from "../unlocks.ts";
import { UnlockNotice } from "../components/UnlockNotice.tsx";
import type { LivePawn, RecluseScene } from "./shops/recluse-scene.ts";
import { lookKey, loopOf, offRide } from "./you-look.ts";
import { dressed, ride, yourLook, yourPx } from "./you-figure.ts";
import type { ItemLook } from "@chessroyale/core";
import type { BotGameAsk } from "./TownPage.tsx";
import { Fit } from "../components/Fit.tsx";
import { placeName } from "./place-name.ts";
import "./town.css";
import { chunk, setPlace, takePlace } from "../stale.ts";
import { game } from "../lazy-game.ts";
import { drawingSearch } from "../drawing-switches.ts";
import { onOpeningUp, openingUp } from "../crate-open/cover.ts";

const CHIPS = TOWN_FEEL.maxChips;
/** A chip's face's canvas, in pixels a side (twice its size on the page). */
const CHIP_FACE_PX = 92;
/**
 * An edge chip's look, in css px (town.css's `.town-chip-*` until Dec 6, round 3; now drawn: `drawChips`): a ring `r` round its middle,
 * `ring` thick in its place's color, white under the face, a soft shadow (`blur`, `shadowY` down); its arrow a triangle on the ring, its
 * tip `tip` out from the middle, its base `base` out and `half` either side; a chip's picture `pad` round its middle.
 */
const CHIP_LOOK = { r: 23, ring: 3, blur: 6, shadowY: 2, tip: 41, base: 30, half: 7, pad: 32 } as const;

/**
 * The card open over a boss, a home, the Colosseum, a chess table or a person (`i`: its index in HOMES, the bosses being in
 * the same order; the Colosseum's is HOMES.length; a table's, its index in TABLES; a person's, its index in the town's
 * people), and its confirm.
 */
export interface Card {
  /** (`dungeon`, Dec 18: the west gate's card while the Holiday Dungeon is open, dungeon-gate.ts.) */
  kind: "boss" | "home" | "coliseum" | "table" | "person" | "shop" | "dungeon";
  i: number;
  confirm: boolean;
  /** A table where two others are playing: its card offers to watch their game (Eric, Oct 27), not a seat. */
  watch?: boolean;
  /**
   * A table where a ranked 1 v 1 is being played (Nov 27; here-net.ts `applyTables`): its game's code (Spectate opens its spectator
   * view) and who's playing ("Ann vs Bo").
   */
  match?: string;
  vs?: string;
  /** A table where a bot waits alone: its index in the people (its card's first button plays it). */
  bot?: number;
  /** A bot's card: no table has both stools free (Play greyed, "Tables are full"). */
  full?: boolean;
  /** A boss's or a home's card: its line this time (`townLine`: only Hollow's has lines, the next one each time it opens). */
  line?: string | null;
  /** A bot's card: its picture, made once as the card opens (a sidekick's face, a pawn's look as it's dressed; an image's address). */
  face?: string | null;
}

type Ctl = ReturnType<typeof startTown>;

/** Where you were in the town as the page had to load again (stale.ts, a deploy's missing files), and the room or challenge opening. */
interface TownPlace {
  stand: Stand;
  open: { home: RoomId; challenge: boolean } | null;
}
/** That place, the first time the town opens after that reload (null any other time, or for anything that doesn't read as one). */
function townPlaceBack(): TownPlace | null {
  const v = takePlace("town") as Partial<TownPlace> | null;
  const st = v?.stand;
  if (!st || !Number.isInteger(st.c) || !Number.isInteger(st.r) || (st.facing !== 1 && st.facing !== -1) || ![0, 1, 2].includes(st.view)) return null;
  const open = v.open && typeof v.open.home === "string" && HOMES.some((h) => h.id === v.open!.home) ? { home: v.open.home, challenge: v.open.challenge === true } : null;
  return { stand: { c: st.c, r: st.r, facing: st.facing, view: st.view }, open };
}

/**
 * Each `.town-fit` row of a card at its stylesheet size, or smaller until its words fit the row (Eric, Oct 29: a long name
 * makes its own words smaller, not the card bigger), never below its `--fit-min`. Its height is the row's line height, so
 * nothing moves. Run as a card opens (never per frame).
 */
function fitRows(card: HTMLElement): void {
  for (const row of card.querySelectorAll<HTMLElement>(".town-fit")) {
    row.style.fontSize = "";
    const cs = getComputedStyle(row);
    const min = parseFloat(cs.getPropertyValue("--fit-min")) || parseFloat(cs.fontSize);
    let size = parseFloat(cs.fontSize);
    while (row.scrollWidth > row.clientWidth + 0.5 && size > min) {
      size = Math.max(min, Math.floor(((size * row.clientWidth) / row.scrollWidth) * 4) / 4);
      row.style.fontSize = `${size}px`;
    }
  }
}

/** A town boss whose rules are in (core's roster, with his character and powers). Chandy's home came first (Nov 16). */
const bossIn = (id: string): boolean => BOSS_ROSTER.some((b) => b.id === id && adminPlayable(b));
/**
 * A town boss you can challenge: his rules are in, or (test switch `introPreview`, Nov 16) his intro alone plays to its wipe, which then
 * slides off and leaves you in his room: the e2e and the stills of an intro whose boss's rules come later (Chandy's).
 */
const bossReady = (id: string): boolean => bossIn(id) || testParams().has("introPreview");

/**
 * Back into the tower: a floor's match just ended (its result, sent once: tower.ts FloorPlay.settle), a party floor's (its result the
 * room's: Nov 20), or a friend's party joined from their invite (`lobby`: the tower's lobby, to its clerk).
 */
export type TowerBack = { play: FloorPlay } | { party: TowerStripInfo & { won?: boolean; /** The room let you go: gone too long. */ away?: boolean } } | { lobby: true };
/** Reduced motion asked for: no walking in the tower's floor room (the design's §4). */
const stillNow = () => typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;

export function TownScreen({
  onBack,
  askLeave,
  onBossAlone,
  onBossChallenge,
  onHiddenFight,
  onPlayBot,
  onRanked,
  onWatchGame,
  searching = false,
  onColosseum,
  onDungeon,
  seat = null,
  stand = null,
  framed = false,
  covered = false,
  onAway,
  onSignIn,
  tower = null,
  partyOver = null,
  floorWait = null,
  fromWatch,
  pages,
}: {
  /**
   * A phone's bar (Eric, Nov 22: "We can put in the inventory icon ... they should be the same as the main menu, so it's not confusing on
   * mobile"): home's Quests, Shop & crates and Friends buttons, each opening its page over the town (App.tsx's town layer), never leaving it.
   */
  pages?: TownPages;
  /** Back from a Battle Tower floor's match (PR 11b): the town opens straight in the tower, in the floor room or (a free leave) the lobby. */
  tower?: TowerBack | null;
  /** Your Battle Tower party is over and you didn't leave it (kicked, turned away, closed): why, till its OK. */
  partyOver?: { text: string; onOk: () => void } | null;
  /** Your party's floor is on its way in, this room still up (App.tsx `floorWaits`): who it waits for, and the way out of its match. */
  floorWait?: { names: () => readonly string[]; leave: () => void } | null;
  /**
   * Whether this town opens back from a table's Spectate (read once, as it opens; App.tsx's `backFromWatch`): the same visit, as a tower
   * floor's return is, so no second "has entered the town" line (the director's call on #1027's review, N9).
   */
  fromWatch?: () => boolean;
  onBack: () => void;
  /** Leaving the town for another screen (the back button, a guest's chat sign-up): the app's "Leave Chess Town?" first (LeaveTown.tsx). */
  askLeave: (to: LeaveTo, go: () => void) => void;
  /** A guest's "Sign up" (their town time is up): the app's sign-in, out of the town. */
  onSignIn?: () => void;
  /** Away too long (afk.ts): out of the town to home, with "You were away". */
  onAway?: () => void;
  onBossAlone?: (id: HomeId) => void;
  /**
   * A boss with an intro challenged (shops/challenge.ts): its transition covers the screen; start its battle (Boss alone, as its
   * screen's START does) and resolve once the battle shows (the transition slides off it). `stand`: where you stood, to come back to.
   */
  onBossChallenge?: (id: HomeId, stand: Stand | null) => Promise<void>;
  /** The Hidden Boss's room's four go in (hidden-net.ts): the summoning has played to black; into his fight with your pass and seat. */
  onHiddenFight?: (lobby: string, pass: string, seat: number, stand: Stand | null) => void;
  onPlayBot?: (game: BotGameAsk) => void;
  /**
   * A table's Ranked (Eric, Nov 27): you sit at that table (`seat`: "6.0", the table and your stool) and the 1 v 1 search opens over the
   * town (App.tsx's town search); Cancel there closes it, you still seated.
   */
  onRanked?: (seat: string) => void;
  /** A table's Spectate on a ranked game there: its spectator view; `stand`: where you stood, to come back to. */
  onWatchGame?: (code: string, stand: Stand) => void;
  /** The 1 v 1 search from a table is up over the town: it holds the away clock (as a challenge does) and keeps the keys from the town. */
  searching?: boolean;
  onColosseum?: () => void;
  /**
   * (Dec 18) The Holiday Dungeon's card's Enter (the west gate, while the dungeon is open): into the dungeon, with where you stand now
   * (its Back puts you back there). None: Enter is greyed, "Coming soon".
   */
  onDungeon?: (stand: Stand | null) => void;
  seat?: string | null;
  /** Back from a boss's challenge: where you stood as you challenged it (you start there, facing the same way). */
  stand?: Stand | null;
  framed?: boolean;
  /**
   * A page is over the town (App.tsx's town layer: the shop, your profile…; Nov 30): it can't be seen, so it draws no frames meanwhile, as
   * squeezed. (Measured Nov 30 on a phone at 4× slower: its frames under the shop took about 95% of the main thread, and a locker tap's
   * answer waited 430 to 760 ms to be drawn; held, 50 to 130.)
   */
  covered?: boolean;
}) {
  const box = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const chips = useRef<(HTMLButtonElement | null)[]>([]);
  const cardEl = useRef<HTMLDivElement>(null);
  const live = useRef<HTMLDivElement>(null);
  const ctl = useRef<Ctl | null>(null);
  // (The first-time hint is on the page only if you hadn't walked here before this visit: hint.ts.)
  const [hinted] = useState(() => !hasMoved());
  // (The town's zoom step, 0 the closest: − greys at the last step and + at the first.)
  const [zoomStep, setZoomStep] = useState<number>(TOWN_FEEL.streetStartZoomedOut ? TOWN_FEEL.streetZoomStart + 1 : TOWN_FEEL.streetZoomStart);
  const [card, setCard] = useState<Card | null>(null);
  /**
   * (Dec 18) The west gate's dress this visit: the holidays' while the Holiday Dungeon is open (dungeon-gate.ts), decided once as the town
   * opens. Open for admins and the test switches whatever the date (Dec 19), as the dungeon's page is (App's `dungeonAllowed`).
   */
  const [dress] = useState(() => gateDress(dungeonAsked(), new Date(), HOLIDAY_DUNGEON, testSwitchesAllowed()));
  // Inside a shop (Nov 2, round 1; shops/ShopRoom.tsx, loaded when you go in): the room, and its zoom (− / + switch Close and the
  // town's zoomed-in camera there). `fade` is the black the town zooms into and the room fades in from.
  // (Rolling Dough, Nov 11: a home with two rooms; `arrived` you came through the door between them, `n` the room's mount, a new one each
  // time through it.)
  const [inside, setInside] = useState<{ room: LoadedRoom; View: typeof ShopRoom; intro: RoomIntro | null; arrived?: boolean | RoomPart; n?: number; /** The room's own scene and cards, as its ShopDef names them (shops/extras.ts). */ fx?: RoomScene | null; cards?: RoomCards | null; at?: { c: number; r: number }; atKeeper?: boolean; /** Opened straight in (back from a tower floor, the last spot): ready once its frames settle, under the card or the black. */ settle?: boolean } | null>(null);
  const insideNow = useRef(inside);
  insideNow.current = inside;
  /** The shop you're in (its home's id), for the away rule's beats; null in the town square. */
  const shopIn = useRef<string | null>(null);
  shopIn.current = inside?.room.def.home ?? null;
  /** A guest's town time is up: "Make an account to keep exploring" over the town, which takes no more steps. */
  const [gated, setGated] = useState(false);
  /**
   * The street town's loading screen (Nov 11, Eric: "I have no issue with doing a loading screen for the town… even if it takes 3 or 5
   * seconds… loads it all in at once and then it stays there"): up while every picture is painted and uploaded (startTown's `loadTown`).
   * Its bar is moved directly (`loadBar`), not by a render a step.
   */
  const [loading, setLoading] = useState(true);
  /** The street's pictures going back on the GPU after a lost WebGL context (Nov 28): its loading card again, on the street. */
  const [reloading, setReloading] = useState(false);
  const loadBar = useRef<HTMLElement>(null);
  /** The street town can't run here (no WebGL 2), or didn't load even after a reload (startTown's `onFail`; gl-fail.ts): a plain message in its box. */
  const [broken, setBroken] = useState<TownBroken | null>(null);
  // (Eric, Nov 27) The town's box squeezed narrower than TOWN_FEEL.narrowAspect on a computer: paused under a message until it's wider.
  const [narrow, setNarrow] = useState(false);
  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    const mouse = matchMedia("(hover: hover) and (pointer: fine)");
    const check = () => {
      const r = el.getBoundingClientRect();
      setNarrow(mouse.matches && r.height > 0 && r.width / r.height < TOWN_FEEL.narrowAspect);
    };
    check();
    const ro = new ResizeObserver(check);
    ro.observe(el);
    mouse.addEventListener("change", check);
    return () => {
      ro.disconnect();
      mouse.removeEventListener("change", check);
    };
  }, []);
  const narrowNow = useRef(false);
  // (Under a crate opening's layer too, Dec 2: crate-open/cover.ts.)
  const [crateUp, setCrateUp] = useState(openingUp);
  useLayoutEffect(() => onOpeningUp(setCrateUp), []);
  // (Under a page layer, the same: no frames while it can't be seen. `covered`.)
  narrowNow.current = narrow || covered || crateUp;
  useEffect(() => ctl.current?.squeeze(narrow || covered || crateUp), [narrow, covered, crateUp]);
  /**
   * What it's loading, named under its bar (Eric, Nov 14: "what happened to it showing what it's downloading?"; Dec 8: "add more lines of
   * what's actually being loaded as it loads"): the newest line (`loadNote`) under the few before it (`loadLines`), written directly as
   * each comes (load-steps.ts), not by a render a line.
   */
  const loadNote = useRef<HTMLElement>(null);
  const loadLines = useRef<HTMLElement>(null);
  /** The card's bar at `share` (0 to 1) and, if new, `line` under it: the one showing moves up with the ones before it, the oldest goes (the card keeps its size). */
  const showLoad = (share: number, line?: string | null) => {
    const note = loadNote.current;
    if (line && note && note.textContent !== line) {
      const up = [...(loadLines.current?.children ?? [])];
      up.forEach((el, i) => (el.textContent = i < up.length - 1 ? up[i + 1]!.textContent : note.textContent));
      note.textContent = line;
    }
    const bar = loadBar.current;
    if (bar) {
      bar.style.transform = `scaleX(${share})`;
      bar.parentElement!.setAttribute("aria-valuenow", String(Math.round(share * 100)));
    }
  };
  /**
   * (Dec 9, Eric: "make sure that loading bar for the town is still happening when you hit ... back to battle tower") Opened straight
   * into a building (back from a tower floor, or the last town spot: `direct`), the card's bar over its load (load-steps.ts `LOAD_ROOM`):
   * the floor's result sent, the room loaded, its first frames drawn under it until they settle (`shopReady`). Null once it's gone.
   */
  const roomBar = useRef<LoadBar | null>(null);
  /** (`?report`) The card up as last drawn: its going is when the report's "After the card" starts (`cardGone`). */
  const cardWas = useRef(true);
  useLayoutEffect(() => {
    if (!gated) return;
    // (No key reaches the town or a room under the pop-up: the arrow keys would walk you on.)
    const stopKeys = (e: KeyboardEvent) => {
      if (!(e.target instanceof Element && e.target.closest(".town-gate"))) e.stopImmediatePropagation();
    };
    addEventListener("keydown", stopKeys, true);
    return () => removeEventListener("keydown", stopKeys, true);
  }, [gated]);
  const awayOut = useRef(() => {});
  awayOut.current = () => (onAway ?? onBack)();
  /** The 1 v 1 search from a table is up over the town (App's): not idle presence, and no key walks you off your stool under it. */
  const searchingNow = useRef(searching);
  searchingNow.current = searching;
  useLayoutEffect(() => {
    if (!searching) return;
    const stopKeys = (e: KeyboardEvent) => {
      if (!(e.target instanceof Element && e.target.closest(".dv-town-search"))) e.stopImmediatePropagation();
    };
    addEventListener("keydown", stopKeys, true);
    return () => removeEventListener("keydown", stopKeys, true);
  }, [searching]);
  const tableAsk = useRef<(a: TableAsk) => void>(() => {});
  tableAsk.current = (a) => (a.kind === "ranked" ? onRanked?.(a.seat) : onWatchGame?.(a.code, a.stand));
  /** A boss's challenge (shops/challenge.ts), where it is: "town" when there's none. */
  const flow = useRef<ChallengeFlow>("town");
  /** Whether no challenge is under way (`flow` is "town"), as drawn: the town chat's "Go to the tower" shows greyed meanwhile (finding 6). */
  const [noChallenge, setNoChallenge] = useState(true);
  const step = (e: ChallengeEvent) => {
    flow.current = nextFlow(flow.current, e);
    setNoChallenge(flow.current === "town");
  };
  const [shopOut, setShopOut] = useState(false);
  const shopCtl = useRef<ShopCtl | null>(null);
  /** The keeper a "take me there" walks you up to once you're in (spot.ts `goToRoom`). */
  const callNext = useRef<"talk" | "aside" | null>(null);
  const fade = useRef<HTMLDivElement>(null);
  /** Going in or out: taps wait, and another way in or out isn't started. */
  const doorBusy = useRef(false);
  /**
   * The home a door is opening now (its "Go in", a boss's challenge, the door between two rooms), kept with where you stand should the
   * page have to load again for it (stale.ts: a deploy took its files): it comes back with that room or challenge opening.
   */
  const opening = useRef<{ home: RoomId; challenge: boolean } | null>(null);
  /** The back button (or Go out) tapped while the room was still fading in: out as soon as it has (Nov 12: the tap was lost). */
  const outNext = useRef(false);
  /**
   * A way through to another room (the stairs' Go up, a back door) tapped while this one was still fading in: through as soon as it has
   * (Nov 13, hidden-boss-room:242: the tap was dropped, as Go out's was on Nov 12).
   */
  const passNext = useRef<RoomPart | null>(null);
  /** Going out now (goOut, until the town is back). */
  const leaving = useRef(false);
  /**
   * You're walking into a room through its door on your own (the town's door, or Rolling Dough's door between rooms), not arriving by
   * a challenge: as it shows, its banner (Eric's mockup, Nov 11) and its boss's music (music.ts roomMusic).
   */
  const byDoor = useRef(false);
  const [banner, setBanner] = useState<(AreaBannerText & { n: number }) | null>(null);
  const bannerN = useRef(0);
  // ---- The Battle Tower (PR 11b, Eric, Nov 19): the clerk's card, the elevator, the floor room (its script: shops/tower-floor.ts).
  /** The floor room's script (the scene draws it, the town walks you), or null: not in it. */
  const floorS = useRef<FloorScript | null>(null);
  /** The clerk's lines as a climb ends (Dec 20): set as you come back from its last floor, said once the lobby shows (`shopReady`). */
  const clerkS = useRef<ClerkSay | null>(null);
  /** The floor you're back from, for his line as you come down to the lobby (Dec 21): cleared or lost; null: none, or said. */
  const floorEnd = useRef<"backWon" | "backLost" | null>(null);
  /** Your best floor (solo) as last read: the lobby's board. */
  const towerBest = useRef<number | null>(null);
  /** A floor's start answered with a question (its bosses resting, under way elsewhere, a run that can't be played). */
  const [towerAsk, setTowerAsk] = useState<{ kind: "resting" | "elsewhere"; start: FloorStart } | { kind: "broken" } | null>(null);
  const towerTimers = useRef<number[]>([]);
  /** Which run the clerk's Continue went up with: your solo run, or your party copy played alone (Nov 20). */
  const towerKind = useRef<RunKind>("solo");
  /** Your party's START placed its floor (tower-party.ts): up the elevator to it, everyone walking in. */
  const partyNext = useRef<PartyFloor | null>(null);
  /** His farewell's watch on the page showing (floorShown, tower-floor.ts whileShown): stopped with the floor room's timers. */
  const byeWatch = useRef<(() => void) | null>(null);
  /** His farewell under way in the floor room: its ways out wait, greyed, until he's gone (Nov 30: going up as he talked cut it off). */
  const [byeOn, setByeOn] = useState(false);
  const clearTowerTimers = () => {
    towerTimers.current.forEach((t) => clearTimeout(t));
    towerTimers.current = [];
    byeWatch.current?.();
    byeWatch.current = null;
    setByeOn(false);
    // (His notice is the floor room's: it goes as the room changes, never over a party's walk-in into the next floor, the review of #1079.)
    closeUnlockNotice();
  };
  // ---- The Hidden Boss's room challenge (Eric, Nov 12 and 13; hidden-net.ts, HiddenRoom.tsx; the server's: server/src/hidden-room.ts).
  /** The room's client (made as you first climb to his room), and his room's scene (the child, the others, the summoning). */
  const hidden = useRef<HiddenRoomClient | null>(null);
  const recluse = useRef<RecluseScene | null>(null);
  /** The others in his room as the scene draws them (a new list only when the server answers: nothing made per frame). */
  const livePeople = useRef<readonly LivePawn[]>([]);
  /** A small note with OK (his door's lines, "Sorry, not enough players."). */
  const [note, setNote] = useState<string | null>(null);
  /** "Cancel your game request?" before leaving his room with your request in: where you were going. */
  const [asking, setAsking] = useState(false);
  const cancelGo = useRef<(() => void) | null>(null);
  /** The summoning is playing: nothing else happens (no taps, no keys, no leaving), then his fight. */
  const summoning = useRef(false);
  const [frozen, setFrozen] = useState(false);
  /** The town has closed (the side menu, the back gesture): a fight told after that goes straight in. */
  const gone = useRef(false);
  const hiddenClient = () =>
    (hidden.current ??= new HiddenRoomClient(
      () => {
        const p = shopCtl.current?.youAt?.();
        // (Idle 0: the town's own away rule, watchAway, runs in rooms too and takes an idle player out of the town, so out of his room.)
        return p ? { c: Math.round(p.c), r: Math.round(p.r), idleMs: 0 } : null;
      },
      (o) => (o.kind === "fight" ? void summon(o) : setNote(o.message)),
      (message) => {
        setNote(message);
        void goThrough("landing");
      },
    ));
  /** Any way out leaves a party's floor that still waits (`floorLeave`). In his room with your request in, leaving asks first ("Cancel your game request?"); anywhere else it goes at once. */
  const askIfWaiting = (go: () => void) => {
    if (floorWait) return floorLeave();
    if (summoning.current) return;
    if (!hidden.current?.waiting) return go();
    cancelGo.current = go;
    setAsking(true);
  };
  const fadeTo = (to: 0 | 1, ms: number, delay = 0) => {
    const el = fade.current;
    if (!el) return;
    el.style.transition = `opacity ${ms}ms linear ${delay}ms`;
    el.style.opacity = String(to);
    el.style.pointerEvents = to ? "auto" : "none";
  };
  const townCanvas = () => box.current?.querySelector<HTMLCanvasElement>("canvas.town-canvas") ?? null;
  /** The door's zoom on the town's canvas as you went in (its transform and origin), put back for the zoom out; null: none (opened straight in). */
  const doorZoomed = useRef<{ transform: string; origin: string } | null>(null);
  // (A room shows: it's drawn on the town's own canvas by the engine (Dec 9), so no zoom is left on it: the door's, or a tower floor's
  // board's from the room before.)
  useLayoutEffect(() => {
    const cv = townCanvas();
    if (inside && ENGINE_3D && cv) cv.style.transition = cv.style.transform = "";
  }, [inside]);
  /** (`?report`) The frames from now on are going in or out of a building (RF.goIn, RF.goOut; 0: neither): frame-report.ts. */
  const doorPhase = (f: number) => {
    if (REC) REC.door = f;
  };
  const later = (ms: number) => new Promise<void>((ok) => setTimeout(ok, ms));
  /**
   * The one way into a room (Dec 9, Eric: "one set of code for every room, even the battle tower ... You walk into the room, it loads the
   * room, and that's it. But it's the same engine"), however you come (`how`): the black goes up (the door's zoom first; none when the
   * town opened here: the black or its card is up already), the room `part` of `home` loads behind it with what it names (its scene and
   * its cards: shops/extras.ts) and, for a challenge, its intro; the engine is made sure of (made now, with no world, if the street
   * hasn't loaded), and the room shows. Nothing of the street's is loaded here, whichever way in (Eric's rule, Dec 9: the street loads
   * only as you walk out to it, `goOut`). It didn't load: back where you were (the street as it was, the room you were in, or, opened
   * straight in, the street after all). True once the room is shown; `shopReady` lifts the black.
   */
  const enterRoom = async (home: RoomId, part: RoomPart, how: Way): Promise<boolean> => {
    const F = SHOP_FEEL;
    const was = insideNow.current;
    const def = roomDef(home, part);
    const straight = how.by === "straight";
    const door = how.by === "door" ? how : null;
    /** A boss's challenge plays in the room: from the street's door, or started inside (Don Dough's). */
    const fights = how.by === "challenge" || !!door?.challenge;
    doorBusy.current = true;
    opening.current = { home, challenge: !!door?.challenge };
    // (Into the tower with a party this page isn't in: a reload, or the app opened again.)
    if (home === "tower") void rejoinTowerParty();
    if (!straight) doorPhase(RF.goIn);
    if (how.by === "challenge") step("fight");
    if (fights) step("atDoor");
    // (Walked in on your own, by the street's door or a door between rooms: the room's banner and its music as it shows, `shopReady`.)
    byDoor.current = door ? !fights : how.by === "pass" && !how.quiet;
    // (The boss's theme loads as the door zooms: walked in on your own, it plays as the room shows (only where roomMusicOn: the Battle
    // Tower, Eric, Nov 28; every home with ROOM_BOSS_MUSIC, off since Nov 23); by a challenge, not until its splash. Eric, Nov 11.)
    if ((door || straight) && (fights || roomMusicOn(home))) roomMusicLoad(homeTheme(home));
    if (how.by === "straight") roomBar.current?.say("room", how.line);
    // (The room's pictures painted a slice a frame while the town zooms, the rest once it's black: shops/load-slice.ts.)
    if (door) roomLoadSlice(F.loadSliceMs);
    // (Its code and art load now, behind the black: nothing of a shop loads while you walk round the town. A challenge's intro art too.)
    const floor = how.by === "door" || how.by === "challenge" ? undefined : how.floor;
    const load = chunk(import("./shops/ShopRoom.tsx"))
      .then(async (m) => ({ room: await (floor === undefined ? m.loadRoom(home, part) : m.loadTowerFloor(floor)), View: m.ShopRoom }))
      .catch(() => null);
    const more = def ? loadExtras(def, host).catch(() => null) : Promise.resolve(null);
    // (The town shop has no boss: nothing to fight there.)
    const boss = home === "shop" ? null : home;
    const intro = fights && boss ? chunk(import("./shops/intro.ts")).then(async (m) => ({ m, intro: await m.loadIntro(boss) })).catch(() => null) : null;
    const cv = townCanvas();
    if (door) {
      // (The town zooms in on the door, `x`, `y` in the box, and fades to black.)
      if (cv) {
        cv.style.transformOrigin = `${door.x.toFixed(1)}px ${door.y.toFixed(1)}px`;
        cv.style.transition = `transform ${F.doorZoomMs}ms ease-in`;
        cv.style.transform = `scale(${F.doorZoom})`;
      }
      fadeTo(1, F.fadeMs, F.doorZoomMs - F.fadeMs);
      await later(F.doorZoomMs);
      roomLoadSlice(0);
    } else if (!straight) {
      fadeTo(1, F.fadeMs);
      await later(F.fadeMs);
    }
    const got = await load;
    const fight = intro ? await intro : null;
    const extras = await more;
    const fightIntro = fight?.intro ?? null;
    if (!got || !extras || !box.current || (fights && !(fight && fightIntro))) {
      // (It didn't load.) Opened straight in: the street after all.
      if (straight) {
        await streetInstead();
        return false;
      }
      // (Back out to the town as you were, or to the room you were in.)
      if (door) {
        roomMusic(null);
        if (cv) cv.style.transform = "";
      }
      fadeTo(0, F.fadeMs);
      doorBusy.current = false;
      doorPhase(0);
      if (fights) {
        step("cancel");
        if (door) ctl.current?.endChallenge();
      }
      return false;
    }
    // (The engine is there for the room to draw with: the street's, or one made now with no world. Dec 9.)
    await ctl.current?.roomReady();
    // (The town closed while the engine was being made, opened straight in: nothing shown, no music started for a town that's gone.)
    if (gone.current || !box.current) return false;
    if (!was) ctl.current?.pause();
    // (The room is drawn on the town's own canvas by the engine, Dec 9: the door's zoom comes off it under the black, kept for the way out.)
    if (door) doorZoomed.current = ENGINE_3D && cv?.style.transform ? { transform: cv.style.transform, origin: cv.style.transformOrigin } : null;
    // (A challenge started inside: "Back to town" puts you at the home's door in the town, where you stood to go in.)
    if (how.by === "challenge") ctl.current?.standHere();
    // (You start inside zoomed out, the − pressed: SHOP_FEEL.startZoom, a challenge's camera too.)
    setShopOut(F.startZoom === 1);
    if (fights) step("inside");
    if (straight) roomBar.current?.say("roomFrame");
    const arrived = how.by === "challenge" ? true : how.by === "door" ? undefined : how.arrived;
    const at = how.by === "pass" || how.by === "straight" ? how.at : undefined;
    setInside({
      room: got.room,
      View: got.View,
      fx: extras.fx,
      cards: extras.cards,
      intro: fight && fightIntro ? { intro: fightIntro, onMarks: () => step("onMarks"), onDone: () => void (boss && stormIn(boss, fight.m, fightIntro)) } : null,
      // (The room's mount: a new one each time through a door.)
      n: (was?.n ?? 0) + 1,
      ...(arrived !== undefined ? { arrived } : {}),
      ...(at ? { at } : {}),
      ...((door ?? (how.by === "straight" ? how : null))?.atKeeper ? { atKeeper: true } : {}),
      ...(straight ? { settle: true } : {}),
    });
    // (Opened straight in: its theme as at its door, playing as the room shows.)
    if (straight) roomMusic(roomMusicFor(got.room.def));
    return true;
  };
  /**
   * You stand at a shop's door (its "Go in"): the town zooms in on the door (`x`, `y` in the box) and fades to black; the room opens.
   * A boss's challenge (`challenge`) goes in the same way, the boss beside you, with its intro's art loading too; the room plays it.
   * `clerk`: this walk in was the town chat's "Go to the tower" (you land by its keeper; his card opens from a tap on him: Dec 9).
   */
  const goIn = async (id: RoomId, x: number, y: number, challenge = false, clerk = false) => {
    if (doorBusy.current) return;
    outNext.current = false;
    passNext.current = null;
    await enterRoom(id, "front", { by: "door", x, y, challenge, atKeeper: clerk });
  };
  /**
   * A Battle Tower party's line's "Go to the tower" (Eric, Nov 20: "wouldn't it make more sense to just say like go to the battle tower
   * ... you should be able to click on the clerk and see the parties"): on the street, the tower's own Go in (you walk to its door and
   * go in), landing by the clerk (a tap on him opens his card with the open parties: Dec 9, tap only); in the tower's lobby, you walk to the clerk. Elsewhere (in
   * another building, up in the tower, or while a boss's challenge plays on the street) it's greyed: out first. The clerk rides with that
   * walk: a walk elsewhere calls it off, so a later way in by the door is the door's (the delta review of #835, finding 6).
   */
  const goTower = () => {
    const at = insideNow.current;
    if (at) {
      if (at.room.def.home === "tower" && !at.room.def.part) shopCtl.current?.toKeeper?.();
      return;
    }
    const i = HOMES.findIndex((h) => h.id === "tower");
    if (i < 0 || flow.current !== "town") return;
    ctl.current?.goIn(i, true);
  };
  /**
   * The intro is done: the boss's transition sweeps in (outside the town's tree: it stays as the town closes), the battle starts
   * under it (the app's, as Boss alone's START), and once the battle shows it slides out.
   */
  const stormIn = async (id: HomeId, m: typeof import("./shops/intro.ts"), intro: RoomIntro["intro"]) => {
    if (flow.current !== "intro") return;
    step("introDone");
    const storm = m.startTransition(intro);
    // (Eric, Nov 11: the boss's theme starts the moment his splash starts, the battle carrying it on. Not ready yet: the splash's
    // covering frame (each boss's last frame, Folio's crumpled ball) holds until it is, MUSIC.splashHoldMs at most.)
    const music = splashMusic(id);
    await storm.covered;
    // (An intro's preview, `introPreview`: no battle to start; the wipe slides off over the room as the intro left it.)
    if (!bossIn(id)) {
      step("stormCovers");
      await storm.out();
      step("stormGone");
      splashDone();
      return;
    }
    const ready = Promise.race([music, later(MUSIC.splashHoldMs)]);
    step("stormCovers");
    // (The cover holds while the town closes, Stockfish starts and the battle draws its first frame: a second at most on a slow phone.
    // A start that's later than that, a first visit's files on a slow connection, says so on a small card: Eric, Dec 9.)
    const late = lateCard();
    try {
      await onBossChallenge?.(id, ctl.current?.challengeStand() ?? null);
    } finally {
      step("battleReady");
      await ready;
      late();
      await storm.out();
      step("stormGone");
      splashDone();
    }
  };
  /**
   * Through the door to the home's other room (Rolling Dough's back room, Nov 11; the walk-up's stairs, Nov 13: `to`, the room it leads
   * to): the same fade as going in (to black, the other room loads, from black), no zoom; you arrive just inside its door. Each room
   * keeps its own camera and clock: it starts again each time. (The walk-up's top floor: his room's scene, the child playing, comes with
   * it: shops/recluse-scene.ts, on the clock, so the game is where it is whenever you come up.)
   */
  const goThrough = async (to: RoomPart) => {
    setLobbyUp(null);
    await throughDoor(to);
    // (Still in the tower's lobby: the way up was called off, so its tutorial may open again. Waiting to go through, not yet.)
    const at = insideNow.current;
    if (at?.room.def.home === "tower" && !at.room.def.part && !doorBusy.current && !passNext.current) setLobbyUp(at.room);
  };
  const throughDoor = async (to: RoomPart) => {
    const at = insideNow.current;
    // (Tapped as the room fades in: it waits for the room, then goes through. Not while going out.)
    if (doorBusy.current && at && !leaving.current && !outNext.current) passNext.current = to;
    if (doorBusy.current || !at || flow.current !== "town" || summoning.current) return;
    doorBusy.current = true;
    outNext.current = false;
    passNext.current = null;
    const from: RoomPart = at.room.def.part ?? "front";
    // (Up to his room: four at most, Eric, Nov 12. A 5th is told a team is in it and stays out.)
    const toHisRoom = at.room.def.home === "recluse" && to === "top";
    if (toHisRoom) {
      const r = await hiddenClient().enter();
      // (A Go up tapped again while the server answered is this same climb, not one to keep for the next room's fade: kept, it went
      // through to the top again as the top room faded in, or after the door's note on the next room you came to.)
      passNext.current = null;
      if (!r.ok) {
        // (The stairs' card closes under the note: you stay on the landing. No words: your fight's summoning is taking you.)
        shopCtl.current?.close?.();
        if (r.message) setNote(r.message);
        doorBusy.current = false;
        return;
      }
    }
    // (The Battle Tower: up the elevator only with a run to play, to its floor (its number, its bosses: the server's); out of the floor
    // room, its walk-in stops.)
    const tower = at.room.def.home === "tower";
    const floorWas = floorS.current;
    if (tower && from === "top") clearTowerTimers();
    if (tower && to === "top") {
      const s = await towerUp(from);
      passNext.current = null;
      if (!s) {
        shopCtl.current?.close?.();
        doorBusy.current = false;
        return;
      }
      floorS.current = s;
    } else if (tower) floorS.current = null;
    // (You arrive by the door from the room you left: on the walk-up's landing, at the head of the stairs you climbed, or the foot of the
    // ones you came down (Eric, Dec 9; until then every home but the tower landed you at the room's first door, the stairs up). A tower
    // floor: you come in at its way in, from below, whichever way you came up; reduced motion, on your mark already. The tower's rooms
    // are one place: no banner or new music between them.)
    const up = tower && to === "top";
    const shown = await enterRoom(at.room.def.home, to, {
      by: "pass",
      arrived: up ? "front" : from,
      ...(tower ? { quiet: true } : {}),
      ...(up ? { floor: floorS.current!.floor } : {}),
      ...(up && stillNow() ? { at: FLOOR_YOU.sq } : {}),
    });
    if (shown) return;
    // (The room didn't load: you're still in the room you were in.) His room's server counted you in as you climbed: told you've left,
    // so the landing never holds one of its four places.
    if (toHisRoom) hidden.current?.leave(true);
    // (The tower: the floor room's script is the room's you're still in, or none in the lobby.)
    if (tower) floorS.current = floorWas;
  };
  /**
   * Up the tower's elevator (from the lobby, or the floor room once its floor is won): the run as the server has it now, its floor and
   * that floor's bosses; null (and a note why) when there's none to play.
   */
  const towerUp = async (from: RoomPart): Promise<FloorScript | null> => {
    // (Taken whatever comes of it: kept, your own next START went up to the old party's floor. Dec 23.)
    const pf = partyNext.current;
    partyNext.current = null;
    if (from === "top" && floorS.current?.mode !== "won" && !pf) return null;
    const a = await towerApi.state();
    if (!a.ok) {
      setNote(a.body.message ?? TOWER_WORDS.offline);
      return null;
    }
    towerBest.current = a.body.best.solo;
    // (A party floor: your copy's floor under way in its room, everyone's pawn walking in, in seat order.)
    if (pf) {
      // (Your copy's or your solo climb's floor, or a friend's climb's as the party says: Dec 4.)
      const copy = partyFloorInfo(a.body, pf.lobby);
      if (!copy) {
        setNote(TOWER_WORDS.offline);
        return null;
      }
      return {
        floor: copy.floor,
        mode: "fight",
        bosses: copy.bosses,
        times: null,
        t0: null,
        board: null,
        lives: copy.lives,
        party: { ...pf, ...copy },
        mates: partyMates(),
      };
    }
    const run = a.body.runs[towerKind.current];
    if (!run) {
      setNote(towerKind.current === "party" ? t("town.noPartyClimb") : t("town.talkToClerk"));
      return null;
    }
    return { floor: run.floor, mode: "fight", bosses: run.bosses, times: null, t0: null, board: null, kind: towerKind.current, lives: run.lives, ...farewellOf(a.body.farewell) };
  };
  /**
   * His farewell (the Stranger's, Nov 29: tower-floor.ts STRANGER_FAREWELL), in the floor room you're going into while the server has it
   * pending (his first unlock's, until it has played to its end): back from his floor's battle, or any floor room you come up to after
   * (a reload, another device). Not on a party's floor going in (its START walks everyone in together): it waits for a room after.
   */
  const farewellOf = (pending: readonly string[] | undefined): Pick<FloorScript, "farewell"> => (farewellDue(pending) ? { farewell: { t0: null, times: farewellTimes(stillNow()) } } : {});
  /** The clerk's Start or Continue (`kind`: your solo run, or your party copy played alone): you walk into the elevator, and up. */
  const towerGo = async (kind: RunKind = "solo") => {
    // (A solo boss battle kept on this device (step 2): a floor is another solo game, so "Forfeit your game in progress?" first.)
    if (!(await askForfeitFirst(account().profile?.user.id))) return;
    towerKind.current = kind;
    setLobbyUp(null);
    shopCtl.current?.close?.();
    // (The clerk wishes you luck first, his line's first wait skipped, then you walk: the elevator's own Go up never stands waiting; Dec 21.)
    clerkS.current = { lines: [clerkLine("goingUp")], t0: performance.now() - SHOP_FEEL.clerkEnd.firstMs };
    const n = insideNow.current?.n;
    const later = (ms: number, fn: () => void) => towerTimers.current.push(window.setTimeout(() => insideNow.current?.n === n && fn(), ms));
    later(SHOP_FEEL.clerkUpMs, () => {
      const steps = shopCtl.current?.walkTo?.({ c: 4, r: 1 }) ?? -1;
      later(Math.max(0, steps) * TOWN_FEEL.youStepMs + 150, () => void goThrough("top"));
    });
  };
  /**
   * The floor room has shown: a floor to fight, its walk-in (you to your mark, its bosses out of the elevator one after another, the
   * pieces up on the board), then into the board and the match; back from one, you stand on your mark.
   */
  const floorShown = () => {
    const s = floorS.current;
    const n = insideNow.current?.n;
    if (!s) return;
    clearTowerTimers();
    const at = (ms: number, fn: () => void) => towerTimers.current.push(window.setTimeout(() => insideNow.current?.n === n && floorS.current === s && fn(), ms));
    const off = { c: FLOOR_YOU.at.c - FLOOR_YOU.sq.c, r: FLOOR_YOU.at.r - FLOOR_YOU.sq.r };
    /** The floor's walk-in (a floor to fight), from now. */
    const walkIn = () => {
      s.t0 = performance.now();
      if (s.mode !== "fight") return;
      const still = stillNow();
      // (A floor that is one boss's alone, the Stranger's: his own entrance, tower-floor.ts ownEntrance.)
      s.times = floorTimes(s.bosses.length, 1, still, undefined, s.mates?.length ?? 0, ownEntrance(s.bosses));
      at(s.times.youGo, () => shopCtl.current?.walkTo?.(FLOOR_YOU.sq, off, TOWER_FLOOR_FEEL.stepMs));
      at(s.times.go, () => void floorGo(s, still));
    };
    // (His farewell, while it's pending: from the room's first frame; played to its end, the server told, then his notice. A floor to fight
    // here waits for both: its walk-in once the notice's OK, never under it.)
    // Only while the page shows (tower-floor.ts whileShown): hidden, it stops (no word to the server, no notice); shown again, from its start.
    const bye = s.farewell;
    if (bye) {
      setByeOn(true);
      byeWatch.current = whileShown(document, () => {
        bye.t0 = performance.now();
        const end = window.setTimeout(() => {
          if (insideNow.current?.n !== n || floorS.current !== s || document.hidden) return;
          // (Played to its end: he's gone from the room for good. Before Nov 30 stopping the watch here set his clock back to its start, so
          // he stood on his mark again, on through a fight floor's walk-in beside its bosses: Eric's floor 11.)
          delete s.farewell;
          setByeOn(false);
          byeWatch.current?.();
          byeWatch.current = null;
          void towerApi.farewell("stranger");
          void showUnlockNotice("stranger").then(() => s.mode === "fight" && at(TOWER_FLOOR_FEEL.beatMs, walkIn));
        }, bye.times.end);
        return () => {
          clearTimeout(end);
          bye.t0 = null;
        };
      });
    }
    if (s.mode !== "fight") {
      s.t0 = performance.now();
      return void shopCtl.current?.walkTo?.(FLOOR_YOU.sq, off);
    }
    if (!bye) walkIn();
  };
  /**
   * Everyone's on their marks and the pieces are up: the floor starts on the server (or the one under way answers) as the room zooms
   * into the board and goes black; then its match (the app's: tower.ts enterTowerFloor). A question first, or no answer: down to the
   * lobby, where it's asked.
   */
  const floorGo = async (s: FloorScript, still: boolean) => {
    if (doorBusy.current) return;
    doorBusy.current = true;
    const F = TOWER_FLOOR_FEEL;
    const ask = s.party ? null : askFloor(towerBest.current ?? 0, s.kind ?? "solo");
    // (The room is drawn on the town's canvas by the engine: the zoom into the board is that canvas's. `?engine=old`: the room's own.)
    const cv = (ENGINE_3D ? townCanvas() : null) ?? box.current?.querySelector<HTMLCanvasElement>("canvas.town-shop-canvas") ?? null;
    if (cv && s.board && !still) {
      cv.style.transformOrigin = `${s.board.x.toFixed(1)}px ${s.board.y.toFixed(1)}px`;
      cv.style.transition = `transform ${F.zoomMs}ms ease-in`;
      cv.style.transform = `scale(${F.zoom})`;
    }
    // (A party's floor: into its match room, with your pass and seat, as the zoom starts. Its battle begins once everyone is in, and this
    // room stays in sight until then (App.tsx `floorWaits`), never black; zoomed out again, everyone whole, while someone's slow. Dec 24.)
    if (s.party) {
      if (cv) towerTimers.current.push(window.setTimeout(() => (cv.style.transform = ""), F.zoomMs + F.zoomHoldMs));
      return enterPartyFloor(s.party);
    }
    fadeTo(1, SHOP_FEEL.fadeMs, still ? 0 : F.zoomMs - SHOP_FEEL.fadeMs);
    await later(still ? SHOP_FEEL.fadeMs : F.zoomMs);
    let a = await ask!;
    if (a.kind === "entry" && !gone.current) {
      if ((await enterTowerFloor(a.entry)) || gone.current) return;
      // (Its battle wouldn't load (Dec 23: the screen stayed black): down to the lobby, which says so.)
      a = { kind: "error", message: t(KEPT_NOT_LOADED) };
    }
    if (cv) cv.style.transition = cv.style.transform = cv.style.transformOrigin = "";
    doorBusy.current = false;
    s.mode = "out";
    await goThrough("front");
    if (a.kind === "error") setNote(a.message);
    else if (a.kind !== "entry") setTowerAsk(a);
  };
  /** Out of your party's floor while it still waits for the others (Back, the way down): out of its match, down to the lobby, in your party. */
  const floorLeave = () => {
    clearTowerTimers();
    waited.current = false;
    floorWait!.leave();
    floorDown();
  };
  const floorDown = () => {
    void rejoinTowerParty();
    doorBusy.current = false;
    void goThrough("front");
  };
  // (Its room closed while you waited (nobody got in in time): down the same way, and told so. As its battle opens the town is gone instead.)
  const waited = useRef(false);
  useEffect(() => {
    const closed = waited.current && !floorWait;
    waited.current = !!floorWait;
    if (!closed) return;
    clearTowerTimers();
    floorDown();
    setNote(t("notices.lobbyClosed"));
  }, [!floorWait]);
  /**
   * Back from a floor's match: its result sent (once), then into the floor room on your mark (won, or a life spent: the elevator open), or
   * the lobby (a free leave, a result not sent). The climb over (Dec 20, Eric: "don't even make it have to walk down. It can just be that
   * you appear right in front of the clerk guy"): the lobby on the square facing his counter, his card closed, and his two lines about the
   * climb as it shows (characters/tower-clerk-climb.ts, the lobby's scene tower-scene.ts).
   */
  const towerBack = async (b: TowerBack) => {
    doorBusy.current = true;
    opening.current = { home: "tower", challenge: false };
    roomBar.current?.say("result");
    // (The tower's theme, as at its door: loading now, playing as its room shows, Nov 19; Nov 28: always, roomMusicOn.)
    if (roomMusicOn("tower")) roomMusicLoad(homeTheme("tower"));
    const back: TowerBackTo = "play" in b ? await towerBackSolo(b.play) : "party" in b ? await towerBackParty(b.party) : { lobby: true, error: null, floor: 1, mode: "out", lives: 0 };
    const { floor } = back;
    // (The climb is over: the lobby, by the clerk, never the floor room with its elevator shut.)
    const ended = !back.lobby && back.mode === "out";
    const lobby = back.lobby || ended;
    clerkS.current = ended && back.climb ? { lines: clerkClimbLines(back.climb), t0: null } : null;
    // (The climb goes on: he asks how it went if you come down to him before the next floor.)
    floorEnd.current = lobby ? null : (back.cleared || ("party" in b && b.party.won)) ? "backWon" : "backLost";
    const line = lobby ? t("town.openingTower") : t("town.openingFloor", { floor });
    roomBar.current?.say("room", line);
    // (The room loading from now, as the server's asked: `enterRoom` takes the same load up.)
    void chunk(import("./shops/ShopRoom.tsx")).then((m) => (lobby ? m.loadRoom("tower") : m.loadTowerFloor(floor))).catch(() => {});
    // (His farewell pending (the server's word, read now: his first unlock just written): he's still in the room as you come back. Read as the
    // room loads, not before it; the room's scene, made after, draws him.)
    const pending = lobby ? undefined : await towerApi.state().then((a) => (a.ok ? a.body.farewell : undefined), () => undefined);
    floorS.current = lobby ? null : { floor, mode: back.mode, bosses: [], times: null, t0: null, board: null, lives: back.lives, ...("party" in b ? { mates: partyMates() } : {}), ...farewellOf(pending) };
    // (The lobby: in from the elevator. The floor room: on your mark.)
    const shown = await enterRoom("tower", lobby ? "front" : "top", ended ? { by: "straight", line, atKeeper: true } : lobby ? { by: "straight", line, arrived: "top" } : { by: "straight", line, floor, at: FLOOR_YOU.sq });
    // (The room didn't load: you're on the street, in no floor room.)
    if (!shown) floorS.current = null;
    // (A result that didn't reach the server is said wherever you land: in the room, or on the street after all.)
    if (back.error && !gone.current) setNote(back.error);
    else if ("party" in b && b.party.away && !gone.current) setNote(t(back.life ? "notices.awayFloorLife" : "notices.awayFloor"));
  };
  /**
   * The last town spot (spot.ts) on a new town load: straight into that return point (its front room, by its keeper: the Battle Tower in
   * front of its clerk, Eric, Nov 27; his card from a tap on him since Dec 9), the street not loaded until you go out. The same way in
   * as back from a tower floor (`enterRoom`'s "straight").
   */
  const openSpot = (id: HomeId) => enterRoom(id, "front", { by: "straight", line: HOMES.some((h) => h.id === id) ? t("town.openingPlace", { place: placeName(id) }) : t("town.openingRoom"), atKeeper: true });
  /** A building the town opened straight into didn't load: the street after all (loaded now, its card up meanwhile), you at its door. */
  const streetInstead = async () => {
    roomBar.current = null;
    if (ctl.current?.asleep()) setLoading(true);
    await ctl.current?.wake();
    if (gone.current) return;
    ctl.current?.resume();
    fadeTo(0, SHOP_FEEL.fadeMs);
    doorBusy.current = false;
  };
  /**
   * A solo floor's (or a party copy's played alone) result sent: into the floor room, the elevator open while the climb goes on (a win, or
   * a life spent: Nov 20), shut once it's over; the lobby after a free leave.
   */
  const towerBackSolo = async (play: FloorPlay): Promise<TowerBackTo> => {
    const end = await play.settle();
    // (The lobby's sign is the SOLO best: a squad climb's result carries the squad best, which never goes there. The review of #1242, finding 2.)
    if (end.best && !end.squad) towerBest.current = end.best;
    const lobby = !!end.error || (end.outcome === "left" && !!end.free);
    // (The climb over: what the clerk says of it. A new best against the solo best the floor began with; a squad climb's never.)
    const climb: ClimbEnd | undefined = end.status === "open" ? undefined : { floor: play.floor, newBest: !end.squad && end.best > play.best, top: end.status === "top" };
    return { lobby, error: end.error ?? null, floor: play.floor, mode: end.status === "open" ? "won" : "out", lives: end.lives, cleared: end.outcome === "won", ...(climb ? { climb } : {}) };
  };
  /**
   * A party floor's match over (its room writes every copy: Nov 20): your copy read until it's written (a few seconds at most), then the
   * floor room on your mark, won (your party's START is the way up) or out; back in your party, whose plan is read again.
   */
  const towerBackParty = async (f: TowerStripInfo & { won?: boolean }): Promise<TowerBackTo> => {
    void rejoinTowerParty();
    // (The climb over, as the clerk sums it up (Dec 20): the top, played through floor 99.)
    const climbOf = (newBest: boolean): ClimbEnd => ({ floor: f.floor, newBest, top: f.floor >= BATTLE_TOWER.floors });
    // (A friend's solo climb, nothing of yours on it (Dec 4): the floor room as the party's result leaves it, the climb on or over.)
    if (f.mine === "none") {
      const lives = f.won ? livesOf(f.lives) : livesOf(f.lives) - 1;
      const on = lives >= 0 && f.floor < BATTLE_TOWER.floors;
      return { lobby: false, error: null, floor: f.floor, mode: on ? "won" : "out", lives: Math.max(0, lives), ...(on ? {} : { climb: climbOf(false) }) };
    }
    for (let tries = 0; tries < 12; tries++) {
      const a = await towerApi.state();
      if (a.ok) {
        const had = towerBest.current;
        towerBest.current = a.body.best.solo;
        // (Your party copy, or your solo climb the party played as its host: Dec 4.)
        const copy = a.body.runs[f.mine === "solo" ? "solo" : "party"];
        // (Your copy on past the floor: won, or a life spent (Nov 20); none open: the climb is over.)
        if (!copy?.fight?.lobby) {
          const after = floorAfter(copy, f.floor);
          const { on, cleared, again } = after;
          // (Left before it counted: the lobby, as a solo climb's free leave. Dec 30: the clerk said the climb was over.)
          if (again) return { lobby: true, error: null, floor: f.floor, mode: "won", lives: copy!.lives };
          return { lobby: false, error: null, floor: f.floor, mode: on ? "won" : "out", lives: copy ? copy.lives : 0, cleared, life: floorTookLife(after, f.lives), ...(on ? {} : { climb: climbOf(had !== null && a.body.best.solo > had) }) };
        }
      }
      await later(1000);
    }
    return { lobby: true, error: TOWER_WORDS.offline, floor: f.floor, mode: "out", lives: 0 };
  };
  // (Your party's START placed its floor: up to it, from the tower's lobby or its floor room; anywhere else, straight into its match.)
  useEffect(
    () =>
      onPartyFloor((f) => {
        const at = insideNow.current;
        // (Not on your way out: kept then, your own next START went up to it. Dec 25.)
        if (at?.room.def.home === "tower" && flow.current === "town" && !leaving.current && !outNext.current) {
          partyNext.current = f;
          setLobbyUp(null);
          if (at.room.def.part === "top") return void goThrough("top");
          shopCtl.current?.close?.();
          const steps = shopCtl.current?.walkTo?.({ c: 4, r: 1 }) ?? -1;
          towerTimers.current.push(window.setTimeout(() => void goThrough("top"), Math.max(0, steps) * TOWN_FEEL.youStepMs + 150));
          return;
        }
        void towerApi.state().then((a) => {
          const copy = partyFloorInfo(a.ok ? a.body : null, f.lobby);
          if (copy) enterPartyFloor({ ...f, ...copy });
          else setNote(TOWER_WORDS.offline);
        });
      }),
    [],
  );
  /**
   * A challenge started inside (Don Dough's, once his Challenge's beat and walk-out have played in his back room, you through its door;
   * Nov 11): his intro and the front room load, the back room fades to black and the front room fades in in challenge mode (Eric: "The
   * main room is still where you fight"): you and he come out of the back door to the pad, his goons carrying the set-up after you, then
   * his transition and the battle.
   * "Back to town" puts you at his door in the town, where you stood to go in.
   */
  const challengeHere = async () => {
    const at = insideNow.current;
    if (doorBusy.current || !at || flow.current !== "town") return;
    outNext.current = false;
    // (Eric, Nov 11: "The main room is still where you fight": his intro plays in the front room, you both coming out of the back door.
    // Back after a reload, his room opens: his Challenge is a tap away there again.)
    await enterRoom(at.room.def.home, "front", { by: "challenge" });
  };
  // (The tower's tutorial, for a new account in its lobby: as the lobby shows, or, busy then, as that ends (tutorial/take-in.ts). `lobbyUp`:
  // the lobby you're in, null from a START on (its walk to the elevator, then goThrough), so none opens over the way up to a floor. A card of
  // the room's holds it (ShopRoom.tsx), and so does a question or window over the town (back-steps.ts `OnTop`).)
  const [lobbyUp, setLobbyUp] = useState<LoadedRoom | null>(null);
  useTakeIn("tower", !!lobbyUp && lobbyUp === inside?.room);
  /** Back was tapped while the lobby was still black for the tutorial: it shows now, and you go out (`goOut`). */
  const outAsked = useRef<() => void>(() => undefined);
  /** The room drew its first frame: the black lifts. */
  const shopReady = () => {
    const at = insideNow.current;
    // (Opened straight in under the loading card: its frames have settled, so the card goes, the black under it at once.)
    const bar = roomBar.current;
    if (bar) {
      roomBar.current = null;
      bar.done();
      setLoading(false);
    }
    // (Inside a return point: where the next town load starts you, spot.ts. Any other building keeps none: the plaza, Eric, Dec 9.)
    if (at && canStartIn(at.room.def.home)) keepSpot(spotKeyNow(), at.room.def.home);
    if (at?.room.def.home === "tower" && at.room.def.part === "top") floorShown();
    if (byDoor.current && at) roomMusic(roomMusicFor(at.room.def));
    const lobby = at?.room.def.home === "tower" && !at.room.def.part;
    // (Asked first: it lets go of the last visit's answer, and you may have climbed since.)
    const asking = lobby && towerDoor(() => insideNow.current === at);
    if (lobby && (passNext.current ?? "front") === "front" && !partyNext.current && !outNext.current) {
      setLobbyUp(at.room);
      // (An account's first time in: the tower's tutorial, once ever, opens under the black, and the lobby shows as it ends.)
      if (tutorialWaits("tower")) {
        const out = new Promise<void>((ok) => (outAsked.current = ok));
        return void Promise.race([tookIn("tower"), out]).then(() => insideNow.current === at && roomShown(at, false, true));
      }
    }
    roomShown(at, !!bar, asking);
  };
  /** The black lifts off the room (`now`: at once), and what goes with that. `taught`: the tower's tutorial has just been over it, or may be yet (its door is asking). */
  const roomShown = (at: typeof insideNow.current, now: boolean, taught: boolean) => {
    // (Back from a climb's last floor, in front of the clerk: he starts on his lines as the lobby shows, Dec 20.)
    // (Or, Dec 21, down from a floor with the climb still on, or your first time here: his line for that, the next time if the tutorial comes first.)
    if (at?.room.def.home === "tower" && !at.room.def.part) {
      const first = !taught && !tutorialWaits("tower") && clerkFirstVisit();
      const moment = floorEnd.current ?? (first ? "firstVisit" : null);
      floorEnd.current = null;
      if (clerkS.current?.t0 !== null) clerkS.current = moment && { lines: [clerkLine(moment)], t0: null };
      // (In by the door, the room's name is over him first: he speaks once it's gone.)
      if (clerkS.current) clerkS.current.t0 = performance.now() + (byDoor.current ? AREA_BANNER.inMs + AREA_BANNER.holdMs + AREA_BANNER.outMs : 0);
    } else if (at?.room.def.home !== "tower") floorEnd.current = null;
    if (byDoor.current && at) {
      byDoor.current = false;
      setBanner({ ...areaBannerOf(at.room.def, placeName(at.room.def.home)), n: ++bannerN.current });
    }
    fadeTo(0, now ? 0 : SHOP_FEEL.fadeMs);
    setTimeout(() => {
      doorBusy.current = false;
      doorPhase(0);
      const through = passNext.current;
      passNext.current = null;
      if (outNext.current) void goOut();
      // (A way through to the room you've just come into is that same way, tapped twice: you stay.)
      else if (through && through !== (insideNow.current?.room.def.part ?? "front")) void goThrough(through);
      // ("Go there" to a keeper, Dec 30: you walk up to him and his window opens.)
      else if (at?.room.def.home === "shop" && callNext.current) shopCtl.current?.callOn?.(callNext.current);
      callNext.current = null;
    }, SHOP_FEEL.fadeMs);
  };
  /** "Go out" (or the back button inside): the room fades to black, and the town zooms back out from the door. */
  const goOut = async () => {
    if (summoning.current) return;
    // (On your way out: the tower's tutorial waits for your next visit.)
    setLobbyUp(null);
    if (doorBusy.current) {
      // (Tapped as the room fades in: it waits for the room, then goes out. Not while already going out.)
      if (insideNow.current && !outNext.current && !leaving.current) outNext.current = true;
      outAsked.current();
      return;
    }
    outNext.current = false;
    passNext.current = null;
    partyNext.current = null;
    clearTowerTimers();
    floorS.current = null;
    // (A challenge can be called off, with the back button, until its transition starts: the battle is coming from then on.)
    if (flow.current !== "town" && flow.current !== "walkIn" && flow.current !== "intro") return;
    doorBusy.current = true;
    leaving.current = true;
    if (flow.current !== "town") {
      step("cancel");
      ctl.current?.endChallenge();
    }
    const F = SHOP_FEEL;
    roomMusic(null);
    setBanner(null);
    doorPhase(RF.goOut);
    fadeTo(1, F.fadeMs);
    await later(F.fadeMs);
    setInside(null);
    // (Out on the street: no building kept, spot.ts. Came straight in (`direct`): the street loads now, its card up, under the black.)
    keepSpot(spotKeyNow(), null);
    if (ctl.current?.asleep()) {
      setLoading(true);
      await ctl.current.wake();
      if (gone.current) return;
    }
    ctl.current?.resume();
    const cv = townCanvas();
    if (cv && doorZoomed.current) {
      // (Zoomed on the door again, still under the black, as it was left when you went in: the zoom out starts from there.)
      cv.style.transition = "";
      cv.style.transformOrigin = doorZoomed.current.origin;
      cv.style.transform = doorZoomed.current.transform;
      void cv.offsetWidth;
    }
    doorZoomed.current = null;
    if (cv) {
      cv.style.transition = `transform ${F.doorZoomMs}ms ease-out`;
      cv.style.transform = "";
    }
    fadeTo(0, F.fadeMs);
    await later(F.doorZoomMs);
    if (cv) cv.style.transition = cv.style.transformOrigin = "";
    doorBusy.current = false;
    leaving.current = false;
    doorPhase(0);
  };

  /**
   * His room's four go in (Eric, Nov 12: "a freeze frame… the frozen players burst into particles… absorbed into the light… the board
   * wobbles up and down, settles; the room goes quiet. Then a transition into the match"): the scene's summoning (shops/recluse-scene.ts,
   * HIDDEN_ROOM_FEEL.summon), everyone frozen where they stand, no taps or keys; at its end (the room irised to black) a black cover over
   * the page while his fight opens (the app's onHiddenFight: your pass, your seat). "Back to town" brings you to his door.
   */
  const summon = async (o: Extract<RoomOutcome, { kind: "fight" }>) => {
    if (summoning.current) return;
    summoning.current = true;
    // (Kept from the start: the page loaded again during the summoning goes on into the fight.)
    keepHiddenFight({ uid: account().profile?.user.id ?? "", lobby: o.lobby, pass: o.pass, seat: o.seat });
    // (The town closed with "Leave and cancel" just as the fourth joined: the summoning has started for everyone, so straight into the
    // fight with them; review m1.)
    if (gone.current) return onHiddenFight?.(o.lobby, o.pass, o.seat, null);
    hidden.current?.stop();
    setRequestWaiting(null);
    setFrozen(true);
    setNote(null);
    setAsking(false);
    shopCtl.current?.close?.();
    // (The room goes quiet: its music stops at the freeze, and the town's doesn't take over: the fight is coming.)
    townMusic(false);
    roomMusic(null);
    recluse.current?.summon(performance.now());
    await later(HIDDEN_ROOM_FEEL.summon.end);
    const cover = document.createElement("div");
    cover.className = "hb-cover";
    document.body.append(cover);
    ctl.current?.standHere();
    onHiddenFight?.(o.lobby, o.pass, o.seat, ctl.current?.challengeStand() ?? null);
    setTimeout(() => {
      cover.style.opacity = "0";
      setTimeout(() => cover.remove(), 700);
    }, 900);
  };
  /** In the walk-up's top floor, his room: the room's client asks the server while you're there (its count, its people, your start). */
  const inTop = inside?.room.def.home === "recluse" && inside.room.def.part === "top";
  /** A door card's button: run to its door first when its card was opened from across the room (the room's `go`, Nov 20), then `act`. */
  const atDoor = (act: () => void) => () => (shopCtl.current?.go ? shopCtl.current.go(act) : act());
  /**
   * What every room's own extras are given (shops/extras.ts `RoomHost`): its scene as it loads (`enterRoom`), its cards as they're
   * drawn (below). The room names them (shops.ts `ShopDef.scene`, `cards`); nothing here knows which room it is.
   */
  const host: RoomHost = {
    youAt: () => shopCtl.current?.youAt?.() ?? null,
    pass: (to) => atDoor(() => (floorWait ? floorLeave() : void goThrough(to)))(),
    tower: { floor: () => floorS.current, best: () => towerBest.current, setBest: (b) => void (towerBest.current = b), go: (kind) => void towerGo(kind), byeOn: () => byeOn, waiting: () => floorWait?.names() ?? null, clerk: () => clerkS.current, clerkDone: () => void (clerkS.current = null) },
    hidden: { client: hiddenClient, people: () => livePeople.current, keep: (sc) => void (recluse.current = sc) },
  };
  // (Tests) The tower's floor room now: its floor, mode and bosses, and how far into its walk-in (ms). Gone as the town goes (Nov 27: set
  // on every render and never taken away, it kept the whole town, its renderer and some 240 MB of its pictures, alive through every
  // battle after it on an admin's phone, and a second town on top of it once back: test switches are on for admins).
  useEffect(() => {
    if (!testSwitchesAllowed()) return;
    const hooks = window as unknown as { __towerFloor?: () => unknown };
    const hook = () => {
      const s = floorS.current;
      return s && insideNow.current?.room.def.home === "tower" && insideNow.current.room.def.part === "top" ? { floor: s.floor, mode: s.mode, bosses: s.bosses, t: s.t0 === null ? null : performance.now() - s.t0, go: s.times?.go ?? null, mates: s.mates?.length ?? 0, arrow: s.arrow?.on ? { ...s.arrow } : null, entrance: s.entrance ? { ...s.entrance } : null, farewell: s.farewell ? { t: s.farewell.t0 === null ? null : performance.now() - s.farewell.t0, end: s.farewell.times.end, ...(s.farewell.drawn ?? {}) } : null } : null;
    };
    hooks.__towerFloor = hook;
    return () => void (hooks.__towerFloor === hook && delete hooks.__towerFloor);
  }, []);
  /** Leave a floor under way from the lobby's question: free (its bosses rest), or counted (under way elsewhere, nothing kept here). */
  const towerLeave = async (start: FloorStart, free: boolean) => {
    setTowerAsk(null);
    const a = await towerApi.stop(start.fight.id, free ? 0 : undefined, free, towerKind.current);
    if (!a.ok && a.body.message) setNote(a.body.message);
  };
  /** "Run can't be played", New run: why not, when refused (a floor of yours under way), in the room's note (the delta re-review of #1335, nit 3). */
  const towerNewRun = async () => {
    setTowerAsk(null);
    const why = await startOver();
    if (why) setNote(why);
  };
  useEffect(() => {
    if (!inTop) return;
    const c = hiddenClient();
    c.start();
    setRequestWaiting(() => c.waiting);
    const others = () => {
      let bot = 0;
      livePeople.current = (c.info?.others ?? []).map((o) => (o.bot ? { id: o.id, c: null, r: null, spot: 1 + bot++ } : { id: o.id, c: o.c, r: o.r }));
    };
    others();
    const off = c.subscribe(others);
    const onHide = () => c.leave(true);
    addEventListener("pagehide", onHide);
    // (Tests) The room's challenge now: the server's last answer, the summoning's time, and whether you're frozen.
    const hooks = window as unknown as { __hiddenRoom?: () => unknown };
    if (testSwitchesAllowed()) hooks.__hiddenRoom = () => ({ info: c.info, refused: c.refused, summonT: recluse.current?.state().summonT ?? null, frozen: summoning.current });
    return () => {
      off();
      removeEventListener("pagehide", onHide);
      setRequestWaiting(null);
      // (Into his fight: the server has taken you out of the room already.)
      if (summoning.current) c.stop();
      else c.leave(true);
      livePeople.current = [];
      delete hooks.__hiddenRoom;
    };
  }, [inTop, inside?.n]);
  // (The summoning: no key reaches the room or the town.)
  useLayoutEffect(() => {
    if (!frozen) return;
    const stop = (e: KeyboardEvent) => e.stopImmediatePropagation();
    addEventListener("keydown", stop, true);
    return () => removeEventListener("keydown", stop, true);
  }, [frozen]);

  // (A layout effect: the world's first frame is drawn before the screen first shows.)
  useLayoutEffect(() => {
    /** Back after a reload for a deploy's missing files (stale.ts): where you were and what was opening. */
    const back = townPlaceBack();
    /** The town is drawn (its loading screen gone): until then the away clock holds, as under a challenge. */
    let loaded = false;
    /** The town failed (its message shows instead): the away clock runs again, so a player who can't play is dropped as idle, never held present. */
    let broken = false;
    // A guest's town time (Eric, on #542: 30 s, then "make an account"): the town stops under the pop-up; its rooms count too. It starts
    // once the town is drawn (Nov 13: everyone's town has a loading screen now, which can take seconds on a slow phone); a town that
    // fails never starts it.
    const guestMs = guestLimitMs();
    let stopGuest = () => {};
    const startGuest = () => {
      if (guestMs === null || gone.current) return;
      stopGuest = watchGuest(guestMs, () => {
        if (!shopIn.current) t.pause();
        setGated(true);
      });
    };
    // Straight into a building, the street not loaded until you go out to it (Nov 27, Eric: "it needs its own unique load"; startTown's
    // `defer`): back from a tower floor (its floor room, or the lobby), or the last town spot (spot.ts) when nothing else says where the
    // town opens you (a table's seat, where you stood for a challenge, a deploy's reload). You stand at its door for when you go out.
    // (Or a "take me there", Dec 17: the Item Forger's "Go there", to the town shop. The town opens on the street and you walk in at the
    // shop's door once it's drawn, as its card's "Go in" does: a kept spot doesn't open meanwhile.)
    const going = tower || seat || stand || back ? null : takeGoTo();
    const goShop = going?.home === "shop";
    if (goShop) callNext.current = going.keeper ?? null;
    // (`?clerkend=22`, admins testing, Dec 20: the town opens in the tower's lobby, the clerk summing up a climb that ended on floor 22.)
    const clerkEnd = testSwitchesAllowed() ? Number(testParams().get("clerkend") ?? NaN) : NaN;
    if (!tower && clerkEnd > 0) clerkS.current = { lines: clerkClimbLines({ floor: clerkEnd, newBest: false, top: false }), t0: null };
    const spotIn = tower || seat || stand || back || goShop ? null : clerkEnd > 0 ? "tower" : readSpot(spotKeyNow(), canStartIn);
    const direct = !!tower || !!spotIn;
    const door = direct ? HOMES.find((h) => h.id === (spotIn ?? "tower"))?.door : undefined;
    if (direct) fadeTo(1, 0);
    const t = startTown(box.current!, canvas.current!, chips.current, cardEl.current!, live.current!, setZoomStep, setCard, seatOf(seat), (s, face) => {
      const b = TOWN_BOTS[s.bot!]!;
      onPlayBot?.({ seat: seatText(s), name: botLabel(b), rating: b.rating, look: isSprite(b.look) ? null : b.look.wear, face });
    }, (id, x, y, challenge, clerk) => void goIn(id, x, y, challenge, clerk), stand ?? back?.stand ?? (door ? { c: door.c, r: door.r, facing: 1, view: 0 } : null), () => step("cancel"), (share, line, again) => {
      // (The pictures going back on the GPU after a lost context, startTown's `restoreTown`: the card again, on the street only.)
      if (again) setReloading(share !== null);
      if (again && share === null) return;
      if (share === null) {
        setLoading(false);
        // (Woken as you go out of the building you came straight into: goOut goes on from here.)
        if (direct) return;
        loaded = true;
        startGuest();
        // (On the street: no building kept.)
        keepSpot(spotKeyNow(), null);
        // (Back after that reload: the room or challenge your tap was opening opens, as the tap would, once the town is drawn.)
        const i = back?.open ? HOMES.findIndex((h) => h.id === back.open!.home) : -1;
        if (i >= 0) requestAnimationFrame(() => (back!.open!.challenge ? fight(i) : ctl.current?.goIn(i)));
        else if (goShop) requestAnimationFrame(() => ctl.current?.goShop((x, y) => void goIn("shop", x, y)));
        return;
      }
      showLoad(share, line);
    }, (why) => {
      broken = true;
      setLoading(false);
      setBroken(why);
    }, (a) => tableAsk.current(a), direct, dress);
    ctl.current = t;
    if (direct) {
      loaded = true;
      startGuest();
      // (Back from a tower floor whose rooms were loaded as its result showed (tower-ahead.ts; Eric, Dec 9): no card, the room from black
      // once its first frames settle, as a door's. Otherwise the card stays up over the room's load, its own bar (`roomBar`, lifted in
      // `shopReady`), whatever's left of the quiet load painted at once. Until Dec 9 the room showed from black with nothing said.)
      const floorBack = tower ? ("play" in tower ? tower.play.floor : "party" in tower ? tower.party.floor : 0) : 0;
      if (floorBack && towerAheadReady(floorBack)) setLoading(false);
      else {
        hurryTowerAhead();
        // (Its first line its own: the street's "Loading the town's pictures…" never said here.)
        if (loadNote.current) loadNote.current.textContent = "\u00a0";
        roomBar.current = new LoadBar(LOAD_ROOM, (share, line) => showLoad(share, line));
      }
      requestAnimationFrame(() => void (tower ? towerBack(tower) : openSpot(spotIn as HomeId)));
    }
    // (Opened already squeezed: no frames until it's wider.)
    t.squeeze(narrowNow.current);
    // Should the page have to load again (stale.ts): where you stand (for a challenge, where you stood as you called it, so it's called
    // again from there) and the room or challenge opening now, or the room you're in.
    setPlace(() => {
      const open = doorBusy.current ? opening.current : insideNow.current ? { home: insideNow.current.room.def.home, challenge: false } : null;
      const at = (open?.challenge ? t.challengeStand() : null) ?? t.standNow();
      return { town: { stand: at, open } satisfies TownPlace };
    });
    // Away (Eric, Nov 7; afk.ts, here-net.ts): the "zzz" over your pawn (the town's and a shop's), out to home after too long, and the
    // beats that put you (and your "zzz") in everyone else's town. A boss's challenge (from the fight to the battle) and the claw
    // machine hold the clock: they aren't idle presence. The loading screen (Nov 13: everyone's town has one now) holds the idle clock
    // only: in the background as it loads still counts (Nov 14, afk.ts `setLoading`).
    const stopAway = watchAway({
      town: t.town,
      shop: () => shopIn.current,
      busy: () => flow.current !== "town" || summoning.current || searchingNow.current || !!shopCtl.current?.busy?.(),
      loading: () => !loaded && !broken,
      onState: (st) => void (t.town.you.zzz = st === "zzz"),
      onOut: () => awayOut.current(),
      onOthers: t.others,
      onTables: t.tables,
      // (Back from a tower floor's match: the same visit, no "entered the town" line: Eric, Nov 22. Back from a Spectate too: #1027, N9.)
      floor: !!tower || !!fromWatch?.(),
    });
    return () => {
      gone.current = true;
      setPlace(null);
      stopGuest();
      stopAway();
      t.stop();
      townMusic(false);
      roomMusic(null);
      // (The town let go of as it closes, Nov 27: Preact keeps the last vnodes of a screen that's gone where an older render still
      // points at them, and their handlers keep this screen's refs, so a ref to the town or its room would keep its renderer and some
      // 240 MB of its pictures alive through the battle after it. Only refs: what's left is small.)
      ctl.current = null;
      shopCtl.current = null;
      insideNow.current = null;
      recluse.current = null;
    };
  }, []);
  const home = card && (card.kind === "boss" || card.kind === "home") ? HOMES[card.i]! : null;
  const people = ctl.current?.town.people;
  // (A card that opens is put over what it's on before it's painted, not at the town's next frame: it showed for a frame where the last
  // card was, or at the box's top-left, then jumped. Nov 14, seen with the frames held for a test's tap.)
  useLayoutEffect(() => {
    if (card) ctl.current?.placeCard();
  }, [card]);
  // A table's card: play is next (its Casual or Ranked), so the match's screens load now, as home's play buttons have them (lazy-game.ts,
  // docs/decisions/2026-11-17-match-chunk-on-intent.md). Loaded only on Ranked's tap, its search over the town stood empty until they
  // were in: seconds on a busy runner (e2e town-ranked, Dec 17).
  const tableCard = card?.kind === "table";
  /** (Dec 18) The Holiday Dungeon's card's line beside its clock: the days it has left ("42 days left"; none with no last day set). */
  const dungeonLeft = card?.kind === "dungeon" ? daysLeftLine(dungeonDaysLeft(new Date())) : "";
  useEffect(() => {
    if (tableCard) void game.preload();
  }, [tableCard]);
  // A person's card (a bot's; a real player's), or the bot waiting at a table's (a bot from BOTS: its name and rating).
  const person = card?.kind === "person" ? (people?.[card.i] ?? null) : null;
  const bot = person ? person.bot : card?.kind === "table" && card.bot !== undefined ? people?.[card.bot]?.bot : null;
  // A person's card: a long name or sidekick's line shrinks to fit its row (as the card opens, and again once the web font is in).
  const fitKey = card?.kind === "person" ? card.i : -1;
  useLayoutEffect(() => {
    if (fitKey < 0) return;
    const el = cardEl.current!;
    fitRows(el);
    let live = true;
    void document.fonts?.ready.then(() => live && fitRows(el));
    return () => void (live = false);
  }, [fitKey]);
  // The right column's top slot (a computer's frame): where the town's tools go.
  const [slot, setSlot] = useState<HTMLElement | null>(null);
  useLayoutEffect(() => setSlot(framed ? document.getElementById(RIGHT_SLOT_TOOLS) : null), [framed]);
  const label = card?.kind === "coliseum" ? placeName("coliseum") : card?.kind === "shop" ? placeName("shop") : card?.kind === "dungeon" ? placeName("dungeon") : card?.kind === "table" ? t("town.chessTable") : person ? (bot ? botLabel(bot) : person.name) : home ? (card!.confirm ? (introOf(home.id) ? t("town.challengeAsk", { boss: home.boss }) : t("town.leaveSquareAsk")) : card!.kind === "boss" ? figureName(home) : placeName(home.id)) : undefined;
  /** A boss with an intro: "Fight" on its confirm. You and the boss walk to its door and in (once: a challenge already going is left alone). */
  const fight = (i: number) => {
    if (flow.current !== "town" || doorBusy.current) return;
    if (ctl.current?.challenge(i)) step("fight");
  };
  // (`?report`, Dec 9) A loading card gone (the street's, or the one over a building opened straight into): its first seconds watched.
  const cardUp = loading || (reloading && !inside && !broken);
  useEffect(() => {
    if (cardWas.current && !cardUp && !broken) ctl.current?.cardGone(inside ? "room" : "street");
    cardWas.current = cardUp;
  }, [cardUp]);

  return (
    <div class={framed ? "town-screen in-frame" : "town-screen"}>
      {/* On a computer (in the frame) the bar is gone (Eric, Nov 7): the map, chat and settings buttons are in the right column's top slot,
          under "TOWN" (FrontMenu.tsx RightPanel), in the town and in its rooms; a room's door card (Go out) and the side menu lead out. */}
      {framed ? (
        <>
          {/* (The page's title stays for screen readers.) */}
          <h1 class="town-sr-title">{inside ? placeName(inside.room.def.home) : t("town.square")}</h1>
          {slot && createPortal(<TownChatTools map mapDisabled={!!inside} />, slot)}
        </>
      ) : (
        // A phone's bar (Eric, Nov 22: "I don't think we need the word Chesstown here ... we should be adding more icons ... they should be the
        // same as the main menu"): back, then the map, the chat, home's Quests, Shop & crates and Friends, and the gear, in home's top bar's
        // buttons. The title is gone from sight (kept for screen readers). Inside a room too.
        <header class="town-bar">
          {/* (Inside a shop, back takes you out to the town square.) */}
          {/* (A room whose back leads to another of its home's rooms, `ShopDef.back`: the tower's floor room, down to the lobby.) */}
          <button type="button" class="town-back fd-icon-btn" aria-label={t("town.back")} onClick={inside ? () => askIfWaiting(() => void (inside.room.def.back ? goThrough(inside.room.def.back) : goOut())) : () => askLeave(TOWN_BACK_TO, onBack)}>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <path d="M15 5l-7 7 7 7" />
            </svg>
          </button>
          {/* (Inside a shop, the shop's name: "Babur's Circus"; Nov 2.) */}
          <h1 class="town-sr-title">{inside ? placeName(inside.room.def.home) : t("town.square")}</h1>
          <TownChatTools map mapDisabled={!!inside} pages={pages} />
        </header>
      )}
      <div class={inside ? "town-box town-inside" : "town-box"} ref={box}>
        <canvas class="town-canvas" ref={canvas} aria-label={t("town.theSquare")} />
        {/* A statue's quote, for screen readers, while you stand up close to it (it's drawn on its pedestal). */}
        <div class="town-sr" ref={live} aria-live="polite" />
        {/* The first-time hint (Dec 4, hint.ts): a white bubble over your pawn until you first walk. The town's loop places it and takes it
            away; a tap goes through it. */}
        {hinted && (
          <div class="town-hint" role="note">
            {/* (A tablet on its side is framed like a laptop but tapped: tablet-across.ts, Dec 8.) */}
            <Fit k={framed && !matchMedia("(pointer: coarse)").matches ? HINT.computer : HINT.phone} />
          </div>
        )}
        {/* Inside a shop: the room over the town (the town waits, as you left it). */}
        {inside && (
          <inside.View
            key={inside.n ?? 0}
            room={inside.room}
            youArt={() => ctl.current?.youArt() ?? null}
            youRider={() => ctl.current?.youRider() ?? null}
            youName={playerName}
            onZoom={setShopOut}
            onOut={() => askIfWaiting(() => void goOut())}
            onReady={shopReady}
            ctl={shopCtl}
            intro={inside.intro}
            zzz={() => !!ctl.current?.town.you.zzz}
            arrived={inside.arrived ?? false}
            at={inside.at ?? null}
            atKeeper={!!inside.atKeeper}
            settle={!!inside.settle}
            pen={() => ctl.current?.roomPen() ?? null}
            onPenDone={() => ctl.current?.roomDone()}
            /* (The room's own cards, as its ShopDef names them: shops/extras.ts.) */
            talkCard={inside.cards?.talk?.(host, () => shopCtl.current?.close?.()) ?? null}
            {...(inside.cards?.aside ? { asideCard: (close: () => void) => inside.cards!.aside!(host, inside.room, close) } : {})}
            passCard={inside.cards?.pass ? (to: RoomPart) => inside.cards!.pass!(host, to) : undefined}
            onPass={(to) => askIfWaiting(() => void goThrough(to))}
            fx={inside.fx ?? null}
            challengeCard={inside.cards?.challenge?.(host) ?? null}
            onChallenge={() => void challengeHere()}
            canChallenge={canChallengeInside(inside.room.def.home)}
          />
        )}
        {/* The room's name as you walk in (under the cards and chat; taps pass through it). */}
        {inside && banner && <AreaBanner key={banner.n} text={banner} onDone={() => setBanner(null)} />}
        {/* What the room shows over itself (its cards' `over`): his room's count ("Challengers 2 of 4"), for everyone in it from the start
            (0 of 4), the summoning's freeze over it all; the tower's floor room's lives in its corner, always (Nov 20). */}
        {inside?.cards?.over?.(host) ?? null}
        {frozen && <div class="hb-freeze" aria-hidden="true" />}
        {note ? <RoomNote text={note} onOk={() => setNote(null)} /> : partyOver && <RoomNote text={partyOver.text} onOk={partyOver.onOk} />}
        {/* (His "now available in Boss Battle", once, after his farewell in the floor room: unlocks.ts showUnlockNotice.) */}
        <UnlockNotice />
        {towerAsk && (
          <div class="mm-scrim" onClick={() => setTowerAsk(null)}>
            {towerAsk.kind === "elsewhere" ? (
              <Confirm heading={t("town.floorUnderWay")} note={TOWER_WORDS.elsewhere(livesOf(towerAsk.start.run.lives))} go={t("town.leaveIt")} onCancel={() => setTowerAsk(null)} onGo={() => void towerLeave(towerAsk.start, false)} />
            ) : towerAsk.kind === "resting" ? (
              <Confirm heading={t("town.bossesResting")} note={TOWER_WORDS.resting} go={t("town.leaveFree")} onCancel={() => setTowerAsk(null)} onGo={() => void towerLeave(towerAsk.start, true)} />
            ) : (
              <Confirm heading={t("town.cantPlayRun")} note={TOWER_WORDS.broken} go={t("town.newRun")} onCancel={() => setTowerAsk(null)} onGo={() => void towerNewRun()} />
            )}
          </div>
        )}
        {asking && (
          <LeaveTownConfirm
            to={null}
            request
            onStay={() => setAsking(false)}
            onLeave={() => {
              setAsking(false);
              const go = cancelGo.current;
              cancelGo.current = null;
              // (The cancel's answer first, for a moment at most: just as the fourth joined, it hands you into the fight with the others,
              // the summoning here, instead of out; review m1.)
              void Promise.race([hidden.current?.cancel(), later(HIDDEN_ROOM.pollMs)]).then(() => !summoning.current && go?.());
            }}
          />
        )}
        <div class="town-overlay">
          {/* The edge chips, drawn (Dec 6, the town's stutter, round 3: one canvas the box's size, made once, never moved; until then each
              chip was an element moved every frame, and each move made Chromium rework the page's layers). First in the overlay: under the
              chat box and the cards, over the minimap and the first-time hint, as the chips were. */}
          <canvas class="town-chips" aria-hidden="true" />
          {/* The chat log, top left (its own file): under the cards; while it shows it takes every touch on its own area (the map under it gets none), faded none; the chips keep off its box (CHAT_BOX). */}
          <TownChat tone={inside?.room.def.chatTone} onSignIn={onSignIn && (() => askLeave("signIn", onSignIn))} onGoTower={(!inside && noChallenge) || (inside?.room.def.home === "tower" && !inside.room.def.part) ? goTower : undefined} />
          {/* The card: over the boss's head or the home's top, its tail pointing there (placed every frame). Dark, with a gold border
              (Eric's mockup, Oct 28); a person's is one row at one size (`town-person`). */}
          <div class={card?.kind === "person" ? "town-card town-person" : (card?.kind === "home" && !card.confirm && home && shopOf(home.id)) || card?.kind === "shop" ? "town-card town-door" : card?.kind === "dungeon" ? "town-card town-dungeon" : "town-card"} ref={cardEl} role="dialog" aria-label={label} style={{ display: card ? "" : "none" }}>
            {/* A boss with an intro (every boss whose home has an inside, Nov 2: shops/challenge.ts): you fight it in its home, then come back here. */}
            {card && home && card.confirm && introOf(home.id) && (
              <>
                <h2>{t("town.challengeAsk", { boss: home.boss })}</h2>
                <button type="button" class="town-btn primary" onClick={() => fight(card.i)}>
                  <Fit k="town.fight" />
                </button>
                <button type="button" class="town-btn" onClick={() => ctl.current?.closeCard()}>
                  <Fit k="town.stay" />
                </button>
              </>
            )}
            {card && home && card.confirm && !introOf(home.id) && (
              <>
                <h2>{t("town.leaveSquareAsk")}</h2>
                <p class="town-card-text">{t("town.fightThere", { boss: home.boss })}</p>
                <button type="button" class="town-btn primary" onClick={() => onBossAlone?.(home.id)}>
                  <Fit k="town.leave" />
                </button>
                <button type="button" class="town-btn" onClick={() => ctl.current?.closeCard()}>
                  <Fit k="town.stay" />
                </button>
              </>
            )}
            {/* A stand-in (Rolling Dough's guard out front, Nov 11): his name, his line's row (kept, empty until he talks, so nothing moves),
                and Talk: the boss is inside. */}
            {card && home && !card.confirm && card.kind === "boss" && !hasTownBoss(home) && (
              <>
                <h2>{figureName(home)}</h2>
                <p class="town-card-text town-card-line town-stand-in">{card.line ?? "\u00a0"}</p>
                <button type="button" class="town-btn primary" onClick={() => ctl.current?.talk()}>
                  <Fit k="town.talk" />
                </button>
              </>
            )}
            {card && home && !card.confirm && card.kind === "boss" && hasTownBoss(home) && (
              <>
                <h2>{home.boss}</h2>
                {card.line && <p class="town-card-text town-card-line">{card.line}</p>}
                {/* (A boss whose rules aren't in yet, Chandy's on Nov 16: Challenge alone greyed, "Coming soon": nothing hidden.) */}
                <button type="button" class="town-btn primary" disabled={!bossReady(home.id)} onClick={() => ctl.current?.confirm()}>
                  <Fit k="town.challengeAlone" />
                </button>
                {!bossReady(home.id) && <div class="town-soon">{t("town.comingSoon")}</div>}
              </>
            )}
            {/* A home with its inside built (Nov 2: Babur's and Puddles'): its name and "Go in", centered, nothing else (Eric, Nov 2: "chop
                the Shop and Coming soon"); you walk to its door and go in. Hollow Peak's (Nov 3) keeps his line over it, the next each
                time (Eric's approved words, Oct 28): only its Shop and Coming soon went. */}
            {card && home && !card.confirm && card.kind === "home" && shopOf(home.id) && (
              <>
                <h2>{placeName(home.id)}</h2>
                {card.line && <p class="town-card-text town-card-line">{card.line}</p>}
                <button type="button" class="town-btn primary" onClick={() => ctl.current?.goIn(card.i)}>
                  <Fit k="town.goIn" />
                </button>
              </>
            )}
            {/* Every other home: its name (its line, Hollow's), its shop greyed and "Coming soon". */}
            {card && home && !card.confirm && card.kind === "home" && !shopOf(home.id) && (
              <>
                <h2>{placeName(home.id)}</h2>
                {card.line && <p class="town-card-text town-card-line">{card.line}</p>}
                <button type="button" class="town-btn" disabled>
                  <Fit k="town.shop" />
                </button>
                <div class="town-soon">{t("town.comingSoon")}</div>
              </>
            )}
            {/* The town's shop (Dec 2, shop-front.ts): "Shop" and "Go in", centered as a home's with its inside built; you walk to its door
                and go in to the board keeper's room (Dec 12). Shop & crates stays the bar's button. */}
            {card?.kind === "shop" && (
              <>
                <h2>{placeName("shop")}</h2>
                <button type="button" class="town-btn primary" onClick={() => ctl.current?.goShop((x, y) => void goIn("shop", x, y))}>
                  <Fit k="town.goIn" />
                </button>
              </>
            )}
            {/* The Holiday Dungeon's (Dec 18, Eric's brief: "like how the Coliseum is"; dungeon-gate.ts): its name, a clock and the days it
                has left, and Enter: into the dungeon's maze (the app's `onDungeon`, given where the dungeon's page is allowed). Without it, Enter
                is greyed with "Coming soon". */}
            {card?.kind === "dungeon" && (
              <>
                <h2>{placeName("dungeon")}</h2>
                {dungeonLeft && (
                  <p class="town-card-text town-dungeon-left">
                    <ClockIcon />
                    <span>{dungeonLeft}</span>
                  </p>
                )}
                <button type="button" class="town-btn primary" disabled={!onDungeon} onClick={() => onDungeon?.(ctl.current?.standNow() ?? null)}>
                  <Fit k="town.enter" />
                </button>
                {!onDungeon && <div class="town-soon">{t("town.comingSoon")}</div>}
              </>
            )}
            {/* The Colosseum's: raids with people start here (Eric's menu for them comes later); shown greyed, not hidden. */}
            {card?.kind === "coliseum" && (
              <>
                <h2>{placeName("coliseum")}</h2>
                <button type="button" class="town-btn" disabled>
                  <Fit k="town.raids" />
                </button>
                <div class="town-soon">{t("town.comingSoon")}</div>
                {/* The first look inside (Oct 30, Eric: a preview, docs/areas/colosseum.md): /colosseum, its Exit back here. */}
                <a
                  class="town-btn town-look"
                  href="/colosseum"
                  onClick={(e) => {
                    e.preventDefault();
                    onColosseum?.();
                  }}
                >
                  <Fit k="town.lookInside" />
                </a>
              </>
            )}
            {/* A chess table's (no title: Eric, Oct 27): a casual or ranked game of normal chess will start here (the tables'
                matchmaking is the next job); at a table where two others play, watching their game. Shown greyed, not hidden. */}
            {/* A person's (Oct 27, Eric; Oct 28, his mockup): one row at one size, whoever it is. Their picture in a round ring (a
                sidekick's face in blue, a pawn's own look in ivory; a real player's profile icon, in ivory, a button for their
                profile: a bot's picture is no button), their name ("(bot)" in gray after a bot's), a sidekick's line (for a real
                player, whom you can't challenge yet: "Coming soon"), the rating with its bars; and Play with crossed swords: you
                both walk to a free table and the game opens when you sit. Every table taken: Play greyed, reading "Full" (Oct 29,
                Eric: the card his mockup's size; a long name or line shrinks to fit its row, `fitRows`). */}
            {card?.kind === "person" && person && (
              <>
                {person.uid ? (
                  <button type="button" class="town-pic player" aria-label={t("town.viewProfile", { name: person.name })} onClick={() => openProfile({ uid: person.uid, name: person.name, you: person.uid === account().profile?.user.id })}>
                    <UserIcon icon={person.icon ?? DEFAULT_ICON} />
                  </button>
                ) : (
                  <div class={bot?.boss ? "town-pic sidekick" : "town-pic pawn"} aria-hidden="true">
                    {card.face && <img src={card.face} alt="" draggable={false} />}
                  </div>
                )}
                <div class="town-who">
                  <h2 class="town-fit">
                    <span class="town-name">{bot ? bot.name : person.name}</span>
                    {bot && <span class="town-bot"> {t("town.botTag")}</span>}
                  </h2>
                  {/* A boss's sidekick (Oct 28): whose, under its name; the row is there for a pawn too (empty). */}
                  <p class="town-sub town-fit">{bot ? sidekickText(bot) : t("town.comingSoon")}</p>
                  <p class="town-rate">
                    <BarsIcon />
                    <span>{bot ? ratingText(bot) : person.rating !== undefined ? ratingLine(person.rating) : ""}</span>
                  </p>
                </div>
                <button
                  type="button"
                  class="town-btn primary town-play"
                  disabled={!bot || card.full}
                  aria-label={card.full ? t("town.tablesFull") : undefined}
                  onClick={() => ctl.current?.play()}
                >
                  <SwordsIcon />
                  <Fit k={card.full ? "town.full" : "town.play"} />
                </button>
              </>
            )}
            {card?.kind === "table" && !card.watch && (
              <>
                {/* A bot waiting alone here: play it, first. Then Ranked (Eric, Nov 27): you sit here and the 1 v 1 search opens over the
                    town. Casual still to come. */}
                {bot && (
                  <button type="button" class="town-btn primary" onClick={() => ctl.current?.playSeated()}>
                    <Fit k="town.playAtTable" vars={{ name: botLabel(bot), rating: bot.rating }} />
                  </button>
                )}
                <button type="button" class={bot ? "town-btn" : "town-btn primary"} onClick={() => ctl.current?.ranked()}>
                  <Fit k="town.ranked" />
                </button>
                <button type="button" class="town-btn" disabled>
                  <Fit k="town.casual" />
                </button>
                <div class="town-soon">{t("town.comingSoon")}</div>
              </>
            )}
            {/* A ranked game at this table (Nov 27): who's playing, and Spectate (its spectator view; back to the town where you stood).
                Watching needs an account (the director's call on #1027's review, S6): a guest's Spectate shows greyed, with why. */}
            {card?.kind === "table" && card.match && (
              <>
                <p class="town-sub town-vs">{card.vs}</p>
                <button type="button" class="town-btn primary" disabled={!account().profile?.user.signedIn} onClick={() => ctl.current?.watch()}>
                  <Fit k="town.spectate" />
                </button>
                {!account().profile?.user.signedIn && <div class="town-soon">{t("town.watchGuest")}</div>}
              </>
            )}
            {/* Two bots playing here: not a game you can watch. */}
            {card?.kind === "table" && card.watch && !card.match && (
              <>
                <button type="button" class="town-btn" disabled>
                  <Fit k="town.spectate" />
                </button>
                <div class="town-soon">{t("town.comingSoon")}</div>
              </>
            )}
          </div>
          {/* The chips for the keyboard and screen readers (Dec 6, round 3): a button a chip shown, "Go to …", out of sight and never moved
              (the chips themselves are drawn on the overlay's canvas, `.town-chips`; a tap there is hit-tested: `chipAt`). */}
          <div class="town-chip-list">
            {Array.from({ length: CHIPS }, (_, i) => (
              <button type="button" class="town-chip" key={i} ref={(el) => void (chips.current[i] = el)} hidden onClick={() => ctl.current?.chip(i)} />
            ))}
          </div>
        </div>
        {/* The street town's minimap (Nov 5): small at the top right, under the chips and cards; a tap opens it large over everything. Not
            inside a building (it's the town's). */}
        <TownMap hidden={!!inside} faces={() => ctl.current?.mapFaces() ?? []} onHome={(id) => ctl.current?.walkHome(id)} dungeon={!!dress} />
        {/* The street town's loading screen (Nov 11): the boss's loading card's look, its bar real progress. */}
        {cardUp && (
          <div class="boss-loading town-loading" role="status" aria-live="polite">
            <strong class="boss-loading-title">{t("town.loadingTown")}</strong>
            <span class="boss-loading-bar" role="progressbar" aria-label={t("town.loadingTownName")} aria-valuemin={0} aria-valuemax={100} aria-valuenow={0}>
              <i ref={loadBar} />
            </span>
            {/* (Dec 8) The lines before the newest, faded, oldest at the top: always there, blank until said, so the card never grows. */}
            <span class="town-load-lines" ref={loadLines} aria-hidden="true">
              {Array.from({ length: TOWN_FEEL.loadLinesShown }, (_, i) => (
                <span key={i}>{"\u00a0"}</span>
              ))}
            </span>
            <span class="boss-loading-note" ref={loadNote}>
              {t(LOAD_LINES.files)}
            </span>
          </div>
        )}
        {/* The street town can't run here or didn't load (Eric, Nov 13: never the old town instead): the loading card's look, a line, and
            Retry when retrying can help. */}
        {broken && (
          <div class="boss-loading town-loading town-broken" role="alert">
            <strong class="boss-loading-title">{broken === "unsupported" ? t("town.cantRun") : t("town.didntLoad")}</strong>
            {broken === "retry" && (
              <button type="button" class="town-btn" onClick={() => pageLocation().reload()}>
                <Fit k="town.retry" />
              </button>
            )}
          </div>
        )}
        {/* (Eric, Nov 27) Squeezed too narrow on a computer: the town waits under this, back the moment the window is wider. Over the world
            and its buttons, the loading card's look. */}
        {narrow && !broken && (
          <div class="boss-loading town-loading town-narrow" role="alert">
            <strong class="boss-loading-title">{t("town.makeWider")}</strong>
          </div>
        )}
        {/* The black the town zooms into as you go in, and the room fades in from (and back, going out). */}
        <div class="town-fade" ref={fade} />
        <div class="town-controls">
          {/* The arrow keys (WalkPad.tsx). Inside a shop they walk you in the room. */}
          <WalkPad />
          <div class="town-hud">
          {/* − and + each grey at their end (Dec 4): − at the farthest step, + at the closest. (Inside a shop the same buttons work the
              room's camera, which has two steps: Close, or the town's zoomed-in camera.) */}
          <div class="town-zoom">
            <button type="button" aria-label={t("town.zoomOut")} disabled={inside ? shopOut : zoomStep >= ZOOM_LAST} onClick={() => (inside ? shopCtl.current?.zoom(true) : ctl.current?.zoom(true))}>
              −
            </button>
            <button type="button" aria-label={t("town.zoomIn")} disabled={inside ? !shopOut : zoomStep <= 0} onClick={() => (inside ? shopCtl.current?.zoom(false) : ctl.current?.zoom(false))}>
              +
            </button>
          </div>
          {/* The focus button (Eric, Oct 28: "replace with circular focus icon"): a ring, four ticks and a dot, a map's locate-me;
              still named "Back to me", and still brings the camera back to you. */}
          <button type="button" class="town-recenter" aria-label={t("town.backToMe")} onClick={() => (inside ? shopCtl.current?.recenter() : ctl.current?.recenter())}>
            <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
              <circle cx="12" cy="12" r="6.2" fill="none" stroke="currentColor" stroke-width="2" />
              <path d="M12 2.5v4M12 17.5v4M2.5 12h4M17.5 12h4" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" />
              <circle cx="12" cy="12" r="2.1" fill="currentColor" />
            </svg>
          </button>
          </div>
        </div>
      </div>
      {/* A guest's town time is up (Eric, on #542): the app's sheet over the town; Sign up is the app's own sign-in, Back goes home. */}
      {gated && (
        <div class="fd-sheet-scrim town-gate-scrim">
          <div class="fd-sheet town-gate" role="alertdialog" aria-modal="true" aria-labelledby="town-gate-title" aria-describedby="town-gate-text">
            <div class="fd-sheet-head">
              <h2 id="town-gate-title">{t("town.gateTitle")}</h2>
            </div>
            <p class="fd-sub" id="town-gate-text">
              {t("town.gateFree")}
            </p>
            <FdButton primary onClick={() => (onSignIn ?? onBack)()}>
              <Fit k="town.signUp" />
            </FdButton>
            <FdButton onClick={onBack}><Fit k="town.back" /></FdButton>
          </div>
        </div>
      )}
    </div>
  );
}

/**
 * What a device kept of the town it painted itself, before the build baked its pictures (until Nov 28): its pictures in IndexedDB
 * (about 5.8 MB) and the boxes' tops in localStorage. Let go once a page, after a load (`loadTown`).
 */
const SAVED_DB = "hunchess-town";
const TOPS_KEY = "brc.townTops";
let savedCleared = false;

/** The farthest zoom step (− greys there; + greys at 0). */
const ZOOM_LAST = TOWN_FEEL.streetZoomSteps.length - 1;
/** One step the way a quarter faces (north, east, south, west): columns east, rows north. */
const AHEAD: readonly (readonly [number, number])[] = [[0, 1], [1, 0], [0, -1], [-1, 0]];

/** Your pawn made ready before the town shows (readyYou): its dressed pictures and its rider (a share of it held), for its look's key. */
let prepared: { key: string; art: YouArt | null; back: YouArt | null; rider: Rider | null } | null = null;

/**
 * Your pawn made ready before the town shows (Eric, Nov 10: "a big bug happens every town load, your rider doesnt appear for a few
 * seconds"): its dressed pictures, and its rider's frames composed in one go (rides.ts `hurry`; one an animation frame took 1.5 to
 * 2 s), so the town's first frame has you on your ride. `ready` once they are, or after TOWN_FEEL.youWaitMs (the town then shows
 * with you on foot, and the ride appears the moment it's ready); `done` gives back what the town didn't take (TownPage, as it closes).
 */
export function readyYou(): { ready: Promise<void>; done: () => void } {
  const { on, color, side, key, wear } = yourLook();
  const plain: PlainPawn = { side, tint: null };
  const px = yourPx();
  let over = false;
  let mine: typeof prepared = null;
  const ready = new Promise<void>((go) => {
    setTimeout(go, TOWN_FEEL.youWaitMs);
    void dressed(wear, plain, !!on, sideOfPawn(color), !on, px).then(([art, back]) => {
      if (over) return go();
      const rider = on ? ride(on, art, back, plain, sideOfPawn(color), `${side}||${lookKey(wear)}`, () => go(), px) : null;
      rider?.hurry();
      prepared = mine = { key: `${key}|${px}`, art, back, rider };
      if (!rider) go();
    });
  });
  return {
    ready,
    done: () => {
      over = true;
      if (prepared !== mine || !mine) return;
      prepared = null;
      if (mine.rider) leaveRider(mine.rider);
    },
  };
}

/** Runs the world in `box` on `cv`: the loop, the camera, the input and the chips. Returns its controls and its stop. */
function startTown(
  box: HTMLDivElement,
  cv0: HTMLCanvasElement,
  chipEls: (HTMLButtonElement | null)[],
  cardEl: HTMLDivElement,
  liveEl: HTMLDivElement,
  /** The zoom step it's aiming at now (0 the closest), as − , +, the wheel, a pinch or the park's step out changes it. */
  onZoom: (step: number) => void,
  onCard: (c: Card | null) => void,
  seat: Seat | null,
  onPlay: (seat: Seat, face: string | null) => void,
  /** At a home's door after its "Go in" (`clerk`: the town chat's "Go to the tower" sent you: you land by the tower's clerk). */
  onGoIn: (id: HomeId, x: number, y: number, challenge: boolean, clerk: boolean) => void,
  /** Back from a boss's challenge: where you stood (you start there). */
  stand: Stand | null = null,
  /** A boss's challenge called off on the way to its door (a tap elsewhere walked you away). */
  onChallengeOff: () => void = () => {},
  /** The loading screen's progress (0 to 1) and a new line of what it's loading (load-steps.ts), then null once the town is loaded (`loadTown`). */
  onLoading: (share: number | null, line?: string | null, again?: boolean) => void = () => {},
  /** The street town can't run here (no WebGL 2), or didn't load again after its reload (gl-fail.ts): the town's box says so. */
  onFail: (why: TownBroken) => void = () => {},
  /** A table's Ranked (you sit there and search) or Spectate (a ranked game there): TownScreen's `onRanked` and `onWatchGame`. */
  onTableAsk: (a: TableAsk) => void = () => {},
  /**
   * Straight into a building (Nov 27, Eric: "it needs its own unique load"): back from a tower floor, or the last town spot (spot.ts).
   * The street isn't loaded (none of its pictures painted, kept or uploaded) until `wake()`, as you go out to it.
   */
  defer = false,
  /** (Dec 18) The west gate's dress this visit (dungeon-gate.ts `gateDress`, decided once by TownScreen): its pictures, its taps and its card. */
  gate: GateDress = null,
) {
  const f = TOWN_FEEL;
  /** The world's canvas (a new one if the street town's WebGL fails as it starts: a canvas keeps the first kind of context it gave). */
  let cv = cv0;
  // The drawing (paint.ts): today's town with Canvas 2D; the street town with WebGL 2 only (Nov 6). The street town never falls back to
  // today's town (Eric, Nov 13, a standing rule: docs/rules/eric.md; gl-fail.ts). No WebGL 2: "Chess Town can't run on this device." Its
  // WebGL failing as it starts (no context, or its shader fails), or its context lost and not back within LOST_WAIT_MS of the page showing
  // (a loss while hidden waits), reloads the street town once; failing again soon after, "The town didn't load. Please retry." with Retry
  // (`onFail`). A lost context: nothing is drawn until it's back. Each page reports its failure once (problems.ts, `reportTownFallback`:
  // nothing shows; never on the frame loop; what's waiting goes as the page is hidden): its reason, or `retry` when it gives up.
  let failed = false;
  const fail = (why: TownGlFallback) => {
    if (failed) return;
    failed = true;
    loss.stop();
    if (why === "no-webgl2") {
      reportTownFallback(why);
      return onFail("unsupported");
    }
    if (afterFail() === "message") {
      reportTownFallback("retry");
      return onFail("retry");
    }
    reportTownFallback(why);
    const u = new URL(location.href);
    u.pathname = "/town";
    pageLocation().replace(u.href);
  };
  /** The context that draws the town is lost: the world engine's once it's started (it draws on this canvas), else the painter's. */
  const glLost = () => (eng ? eng.lost : painter.lost);
  const loss = lossWatch(glLost, () => document.hidden, LOST_WAIT_MS, () => alive && fail("not-back"));
  /** (`onLost`) How many times the context has been lost; what waits for it to come back (`onGpu`); the pictures on their way back to the GPU (`restoreTown`). */
  let losses = 0;
  let contextBack: (() => void) | null = null;
  let refilling = false;
  /** Nothing can be drawn now: the context is lost, or back with the town's pictures not on it again yet. */
  const dark = () => glLost() || refilling;
  const onLost = (lost: boolean) => {
    loss.changed();
    if (lost) return void losses++;
    contextBack?.();
    contextBack = null;
    if (!alive || failed || loading || refilling) return;
    // (The town showing: its pictures go back on the GPU first, under the loading card. Still asleep or loading: its load puts them there.)
    if (eng) void restoreTown3D();
    else if (baked) void restoreTown();
  };
  const makePainter = (): Painter => {
    const p = painterGL(cv, onLost);
    if (typeof p !== "string") return shim(p);
    fail(p);
    // (Until the page goes, or under the message: Canvas 2D on a new canvas, as this one may have given a WebGL context before failing.
    // No frames run: `run` checks `failed`.)
    const n = cv.cloneNode() as HTMLCanvasElement;
    cv.replaceWith(n);
    cv = n;
    return painter2d(cv);
  };
  /**
   * (Tests) The pixel reads the town's specs make (`canvas.getContext("2d").getImageData(…)`) work on a WebGL canvas too:
   * its "2d" gives the last frame's pixels, drawn again at once (same moment, same camera) and read right after the draw.
   * Only with the test switches on; otherwise a WebGL canvas has no "2d", as always.
   */
  const shim = (p: Painter): Painter => {
    const c = cv as unknown as { getContext: (type: string, o?: unknown) => unknown };
    const own = c.getContext.bind(c);
    c.getContext = (type: string, o?: unknown) => (type === "2d" && painter === p && testSwitchesAllowed() ? pixelReader : own(type, o));
    return p;
  };
  const pixelReader = {
    getImageData: (x: number, y: number, w: number, h: number) => {
      if (eng) return eng.pixels(x, y, w, h);
      if (!dark()) r.draw(drawnAt, camX, camY, zoomCur, 0);
      return painter.pixels(x, y, w, h);
    },
  };
  // (The world engine, everyone's since Dec 7 (`?engine=old`: the old renderer, our own switch for now): it draws on this canvas, with WebGL 2, once
  // it's loaded. The old renderer stays for what the screen still reads from it (the chips' faces, your dressed pawn), on Canvas 2D on a
  // canvas of its own that's never shown: no second WebGL context, nothing of its on the GPU. No WebGL 2 here: "Chess Town can't run on
  // this device", as ever (gl-fail.ts); the engine failing to start or its context lost and not back go by the same rules as the old
  // renderer's, and never to the old renderer.)
  const painter: Painter = ENGINE_3D ? shim(painter2d(document.createElement("canvas"))) : makePainter();
  if (ENGINE_3D && typeof WebGL2RenderingContext === "undefined") fail("no-webgl2");
  cv.dataset.backend = ENGINE_3D ? "webgl" : painter.kind;
  // (`?townat=c,r`, a test switch: you start on that square, as back from a challenge there. Phase 4, job C: a start with districts out
  // of the camera's reach, loaded from afar.)
  const testAt = !stand && !seat && testSwitchesAllowed() ? /^(\d+),(\d+)$/.exec(testParams().get("townat") ?? "") : null;
  if (testAt) stand = { c: Number(testAt[1]), r: Number(testAt[2]), facing: 1, view: 0 };
  const town = createTown(performance.now(), undefined, seat, undefined, stand);
  /** (Its speech, for the loading's end: loadTown's `town` is a share.) */
  const speech = town.speech;
  /** The world itself (the loader below names its share of the bar `town`). */
  const world = town;
  const r = new Renderer(painter, town, HOMES, gate);
  /**
   * The world engine (Dec 6, `?engine=3d`; engine3d.ts, docs/decisions/2026-12-06-world-engine.md): once it's loaded (`loadTown`) it
   * draws the town on a canvas of its own under this one, and the old renderer draws nothing. Null: the old renderer, as ever.
   */
  let eng: Town3D | null = null;
  /**
   * The engine with no world yet (Dec 9, Eric: "it's the same engine ... Why would we run them both in tandem ever?"): opened straight
   * into a building, its room is drawn by the engine's own renderer on this canvas (`Engine.pen`), so the engine is made for the room;
   * the street's world goes into it as you walk out (`startTown3D`'s `bare`).
   */
  let bare: Engine | null = null;
  let bareMaking: Promise<void> | null = null;
  const roomReady = (): Promise<void> => {
    if (!ENGINE_3D || eng || bare) return Promise.resolve();
    return (bareMaking ??= startBare3D(cv).then(
      (e) => {
        if (!alive || eng) return e.dispose();
        bare = e;
        cv.dataset.engine = "3d";
      },
      (e) => console.warn("town 3d (a room's):", e),
    ));
  };
  /** The pressed square, on whichever draws (the old renderer keeps its own, should it draw again). */
  const pressSquare = (c: number, rr: number) => {
    r.pressSquare(c, rr);
    eng?.pressSquare(c, rr);
  };
  const releaseSquare = (now: number, pulse: boolean) => {
    r.release(now, pulse);
    eng?.release(now, pulse);
  };
  // (Your ride's boings, a step at a time: told by your walker as each step begins, inside the frame loop's tick: ride-sound.ts.)
  town.you.walker.onStep = (t0, ms) => rideStep(r.youRider?.id, t0, ms);
  // The arrow keys (arrows.ts): hold one and you walk that way, on squares you can stand on and nobody's (the walker's own check).
  // (The street town's turning camera, Nov 5, round 3: the keys go through its heading, so up is always up the screen.)
  const turned = { dc: 0, dr: 0 };
  const keys = keyWalk(
    town.you.walker,
    (c, r) => walkable(c, r) && !taken(town, c, r, town.you.walker),
    wrapI,
    (c, r, dc, dr) => {
      // (Round 4's chase camera: through the way you faced as the hold began, so a held left or right turns you once and runs on.
      // keyWalk has turned `dr` by the walker's rowsUp (#502): 1 in the town, so it's still up the screen here.)
      screenStep(dc, dr, keyQuarter, turned);
      // (Off the world past the north or south edge: a row of -1, which no one stands on.)
      return { c: colI(c + turned.dc), r: rowI(r + turned.dr) };
    },
  );
  const stopKeys = listenKeys();
  // (An arrow's press locks a snapped look round in first, so its step goes by the new base heading, not the old one's.)
  const offQuarter = onHeld(() => {
    const b = lockIn(turn, look, performance.now());
    if (b !== null) base = b;
    keyQuarter = quarterOf(turn.to);
  });
  // (The signs' pixel font is the game's own; it's loaded on first use, so ask for it now.)
  void document.fonts?.load('8px "Press Start 2P"').catch(() => {});
  // The bosses' sounds for a tap on one, made ahead off the page's thread (the sound worker), so a tap never costs a frame. Opened
  // straight into a building, as the street wakes (`streetWakes`: nothing from outside the door before then, Eric's rule, Dec 9).
  const warmStreetSounds = () => warmSounds([...Object.values(SELECT_SOUND), ...Object.values(TOWN_SOUNDS).flat(), "bannerStart"]);
  if (!defer) warmStreetSounds();
  /** How often each boss has been tapped (its town sounds go in turn); how often each home's card (its boss's or its own) has opened (its lines go in turn). */
  const taps = new Map<string, number>();
  const opens = new Map<string, number>();
  // (On you: back from a game with a bot, you're at its table.)
  let camX = town.you.walker.c;
  let camY = town.you.walker.r;
  /**
   * The town by district (phase 4, job C; district-load.ts): which districts' full pages and far copies are on the GPU. Made as the
   * manifest is read (`loadTown`), ticked between frames (`pumpSoon`): the nearest district not in full is fetched, decoded and
   * uploaded a strip a slice. Its files and the painter, through `port`.
   */
  let districts: Districts | null = null;
  /**
   * The street town's turning camera (Nov 5, round 3; turn.ts): north everywhere but Seam Avenue, east there, turning in its crossings
   * as you walk (the square you're on says which), eased; a chip's glide turns it to where it glides. Today's town: always north.
   */
  // (The world engine's look pass, Dec 7: a turn or a zoom caught midway carries its speed on. feel.ts `look3d.camEase`.)
  const camCarry = ENGINE_3D && lookOn().camEase;
  const turn = new Turn(0, camCarry);
  let heading = turn.to;
  /** (The street town's keys: the quarter you faced as the keys held changed.) */
  let keyQuarter = 0;
  /** (Round 5) A drag's look round, on top of the normal heading (north, or a home's strip's). */
  const look = new LookAround(camCarry);
  /**
   * The base heading (Nov 5, brief-street-controls-map.md): the normal heading off a home's strip, north, east, south or west. A look round
   * snapped to a quarter and locked in by any way of setting off (a tap, a run, an arrow: turn.ts lockIn) sets it. North as the town
   * opens and as you come out of a building (`resume`); a strip's turn leaves it alone (stepping off goes back to it).
   */
  let base = 0;
  /** (Tests) The heading held (the turn's stills), or null. */
  let pinHeading: number | null = null;
  let follow = true;
  /** The camera's speed while it follows you (squares a second): the spring's state. */
  let vx = 0;
  let vy = 0;
  let glide: { x: number; y: number } | null = null;
  // The street town's zoom (round 4, zoom-steps.ts): steps, and the park's step out; zoomCur is its step there (0 in .. 3 the overview).
  const startSq = town.you.walker.here();
  const sz = new StreetZoom(f.streetStartZoomedOut ? f.streetZoomStart + 1 : f.streetZoomStart, parkSide(startSq.c, startSq.r) !== false, undefined, camCarry);
  let zoomCur = sz.step;
  let zoomTarget = zoomCur;
  // The sky by the device's clock, read about once a minute; `?sky=day|dawn|dusk|night` holds one look (for Eric, tests).
  let pinned = skyOverride(new URLSearchParams(drawingSearch()).get("sky"));
  const clock = (): SkyWeights => {
    const d = new Date();
    return skyWeights(d.getHours() * 60 + d.getMinutes() + d.getSeconds() / 60);
  };
  let sky = pinned ?? clock();
  let skyAt = performance.now();
  r.setSky(sky);
  // Snow (Nov 30, snow.ts): settings.ts SNOW's dates in Central time, or `?snow=1|0`; read as the town opens. No snowfall with reduced motion.
  r.setSnow(snowOn(TOWN_ASKED.snow, new Date()), !stillNow());
  // Your pawn as your profile shows it (your crate items), drawn again only when your look or your default pawn color changes
  // (pawn-color.ts); plain meanwhile. On your ride if you wear one (Oct 31): its frames with you on them composed once (rides.ts),
  // the last ones kept until they're ready.
  let youLook: string | null = null;
  /**
   * (Nov 27) The window squeezed too narrow on a computer: no frames under "Make the window wider" (TownScreen's `narrow`). Nov 30: or a
   * page over the town (`covered`). Your pawn isn't dressed again meanwhile either (`dress`): it's done as the town shows again.
   */
  let squeezed = false;
  /** The town has drawn its first frame (the canvas's `data-ready`); declared before `dress`, which reads it. */
  let ready = false;
  /** `then`, as soon as the world engine has all of these, while they're still `wanted`: what you wore is drawn until it does, never a gap. */
  const whenUp = (imgs: readonly HTMLCanvasElement[], wanted: () => boolean, then: () => void): void => {
    if (!alive || !wanted()) return;
    // (Inside a building the town draws nothing, and the room draws you from these themselves.)
    if (!ready || !eng || !drawable() || eng.up(imgs)) then();
    else requestAnimationFrame(() => whenUp(imgs, wanted, then));
  };
  const dress = () => {
    // (Unseen under a page, Nov 30: dressed as the town shows again, `squeeze`. A locker tap's pick then isn't held up by your pictures.)
    if (squeezed) return;
    const { on, color, side, key: look, wear } = yourLook();
    const px = yourPx();
    const key = `${look}|${px}`;
    if (key === youLook) return;
    youLook = key;
    town.you.look = { side, tint: null, wear: null };
    // (Your ride's pace, Nov 1: Cheetah Shoes walk twice as fast; RIDES.speed. As the look is put on, before its frames are ready.)
    town.you.walker.stepMs = f.youStepMs / rideSpeed(on?.def);
    // (The ride drawn now stays drawn until the new one's frames are ready; then it's given back. One share of a rider each.)
    const mount = (art: YouArt | null, back: YouArt | null) => {
      const prev = youRide;
      youRide = on
        ? ride(on, art, back, { side, tint: null }, sideOfPawn(color), `${side}||${lookKey(wear)}`, (rd) => whenUp(rd.pictures(), () => rd === youRide, () => {
            if (youShown && youShown !== rd) leaveRider(youShown);
            youShown = r.youRider = rd;
          }), px)
        : null;
      if (prev && (prev !== youShown || prev === youRide)) leaveRider(prev);
      // (Its frames on their way, the drawing's chunk first: you walk on foot meanwhile, in its box, under its tag.)
      r.youSoon = youRide;
      // (A ride put on once the town has shown (the inventory over it, an account come late): its moving sound made now, off any
      // frame, so your first step only starts it. Before then the town's first frame warms it: below.)
      if (ready) warmRideSound(youRide?.id);
      // (Its frames already composed, as the town opens (readyYou): drawn from this frame on, not the next.)
      if (youRide?.ready && youShown !== youRide) {
        if (youShown) leaveRider(youShown);
        youShown = r.youRider = youRide;
      }
      if (!youRide) {
        if (youShown) leaveRider(youShown);
        youShown = r.youRider = null;
      }
    };
    // (Made ready before the town showed, readyYou: in its first frame. Its share of the rider given back once mount has its own.)
    const pre = prepared?.key === key ? prepared : null;
    if (pre) {
      prepared = null;
      youArtIs(pre.art);
      mount(pre.art, pre.back);
      if (pre.rider) leaveRider(pre.rider);
    } else if (!lookKey(wear)) {
      youArtIs(null);
      mount(null, null);
    } else
      dressing.push(
        dressed(wear, { side, tint: null }, !!on, sideOfPawn(color), !on, px).then(([art, back]) => {
          if (youLook !== key || !alive) return;
          whenUp(art ? [art.img] : [], () => youLook === key, () => youArtIs(art));
          mount(art, back);
        }),
      );
  };
  /** Your dressed pawn now `art`: the world engine lets the old one's texture go, unless someone here still wears it. */
  const youArtIs = (art: YouArt | null) => {
    const old = r.youArt;
    r.youArt = art;
    if (eng && old && old !== art && ![...r.botArt.values()].includes(old)) eng.forget([old.img]);
  };
  /**
   * (`others`) `p` left, or is changing clothes: the world engine lets their outfit's and ride's pictures go, unless you or someone
   * still here wears the same (one set of pictures for all who look the same: `dressedShared`, rides.ts `shareRider`). Drawn again
   * later, they're made again.
   */
  const forget3d = (p: Person) => {
    if (!eng) return;
    const here = town.people.filter((o) => o !== p && !hasLeft(o));
    const art = r.botArt.get(p.id);
    if (art && art !== r.youArt && !here.some((o) => r.botArt.get(o.id) === art)) eng.forget([art.img]);
    const rd = r.riders.get(p.id);
    if (rd && rd !== r.youRider && rd !== r.youSoon && !here.some((o) => r.riders.get(o.id) === rd)) eng.forgetRider(rd);
  };
  /** (A ride's frames freed, rides.ts: the world engine's textures of them go too.) */
  const offRiderDrops = watchRiderDrops((rd) => eng?.forgetRider(rd));
  /** The rider your look asked for last (its frames may still be coming), and the one drawn now: each holds a share. */
  let youRide: Rider | null = null;
  let youShown: Rider | null = null;
  /** Which of the others show their ride: the nearest different ones, a friend's first (ride-seats.ts, Dec 30). Settled as the frames run. */
  const seats = new RideSeats<Person>({
    max: TOWN_FEEL.ridersMost,
    give: TOWN_FEEL.ridersGive,
    dist: (p) => {
      // (A bot at home: last.)
      if (p.home) return 1e6;
      const [a, b] = [p.walker.here(), town.you.walker.here()];
      return Math.max(Math.abs(wrapFX(a.c - b.c)), Math.abs(wrapFY(a.r - b.r)));
    },
    friend: (p) => !!p.uid && relationTo(p.uid) === "friend",
    // (Its frames on their way: on foot meanwhile, in its rider's box.)
    coming: (p, rd) => void r.ridersSoon.set(p.id, rd),
    ready: (p, rd) => void (alive && r.riders.set(p.id, rd)),
    off: (p, rd) => {
      if (r.riders.get(p.id) === rd) (forget3d(p), r.forgetLook(p));
      r.riders.delete(p.id);
      r.ridersSoon.delete(p.id);
    },
    leave: leaveRider,
  });
  let seatsAt = 0;
  /**
   * (Nov 26) The pawns' crate items on their way (the bots', yours as the town opens): the loading screen waits for them (with no time
   * cap since Nov 28: `loadTown`) and keeps their pictures. A bot's dressed pawn was made just after it and uploaded the first time it showed.
   */
  const dressing: Promise<unknown>[] = [];
  /**
   * (Nov 27) Everyone else's dressed pictures, shared by those who look the same (their pawn, its tint, their items and colors, a ride or
   * not): one set of pictures (and an item's loop frames) for all of them. The looks whose item plays, `othersLooks` at most (the atlas's
   * spare pages hold their frames): one more stands still.
   */
  const looks = new Map<string, Promise<[YouArt | null, YouArt | null]>>();
  let playing = 0;
  const dressedShared = (wear: ItemLook | null, lk: PlainPawn, plain: PlainPawn, riding: boolean, side: "w" | "b") => {
    const key = `${lk.side}|${lk.tint ?? ""}|${riding ? 1 : 0}|${lookKey(wear)}`;
    let got = looks.get(key);
    if (!got) {
      const play = !riding && !!loopOf(wear) && playing < TOWN_ITEM_FRAMES.othersLooks;
      if (play) playing++;
      looks.set(key, (got = dressed(wear, plain, riding, side, play)));
    }
    return got;
  };
  /** Someone else's pawn (a bot, the test player; real players later) as the square draws it, made once: its items, its ride. */
  /**
   * (Dec 9, Eric's PC: "10 seconds at 5 frames per second" as the town opened straight into the tower; Eric's rule: nothing from outside
   * the door loads or runs until you walk out of it, then under the street's card) Opened straight into a building (`defer`): nobody else
   * is dressed, and no one's tag made, until the street wakes (`loadTown`), whose card waits for them. Non-null: the street sleeps. Each rider's frames are about
   * 80 jobs, one an animation frame, each two drawings rasterized and a canvas made: the preview's 12 crowd riders ran behind the room
   * for about 80 frames, outside our code, at 5 fps. None of them is in a room.
   */
  let dressLater: Person[] | null = defer ? [] : null;
  /** The street wakes after you opened straight into a building: everyone held back dressed now (the street's card waits for them), its sounds made. */
  const streetWakes = () => {
    const later = dressLater;
    if (!later) return;
    dressLater = null;
    warmStreetSounds();
    for (const p of later) if (!hasLeft(p)) dressPerson(p);
  };
  const dressPerson = (p: Person) => {
    if (dressLater) return void (dressLater.includes(p) || dressLater.push(p));
    const lk = p.look;
    if (isSprite(lk) || !lk.wear) return;
    const plain: PlainPawn = { side: lk.side, tint: lk.tint };
    const shown = shownLook(lk.wear);
    const on = mountOf(shown);
    const wear = offRide(shown);
    // (Its pace on its ride, as yours: Cheetah Shoes twice a bot's.)
    p.walker.stepMs = TOWN_FEEL.botStepMs / rideSpeed(on?.def);
    const mount = (art: YouArt | null, back: YouArt | null) => {
      const pawn = `${lk.side}|${lk.tint ?? ""}|${lookKey(wear)}`;
      if (on && alive && !hasLeft(p)) seats.want(p, `${JSON.stringify(on)}|${pawn}`, (done) => ride(on, art, back, plain, lk.side === "dark" ? "b" : "w", pawn, done));
    };
    if (!lookKey(wear)) mount(null, null);
    else
      dressing.push(
        dressedShared(wear, lk, plain, !!on, lk.side === "dark" ? "b" : "w").then(([art, back]) => {
          if (!alive || p.look !== lk) return;
          if (art) r.botArt.set(p.id, art);
          mount(art, back);
        }),
      );
  };
  const offAccount = onAccountChange(dress);
  dress();
  // The testers' crowd (`?crowd=N`, up to CROWD_MAX: N more pawns with names wandering the square, to measure the frame
  // rate with many figures). Anyone's (Eric, Oct 30: the site is behind Cloudflare Access): only this device draws them.
  const crowdN = Math.min(CROWD_MAX, Math.floor(TOWN_ASKED.crowd) || 0);
  if (crowdN > 0) {
    addCrowd(town, crowdN);
    // (The preview, Eric Dec 7, "a real busy town": its first PREVIEW_TOWN.riders guests each on a ride of its own, picked at random
    // from every ride, in a random item color; dressed with the bots below. `?crowdRides=N` (Dec 9): a test's crowd the same.)
    const riders = Math.floor(TOWN_ASKED.crowdRides) || 0;
    if (riders > 0) {
      // (Never the ride of a boss who's in the game for admins first: anyone can ask for this crowd.)
      const rides = ITEM_DEFS.filter((d) => d.slot === "ride" && !adminFirst({ id: bossOfRide(d.hunchess ?? d.id) ?? "" }));
      const pick = <T,>(a: readonly T[]): T => a[Math.floor(Math.random() * a.length)]!;
      for (const p of town.crowd.slice(0, riders))
        if (!isSprite(p.look)) p.look = { ...p.look, wear: { ride: { def: pick(rides).id, color: pick(ITEM_COLORS).id, blemish: 0, seed: 0 } } };
    }
    cv.dataset.crowd = String(crowdN);
  }
  // The bots' dressed pawns, drawn once now (their crate items over their pawns), never per frame; plain meanwhile. (The
  // sidekicks' frames are cut from their sheets as the renderer is made.)
  for (const p of town.bots) dressPerson(p);
  // `/town?fps`, anyone's (drawing-switches.ts; Eric, Oct 30): a pill in the world's top-right
  // corner, "60 fps · 16.7 ms", frames over the last second and their mean time, the text set twice a second. Plain counters in
  // the frame loop, nothing else.
  // (FpsCount, frame-report.ts: a room's frames count too, Nov 11.)
  let fpsEl: HTMLElement | null = null;
  let fps: FpsCount | null = null;
  if (TOWN_ASKED.fps) {
    fpsEl = document.createElement("div");
    fpsEl.className = "town-fps";
    fpsEl.dataset.fps = "";
    // (The backend follows the numbers, "· WebGL" or "· 2D", from town.css: the pill's text stays the numbers.)
    // (`?engine=3d`: the world engine draws, whatever the old renderer is on.)
    fpsEl.dataset.backend = ENGINE_3D ? "3D" : BACKEND_LABEL[painter.kind];
    cv.parentElement?.append(fpsEl);
    setFps((fps = new FpsCount(fpsEl)));
  }
  // `/town?report`, a drawing switch (Eric, Nov 11): the frame report (frame-report.ts). Every frame of a run recorded from your
  // first move, for 30 s (`?report=S`: S s) or until Done, then one panel to screenshot. Without `?report` there's no recorder: the marks
  // are null checks.
  const rec = TOWN_ASKED.report ? new FrameRec(undefined, reportMs(TOWN_ASKED.reportS)) : null;
  setRec(rec);
  // (Nov 27: the browser's long frames, what the page did in a stall, where it says.)
  const unwatchLong = rec ? watchLongFrames(rec) : null;
  // (Dec 9, Eric's PC back from a tower floor: "super laggy ... for like 10 seconds") The first seconds after each loading card, and
  // every shader program linked after it (frame-report.ts CardWatch): the panel's "After the card" lines.
  const cards = rec ? new CardWatch() : null;
  if (rec) watchPrograms();
  let recPill: ReturnType<typeof reportPill> | null = null;
  let recPanel: HTMLElement | null = null;
  if (rec) {
    const host = cv.parentElement!;
    const timer = timerStep();
    recPill = reportPill(host, () => rec.finish());
    recPill.set("Report: walk or turn to start", false);
    // (The pill's seconds, once a second, from whichever loop records: the town's or a room's. Nov 11, Eric: "?report is pausing when
    // I run into the building": they were set by the town's frames alone, so inside a room the pill stood still.)
    rec.onSec = (sec) => recPill?.set(`● Recording ${sec} s`, true);
    rec.onDone = () => {
      recPill?.set("Report ready", false);
      setRec(null);
      const dev: Device = { browser: browserOf(navigator.userAgent), ratio: window.devicePixelRatio || 1, drawn: r.DPR, w: cv.width, h: cv.height, backend: `${ENGINE_3D ? "WebGL · world engine" : BACKEND_LABEL[painter.kind]}${TOWN_ASKED.back2d ? " (rooms 2D)" : ""}`, timer };
      recPanel = reportPanel(
        host,
        summarize(rec.run),
        dev,
        () => {
          recPanel?.remove();
          recPanel = null;
          rec.again();
          setRec(rec);
          recPill?.set("Report: walk or turn to start", false);
        },
        () => {
          recPanel?.remove();
          recPanel = null;
        },
        cards?.read(),
      );
    };
  }
  /** The game with a bot has been asked for (once). */
  let opened = false;
  let raf = 0;
  let last = performance.now();
  let alive = true;
  // (The preview's crowd on its rides, dressed once the town is alive: a ride with nothing else worn mounts at once, `dressPerson`.)
  for (const p of town.crowd) dressPerson(p);
  /** Aborted as the town closes: the baked files' fetching and decoding stop (`loadTown`, baked.ts). */
  const townClosed = new AbortController();
  /** (Tests, `__townHold`) The frame loop held: the last frame stays, and nothing moves. */
  let held = false;
  /** The loading screen is up (`loadTown`): no frames yet. */
  let loading = painter.kind === "webgl" || (ENGINE_3D && !failed);
  /** Inside a shop: the town waits as you left it (no frames, nothing moves) until you come out. */
  let away = false;
  /** A home's "Go in" sent you to its door (its index in HOMES; -1: none): you go in once you stand there. */
  let goingIn = -1;
  /** That walk is the town chat's "Go to the tower" (set with `goingIn`, so a walk elsewhere calls it off with it). */
  let goingClerk = false;
  /** The shop's "Go in" sent you to its door (Dec 2): what opens Shop & crates once you stand there (null: none). */
  let goingShop: ((x: number, y: number) => void) | null = null;
  /**
   * A boss's challenge (shops/challenge.ts): the boss walking to its door with you (its index in the bosses; -1: none), and where you
   * stood as you challenged it (the battle's "Back to town" brings you back there).
   */
  let challenging = -1;
  let challengeStand: Stand | null = null;
  /** Calls a challenge off on the town's side: its boss is let go (it roams again, at its own pace). */
  const endChallenge = () => {
    const b = town.bosses[challenging];
    if (b) {
      b.held = false;
      b.walker.stepMs = f.bossStepMs;
    }
    if (challenging >= 0) town.you.walker.stepMs = f.youStepMs / rideSpeed(mountOf(shownLook(account().profile?.locker?.look))?.def);
    challenging = -1;
  };
  /** When the last frame was drawn (its `now`). */
  let drawnAt = performance.now();
  let youKey = "";
  /** The open card (also in the screen's state, which draws it), and its size once laid out (NaN: measure it). */
  let card: Card | null = null;
  let cardW = NaN;
  let cardH = NaN;
  /** Where the card was last placed (its corner, its tail's place; NaN: write them): written only when they move, as the chips' are. */
  let cardX = NaN;
  let cardY = NaN;
  let cardA = NaN;
  /** Each chip on the page: the place it shows now (null: hidden), the place whose face it holds, and which of the renderer's chips
   * (the nearest places, in order) it shows this frame (-1: none): `placeChips`. */
  const chipPlace: (Place | null)[] = chipEls.map(() => null);
  const chipDrawn: (Place | null)[] = chipEls.map(() => null);
  const chipFrom: number[] = chipEls.map(() => -1);
  /** (Tests, `hookChips`) How many chips' faces have been drawn: one a place, at most (`chipFaceFor`). */
  let chipFaces = 0;
  // ---- The close-up on a statue: which (its index in STATUES; -1: none, also once the glide out ends), whether the
  // camera is gliding in (or out), how far (0 to 1, linear in time), and a tap on a statue that sent you walking (the
  // close-up comes when you stop). The quote: ms since it began to render in (-1: not showing), and how much is left as
  // you leave. Only the world's camera moves: the HUD stays put.
  let closeOn = -1;
  let closeIn = false;
  let closeT = 0;
  let pending = -1;
  let wasMoving = false;
  let quoteMs = -1;
  let quoteLeft = 1;
  const enterClose = (i: number) => {
    closeOn = i;
    closeIn = true;
    follow = true;
    glide = null;
  };
  /** Back out to the zoom you had (− and + set their own as well). */
  const leaveClose = () => {
    pending = -1;
    if (closeOn < 0 || !closeIn) return;
    closeIn = false;
    liveEl.textContent = "";
  };
  const stepClose = (dt: number) => {
    const moving = town.you.walker.moving();
    if (wasMoving && !moving) {
      // You stopped: on a statue's square, or where a tap on a statue sent you.
      const h = town.you.walker.here();
      const st = statueAt(h.c, h.r);
      const i = st ? STATUES.indexOf(st) : pending;
      pending = -1;
      if (i >= 0) enterClose(i);
    }
    wasMoving = moving;
    if (closeOn >= 0) {
      closeT = Math.max(0, Math.min(1, closeT + ((closeIn ? 1 : -1) * dt * 1000) / f.closeGlideMs));
      if (!closeIn && closeT === 0) closeOn = -1;
    }
    // The quote renders in once the camera has arrived, and fades as you leave.
    if (closeIn && closeT === 1) {
      if (quoteMs < 0) {
        quoteMs = 0;
        liveEl.textContent = STATUES[closeOn]!.quote;
      } else quoteMs += dt * 1000;
      quoteLeft = 1;
    } else if (quoteMs >= 0) {
      quoteLeft -= (dt * 1000) / f.quoteOutMs;
      if (quoteLeft <= 0) ((quoteMs = -1), (quoteLeft = 1));
    }
    const c = r.close;
    c.i = closeOn;
    c.e = closeT * closeT * (3 - 2 * closeT);
    c.quoteMs = quoteMs;
    c.quoteLeft = quoteLeft;
  };
  const chipXY = chipEls.map(() => ({ x: NaN, y: NaN, a: NaN }));

  const ratio = () => Math.min(TOWN_ASKED.draw.dpr, window.devicePixelRatio || 1);
  let grown = 0;
  /** Sizes the canvas to its box; true if it changed. (Setting a canvas's size clears it, even to the same size.) */
  const resize = () => {
    const rc = box.getBoundingClientRect();
    const W = Math.max(1, rc.width);
    const H = Math.max(1, rc.height);
    // (2 at most; `?dpr=1.5`, a pixel change for Eric to try, caps it lower: test-switches.ts `drawAsked`.)
    const DPR = ratio();
    if (W === r.W && H === r.H && DPR === r.DPR) return false;
    cv.width = Math.round(W * DPR);
    cv.height = Math.round(H * DPR);
    cv.style.width = `${W}px`;
    cv.style.height = `${H}px`;
    r.resize(W, H, DPR);
    eng?.resize(W, H, DPR);
    // (A window bigger than any before: your pictures made again for it once it holds still, the ones drawn now kept until then.)
    clearTimeout(grown);
    if (youLook) grown = window.setTimeout(() => alive && dress(), 300);
    // (The box's shape sets how far the camera reaches: a district within it is never let go, district-load.ts.)
    if (districts) districts.reach = testReach() ?? r.reachAll();
    // The buttons' box, in the world's pixels: the chips keep off it.
    const ctl = box.querySelector(".town-controls")?.getBoundingClientRect();
    if (ctl) Object.assign(r.keepClear, { x: ctl.left - rc.left, y: ctl.top - rc.top, w: ctl.width, h: ctl.height });
    return true;
  };
  // A resize runs after the frame's drawing (before its paint) and clears the canvas: draw again at once, so no frame
  // shows it blank.
  // (Only while there's a town to draw, as the frames: Dec 6, audit pass 3 item 44. Under the loading card or inside a building entered
  // straight, the iOS address bar or the town chat's keyboard resizing it drew a town not yet built: "the roof … isn't baked".)
  const ro = new ResizeObserver(() => {
    if (resize() && drawable()) draw(performance.now());
  });
  ro.observe(box);
  resize();

  // The first-time hint (hint.ts): over your pawn's head each frame while it shows; your first walk takes it away for good. (Null once
  // it's gone, or on a device that has walked here before: one check a frame.)
  let hintEl = box.querySelector<HTMLElement>(".town-hint");
  const hintAt = newXY();
  let hintX = NaN;
  let hintY = NaN;
  const hintTick = () => {
    if (!hintEl) return;
    // (A run only a frame's check made may still be one finger of a pinch, taken back: press.ts `unsure`.)
    if (town.you.walker.moving() && !press.unsure()) {
      hintEl.style.display = "none";
      hintEl = null;
      noteMoved();
      return;
    }
    if (!(eng ?? r).headOf(0, hintAt)) return;
    const x = Math.round(hintAt.x);
    const y = Math.round(hintAt.y - HINT.above);
    if (x === hintX && y === hintY) return;
    hintEl.style.transform = `translate(${(hintX = x)}px, ${(hintY = y)}px) translate(-50%, -100%)`;
    hintEl.dataset.show = "1";
  };

  const updateCamera = (dt: number, now: number) => {
    if (glide) {
      const k = 1 - Math.exp(-f.glideRate * dt);
      camX += wrapFX(glide.x - camX) * k;
      camY += wrapFY(glide.y - camY) * k;
      if (Math.hypot(wrapFX(glide.x - camX), wrapFY(glide.y - camY)) < 0.03) glide = null;
    } else if (follow) {
      // A critically damped spring toward your pawn (or, up close, the statue's square), solved exactly for the frame
      // (steady at any frame rate).
      const p = town.you.walker.pose(now, POSE);
      if (closeOn >= 0 && closeIn) ((p.x = STATUES[closeOn]!.c), (p.y = STATUES[closeOn]!.r));
      const w = f.followSpring;
      const e = Math.exp(-w * dt);
      const x = wrapFX(camX - p.x);
      const y = wrapFY(camY - p.y);
      const jx = vx + w * x;
      const jy = vy + w * y;
      camX = p.x + (x + jx * dt) * e;
      camY = p.y + (y + jy * dt) * e;
      vx = (vx - w * jx * dt) * e;
      vy = (vy - w * jy * dt) * e;
    }
    if (!follow || glide) vx = vy = 0;
    // (Kept near the world's middle so the numbers never grow, however far you walk round.)
    camX = START.c + wrapFX(camX - START.c);
    camY = START.r + wrapFY(camY - START.r);
    // The street town's one view (round 5; Eric: "There should be one view point no matter what, always"): north, but on a boss home's
    // strip, facing its front (strips.ts), eased either way; walking, the arrows and taps never turn it. A drag's look round goes on top
    // (LookAround), eased back as you set off.
    const h = town.you.walker.here();
    // The world engine (Eric, Dec 7: standing "right up against the building ... it's fine for it to just rotate around ... so you're
    // facing the buildings"; and "once the camera does its 180 spin, we want to just keep that as now what it's set to"): stopped on a
    // square right against a row that's behind the camera, the camera turns to face the row, and that is the base heading from then
    // on, as a look round locked in is. Stepping away doesn't turn it back; reaching a row behind it on the other side turns it again.
    // Never while a drag looks round or you walk, and never on a home's strip, which has its own heading.
    if (eng && !stripAt(h.c, h.r) && !town.you.walker.moving() && !look.dragging() && !look.turned(now)) {
      const behind = AHEAD[quarterOf(base + 180)]!;
      const ahead = AHEAD[quarterOf(base)]!;
      // (Not where a building stands right ahead as well, a lane one square wide: it would turn back and forth.)
      if (eng.buildingOn(h.c + behind[0], h.r + behind[1]) && !eng.buildingOn(h.c + ahead[0], h.r + ahead[1])) base = mod360(base + 180);
    }
    turn.aim(nearestTurn(baseHeading(h.c, h.r, base), turn.to), now);
    // (Any way of setting off locks a snapped quarter in, the base heading; with nothing snapped, your first step eases the view back.)
    if (town.you.walker.moving()) {
      const b = lockIn(turn, look, now);
      if (b !== null) base = b;
      else look.back(now);
    }
    heading = pinHeading ?? turn.at(now) + look.at(now);
  };

  const draw = (now: number, dt = 0) => {
    drawnAt = now;
    if (dark()) {
      // (Nothing can be drawn: the context is lost, or back with the town's pictures not on it again yet.)
    } else if (eng) eng.draw(now, camX, camY, zoomCur, dt, heading, r);
    else r.draw(now, camX, camY, zoomCur, dt, heading);
    // (What this draw asked the picture service for, someone's tag or outfit, the labels at a new pixel ratio: made and uploaded
    // between frames, never in one. `pumpSoon`, below.)
    // (Phase 4, job C: while a district isn't in full, its loader is in the slice too: district-load.ts.)
    if (r.svc.busy || eng?.busy || districts?.wants(glide?.x ?? camX, glide?.y ?? camY)) pumpSoon();
    placeChips();
    placeCard();
    if (hintEl) hintTick();
    const h = town.you.walker.here();
    const key = `${h.c},${h.r}`;
    if (key !== youKey) cv.dataset.you = youKey = key;
    const sit = seated(town.you) ? "1" : "0";
    if (cv.dataset.sit !== sit) cv.dataset.sit = sit;
    if (!ready) {
      cv.dataset.ready = String(+(ready = true));
      // (Your ride's moving sound fetched and decoded once the town shows, never in its loading: ride-sound.ts.)
      warmRideSound(r.youSoon?.id);
    }
  };

  const frame = (now: number) => {
    raf = 0;
    if (!alive || failed) return;
    // (The window on a screen of another pixel ratio: its box can be as it was, so nothing else says so.)
    if (r.DPR !== ratio()) resize();
    REC?.begin(now);
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    {
      // (The park's step out as you come fully into it, back as you leave: zoom-steps.ts.)
      const h = town.you.walker.here();
      sz.where(parkSide(h.c, h.r), now);
      zoomCur = sz.at(now);
      if (zoomTarget !== sz.step) onZoom((zoomTarget = sz.step));
    }
    town.you.name = playerName();
    if (!pinned && now - skyAt > f.skyCheckMs) {
      skyAt = now;
      const w = clock();
      if (!sameWeights(w, sky)) {
        r.setSky((sky = w));
        eng?.setSky(w);
      }
    }
    // (A press held still past the hold time: a run, street town only.)
    if (press.hold(performance.now())) startRun(performance.now());
    keysWalk();
    tick(town, now);
    if (now - seatsAt > f.ridersCheckMs) ((seatsAt = now), seats.settle());
    // (Your ride's moving sound: only "you moved, on this ride" here; ride-sound.ts does the rest off the frame.)
    if (town.you.walker.moving()) rideMoving(r.youRider?.id);
    // A bot's card: whether a table is free for you both, to grey its Play (checked only while one is open: no search).
    if (card?.kind === "person" && town.people[card.i]!.bot) {
      const full = !anyTableFree(town, town.people[card.i]!);
      if (full !== !!card.full) setCard({ ...card, full });
    }
    // You and the bot both sit at the table: the game opens (the town closes).
    if (town.meet && !opened && meetReady(town)) {
      const s = meetSeat(town);
      if (s) {
        opened = true;
        onPlay(s, r.spriteFace(town.meet.bot));
      }
    }
    // At the shop's door after its "Go in" (Dec 2): the town zooms in on its door and you go in to the board keeper's room (Dec 12).
    if (goingShop && !town.you.walker.moving() && SHOP_PLACE) {
      const open = goingShop;
      goingShop = null;
      const at = { x: r.W / 2, y: r.H / 2 };
      (eng ?? r).squareAt(SHOP_PLACE.door.c, SHOP_PLACE.door.r, at);
      open(at.x, at.y);
    }
    // At a shop's door after its "Go in": the town zooms in on the door and you go in (TownScreen's goIn).
    if (goingIn >= 0 && !town.you.walker.moving()) {
      const h = HOMES[goingIn]!;
      goingIn = -1;
      const at = { x: r.W / 2, y: r.H / 2 };
      (eng ?? r).squareAt(h.entry.c, h.entry.r, at);
      onGoIn(h.id, at.x, at.y, challenging >= 0, goingClerk);
      goingClerk = false;
    }
    stepClose(dt);
    updateCamera(dt, now);
    REC?.mark(P.logic);
    draw(now, dt);
    REC?.mark(P.chips);
    // (The minimap's dots: you and the way the camera faces; a transform only when they move. minimap.ts.)
    {
      const y = town.you.walker.pose(now, POSE);
      mapFrame(y.x, y.y, heading);
    }
    const rc = REC;
    if (rc) {
      rc.mark(P.minimap);
      rc.end(town.you.walker.moving(), heading, zoomCur);
    }
    FPS?.tick(now);
    raf = requestAnimationFrame(frame);
  };
  /**
   * The picture service's slice between frames (Nov 28, the town's structure, phase 2; picture-service.ts): after each draw that
   * leaves it work (`draw`), in a task of its own once the frame is on its way to the screen, up to `picSliceMs` of making and uploading what
   * the frames asked for. Every frame, whatever the device has to spare: waiting for the browser to be idle, a busy phone (which
   * never is) took a ride half a minute to put on. With no frame coming (the town held, behind a room, the tab hidden) the slices
   * go on by a timer while there's more. Not under the loading card, whose own loop does it.
   */
  let pumping = false;
  const pumpSoon = () => {
    if (pumping || !alive) return;
    pumping = true;
    setTimeout(() => {
      pumping = false;
      if (!alive || failed || loading || dark()) return;
      // (The world engine's own, Dec 8: the labels and pictures its frames asked for, made and put on the GPU here, not in a frame.)
      if (eng) {
        const t0 = performance.now();
        const { n, more } = eng.between(f.picSliceMs);
        REC?.made(n, performance.now() - t0);
        if (more && !raf) setTimeout(pumpSoon, 50);
      }
      // (Phase 4, job C: a district's full page coming in, district-load.ts: its next strips of rows go up in the same `kept` as the
      // service's pictures, after them, in what's left of the slice and one strip at least: one a slice, not one a call. `tick` then
      // sees it there and looks for the next district to bring in, nearest first to where the camera is going.)
      let more = r.svc.pump(f.picSliceMs, true, !!districts?.uploading);
      if (districts) {
        const ax = glide?.x ?? camX;
        const ay = glide?.y ?? camY;
        districts.tick(camX, camY, ax, ay);
        more ||= districts.wants(ax, ay);
      }
      if (more && !raf) setTimeout(pumpSoon, 50);
    }, 0);
  };
  // A picture whose maker threw (picture-service.ts `fail`; a phone out of canvas memory gives no 2D context): said once
  // (problems.ts), left out, and the rest are made as ever. Under the loading card (the first load's, a lost context's) one the
  // first frame needs fails the load instead, the Retry card (thrown on, out of the pump, to `loadTown`'s catch): never a half
  // town. Those are the town's own, which the service holds for good: a sign, a home's name, a pawn, the sky, a table's pieces.
  // Not someone's tag, outfit, ride or line (who's here must never keep you out), nor a statue's close-up (held too, but nothing
  // shows it until you walk up to one, and then the world's figure stands in).
  r.svc.onFail = (key, error, hold) => {
    reportTownPicture(key, error);
    if (hold && (loading || refilling) && !key.startsWith("close|")) throw error;
  };
  /** The frames start again. `gap`: after a pause (a hidden tab, a test's hold): the recorder and the pill start afresh. Back from a
   * room (`resume`) they don't: the room's frames led up to this one, and its time is seen. */
  /** The town can be drawn: built, on the GPU, and showing (not inside a building). Held, squeezed or a hidden tab stop only the frames. */
  const drawable = () => alive && !failed && !loading && !refilling && !away;
  const run = (gap = true) => {
    if (raf || !drawable() || document.hidden || held || squeezed) return;
    if (gap) {
      rec?.pause();
      FPS?.restart();
    }
    last = performance.now();
    raf = requestAnimationFrame(frame);
  };
  const halt = () => {
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
  };
  const onVisibility = () => {
    loss.changed();
    if (document.hidden) halt();
    else run();
  };
  document.addEventListener("visibilitychange", onVisibility);

  // ---- The chips: drawn only when they move. Each place's face is drawn once, on a canvas of its own, the first time it has a chip
  // (Nov 28; `chipFaceFor`), and its chip (ring, shadow and face) once from that (`chipArtFor`). And a place keeps the chip it had, so
  // chips change places only as places come and go, not each time the nearest places change order or one has no room for a frame. (Until
  // Nov 28 each chip was the n-th nearest's, its one canvas cleared and drawn again at every change: 151 times on an 11 s walk across the
  // town; now 18 at most, ever.)
  // (Dec 6, the town's stutter, round 3; Eric: "I don't care where that thing goes": the chips are drawn on one canvas over the world,
  // the box's size, made once and never moved, again only in a frame where a chip moves, turns, comes or goes. Until then each chip was
  // elements moved by a transform, and every frame one moved made Chromium rework the page's composited layers, its Layerize.)
  const chipFaceOf = new Map<Place, HTMLCanvasElement>();
  const chipFaceFor = (place: Place): HTMLCanvasElement => {
    let c = chipFaceOf.get(place);
    if (!c) {
      c = document.createElement("canvas");
      c.width = c.height = CHIP_FACE_PX;
      const { img, box } = r.chipFace(place);
      drawFace(c, img, box);
      chipFaceOf.set(place, c);
      chipFaces++;
    }
    return c;
  };
  /** The overlay's canvas the chips are drawn on (`.town-chips`), and its device pixels a css px (0: not sized yet). */
  const chipCv = box.querySelector<HTMLCanvasElement>(".town-chips")!;
  let chipK = 0;
  /** Where each chip was last drawn (its middle, device pixels; NaN: not drawn): `drawChips` clears only there. */
  const chipWas = new Float64Array(chipEls.length * 2).fill(NaN);
  /** Each place's chip as drawn at `chipK`: its ring in its color with the shadow under it, white under the face, the face. */
  const chipArtOf = new Map<Place, HTMLCanvasElement>();
  const chipArtFor = (place: Place): HTMLCanvasElement => {
    let a = chipArtOf.get(place);
    if (!a) {
      const k = chipK;
      const L = CHIP_LOOK;
      a = document.createElement("canvas");
      a.width = a.height = 2 * Math.ceil(L.pad * k);
      const g = a.getContext("2d")!;
      const m = a.width / 2;
      g.setTransform(k, 0, 0, k, m, m);
      // (A canvas's shadow is in device pixels, the transform left out.)
      g.shadowColor = "rgba(0,0,0,0.3)";
      g.shadowBlur = L.blur * k;
      g.shadowOffsetY = L.shadowY * k;
      g.fillStyle = place.color;
      g.beginPath();
      g.arc(0, 0, L.r, 0, Math.PI * 2);
      g.fill();
      g.shadowColor = "transparent";
      const f = L.r - L.ring;
      g.fillStyle = "#fff";
      g.beginPath();
      g.arc(0, 0, f, 0, Math.PI * 2);
      g.fill();
      g.clip();
      g.imageSmoothingEnabled = false;
      g.drawImage(chipFaceFor(place), -f, -f, 2 * f, 2 * f);
      chipArtOf.set(place, a);
    }
    return a;
  };
  /** The chips shown, drawn where they were last placed: each one's arrow on its ring, pointing at its place, and its face over it. */
  function drawChips() {
    const g = chipCv.getContext("2d");
    if (!g) return;
    const k = chipK;
    const L = CHIP_LOOK;
    g.setTransform(1, 0, 0, 1, 0, 0);
    // (Only where the chips were drawn is cleared: the whole canvas is millions of pixels on a phone. After a resize, all of it.)
    const R = Math.ceil(Math.max(L.pad, L.tip + 2) * k);
    for (let e = 0; e < chipEls.length; e++) {
      const wx = chipWas[2 * e]!;
      if (Number.isNaN(wx)) continue;
      g.clearRect(wx - R, chipWas[2 * e + 1]! - R, 2 * R, 2 * R);
      chipWas[2 * e] = NaN;
    }
    for (let e = 0; e < chipEls.length; e++) {
      const place = chipPlace[e];
      if (!place) continue;
      const xy = chipXY[e]!;
      // (At a tenth of a pixel and a tenth of a degree, as the elements' transforms were written.)
      const x = (Math.round(xy.x * 10) / 10) * k;
      const y = (Math.round(xy.y * 10) / 10) * k;
      chipWas[2 * e] = x;
      chipWas[2 * e + 1] = y;
      const t = ((Math.round(xy.a * 10) / 10) * Math.PI) / 180;
      const cs = Math.cos(t) * k;
      const sn = Math.sin(t) * k;
      g.setTransform(cs, sn, -sn, cs, x, y);
      g.fillStyle = place.color;
      g.beginPath();
      g.moveTo(0, -L.tip);
      g.lineTo(L.half, -L.base);
      g.lineTo(-L.half, -L.base);
      g.closePath();
      g.fill();
      g.setTransform(1, 0, 0, 1, 0, 0);
      const art = chipArtFor(place);
      g.drawImage(art, Math.round(x - art.width / 2), Math.round(y - art.height / 2));
    }
  }
  /** The chip shown under (x, y) in the box, the one drawn last first, or -1 (none; inside a building the chips are put away). */
  function chipAt(x: number, y: number): number {
    if (box.classList.contains("town-inside")) return -1;
    for (let e = chipEls.length - 1; e >= 0; e--) {
      if (!chipPlace[e]) continue;
      const xy = chipXY[e]!;
      if ((x - xy.x) ** 2 + (y - xy.y) ** 2 <= CHIP_LOOK.r ** 2) return e;
    }
    return -1;
  }
  function placeChips() {
    const n = chipEls.length;
    // Which of the renderer's chips each of ours shows this frame: first each place to the chip that holds its face, then the rest to
    // the chips left, in order.
    for (let e = 0; e < n; e++) chipFrom[e] = -1;
    for (let i = 0; i < r.chips.length; i++) {
      const pl = r.chips[i]!.place;
      const e = pl ? chipDrawn.indexOf(pl) : -1;
      if (e >= 0) chipFrom[e] = i;
    }
    for (let i = 0, e = 0; i < r.chips.length; i++) {
      const pl = r.chips[i]!.place;
      if (!pl || chipDrawn.includes(pl)) continue;
      while (e < n && chipFrom[e]! >= 0) e++;
      if (e < n) chipFrom[e] = i;
    }
    // (The canvas sized to the box at the device's pixel ratio: written only when either changes.)
    let dirty = false;
    const k = Math.min(3, window.devicePixelRatio || 1);
    const cw = Math.round(r.W * k);
    const chh = Math.round(r.H * k);
    if (k !== chipK || chipCv.width !== cw || chipCv.height !== chh) {
      if (k !== chipK) chipArtOf.clear();
      chipK = k;
      // (Setting a canvas's size clears it.)
      chipCv.width = cw;
      chipCv.height = chh;
      chipWas.fill(NaN);
      dirty = true;
    }
    for (let e = 0; e < n; e++) {
      const el = chipEls[e];
      if (!el) continue;
      const c = chipFrom[e]! >= 0 ? r.chips[chipFrom[e]!]! : null;
      const place = c?.place ?? null;
      if (place !== chipPlace[e]) {
        chipPlace[e] = place;
        dirty = true;
        // (Its button for the keyboard and screen readers: shown with the chip, "Go to …".)
        el.hidden = !place;
        if (!place) el.removeAttribute("aria-label");
        else {
          el.setAttribute("aria-label", t("town.goTo", { place: placeName(place.id) }));
          chipDrawn[e] = place;
          chipXY[e]!.x = chipXY[e]!.a = NaN; // (placed below: NaN is never "close enough")
        }
      }
      if (!c || !place) continue;
      const xy = chipXY[e]!;
      if (!(Math.abs(xy.x - c.x) <= 0.3 && Math.abs(xy.y - c.y) <= 0.3)) {
        xy.x = c.x;
        xy.y = c.y;
        dirty = true;
      }
      if (!(Math.abs(xy.a - c.angle) <= 0.5)) {
        xy.a = c.angle;
        dirty = true;
      }
    }
    if (dirty) drawChips();
  }
  /** A chip tapped (or its button pressed): the camera glides to its place. */
  function goChip(i: number) {
    const h = chipPlace[i];
    if (!h) return;
    if (card) setCard(null);
    leaveClose();
    follow = false;
    // To a few squares in front of its picture's foot (a home's: half a square in front of its plot's middle).
    const y = h.cy - h.foot + 0.5 - f.glideAhead;
    glide = { x: camX + wrapFX(h.cx - camX), y: camY + wrapFY(y - camY) };
  }
  /** A press on a chip (its pointer and the chip), let go of on the same chip: as a tap on its button was. */
  let chipPress: { id: number; e: number } | null = null;
  /** Whether the pointer shows a hand (over a chip, a mouse): written only when it changes. */
  let chipHand = false;

  // ---- The card: open, its confirm, closed; placed over what it's about every frame.
  /**
   * A bot's picture for its card, made once as the card opens (never in the frame loop): a sidekick's face (`spriteFace`, its idle's
   * first frame), a pawn's own look as it stands in the square (its crate items on, the dressed art `botArt`; the plain pawn until that's
   * made), cut to what's drawn.
   */
  const faceOf = (p: Person): string | null => (isSprite(p.look) ? r.spriteFace(p) : pawnFace(r.botArt.get(p.id)?.img ?? pawnImage(p.look.side, p.look.tint)));
  /** The person a card holds still: a person's own, or the bot waiting at a table's. */
  const heldBy = (c: Card | null): Person | null => (c?.kind === "person" ? town.people[c.i]! : c?.kind === "table" && c.bot !== undefined ? town.people[c.bot]! : null);
  function setCard(c: Card | null) {
    // A boss's card opening: it says something (Eric, Oct 27), once a tap (its confirm opening is the same card).
    if (c?.kind === "boss" && !(card?.kind === "boss" && card.i === c.i) && hasTownBoss(HOMES[c.i]!)) {
      const id = HOMES[c.i]!.id;
      const n = taps.get(id) ?? 0;
      taps.set(id, n + 1);
      const sound = townSound(id, n);
      if (sound) play(sound);
    }
    // A boss's or a home's card opening (not its confirm): its line this time, the next in turn (only Hollow's has lines).
    if (c && (c.kind === "boss" || c.kind === "home") && !(card && card.kind === c.kind && card.i === c.i)) {
      const id = HOMES[c.i]!.id;
      const n = opens.get(id) ?? 0;
      const line = townLine(id, n);
      if (line) ((c = { ...c, line }), opens.set(id, n + 1));
    } else if (c && card && c.kind === card.kind && c.i === card.i && card.line && c.line === undefined) c = { ...c, line: card.line };
    // A person's card opening: a sidekick waves, once (Oct 28), and its picture is made, once (kept while the card stays: `full` changing
    // sets the card again).
    if (c?.kind === "person" && !(card?.kind === "person" && card.i === c.i)) {
      const who = town.people[c.i]!;
      who.waved = performance.now();
      if (who.bot) c = { ...c, face: faceOf(who) };
    } else if (c?.kind === "person" && card?.kind === "person" && card.face !== undefined) c = { ...c, face: card.face };
    if (card?.kind === "boss") town.bosses[card.i]!.held = false;
    const was = heldBy(card);
    if (was && town.hold === was && town.meet?.bot !== was) holdBot(town, null);
    const holds = heldBy(c);
    if (holds) holdBot(town, holds);
    // A table's card closing: you stand up (you stay on the stool's square).
    if (card?.kind === "table" && c?.kind !== "table") town.you.sit = false;
    const prev = card;
    card = c;
    // (A boss stays where it is while its card is open, so you can walk up to it.)
    if (c?.kind === "boss") town.bosses[c.i]!.held = true;
    // (The same card set again (its Play greyed as the tables fill, its line) keeps the place it was last written at: placeCard writes
    // only after a move of 0.05 px, so a camera's last ease can leave the card a hair from where it would be written now, and forgetting
    // the place moved it 0.1 px as its Play greyed (Dec 4, town.spec.ts "tables full"). Its size is measured again either way.)
    const same = !!c && !!prev && c.kind === prev.kind && c.i === prev.i;
    cardW = cardH = NaN;
    if (!same) cardX = cardY = cardA = NaN;
    onCard(c);
  }
  const A = newXY();
  function placeCard() {
    if (!card) return;
    if (Number.isNaN(cardW)) {
      if (cardEl.style.display === "none") return; // (drawn next time round)
      cardW = cardEl.offsetWidth;
      cardH = cardEl.offsetHeight;
    }
    if (!(eng ?? r).anchor(card.kind === "boss" ? "boss" : card.kind === "table" ? "table" : card.kind === "person" ? "person" : card.kind === "shop" ? "shop" : card.kind === "dungeon" ? "dungeon" : "home", card.i, A)) {
      cardEl.style.visibility = "hidden";
      return;
    }
    cardEl.style.visibility = "";
    const left = Math.max(8, Math.min(r.W - cardW - 8, A.x - cardW / 2));
    // (A boss's card gives up its 8 px at the view's top before its tail comes down on his head: Bramble's hat, a 900 x 700 window.)
    const top = Math.max(card.kind === "boss" ? 0 : 8, Math.min(r.H - cardH - 8, A.y - cardH - 14));
    // (Written only when it has moved: a card over someone standing still writes nothing, and a change to `--ax`, which every
    // part of the card inherits, would make the browser work out the card's styles again every frame.)
    if (!(Math.abs(left - cardX) < 0.05 && Math.abs(top - cardY) < 0.05)) {
      cardEl.style.transform = `translate3d(${left.toFixed(1)}px, ${top.toFixed(1)}px, 0)`;
      cardX = left;
      cardY = top;
    }
    // (The tail keeps 20 px from the card's ends: its point is 14 px wide at the base, the corners round at 14.)
    const ax = Math.max(20, Math.min(cardW - 20, A.x - left));
    if (!(Math.abs(ax - cardA) < 0.05)) {
      cardEl.style.setProperty("--ax", `${ax.toFixed(1)}px`);
      cardA = ax;
    }
  }
  const onKey = (e: KeyboardEvent) => {
    if (e.key !== "Escape") return;
    if (card) setCard(null);
    else leaveClose();
  };
  addEventListener("keydown", onKey);

  // ---- Input: a finger presses the square you'd walk to (press.ts); one that moves is a drag (look around); in the street town, one
  // held still past `streetHoldMs` is a run (run.ts), steered by the finger, which never turns the camera.
  const press = new Press(f.dragPx, f.streetHoldMs);
  // (A pinch's two fingers: the first is the press's own, at `fingerAt`; the second's id and place are kept here.)
  const pinch = new Pinch();
  let pinchA = -1;
  let pinchB = -1;
  let pinchBx = 0;
  let pinchBy = 0;
  /** The finger's run (the street town): the arrows' direction it holds. */
  const finger = new FingerRun();
  /** Where the press's finger is now (client px). */
  const fingerAt = newXY();
  const steerPose = newPose();
  const steerQ = { dx: 0, dz: 0 };
  const steerAt = newPt();
  const steerRest = newPt();
  /**
   * The finger steers the run: the way from your pawn's middle on screen to the finger, snapped to up, down, left or right of the normal
   * view (the arrows'), held as an arrow is. Within `streetRunDeadPx` of your pawn, the way it had. Your pawn as it stands still: where
   * the last frame drew it, less its lead on the camera (running, the camera's follow lets it get up to about a square ahead on screen;
   * steering from there would feed the run's own lead back into its way, and a finger near it would flip it back and forth).
   */
  const steer = () => {
    const rc = box.getBoundingClientRect();
    const b = (eng ?? r).drawnBox(0);
    let x = b ? (b.x0 + b.x1) / 2 : r.W / 2;
    let y = b ? (b.y0 + b.fy) / 2 : r.H * 0.6;
    // (Your pose as the last frame drew it, with that frame's camera: on a slow frame the walk has gone on since.)
    const pose = town.you.walker.pose(drawnAt, steerPose);
    rel(r.view, camX, camY, pose.x, pose.y, steerQ);
    if (proj(r.view, steerQ.dx, steerQ.dz, 0, steerAt) && proj(r.view, 0, 0, 0, steerRest)) {
      x -= steerAt.x - steerRest.x;
      y -= steerAt.y - steerRest.y;
    }
    finger.steer(fingerAt.x - rc.left - x, fingerAt.y - rc.top - y, f.streetRunDeadPx);
  };
  /**
   * A press held still became a run (Eric, Nov 5: "if you hold it in the direction … right away … it starts running"): the pressed square
   * lets go, a snapped look round is locked in (the new base heading: the camera stays), and you run the way the finger is.
   */
  const startRun = (now: number) => {
    if (closing) return;
    if (card) setCard(null);
    releaseSquare(now, false);
    leaveClose();
    const b = lockIn(turn, look, now);
    if (b !== null) base = b;
    steer();
  };
  /** The drag's start: the pointer, the camera, and pixels per square across and along. */
  let drag: { id: number; x: number; y: number; cx: number; cy: number; kx: number; ky: number } | null = null;
  /** This press only closes the open card (a tap anywhere else closes it, as in the prototype). */
  let closing = false;
  /** What the press's finger went down on (a tap a busy frame took for a run walks to it: press.ts). */
  let downHit: Hit | null = null;
  /** Your square when the press's finger went down (a pinch takes back a run a busy frame started: press.ts `pinched`). */
  const downSq = { c: 0, r: 0 };
  const local = (e: PointerEvent) => {
    const rc = box.getBoundingClientRect();
    return { x: e.clientX - rc.left, y: e.clientY - rc.top };
  };
  /** A table's card as it opens: a ranked game there (Spectate), two others playing (Spectate greyed), a bot waiting, or free. */
  const tableCard = (table: Table): Card => {
    const m = matchAt(town, table);
    if (m) return { kind: "table", i: table.i, confirm: false, watch: true, match: m.code, vs: m.vs };
    const wb = waitingBot(town, table);
    return { kind: "table", i: table.i, confirm: false, watch: tableStates(town.people)[table.i]!.kind === "playing", ...(wb ? { bot: town.people.indexOf(wb) } : {}) };
  };
  /** What a tap on `hit` means: its key (the same thing at down and up), where you'd walk, and the card it opens. */
  const plan = (hit: Hit | null): { key: string; dest: Sq | null; card: Card | null; statue: number } | null => {
    if (!hit) return null;
    let target: Target;
    let key: string;
    let c: Card | null = null;
    let statue = -1;
    if (hit.kind === "statue") {
      // A statue: to its square (the close-up when you stop there). No card: its quote is on its pedestal.
      key = `statue:${hit.statue.id}`;
      target = { kind: "statue", statue: hit.statue };
      statue = STATUES.indexOf(hit.statue);
    } else if (hit.kind === "coliseum" || (hit.kind === "square" && onColiseum(hit.c, hit.r))) {
      // The Colosseum (its picture or its ground): to the apron at its gate, and its card.
      key = "coliseum";
      target = { kind: "coliseum" };
      c = { kind: "coliseum", i: HOMES.length, confirm: false };
    } else if (hit.kind === "shop" || (hit.kind === "square" && onShop(hit.c, hit.r))) {
      // The shop (Dec 2; its front, or the ground before it): to its door, and its card. (Either means the town has one: SHOP_PLACE.)
      const door = SHOP_PLACE!.door;
      key = "shop";
      target = { kind: "square", c: door.c, r: door.r };
      c = { kind: "shop", i: 0, confirm: false };
    } else if (hit.kind === "dungeon" || (gate && hit.kind === "square" && onDungeonGate(hit.c, hit.r))) {
      // The Holiday Dungeon's gate while it's open (Dec 18; its picture, or its wall's squares): to the square before it, and its card.
      key = "dungeon";
      target = { kind: "square", ...DUNGEON_PLACE!.door };
      c = { kind: "dungeon", i: 0, confirm: false };
    } else if (hit.kind === "table" || (hit.kind === "square" && (tableAt(hit.c, hit.r) || stoolAt(hit.c, hit.r))) || (hit.kind === "person" && hit.person.match && seated(hit.person))) {
      // A chess table (or one of its stools, or a player in a ranked game there): to its nearest free stool, to sit; and its card.
      const table = hit.kind === "table" ? hit.table : hit.kind === "person" ? seated(hit.person)! : (tableAt(hit.c, hit.r) ?? stoolAt(hit.c, hit.r))!;
      key = `table:${table.i}`;
      target = { kind: "table", table };
      c = tableCard(table);
    } else if (hit.kind === "square") {
      // (Nov 12, Eric: "more grace": its plot, or the row right in front of a home (its door's), is that home, by its door: homeNear.)
      const home = homeNear(hit.c, hit.r);
      key = home ? `home:${home.id}` : `sq:${hit.c},${hit.r}`;
      target = home ? { kind: "home", home } : { kind: "square", c: hit.c, r: hit.r };
      if (home) c = { kind: "home", i: HOMES.indexOf(home), confirm: false };
    } else if (hit.kind === "house") {
      key = `home:${hit.home.id}`;
      target = { kind: "home", home: hit.home };
      c = { kind: "home", i: HOMES.indexOf(hit.home), confirm: false };
    } else if (hit.kind === "boss") {
      key = `boss:${hit.boss.home.id}`;
      target = { kind: "beside", at: hit.boss.walker.here() };
      c = { kind: "boss", i: town.bosses.indexOf(hit.boss), confirm: false };
    } else {
      if (hit.person.you) return null;
      key = `p:${hit.person.id}`;
      target = { kind: "beside", at: hit.person.walker.here() };
      // A bot: its card (its picture, name, rating and Play), and it stops while it's open.
      // (A real player's too, once they walk in the town: Oct 28, only the test player has an account id.)
      if (hit.person.bot || hit.person.uid) c = { kind: "person", i: town.people.indexOf(hit.person), confirm: false, full: !!hit.person.bot && !anyTableFree(town, hit.person) };
    }
    return { key, dest: destFor(town, town.you.walker, target), card: c, statue };
  };
  /**
   * What a tap at (x, y) in the box lands on. Your own pawn takes no tap (a tap on it does nothing), but standing at a home's foot it
   * hides the door (Eric, Nov 12): a tap on you over a home (its picture, plot or foot row: `homeNear`) is that home's.
   */
  const pickTap = (x: number, y: number): Hit | null => {
    const hit = (eng ?? r).pick(x, y);
    if (hit?.kind !== "person" || !hit.person.you) return hit;
    const under = (eng ?? r).pick(x, y, true);
    return under?.kind === "house" || under?.kind === "shop" || under?.kind === "dungeon" || (under?.kind === "square" && (homeNear(under.c, under.r) || onShop(under.c, under.r))) ? under : hit;
  };
  /** Any walk of yours, a tap or the arrow keys: it stands you up, calls off a game you were walking to with a bot and a way into a shop. */
  const walkOff = () => {
    cancelMeet(town);
    goingIn = -1;
    goingShop = null;
    if (challenging >= 0) {
      endChallenge();
      onChallengeOff();
    }
    town.you.sit = false;
  };
  // The arrow keys set off: as a tap walk does, the card closes, the camera follows you and the walk stands you up. Held, the walker
  // runs on (keys.start: each frame while it stands still; the walk itself asks for each next square).
  let keysOn = false;
  /** The place the held arrows last ran you into (its card asked once a hold): "" none. */
  let keysAsked = "";
  /**
   * (Eric, Nov 5: "if I use the arrow keys and you run up to a building, it should also ask you if you want to enter".) Standing
   * still with one arrow held against a home's plot (or the Colosseum's ground): its card opens, once a hold, as a tap on it would.
   */
  const keysAsk = () => {
    if (town.you.walker.moving()) return;
    const dc = (isHeld("right") ? 1 : 0) - (isHeld("left") ? 1 : 0);
    const dr = (isHeld("up") ? 1 : 0) - (isHeld("down") ? 1 : 0);
    if ((dc === 0) === (dr === 0)) return;
    const h = town.you.walker.here();
    // (Through the street town's normal heading, never a look round's: up is the normal view's up.)
    screenStep(dc, dr, quarterOf(turn.to), turned);
    const c = colI(h.c + turned.dc);
    const rr = rowI(h.r + turned.dr);
    if (c < 0 || rr < 0) return;
    const home = plotAt[rr * TOWN_W + c];
    const next: Card | null = home
      ? { kind: "home", i: HOMES.indexOf(home), confirm: false }
      : onColiseum(c, rr)
        ? { kind: "coliseum", i: HOMES.length, confirm: false }
        : SHOP_PLACE && rr !== SHOP_PLACE.door.r && onShop(c, rr)
          ? { kind: "shop", i: 0, confirm: false }
          : gate && onDungeonGate(c, rr)
            ? { kind: "dungeon", i: 0, confirm: false }
            : null;
    const key = next ? `${next.kind}:${next.i}` : "";
    if (next && key !== keysAsked && !card) setCard(next);
    keysAsked = key;
  };
  const keysWalk = () => {
    if (!anyHeld()) {
      keysOn = false;
      keysAsked = "";
      return;
    }
    if (!keysOn) {
      keysOn = true;
      leaveClose();
      walkOff();
      if (card) setCard(null);
      follow = true;
      glide = null;
      if (town.you.walker.moving()) town.you.walker.go([]);
    }
    keys.start();
    keysAsk();
  };
  /**
   * When the pointer's event happened (its timeStamp, on performance.now()'s clock), not when it's handled: a slow frame holds a move back,
   * and the hold time must not turn a drag that started at once into a run (or a quick tap into one).
   */
  const evAt = (e: PointerEvent) => {
    const t = performance.now();
    return e.timeStamp > 0 && e.timeStamp <= t ? e.timeStamp : t;
  };
  const onDown = (e: PointerEvent) => {
    // (The street town: a mouse's left button only, for a tap, a look round and a run alike.)
    if (e.pointerType === "mouse" && e.button !== 0) return;
    // A second finger while the first is down: a pinch (pinch.ts). The first finger's tap, look round or run is dropped, and neither
    // finger walks you when it lifts. (A third finger is ignored.)
    if (pinch.on) return;
    if (drag && e.pointerId !== drag.id) {
      // (Both fingers came together, but a busy page ran a frame between their downs and it made the first a run: you stand where it found
      // you, Dec 5.)
      if (press.pinched(evAt(e))) town.you.walker.standOn(downSq);
      pinchA = drag.id;
      pinchB = e.pointerId;
      pinchBx = e.clientX;
      pinchBy = e.clientY;
      onCancel();
      pinch.start(Math.hypot(pinchBx - fingerAt.x, pinchBy - fingerAt.y));
      return;
    }
    // (A press on a chip is the chip's, as a press on its button was: no look round, no walk. Dec 6, round 3.)
    const at = local(e);
    const ce = drag ? -1 : chipAt(at.x, at.y);
    if (ce >= 0) {
      chipPress = { id: e.pointerId, e: ce };
      cv.setPointerCapture?.(e.pointerId);
      return;
    }
    // (A new press ends a run a finger left going.)
    finger.stop();
    cv.setPointerCapture?.(e.pointerId);
    fingerAt.x = e.clientX;
    fingerAt.y = e.clientY;
    downSq.c = town.you.walker.hereC();
    downSq.r = town.you.walker.hereR();
    // Pixels per square at the focus point, across and along (for the drag).
    const v = r.view;
    drag = { id: e.pointerId, x: e.clientX, y: e.clientY, cx: camX, cy: camY, kx: v.kf, ky: Math.max(8, rowSpan(r)) };
    // (A card whose place is out of view shows nothing, placeCard: a tap means what it lands on, not "close it".)
    closing = !!card && cardEl.style.visibility !== "hidden";
    const now = evAt(e);
    if (closing) return press.down(e.clientX, e.clientY, "", now);
    downHit = pickTap(at.x, at.y);
    const p = plan(downHit);
    if (p?.dest) pressSquare(p.dest.c, p.dest.r);
    press.down(e.clientX, e.clientY, p?.dest || p?.card ? p.key : "", now);
  };
  const onMove = (e: PointerEvent) => {
    if (pinch.on) {
      if (e.pointerId === pinchA) {
        fingerAt.x = e.clientX;
        fingerAt.y = e.clientY;
      } else if (e.pointerId === pinchB) {
        pinchBx = e.clientX;
        pinchBy = e.clientY;
      } else return;
      const step = pinch.move(Math.hypot(pinchBx - fingerAt.x, pinchBy - fingerAt.y));
      if (step) setZoom(step < 0);
      return;
    }
    // (A mouse over a chip shows a hand, as over its button.)
    if (!drag && !chipPress && e.pointerType === "mouse") {
      const at = local(e);
      const hand = chipAt(at.x, at.y) >= 0;
      if (hand !== chipHand) cv.style.cursor = (chipHand = hand) ? "pointer" : "";
    }
    if (!drag || e.pointerId !== drag.id) return;
    fingerAt.x = e.clientX;
    fingerAt.y = e.clientY;
    const was = press.gesture();
    if (!press.move(e.clientX, e.clientY, evAt(e))) {
      const now = performance.now();
      // A run (held still past the hold time; a move that comes in late starts it too): the finger steers, the camera never turns.
      if (press.running()) {
        if (was !== "run") startRun(now);
        else if (!closing) steer();
      }
      return;
    }
    if (was === "press") {
      // Past the threshold: the square lets go (no pulse, no walk) and you look around.
      releaseSquare(performance.now(), false);
      leaveClose();
      // (The street town, round 5: a drag turns the camera about your pawn, which stays put and keeps facing its way.)
      look.grab(performance.now());
      glide = null;
    }
    look.drag(e.clientX - drag.x, r.W);
  };
  const onUp = (e: PointerEvent) => {
    if (pinch.on && (e.pointerId === pinchA || e.pointerId === pinchB)) pinch.end();
    if (chipPress && e.pointerId === chipPress.id) {
      const i = chipPress.e;
      chipPress = null;
      const at = local(e);
      if (chipAt(at.x, at.y) === i) goChip(i);
      return;
    }
    if (!drag || e.pointerId !== drag.id) return;
    drag = null;
    const now = performance.now();
    // (Letting go of a look round: in the street town, within `streetSnapDeg` of a quarter it eases there and is snapped, LookAround.)
    look.release(now, turn.to);
    // (Letting go of a run: you stop at the next square.)
    finger.stop();
    // (The release's own time: a frame that ran while a quick tap's release waited in the queue made it a run, and this says it was a tap.)
    const at = evAt(e);
    if (closing) {
      if (press.up("", at) !== "drag") setCard(null);
      return;
    }
    const xy = local(e);
    let p = plan(pickTap(xy.x, xy.y));
    const was = press.gesture();
    const res = press.up(p ? p.key : "", at);
    // (A tap a busy frame took for a run, press.ts: its finger never moved, the run's camera did. It taps what it pressed.)
    if (was === "run" && res === "walk") p = plan(downHit);
    if (res !== "walk" || !p) {
      if (res === "cancel") releaseSquare(now, false);
      return;
    }
    // (A tap a busy frame took for a run: the run let its square go; it presses again, to pulse as you set off.)
    if (was === "run" && p.dest) pressSquare(p.dest.c, p.dest.r);
    // Released on the same thing: the border pulses once and you set off (no sound, no vibration: Eric).
    releaseSquare(now, true);
    // (A tap's walk after a look round snapped to a quarter locks it in: the new base heading, the camera staying where it is.)
    if (p.dest) {
      const b = lockIn(turn, look, now);
      if (b !== null) base = b;
    }
    // A tap on anything but the statue you're looking at walks you away from it: the camera glides back out.
    if (p.statue < 0 || p.statue !== closeOn) leaveClose();
    // You sit when a tap on a table sent you to its stool; any other walk stands you up (walkOff).
    walkOff();
    town.you.sit = p.card?.kind === "table";
    if (p.dest && walkWalker(town.you.walker, p.dest)) {
      follow = true;
      glide = null;
      if (p.statue >= 0) {
        if (town.you.walker.moving()) pending = p.statue;
        else enterClose(p.statue); // (already standing there)
      }
    }
    if (p.card || card) setCard(p.card);
  };
  const onCancel = () => {
    chipPress = null;
    pinch.end();
    drag = null;
    look.release(performance.now(), turn.to);
    finger.stop();
    press.cancel();
    releaseSquare(performance.now(), false);
  };
  const onWheel = (e: WheelEvent) => {
    e.preventDefault();
    setZoom(e.deltaY > 0);
  };
  function attach() {
    cv.addEventListener("pointerdown", onDown);
    cv.addEventListener("pointermove", onMove);
    cv.addEventListener("pointerup", onUp);
    cv.addEventListener("pointercancel", onCancel);
    cv.addEventListener("wheel", onWheel, { passive: false });
  }
  function detach() {
    cv.removeEventListener("pointerdown", onDown);
    cv.removeEventListener("pointermove", onMove);
    cv.removeEventListener("pointerup", onUp);
    cv.removeEventListener("pointercancel", onCancel);
    cv.removeEventListener("wheel", onWheel);
  }
  attach();

  function setZoom(out: boolean) {
    leaveClose();
    zoomTarget = sz.press(out, performance.now());
    onZoom(zoomTarget);
  }

  // A test hook (e2e, with the test switches on: test-switches.ts): where to tap a boss, a home or the Colosseum (its gate)
  // now, in the box.
  const hookAt = (kind: "boss" | "home" | "coliseum" | "statue" | "table" | "lamp" | "light" | "bot" | "player" | "square" | "tap-square" | "shop" | "dungeon", id?: HomeId | StatueId | "coliseum" | number | string | readonly [number, number]) => {
    const out = { x: 0, y: 0 };
    if (kind === "shop" || kind === "dungeon") return testSwitchesAllowed() && (eng ?? r).tapPoint(kind, 0, out) ? out : null;
    if (kind === "square") return testSwitchesAllowed() && Array.isArray(id) && (eng ?? r).squareAt(id[0]!, id[1]!, out) ? out : null;
    // (Round 4: where a tap on the square reaches it, clear of whatever stands over its middle on screen.)
    if (kind === "tap-square") return testSwitchesAllowed() && Array.isArray(id) && (eng ?? r).tapSquareAt(id[0]!, id[1]!, out) ? out : null;
    if (kind === "player") return testSwitchesAllowed() && (eng ?? r).tapPoint("person", town.people.findIndex((p) => p.uid === id && !p.home), out) ? out : null;
    if (kind === "bot") return testSwitchesAllowed() && (eng ?? r).tapPoint("person", town.people.findIndex((p) => p.bot === TOWN_BOTS[Number(id)]), out) ? out : null;
    if (kind === "table") return testSwitchesAllowed() && (eng ?? r).tapPoint("table", Number(id), out) ? out : null;
    if (kind === "lamp") return testSwitchesAllowed() && (eng ?? r).lampAt(Number(id), out) ? out : null;
    if (kind === "light") return testSwitchesAllowed() && (eng ?? r).lightAt(id === "coliseum" ? HOMES.length : HOMES.findIndex((h) => h.id === id), out) ? out : null;
    if (kind === "statue") return testSwitchesAllowed() && (eng ?? r).tapPoint("statue", STATUES.findIndex((s) => s.id === id), out) ? out : null;
    const i = kind === "coliseum" ? HOMES.length : HOMES.findIndex((h) => h.id === id);
    // (A home not in this town, Timber's in a player's: nowhere.)
    if (i < 0) return null;
    return testSwitchesAllowed() && (eng ?? r).tapPoint(kind === "boss" ? "boss" : "home", i, out) ? out : null;
  };
  // ... `__townCam()`: the camera now: its zoom (0 in, 1 out), its lens (1: none; more up close), where it looks (the
  // focus square), the statue it's close on (null: none), how far its glide has come, and its quote; the street town's heading, the
  // figures drawn and the boxes' draws.
  const hookCam = () =>
    testSwitchesAllowed()
      ? {
          zoom: zoomCur,
          zoomTarget,
          // (Round 5: the normal heading (north, or a home's strip's) and a drag's look round on top.)
          headingBase: turn.to,
          strip: stripAt(town.you.walker.hereC(), town.you.walker.hereR())?.home ?? null,
          look: look.at(performance.now()),
          // (Nov 5: the base heading, a quarter a let-go snapped to (null: none), the press's gesture and the run's held way.)
          base,
          snapped: look.snapped,
          gesture: press.gesture(),
          run: finger.dir,
          // (Your pawn as the last frame drew it: the finger's run is steered from its middle.)
          you: (eng ?? r).drawnBox(0),
          // (The street town: its zoom step's memory in the park: the step you had coming in, null if none.)
          parkBefore: sz.before,
          mag: eng ? eng.closeUp.lensMag : r.lensMag,
          focus: [camX, camY],
          statue: closeOn >= 0 ? STATUES[closeOn]!.id : null,
          close: closeT,
          closingIn: closeIn,
          quote: quoteMs >= 0,
          // The statue up close: its drawn box (top and bottom, as shares of the world's box) and its quote's letters' height.
          box: closeOn >= 0 ? (eng ? [eng.closeUp.statueBox[closeOn]!.y0 / eng.H, eng.closeUp.statueBox[closeOn]!.y1 / eng.H] : [r.statueBox[closeOn]!.y0 / r.H, r.statueBox[closeOn]!.y1 / r.H]) : null,
          cap: eng ? eng.closeUp.quoteCap : r.quoteCap,
          // The street town's heading (degrees from north; 90 east) as the last frame drew it, and where it's turning to.
          heading,
          headingTo: turn.to,
          // Every figure drawn in the last frame (bosses, you, the bots): its box on screen and how strongly it showed (Eric, Nov 4:
          // whole on screen at rest).
          figures: (eng ?? r).figureBoxes(),
          // (Round 4: the horizon's height in the box, px; the sky over it, the street below.)
          horizon: r.view.hy,
          // The street town's boxes drawn in the last frame.
          boxes: (eng ?? r).boxDraws(),
          // The boss whose speech bubble is up (null: none): drawn over the world, so a pixel check of the world quiets it (`__townHush`).
          speech: town.speech.boss?.home.id ?? null,
          // (The line in that bubble, "" for none: a boss's goodbye on the way back from its battle, Eric, Nov 7.)
          speechLine: town.speech.boss ? town.speech.line : "",
          // (Whether the last frame had the speaker's bubble to draw, the speaker drawn in it, and drew it: its picture is made ahead of
          // the line, Nov 28.)
          speechWanted: r.bubbleWanted,
          speechBubble: r.bubbleShown,
        }
      : null;
  // ... and `__townGather()` sends the three bots nearest you to stand beside you (to see a ring form).
  const hookGather = () => {
    if (!testSwitchesAllowed()) return;
    const me = town.you.walker.here();
    const near = town.bots.filter((b) => !b.home).sort((a, b) => tdist(a.walker.here(), me) - tdist(b.walker.here(), me)).slice(0, 3);
    for (const b of near) {
      const to = destFor(town, b.walker, { kind: "beside", at: me });
      if (to) walkWalker(b.walker, to);
    }
  };
  // ... `__townSeat(i, n)` sends the n (1 or 2) bots nearest table i to sit on its stools (the west one first) and holds
  // every bot where it is from then on (a game or a wait that stays put for the test); `__townTables()` each table's state.
  const hookSeat = (i: number, n: 1 | 2) => {
    if (!testSwitchesAllowed()) return;
    town.nextBotAt = Infinity;
    const table = TABLES[i]!;
    // Its first n stools: each one nobody will end their walk on (`taken`, keepApart's rule for who keeps a square) gets the nearest bot
    // out and not sitting or headed to sit, walking or not, that has a way there; with none, one out from home. (Dec 14, main cfadc01a:
    // only a bot standing still was taken. Dec 17, #1451: a stool counted as filled when a bot stood on it at that moment, even one only
    // walking over it on its way elsewhere, so the stool stayed empty and the table waited for a second forever: `waiting:1`.) It stays
    // out (stayOut), as `__townCall`'s.
    const free = town.bots.filter((b) => !b.home && !b.sit && !seated(b)).sort((a, b) => tdist(a.walker.here(), table) - tdist(b.walker.here(), table));
    for (const sq of table.stools.slice(0, n)) {
      if (taken(town, sq.c, sq.r, null)) continue;
      let b = free.shift();
      while (b && !walkWalker(b.walker, sq)) b = free.shift();
      if (!b) {
        const home = town.bots.find((p) => p.home);
        if (!home) return;
        comeOut(town, home, performance.now(), 3);
        if (!walkWalker(home.walker, sq)) return;
        b = home;
      }
      stayOut(b);
      b.sit = true;
    }
  };
  const hookTables = () => (testSwitchesAllowed() ? tableStates(town.people).map((s) => (s.kind === "waiting" ? `waiting:${s.free}` : s.kind)) : null);
  // ... `__townCall(i)`: the bot TOWN_BOTS[i] walks to stand beside you where the camera sees it whole (out from home first, if it's there), and every bot holds
  // still from then on (to tap it);
  // `__townBots()`: each bot (TOWN_BOTS' order): its name, its square ("c,r"), the table it sits at (-1: none), whether it walks.
  const hookCall = (i: number) => {
    if (!testSwitchesAllowed()) return;
    town.nextBotAt = Infinity;
    town.leave = null;
    const b = town.bots.find((p) => p.bot === TOWN_BOTS[i]);
    if (b?.home) comeOut(town, b, performance.now(), 3);
    if (b) stayOut(b);
    // Beside you where the camera sees it whole, on its own (`figureSeenAt`; #720): not faded low on the screen, not behind you or another
    // figure, not hiding one. Main 65902dc3: one stopped behind your pawn, hidden by it; #720's fixed rule (off the camera's line through
    // you) then put the third bot called on the row behind you, faded at the screen's bottom on a computer. (None seen: any square beside you.)
    const here = town.you.walker.here();
    const to = b && (spotNear(town, b.walker, here, true, (c, rr) => (eng ?? r).figureSeenAt(c, rr, b)) ?? destFor(town, b.walker, { kind: "beside", at: here }));
    if (b && to) walkWalker(b.walker, to);
  };
  const hookBots = () =>
    testSwitchesAllowed()
      ? TOWN_BOTS.map((bt) => {
          const p = town.bots.find((q) => q.bot === bt)!;
          const h = p.walker.here();
          const now = performance.now();
          const d = homeDoor(bt);
          // (The turns, Oct 28: on its way home, where it's headed, fading out or in, its door, whether it stands in the square, its place in the queue home.)
          const fading = p.home ? null : p.leaves < Infinity ? "out" : now - p.came < f.botFadeMs ? "in" : null;
          return { name: p.name, at: `${h.c},${h.r}`, table: seated(p)?.i ?? -1, moving: p.walker.moving(), home: p.home, anim: isSprite(p.look) ? spriteAnim(p, now) : null, going: p.going, trip: p.trip && `${p.trip.c},${p.trip.r}`, fading, door: `${d.c},${d.r}`, inSquare: inSquare(h.c, h.r), queue: town.homeQueue.indexOf(p) };
        })
      : null;
  // ... `__townBossBack(id)`: that home's boss walks round behind its home (the square two rows past its middle, or the
  // nearest free one) and stays there, so nothing of it stands in front of the home's doorway (its picture's box is wide).
  // True once it stands there (call it again to ask).
  const hookBossBack = (id: HomeId): boolean => {
    if (!testSwitchesAllowed()) return false;
    const b = town.bosses.find((x) => x.home.id === id);
    if (!b) return false;
    if (!b.held) {
      b.held = true;
      // (The street town: to its rest square, the end of its box away from its door; nothing can stand behind a home there.)
      const to = spotNear(town, b.walker, b.home.wander ? b.home.rest : { c: b.home.cx, r: b.home.cy + 2 }, false);
      if (to) walkWalker(b.walker, to);
    }
    return !b.walker.moving();
  };
  // ... `__townGlide(id)`: the camera glides to a home as its chip would glide it (to tap a home far off: Hollow Peak);
  // `__townGlide([c, r])`: to look at that square (to measure the frame rate at a spot).
  const hookGlide = (id: HomeId | readonly [number, number]) => {
    if (!testSwitchesAllowed()) return;
    if (typeof id !== "string") {
      follow = false;
      glide = { x: camX + wrapFX(id[0] - camX), y: camY + wrapFY(id[1] - camY) };
      return;
    }
    const h = HOMES.find((x) => x.id === id);
    if (!h) return;
    follow = false;
    glide = { x: camX + wrapFX(h.cx - camX), y: camY + wrapFY(h.cy - h.foot + 0.5 - f.glideAhead - camY) };
  };
  // ... `__townTags()`: the name tags drawn in the last frame: name, kind ("you", "bot", "sidekick"), alpha, pill and ink colors, and
  // where the pill is on the screen (Oct 28: they show only near you unless Town settings says "Everyone"; a sidekick's is blue).
  const hookTags = () => (testSwitchesAllowed() ? (eng ?? r).tagList() : null);
  // ... `__townNames()`: the homes' floating names drawn in the last frame (render.ts namesList).
  const hookNames = () => (testSwitchesAllowed() ? (eng ?? r).namesList() : null);
  // ... `__townTurns(ms)`: the bots' turns every `ms` instead of a minute, the next one now (to watch one go home and another come out).
  const hookTurns = (ms: number) => {
    if (!testSwitchesAllowed()) return;
    town.turnMs = ms;
    town.nextTurnAt = 0;
  };
  // ... `__townPlayer(uid, name, icon?, rating?, wear?)`: a test player (a pawn with an account id: a real player's card, whose picture
  // opens their profile) stands still beside you, wearing `wear` (crate items, a ride: as others see a player); answers its index in
  // the people. The real town has no players yet.
  const hookPlayer = (uid: string, name: string, icon?: string, rating?: number, wear?: ItemLook): number => {
    if (!testSwitchesAllowed()) return -1;
    const i = addTestPlayer(town, { uid, name, icon, rating, wear });
    dressPerson(town.people[i]!);
    return i;
  };
  // ... `__townFull(on)`: someone unseen on one stool of every table (no table free for you and a bot: its card's Play greys), or not.
  const hookFull = (on: boolean) => testSwitchesAllowed() && fillTables(town, on);
  // ... `__townRide()` (Oct 31, rides): yours (its ride, color and size (Nov 1), whether its frames are ready, as the last frame drew it: "idle" or
  // "move" ("" on foot), the frame, which way it faced; your box, foot and head on screen, your square; Nov 1, `coming`: the ride whose
  // frames are on their way, its drawing loading or its frames being composed, while you walk on foot in its box) and each other rider's.
  /** (Tests) Where you stand (your square, the way you face) and whether you're walking: a boss's challenge brings you back here. */
  // ... `__townHere()`: the real players in the town (here-net.ts) and you: each one's account id, name, square, whether they're
  // still here (not left), their "zzz" as told, and whether the last frame drew one over them.
  const hookHere = () => {
    if (!testSwitchesAllowed()) return null;
    const drawn = new Set((eng ?? r).zzzList());
    const tagged = new Set((eng ?? r).tagList().map((t) => t.who));
    return town.people
      .map((p, i) => ({ p, i }))
      .filter(({ p }) => p.remote || p.you)
      .map(({ p, i }) => ({
        uid: p.uid ?? null,
        you: p.you,
        name: p.name,
        at: [p.walker.hereC(), p.walker.hereR()],
        here: !p.home,
        zzz: !!p.zzz,
        drawn: drawn.has(i),
        // (What they wear as the town has it, and whether the renderer has their dressed picture: drawn in it, not a plain pawn.)
        look: isSprite(p.look) ? null : p.look.wear ? Object.fromEntries(Object.entries(p.look.wear).map(([k, v]) => [k, v?.def])) : null,
        // (Their default pawn color, as drawn: "white" or "black"; null for a sprite.)
        pawn: isSprite(p.look) ? null : p.look.side === "dark" ? "black" : "white",
        dressed: r.botArt.has(p.id) || r.riders.has(p.id),
        tag: tagged.has(i),
        // (Nov 28: how many pictures the picture service holds for them, their tags and their look: none once they've left.)
        // (On the world engine's path its own tags, Dec 21: the old renderer makes none for newcomers there.)
        pics: r.picsOf(p) + (eng?.tagsOf(p) ?? 0),
        // (Nov 27: seated at a table (its number), and the ranked game it's in there, if any.)
        table: seated(p)?.i ?? null,
        match: p.match ?? null,
      }));
  };
  // (Nov 27, `item`: your item's loop as the last frame drew it: how many frames it has, the one drawn (-1: the still alone), each patch's
  // size (px), null: none.)
  const hookYou = () => {
    if (!testSwitchesAllowed()) return null;
    const lp = r.youArt?.loop;
    const item = lp ? { frames: lp.frames.length, drawn: lp.frames.indexOf((eng ?? r).youDrawn!), w: lp.frames[0]?.width ?? 0, h: lp.frames[0]?.height ?? 0 } : null;
    return { ...standOf(town.you.walker), moving: town.you.walker.moving(), way: [town.you.walker.wdc, town.you.walker.wdr], item };
  };
  // ... `__townWalk([c, r])`: you walk to that square (or the free one nearest it) as a tap on it would, the camera following (to measure
  // the frame rate walking a set route, Nov 5). True if there's a way.
  const hookWalk = (sq: readonly [number, number]) => {
    if (!testSwitchesAllowed()) return false;
    follow = true;
    glide = null;
    return walkYou(town, { kind: "square", c: wrapI(sq[0]), r: wrapI(sq[1]) });
  };
  // ... `__townPace(ms | null)` (Nov 27): your steps take `ms` each (null: your look's pace again), so a test watching each drawn frame
  // of a short walk sees it on a slow runner too (frames 300 ms apart drew none of a 3-step walk at 90 ms a step: e2e "rides").
  const hookPace = (ms: number | null) => {
    if (!testSwitchesAllowed()) return;
    town.you.walker.stepMs = ms ?? f.youStepMs / rideSpeed(mountOf(shownLook(account().profile?.locker?.look))?.def);
  };
  // ... `__townHeading(deg | null)` (the street town's turn, Nov 5, round 3): the camera faces `deg` from north and stays so (the turn's
  // stills: its middle frame), or (null) turns as you walk again.
  const hookHeading = (deg: number | null) => {
    if (!testSwitchesAllowed()) return;
    pinHeading = deg;
  };
  const hookRide = () => {
    if (!testSwitchesAllowed()) return null;
    const you = town.people.indexOf(town.you);
    const h = town.you.walker.here();
    const rd = r.youRider;
    return {
      you: { ride: rd?.id ?? null, color: rd?.color ?? null, scale: rd?.scale ?? null, ready: !!rd?.ready, coming: r.youSoon?.coming ? r.youSoon.id : null, ...(eng ?? r).youRide, box: (eng ?? r).drawnBox(you), at: [h.c, h.r], stepMs: town.you.walker.stepMs, marks: (eng ?? r).marksShown(), ring: (eng ?? r).ringShown, sound: rideSoundState() },
      others: [...r.riders].map(([id, x]) => ({ id, ride: x.id, color: x.color, scale: x.scale, ready: x.ready, box: (eng ?? r).drawnBox(town.people.findIndex((p) => p.id === id)), stepMs: town.people.find((p) => p.id === id)?.walker.stepMs ?? null })),
      // (Sets of rider frames held, shared by riders who look the same.)
      held: ridersHeld(),
    };
  };
  // ... `__townHold(on)`: the frame loop stops (the last frame stays, nothing moves) or goes on; `__townPaint()`: the backend, the last
  // frame's draw calls (WebGL's; 0 for Canvas 2D) and whether its context is lost.
  const hookHold = (on: boolean) => {
    if (!testSwitchesAllowed()) return;
    held = on;
    if (on) halt();
    else run();
  };
  // ... `__townBench(n)`: the held frame drawn again n times in a row, in ms a draw (the drawing's own cost, the same frame for
  // either backend: nothing moves, nothing new to make).
  const hookBench = (n: number) => {
    if (!testSwitchesAllowed() || dark()) return null;
    r.draw(drawnAt, camX, camY, zoomCur, 0);
    const t0 = performance.now();
    for (let i = 0; i < n; i++) r.draw(drawnAt, camX, camY, zoomCur, 0);
    return (performance.now() - t0) / n;
  };
  // ... `__townGround(cpu)` (Dec 6): the ground drawn on the CPU (true) or the GPU (false), from the next frame (with `__townBench(1)`:
  // the held frame both ways, to compare their pixels).
  const hookGround = (cpu: boolean) => {
    if (!testSwitchesAllowed()) return;
    r.groundCpu = cpu;
  };
  // ... `__townGrid()` (Nov 28, phase 4): the last frame's reach (render.ts `gridState`): the boxes planned and the things placed, of how
  // many in the town, and whatever a walk over the whole town would have drawn that the grid left out (none, ever).
  const hookGrid = () => (testSwitchesAllowed() && !dark() ? r.gridState(drawnAt) : null);
  // ... `__townSky(look)`: the sky held at that look from now on, as `?sky=` holds it from the start (the hour turning, on demand).
  const hookSky = (name: string) => {
    const w = testSwitchesAllowed() ? skyOverride(name) : null;
    if (!w) return;
    r.setSky((sky = pinned = w));
    eng?.setSky(w);
  };
  // ... `__townHush(on)`: the bosses' speech bubbles stop (the one up goes at once) or start again, so a pixel check sees the world alone.
  const hookHush = (on: boolean) => {
    if (!testSwitchesAllowed()) return;
    town.speech.boss = null;
    town.speech.next = on ? Infinity : 0;
  };
  // ... `__townStill()`: no bot sets off from now on (the bots' source and their turns paused, as `__townSeat` and `__townCall` do);
  // the walks under way end (`__townBots()`' moving), so a test can measure what the world's walkers would otherwise nudge.
  const hookStill = () => {
    if (!testSwitchesAllowed()) return;
    town.nextBotAt = Infinity;
  };
  // ... `__townReport()` (`?report`): the recorder's state ("wait", "rec", "done"; null without `?report`), the frames so far, and once
  // done the panel's summary (frame-report.ts summarize).
  const hookReport = (raw = false) => {
    if (!testSwitchesAllowed() || !rec) return null;
    const u = rec.run;
    const n = u.n;
    return {
      state: rec.state,
      frames: n,
      summary: rec.state === "done" ? summarize(u) : null,
      // (Dec 9) Each loading card's first seconds and the programs linked after it (CardWatch).
      cards: cards?.read() ?? [],
      // (raw: every frame's numbers, for a measurement script.)
      raw: raw ? { total: [...u.total.subarray(0, n)], part: [...u.part.subarray(0, n * NP)], flags: [...u.flags.subarray(0, n)], turn: [...u.turn.subarray(0, n)], ups: [...u.ups.subarray(0, n)], bakes: [...u.bakes.subarray(0, n)] } : null,
    };
  };
  const hookPaint = () => {
    if (!testSwitchesAllowed()) return null;
    const p = painter as Painter & { uploads?: number; inFrames?: number; resets?: number; stats?: () => unknown };
    // (`lost`: nothing can be drawn now: the context lost, or back with the pictures still on their way to it again, `restoreTown`.)
    // (`backend`: what draws the town, as the canvas's `data-backend`: WebGL with the world engine; the rest is the old renderer's.)
    return { backend: ENGINE_3D ? "webgl" : painter.kind, drawCalls: painter.drawCalls, lost: dark(), uploads: p.uploads ?? 0, inFrames: p.inFrames ?? 0, resets: p.resets ?? 0, atlas: p.stats?.() ?? null, loading, loadMs, loadPaintMs, warmMs, loadSteps: lastLoad?.times ?? [], pictures: { ...pictures, count: r.pics?.list.length ?? 0, open: !!baked?.open }, districts: districts ? { ...districts.state(), reach: districts.reach, first: firstDistricts } : null, tagsQueued: eng ? eng.labelsWaiting : r.svc.waiting, service: { ...r.svc.stats(), close: r.closeUpsMade() }, snow: (eng ?? r).snowState() };
  };
  /** (Tests) A hash of every picture the loading screen kept, their pixels in order: a later visit's must be the first's. */
  /** (Tests) The pictures placed where another had been on the atlas, and the texels round them that aren't clear (paint-gl.ts `padding`). */
  const hookPadding = () => (testSwitchesAllowed() ? (painter.padding?.() ?? null) : null);
  const hookPictureSum = (each = false) => {
    if (!testSwitchesAllowed()) return null;
    // (With the world engine (Dec 8): the town's pictures as it holds them, its atlas's texels read back from the GPU. The old renderer's
    // own are let go with their files once the engine has its pages.)
    if (eng) return each ? null : eng.pictureSum();
    if (!r.pics) return null;
    const gpu = painter.texels?.(r.pics.list) ?? null;
    // (`each`: each picture's hash of what the GPU holds for it, 0 for none: a test compares them across a lost context.)
    if (each) return { n: r.pics.list.length, each: gpu ? [...gpu] : null };
    let h = 0x811c9dc5;
    for (const c of r.pics.list) {
      const d = art2d(c).getImageData(0, 0, c.width, c.height).data;
      h = Math.imul(h ^ c.width, 16777619);
      h = Math.imul(h ^ c.height, 16777619);
      for (let i = 0; i < d.length; i += 4) h = Math.imul(h ^ (d[i]! | (d[i + 1]! << 8) | (d[i + 2]! << 16) | (d[i + 3]! << 24)), 16777619);
    }
    // (And what the GPU holds for each, Nov 25: a later visit uploads the kept pages whole, so its atlas is checked too.)
    let g = 0x811c9dc5;
    for (const k of gpu ?? []) g = Math.imul(g ^ k, 16777619);
    return { n: r.pics.list.length, hash: (h >>> 0).toString(16), gpu: gpu ? (g >>> 0).toString(16) : null };
  };
  /** (Tests, the stills) What a tap at (x, y) in the box would do now: its key ("home:alfil", "sq:c,r", …), where you'd walk, its card's kind. */
  const hookPick = (x: number, y: number) => {
    if (!testSwitchesAllowed()) return null;
    const p = plan(pickTap(x, y));
    return p ? { key: p.key, dest: p.dest, card: p.card?.kind ?? null } : null;
  };
  /**
   * (Tests) The chips: how many faces have been drawn (one a place at most, `chipFaceFor`), and each chip shown (Dec 6, round 3: they're
   * drawn on the overlay's canvas, not elements): its button's name ("Go to …"), its face's box on the page (where its button was) and
   * whether its face has pixels drawn. Allocates its answer: asked only by a test.
   */
  const hookChips = (raw = false) => {
    if (!testSwitchesAllowed()) return null;
    // (`raw`, scripts/town-overlay-stills.mjs: each chip's middle in the box, its color and its face's canvas, to set the old elements
    // beside the drawing.)
    if (raw) return chipEls.map((_, e) => chipPlace[e] && { x: chipXY[e]!.x, y: chipXY[e]!.y, a: chipXY[e]!.a, color: chipPlace[e]!.color, face: chipFaceOf.get(chipPlace[e]!) }).filter(Boolean);
    const b = box.getBoundingClientRect();
    const R = CHIP_LOOK.r;
    const shown = [];
    for (let e = 0; e < chipEls.length; e++) {
      const place = chipPlace[e];
      if (!place || box.classList.contains("town-inside")) continue;
      const xy = chipXY[e]!;
      const face = chipFaceOf.get(place);
      const d = face?.getContext("2d")!.getImageData(0, 0, face.width, face.height).data;
      let drawn = false;
      for (let i = 3; d && i < d.length && !drawn; i += 4) drawn = d[i]! > 0;
      shown.push({ name: t("town.goTo", { place: placeName(place.id) }), x: b.left + xy.x - R, y: b.top + xy.y - R, w: 2 * R, h: 2 * R, angle: xy.a, drawn });
    }
    return { faces: chipFaces, shown };
  };
  /** (Tests) Your dot on the small map (or the large one, `big`) as last drawn: its middle on the page and its heading (-180 to 180). */
  const hookMapDot = (big = false, raw = false) => {
    if (!testSwitchesAllowed()) return null;
    for (const d of MAP_DOTS) {
      if (d.big !== big || Number.isNaN(d.x)) continue;
      // (`raw`, scripts/town-overlay-stills.mjs: the dot itself, to set the old element beside the drawing.)
      if (raw) return d;
      const c = d.cv.getBoundingClientRect();
      const h = Math.round(d.h);
      return { x: c.left + Math.round(d.x * 10) / 10, y: c.top + Math.round(d.y * 10) / 10, deg: h > 180 ? h - 360 : h };
    }
    return null;
  };
  /** (Tests) `__town3d()`: the world engine's last frame (draw calls, triangles, meshes) and what the bake didn't have; null: the old renderer draws. */
  const hook3d = () => (testSwitchesAllowed() && eng ? eng.stats() : null);
  // ... `__townYouPic()` (Dec 17): the picture your figure was drawn from in the last frame and the device pixels a pixel of it took (the
  // street's engine; null without it), for a test reading your figure's own pixels against the screen's (town/sharp.ts).
  const hookYouPic = () => (testSwitchesAllowed() && eng ? eng.youPic : null);
  /** (Tests) A picture you were drawn from as drawings `W` pixels wide, from the back to the front: what it should look like (e2e/pawn-drawn.ts). */
  const hookYouShapes = (img: HTMLCanvasElement, W: number) => {
    if (!testSwitchesAllowed()) return null;
    const ridden = r.youRider?.shapesOf(img, W);
    if (ridden) return ridden;
    const p = 100 * (r.youArt?.img === img ? r.youArt.pad : 0);
    const S = 100 + 2 * p;
    return [`<svg xmlns="http://www.w3.org/2000/svg" viewBox="${-p} ${-p} ${S} ${S}" width="${W}" height="${W}">${p ? r.youArt!.svg : pawnSvg({ side: yourLook().side, tint: null })}</svg>`];
  };
  /** (Tests) The pixels a pawn's box your pictures are made at (you-figure.ts `yourPx`), and what they hold. */
  const hookYouSize = () => {
    const all = [r.youArt?.img, ...(r.youArt?.loop?.frames ?? []), ...(r.youRider?.pictures() ?? [])].filter((c) => !!c);
    return testSwitchesAllowed() ? { px: yourPx(), shown: youShown?.pawn.px ?? r.youArt?.px ?? 0, bytes: all.reduce((n, c) => n + c.width * c.height * 4, 0), pictures: all.length } : null;
  };
  const offHooks = setHooks({ __townYouShapes: hookYouShapes, __townYouSize: hookYouSize, __townChips: hookChips, __townMapDot: hookMapDot,__townAt: hookAt, __townPick: hookPick, __townGlide: hookGlide, __townGather: hookGather, __townCam: hookCam, __townSeat: hookSeat, __townTables: hookTables, __townCall: hookCall, __townBots: hookBots, __townTurns: hookTurns, __townPlayer: hookPlayer, __townFull: hookFull, __townBossBack: hookBossBack, __townTags: hookTags, __townNames: hookNames, __townHold: hookHold, __townGround: hookGround, __townPaint: hookPaint, __townBench: hookBench, __townGrid: hookGrid, __townWalk: hookWalk, __townPace: hookPace, __townHeading: hookHeading, __townHush: hookHush, __townSky: hookSky, __townStill: hookStill, __townRide: hookRide, __townYou: hookYou, __townHere: hookHere, __townReport: hookReport, __townPictureSum: hookPictureSum, __townPadding: hookPadding, __town3d: hook3d, __townYouPic: hookYouPic });

  /**
   * The loading screen (Nov 11, Eric: "loads it all in at once and then it stays there if you go in and out of buildings"): every
   * picture the street town can show loaded (the build's baked files, baked.ts) and put in its place (render.ts `warm`), then uploaded
   * for good onto an atlas made once as deep as they need (paint-gl.ts `adopt`, `keep`, `kept`), a slice a frame (`f.loadSliceMs`) so
   * the bar moves through each piece's share (load-steps.ts, `TOWN_FEEL.loadWeights`). The frames, and so the town's clock, start once
   * it's done.
   * The bosses' music never holds it up (Eric, Nov 14: "christ it's taking forever"; 44 MB since that day's stereo 192 kbps, fetched
   * beside the painting, took the network from the town's own files, then "Loading music…" waited up to 3 s more): the town's own music is
   * fetched (not decoded: music.ts `preloadMusic`) in the background once the town has drawn its first frame, MUSIC.townPreloadAfterMs
   * after it, one piece at a time: its theme (Nov 15, music.ts `townMusic`), decoded and played as soon as it's in, then its two solos.
   * A boss's theme is fetched as you challenge him (Eric, Nov 29; every boss's was fetched here, about 44 MB, Nov 12-29).
   */
  const loadTown = async () => {
    // (WebGL failed as the town started: its message shows, and nothing is fetched or decoded under it; the review of phase 1c.)
    if (failed) return;
    const t0 = performance.now();
    streetWakes();
    // (The loading card's bar and lines (Eric, Dec 8: "make it a smoother load bar and add more lines of what's actually being loaded"):
    // each piece of the load below says its line and moves the bar through its measured share, load-steps.ts.)
    const bar = (lastLoad = new LoadBar(ENGINE_3D ? LOAD_3D : LOAD_OLD, (share, line) => alive && onLoading(share, line)));
    bar.say("files");
    // (The world engine's code, about 500 KB with Three.js, fetched beside the pictures, not after them: until Dec 8 it was asked for
    // only as the engine started, the bar standing still at half while it came.)
    if (ENGINE_3D) void engineModule().catch(() => undefined);
    // (Tests: how many times this page has loaded the street town; back from a tower floor it never loads twice, Nov 27.)
    const w = window as unknown as { __townLoads?: number };
    w.__townLoads = (w.__townLoads ?? 0) + 1;
    // (Your name now, as each frame sets it: the loading screen makes your tag's pictures, render.ts `askAhead`.)
    town.you.name = playerName();
    // (The room the picture service's groups have on the GPU beyond what this screen puts there: feel.ts `picRoom`, paint-gl.ts.)
    painter.reserve?.(PIC_GROUP.text, f.picRoom.text);
    painter.reserve?.(PIC_GROUP.looks, f.picRoom.looks);
    try {
      // The town's pictures as the build baked them (Nov 28, the town's structure, phase 1: baked.ts): the manifest and this town's files
      // fetched (the service worker keeps them), decoded off the main thread, and below handed to the painter whole. None is painted here
      // (phase 1c: the device can't any more); the bar's first share is their bytes coming in. A file that fails is asked for again,
      // twice; then, or with nothing arriving for `TOWN_PICTURES.stallMs`, the card says the town didn't load, with Retry (`unloaded`).
      // (The labels' fonts are asked for now, beside the files: waited for below.)
      const fonts = r.labelFonts();
      // (Phase 4, job C: by district. `common`'s pages, the full page of each district the camera can reach from where you stand, the
      // far copies of the rest: district-load.ts. A room for the town's own pictures on the atlas: `TOWN_PICTURES.atlasPages`.)
      const kind = ADMIN_TOWN ? "admin" : "player";
      painter.reserve?.(PIC_GROUP.town, testRoomPages() * ATLAS.page * ATLAS.page);
      const got = await loadBaked(kind, NET, domPageIO(art2d), {
        closed: townClosed.signal,
        onShare: (share, file) => bar.part("files", share, fileLine(file)),
        first: (m) => {
          const files = (districts = new Districts(m, kind, testReach() ?? r.reachAll(), port)).first(camX, camY);
          const st = districts.state();
          firstDistricts = { full: st.full.length, far: st.far.length, files: files.length, reach: districts.reach };
          return files;
        },
      });
      // (The town closed meanwhile: nothing to say.)
      if (got === null) return;
      if (typeof got === "string") return unloaded(got);
      if (!alive || !r.takeBaked(got)) {
        got.close();
        districts = null;
        return alive ? unloaded("list") : undefined;
      }
      baked = got;
      // (The town this device painted and saved before the build baked it: let go, once a page.)
      if (!savedCleared) {
        savedCleared = true;
        for (const drop of [() => localStorage.removeItem(TOPS_KEY), () => void indexedDB.deleteDatabase(SAVED_DB)])
          try {
            drop();
          } catch {
            // (No storage: nothing kept there.)
          }
      }
      Object.assign(pictures, { baked: true, bakedMs: performance.now() - t0, files: got.files, bytes: got.bytes });
      // No time caps from here (Eric, Nov 27-28: "load first, then show"; until phase 1c the labels' fonts, the pawns' crate items and
      // the rides each had 3 s, `loadSheetWaitMs`, and the card lifted without what was late): each is waited for until it's in or has
      // failed. The only way out is the no-progress guard (`settledOrStalled`: nothing of them in for `TOWN_PICTURES.stallMs`, the page
      // showing): then the town shows without, they show when they land, and the page says so (`reportTownLate`).
      // (One stall for the three of them, the review of phase 1c: once nothing has come for `stallMs`, the waits after it get a second
      // each, not `stallMs` again: a dead connection held the card for up to three times it.)
      let stalled = false;
      const wait = async (what: "fonts" | "items" | "rides", all: readonly Promise<unknown>[]) => {
        if (await settledOrStalled(all, stalled ? 1000 : undefined, townClosed.signal)) return;
        stalled = true;
        if (alive) reportTownLate(what);
      };
      bar.say("fonts");
      await wait("fonts", fonts);
      // (Each picture put in its place, the labels made.)
      // (Then the labels, the pawns and the sky made: `warm`'s last job, most of its time, moving the bar by what's left to make.)
      bar.say("place");
      for (let share = 0, most = 0; share < 1 && alive; ) {
        share = r.warm(f.loadSliceMs);
        if (r.warmMaking) bar.part("make", 1 - r.svc.toMakeCount / (most = Math.max(most, r.svc.toMakeCount, 1)));
        else bar.part("place", share);
        await aFrame();
      }
      if (!alive) return;
      // (The pawns' crate items, Nov 26, kept with the rest; the rides' frames and trail marks too, Nov 28: Eric's first 6 s uploaded 35
      // frames of his ride and 19 of its marks as each first showed.)
      bar.say("items");
      await wait("items", dressing);
      bar.say("rides");
      // (Only yours, Dec 30: the others' are made a few ms a frame from here on and appear as each is ready. Waiting for all of them, a town
      // with 33 riders kept its card up for over two minutes on a software GPU.)
      seats.settle();
      const mine = r.youSoon;
      await wait("rides", mine ? [new Promise<void>((go) => mine.settled(go))] : []);
      if (!alive) return;
      // (Each one's outfit and ride, and an item's loop frames, Nov 27: asked of the picture service now, uploaded below with the rest,
      // so walking uploads none. And whatever else was asked for meanwhile, someone come in during the load: made now.)
      bar.say("looks");
      r.askLooks();
      while (alive && r.svc.pump(f.loadSliceMs, false)) await aFrame();
      if (!alive) return;
      loadPaintMs = performance.now() - t0;
      if (!ENGINE_3D && !(await onGpu())) return;
      // (`?engine=3d`: the world engine, loaded and built under the loading card too. From here it draws; this canvas shows nothing.
      // The old renderer's pictures aren't put on the GPU, and its districts' pages aren't brought in as you walk: the engine has its own.)
      if (ENGINE_3D && !eng) {
        // (Its pages fetched and its geometry built, a piece at a time, each moving the bar.)
        let e3: Town3D;
        try {
          // (An engine a room started, the town opened straight into a building: the street's world goes into it.)
          await bareMaking;
          e3 = await startTown3D(cv, town, kind, r.view, (piece, within, line) => alive && bar.part(piece, within, line), undefined, bare, gate);
          bare = null;
        } catch (e) {
          // (A room's engine it was given is let go with the failed start: engine3d.ts.)
          bare = null;
          // (The engine couldn't start here: no context for it, or Three.js threw (its pictures let go, engine3d.ts). Never the old town
          // (Eric, Dec 7: "We're not going to support these random ass old phones anyway."): one reload, then "The town didn't load.
          // Please retry.", as a context lost and not back (`fail`, gl-fail.ts).)
          console.warn("town 3d:", e);
          return void (alive && fail("no-context"));
        }
        if (!alive) return e3.dispose();
        districts = null;
        eng = e3;
        eng.onLost = onLost;
        // (The statue's close-up: the same state the old renderer reads, `stepClose`, and the buttons it keeps clear of.)
        eng.closeUp.close = r.close;
        eng.closeUp.keepClear = r.keepClear;
        eng.resize(r.W, r.H, r.DPR);
        eng.setSky(sky);
        eng.setSnow(snowOn(TOWN_ASKED.snow, new Date()), !stillNow());
        cv.dataset.engine = "3d";
        // (Its shaders compiled and used once, its sky's pictures on their page, still under the card: the first frame shown costs a frame.)
        await e3.warmUp(() => draw(performance.now()), (piece, within, line) => alive && bar.part(piece, within, line));
        if (!alive) return;
        // (The old renderer's decoded baked files, its own load's: held for nothing here, the engine has its own pages (Dec 8, neon's second
        // audit's known list: the old load lets them go only once its painter has them on the GPU, which it never does here). Let go now;
        // a picture of theirs asked for after that reads nothing (`lateReads`, none measured on the town's walks).)
        baked?.release(lateRead);
      }
    } catch (e) {
      // (A job that failed, a picture short: never a half town.)
      console.warn("town load:", e);
      return unloaded("gpu");
    }
    if (!alive) return;
    loadMs = performance.now() - t0;
    loading = false;
    bar.done();
    onLoading(null);
    // (A boss's goodbye as you come back from its battle, set as the town was made: its time starts with the first frame, not under the
    // loading screen, which can outlast it. Nov 13: the street town's loading screen is everyone's now.)
    const sp = speech;
    const late = sp.boss ? performance.now() + f.speechMs - sp.until : 0;
    if (late > 0) ((sp.until += late), (sp.next += late));
    // (So does the bot across your table after a game with it: it gets up botLeaveAfterGameMs after the first frame, not under the
    // loading screen, which can outlast it.)
    const lv = world.leave;
    if (lv) lv.at = Math.max(lv.at, performance.now() + f.botLeaveAfterGameMs);
    run();
    draw(performance.now());
    // (The music after the first frame, in the background: see above. The town's own theme first, Nov 15: it starts once it's decoded,
    // its solos fetched after it.)
    setTimeout(() => {
      if (!alive) return;
      // (`?townsolo`, a test switch: its first solo 37 s in, every time it starts; Nov 16.)
      townMusic(true, testParams().has("townsolo"));
      void preloadMusic();
    }, MUSIC.townPreloadAfterMs);
  };
  // (`?towndouble`, a test switch: the test plan's town, from its own bake: test-plan.ts.)
  const NET: BakedNet = { manifest: TOWN_DOUBLED ? (o) => bakedManifest(o, TEST_MANIFEST) : bakedManifest, file: bakedFile };
  /** The next animation frame (the loading screen's slices: the bar moves between them). */
  const aFrame = () => new Promise<void>((go) => requestAnimationFrame(() => go()));
  /**
   * The town's pictures didn't load, or the painter couldn't take them (`loadTown`, `onGpu`): no frames, and the town's box says "The
   * town didn't load. Please retry." with Retry (never a half town; nothing is painted on the device since Nov 28). Said once a page
   * (problems.ts `reportBakedFallback`).
   */
  const unloaded = (why: TownBakedFallback) => {
    if (failed || !alive) return;
    failed = true;
    loss.stop();
    halt();
    reportBakedFallback(why);
    onFail("retry");
  };
  /**
   * The baked files put on the GPU (`loadTown`'s last step, and again after a lost context: `onLost`): handed to the painter whole and
   * uploaded with everything else it keeps, a slice a frame; then their decoded copies are let go (`Baked.release`: the GPU holds them
   * now; 145 to 160 MB of pixels kept beside it until phase 1c) and the warm-up frames drawn. A context lost meanwhile: from the top
   * once it's back, the files fetched again if they were let go (the service worker has them). True: the town can show. False: it
   * closed, or it can't (`unloaded`).
   *
   * The warm-up (Nov 28): the town's first frames drawn under the loading card, each waited for on the GPU, until loadWarmFrames in a
   * row are settled: under loadWarmSmoothMs, or within loadWarmSettled of the quickest so far (a device slow at its steady speed: its
   * one-time costs paid, nothing left to warm). Then the card lifts. No time cap (Eric, Nov 28: "That doesn't mean so it lags for a few
   * seconds… It means load the town so it doesn't lag"); loadWarmMaxFrames only stops a device whose frames never settle.
   */
  const onGpu = async (again = false): Promise<boolean> => {
    const b = baked!;
    for (;;) {
      if (!alive || failed) return false;
      if (painter.lost) {
        await new Promise<void>((go) => (contextBack = go));
        continue;
      }
      const l0 = losses;
      const lost = () => painter.lost || losses !== l0;
      // (After a lost context, their decoded copies let go: what was on the GPU, fetched and decoded again; the service worker has the files.)
      const held = districts!.held();
      if (!held.every((i) => b.pages([i]).length)) {
        const got = await b.load(held, NET, { closed: townClosed.signal, onShare: (share) => alive && onLoading(share * 0.5, null, again) });
        if (got === null) return false;
        if (got !== "ok") return unloaded(got), false;
        if (lost()) continue;
      }
      // (No room for what the first frames need: the Retry card, never a town with a picture short.)
      if (!painter.adopt?.(b.pages(held))) return unloaded("gpu"), false;
      const bar = again ? null : lastLoad;
      if (bar) bar.say("gpu");
      else onLoading(0.5, t(LOAD_LINES.gpu), again);
      for (let share = 0; share < 1 && alive && !lost(); ) {
        share = painter.kept?.(f.loadSliceMs) ?? 1;
        if (bar) bar.part("gpu", share * 0.8);
        else onLoading(0.5 + 0.5 * share, null, again);
        if (share < 1) await aFrame();
      }
      if (!alive) return false;
      if (lost()) continue;
      // (What the picture service handed over is on the GPU: ready to draw.)
      r.svc.settle(true);
      // (Uploaded whole: the decoded files let go. A picture's pixels, should a 2D context still ask, are read back from the GPU.)
      b.release(gpuRead, held);
      const tw = performance.now();
      for (let i = 0, smooth = 0, best = Infinity; smooth < f.loadWarmFrames && i < f.loadWarmMaxFrames && alive && !lost(); i++) {
        const t1 = performance.now();
        r.draw(t1, camX, camY, zoomCur, 0, heading);
        painter.settle?.();
        const ms = performance.now() - t1;
        best = Math.min(best, ms);
        smooth = ms < f.loadWarmSmoothMs || ms <= best * f.loadWarmSettled ? smooth + 1 : 0;
        // (What those frames asked the picture service for, the bubble of a boss on screen's next line: made and uploaded here, under
        // the card, a slice a frame, and a frame that waited on any isn't counted settled.)
        if (r.svc.busy) {
          r.svc.pump(f.loadSliceMs);
          smooth = 0;
        }
        await aFrame();
      }
      warmMs = performance.now() - tw;
      if (!alive) return false;
      if (!lost()) return true;
    }
  };
  /** (With the world engine) A baked picture's pixels asked for after its file was let go: none, and counted (`__townPaint().pictures`). */
  const lateRead = (): null => {
    pictures.lateReads++;
    return null;
  };
  /** (`Baked.release`) A baked picture's pixels as the GPU holds them, for a 2D context that asks after its file is let go. */
  const gpuRead = (c: HTMLCanvasElement) => painter.read?.(c) ?? null;
  /** (`districts`) The loader's files and painter: the baked town's files fetched and let go, the painter's atlas. */
  const port = {
    fetch: async (files: readonly number[]) => !!baked && alive && (await baked.load(files, NET, { closed: townClosed.signal })) === "ok",
    adopt: (files: readonly number[], now = false) => !!baked && !painter.lost && !!painter.adopt?.(baked.pages(files), now),
    lost: () => !!painter.lost,
    placed: (files: readonly number[]) => painter.placed?.(files) ?? true,
    drop: (files: readonly number[]) => painter.drop?.(files),
    close: (files: readonly number[]) => baked?.release(gpuRead, files),
    now: () => performance.now(),
  };
  /**
   * (`?townreach=N`, a test switch) The camera's reach taken as N squares, not its own: today every district is within the real one
   * from nearly everywhere (24 to 46 squares of a town 54 across), so a test of districts in from afar, their pages coming in between
   * frames, asks for a short one.
   */
  /** (`__townPaint().districts.first`) What the loading card waited for: the districts in full and from afar, the files, and the reach it took. */
  let firstDistricts: { full: number; far: number; files: number; reach: number } | null = null;
  const testReach = () => {
    const n = testSwitchesAllowed() ? Number(testParams().get("townreach") ?? NaN) : NaN;
    return n >= 0 ? n : null;
  };
  /** The atlas pages the town's own pictures may fill (`TOWN_PICTURES.atlasPages`; `?townpages=N`, a test switch: fewer, so districts' pages come and go). */
  const testRoomPages = () => {
    const n = testSwitchesAllowed() ? Number(testParams().get("townpages") ?? NaN) : NaN;
    return n >= 1 ? n : TOWN_PICTURES.atlasPages;
  };
  /**
   * The WebGL context back after a loss, the town showing (`onLost`): nothing of the town is on the GPU, and the files' decoded copies
   * were let go once uploaded. So the loading card comes back up (no frames meanwhile: a picture drawn now would be blank), the files
   * are fetched again and everything is uploaded as on the loading screen (`onGpu`), then the town draws again.
   */
  const restoreTown = async () => {
    refilling = true;
    halt();
    // (What was coming in between frames is dropped: what was on the GPU is loaded again, `onGpu`, and the reach in full with it.)
    districts?.lost();
    districts?.first(camX, camY);
    onLoading(0, t(AGAIN_LINE), true);
    const ok = await onGpu(true).catch((e) => (console.warn("town load:", e), unloaded("gpu"), false));
    refilling = false;
    onLoading(null, undefined, true);
    if (!ok || !alive || failed) return;
    run();
    draw(performance.now());
  };
  /**
   * The world engine's context back after a loss, the town showing (`onLost`): as `restoreTown`, the loading card comes back up (no frames
   * meanwhile), the town's pages are fetched again and put on the GPU (`Town3D.refill`), then the town draws again. Lost again meanwhile:
   * it waits for that one to come back and goes again.
   */
  const restoreTown3D = async () => {
    refilling = true;
    halt();
    onLoading(0, t(AGAIN_LINE), true);
    let ok = true;
    try {
      for (;;) {
        if (!alive || failed || !eng) return;
        if (eng.lost) {
          await new Promise<void>((go) => (contextBack = go));
          continue;
        }
        const l0 = losses;
        await eng.refill((share) => alive && onLoading(share, null, true));
        if (!alive || !eng) return;
        if (!eng.lost && losses === l0) break;
      }
    } catch (e) {
      console.warn("town load:", e);
      ok = false;
    } finally {
      refilling = false;
      onLoading(null, undefined, true);
    }
    if (!ok) return unloaded("gpu");
    if (!alive || failed) return;
    run();
    draw(performance.now());
  };
  let loadMs = 0;
  let loadPaintMs = 0;
  /** (`loadTown`) The street's load's bar: its lines and their times for the tests (`__townPaint().loadSteps`). */
  let lastLoad: LoadBar | null = null;
  /** (`onGpu`, tests) How long the warm-up took on the loading screen (ms). */
  let warmMs = 0;
  /** (`loadTown`) The build's baked pictures, once the town has loaded them: their files let go as the town closes. */
  let baked: Baked | null = null;
  /** (Tests, `hookPaint`) The pictures: loaded from the build's baked files (how long fetching and decoding them took, ms; how many
   * files, their bytes). */
  const pictures: { baked: boolean; bakedMs: number; files: number; bytes: number; lateReads: number } = { baked: false, bakedMs: 0, files: 0, bytes: 0, lateReads: 0 };
  // (The street town failed as it started (its painter is Canvas 2D then): the loading card stays up until the page reloads, or the
  // message has replaced it. No frames ever run on a 2D painter.)
  /** The street's load (`loadTown`): under way or done; null while it waits for `wake` (`defer`). */
  let woken: Promise<void> | null = loading && !defer ? loadTown() : null;

  const api = {
    /**
     * The street loaded, if it waited (`defer`): its loading card up until it's done (the screen's `onLoading`). Resolves at once when
     * it's loaded already, or is loading.
     */
    wake: (): Promise<void> => (woken ??= loading ? loadTown() : (streetWakes(), Promise.resolve())),
    /** The street waits for `wake` (`defer`): nothing of it is loaded yet. */
    asleep: (): boolean => woken === null && loading,
    /** The engine is there for a room to draw with (made now, with no world, if the street hasn't loaded: opened straight into a building). */
    roomReady,
    /** The engine's ordered layer for a room (world/pen.ts), on the town's own canvas and context; null: `?engine=old`, or no engine. */
    roomPen: (): GlPen | null => (ENGINE_3D ? (eng?.pen() ?? bare?.pen() ?? null) : null),
    /** A room is done with the canvas: the street's size again. */
    roomDone: (): void => (eng ? eng.fit() : bare?.fit()),
    /** (`?report`) A loading card has gone (`what` it loaded: the street, or a building it opened straight into): its first seconds watched. */
    cardGone: (what: "street" | "room") => cards?.gone(what, performance.now()),
    /** The open card put over what it's on now (the screen's layout effect as a card opens: drawn there on its first frame). */
    placeCard,
    /**
     * The server's list put in the town (here-net.ts): a card open on someone who left closes, and the pictures made for them are
     * let go (their tags, their outfit and ride: render.ts `forgetTags`, `forgetLook`; Nov 28, until then never, and the text's pages
     * filled with everyone seen on a visit); someone in new clothes is dressed as the bots are (their pictures made once, off the
     * frame loop), their old ones let go.
     */
    others: (left: Person[], dressed: Person[], came: Person[] = []) => {
      if (card?.kind === "person" && left.includes(town.people[card.i]!)) setCard(null);
      for (const p of left) {
        seats.gone(p);
        forget3d(p);
        r.forgetLook(p);
      }
      r.forgetTags();
      // (The world engine's tags of whoever left let go too.)
      eng?.forgetTags(new Set(town.people.filter((o) => !hasLeft(o)).map((o) => tagWho(o))));
      // (Newcomers' tags asked for ahead, made between frames, Nov 27: render.ts askTags. Not while the street sleeps, `dressLater`: its
      // load makes everyone's, under its card. Not on the world engine's path, Dec 21: it makes its own tags, engine3d.ts, and the old
      // renderer's are never drawn there; the pump still runs, for the chips' faces and your dressed pawn.)
      if (!dressLater) {
        if (!eng) r.askTags(came);
        pumpSoon();
      }
      for (const p of dressed) {
        seats.gone(p);
        forget3d(p);
        r.forgetLook(p);
        r.botArt.delete(p.id);
        p.walker.stepMs = TOWN_FEEL.botStepMs;
        dressPerson(p);
      }
    },
    /**
     * The ranked games at the tables put in the town (here-net.ts `applyTables`): as `others`, and a table's card open where one has just
     * sat down offers to watch it. Stood up off one's stool (`you`): as any walk of yours (a game you were walking to with a bot is off).
     */
    tables: (left: Person[], dressed: Person[], came: Person[], you: boolean) => {
      if (you) {
        cancelMeet(town);
        town.you.sit = false;
      }
      api.others(left, dressed, came);
      if (card?.kind === "table" && !card.match && (came.length || you)) {
        const now = tableCard(TABLES[card.i]!);
        if (now.match) setCard(now);
      } else if (card?.kind === "table" && card.match && left.some((p) => p.match === card!.match)) setCard(tableCard(TABLES[card.i]!));
    },
    zoom: setZoom,
    recenter: () => {
      leaveClose();
      follow = true;
      glide = null;
      // (A look round snapped to another quarter eases back too: "Back to me" is the normal view on you. Nov 13, review m3.)
      look.back(performance.now());
    },
    town,
    closeCard: () => setCard(null),
    /** A bot's card's Play: you both walk to the nearest table free for you, to sit; the game opens when you both do. */
    play: () => {
      if (card?.kind !== "person" || !town.people[card.i]!.bot) return;
      const m = tableFor(town, town.people[card.i]!);
      if (!m) return;
      setCard(null);
      leaveClose();
      meet(town, m);
      follow = true;
      glide = null;
    },
    /**
     * A table's Ranked (Eric, Nov 27): you sit on its stool you're on (or walking to) and the 1 v 1 search opens over the town; the card
     * closes, you stay seated. Nothing if you're not at one of its stools (both were taken: you stand beside it).
     */
    ranked: () => {
      if (card?.kind !== "table" || card.match) return;
      const table = TABLES[card.i]!;
      const g = town.you.walker.goal();
      const stool = table.stools.findIndex((s) => s.c === g.c && s.r === g.r);
      if (stool !== 0 && stool !== 1) return;
      setCard(null);
      cancelMeet(town);
      town.you.sit = true;
      onTableAsk({ kind: "ranked", seat: seatText({ table: table.i, stool, bot: null }) });
    },
    /** A table's Spectate on a ranked game there: its spectator view, to come back to where you stand. */
    watch: () => {
      if (card?.kind !== "table" || !card.match) return;
      const code = card.match;
      setCard(null);
      onTableAsk({ kind: "watch", code, stand: standOf(town.you.walker) });
    },
    /** A table's "Play <bot>": you sit across from the bot waiting there (on your way, or there already); then the game. */
    playSeated: () => {
      if (card?.kind !== "table" || card.bot === undefined) return;
      const bot = town.people[card.bot]!;
      const table = TABLES[card.i]!;
      const g = town.you.walker.goal();
      const yours = table.stools.find((s) => s.c === g.c && s.r === g.r);
      if (!yours || seated(bot) !== table) return;
      meet(town, { bot, table, yours, theirs: bot.walker.here() });
    },
    confirm: () => card && setCard({ ...card, confirm: true }),
    /** A stand-in's Talk (Rolling Dough's guard out front): his card says the boss is inside, a line at random, never the same twice running. */
    talk: () => card?.kind === "boss" && setCard({ ...card, line: pickLine(ZEBRA_OUTSIDE_LINES, card.line ?? null) }),
    /** A home's "Go in" (a shop's: shops/shops.ts): you walk to the square in front of its door, and go in once there (`clerk`: "Go to the tower"). */
    goIn: (i: number, clerk = false) => {
      const h = HOMES[i]!;
      setCard(null);
      leaveClose();
      cancelMeet(town);
      town.you.sit = false;
      const to = spotNear(town, town.you.walker, h.door, false);
        if (!to || !walkWalker(town.you.walker, to)) return;
      goingIn = i;
      goingClerk = clerk;
      follow = true;
      glide = null;
    },
    /** The shop's "Go in" (Dec 2): you walk to its door (or stand there already), and `open` (Shop & crates) runs once you're there. */
    goShop: (open: (x: number, y: number) => void) => {
      if (!SHOP_PLACE) return;
      setCard(null);
      leaveClose();
      cancelMeet(town);
      town.you.sit = false;
      const to = spotNear(town, town.you.walker, SHOP_PLACE.door, false);
      if (!to || !walkWalker(town.you.walker, to)) return;
      goingIn = -1;
      goingShop = open;
      follow = true;
      glide = null;
    },
    /**
     * A boss's "Fight" (its confirm, for a boss with an intro: shops/challenge.ts): where you stand is kept (you come back here after
     * the battle), and you and the boss walk to its home's door, side by side, at a walk (CHALLENGE_FEEL.doorStepMs); you go in together once you're there.
     */
    challenge: (i: number): boolean => {
      const h = HOMES[i]!;
      const boss = town.bosses[i]!;
      const stood = standOf(town.you.walker);
      setCard(null);
      leaveClose();
      cancelMeet(town);
      town.you.sit = false;
      const to = spotNear(town, town.you.walker, h.door, false);
        if (!to || !walkWalker(town.you.walker, to)) return false;
      challengeStand = stood;
      challenging = i;
      boss.held = true;
      // (A calm walk to the door together, at the town's walking pace: not your run. Nov 2, "they both run in… it all happens so quick".)
      town.you.walker.stepMs = CHALLENGE_FEEL.doorStepMs;
      boss.walker.stepMs = CHALLENGE_FEEL.doorStepMs;
      const beside = spotNear(town, boss.walker, to, true);
      if (beside) walkWalker(boss.walker, beside);
      goingIn = i;
      goingClerk = false;
      follow = true;
      glide = null;
      return true;
    },
    /** Where you stood as you challenged a boss (null: no challenge). */
    challengeStand: () => challengeStand,
    /** Where you stand now (the square you're on or stepping onto, the way you face). */
    standNow: () => standOf(town.you.walker),
    /** A challenge started inside a home (Don Dough's): you come back to where you stand in the town now, at its door. */
    standHere: () => void (challengeStand = standOf(town.you.walker)),
    endChallenge,
    /** (Nov 27) The window too narrow on a computer, or (Nov 30) a page over the town: the frames stop (`on`), or go on. */
    squeeze: (on: boolean) => {
      if (on === squeezed) return;
      squeezed = on;
      if (on) {
        finger.stop();
        halt();
      } else {
        dress();
        run();
      }
    },
    /** Inside a shop the town waits (`away`: no frames); coming out, it goes on. */
    pause: () => {
      away = true;
      goingIn = -1;
      finger.stop();
      halt();
    },
    resume: () => {
      away = false;
      // (Out of a building: the view is north again, Eric: "It'll always default back to the normal [view] if you go into a building and
      // come out". Under the black, so nothing is seen to turn.)
      const h = town.you.walker.here();
      base = freshView(turn, look, baseHeading(h.c, h.r, 0));
      heading = turn.to;
      run(false);
      // (Drawn once now, as restoreTown does: a resize inside the building cleared the canvas, and a page over the town (`squeezed`) keeps
      // the frames stopped. Review of #1302, nit 4.)
      if (drawable()) draw(performance.now());
    },
    /** The large map's portraits (TownMap.tsx): each boss home's place, its boss's name (the Walk-up's and the tower's own: the Hidden
     * Boss's is never shown) and its boss's face, as its chip shows it. */
    mapFaces: (): MapFace[] =>
      HOMES.map((h) => {
        const { img, box } = r.chipFace(h);
        return { id: h.id, name: hasFigure(h) ? h.boss : placeName(h.id), x: h.cx, y: h.cy, color: h.color, img, box };
      }),
    /**
     * (Eric, Nov 11: "When you open the mini map, if you tap on one of the bosses' buildings, it'll make your guy run there. And that's
     * it.") The large map's tap on a home: you walk to where a tap on that home in the town would take you (by its door), as that tap
     * walks you; no card (tap the home when you're there).
     */
    walkHome: (id: string) => {
      const home = HOMES.find((h) => h.id === id);
      // (Eric, Nov 27: "if I click on it, it should bring me to the park": the park's middle, as a tap on it in the town walks you.)
      // (Dec 17: the shop's bag, to its door square, as a tap on its front walks you; no card here either.)
      // (Dec 18: the Holiday Dungeon's wreath, while it's open, to the square before its gate.)
      const target: Target | null =
        id === "park" ? { kind: "square", c: Math.round(PARK.c0 + (PARK.w - 1) / 2), r: Math.round(PARK.r1 - (PARK.d - 1) / 2) } : id === "shop" && SHOP_PLACE ? { kind: "square", ...SHOP_PLACE.door } : id === "dungeon" && gate && DUNGEON_PLACE ? { kind: "square", ...DUNGEON_PLACE.door } : home ? { kind: "home", home } : null;
      if (!target || away) return;
      const dest = destFor(town, town.you.walker, target);
      if (!dest) return;
      const b = lockIn(turn, look, performance.now());
      if (b !== null) base = b;
      leaveClose();
      walkOff();
      if (card) setCard(null);
      if (walkWalker(town.you.walker, dest)) {
        follow = true;
        glide = null;
      }
    },
    /** Your pawn's picture as the town draws it (your items on), for the room inside a shop. */
    youArt: () => r.youArt,
    /** The rider you're on as the town draws you (its frames ready), or null: on foot. Inside a shop it comes in with you. */
    youRider: () => r.youRider,
    chip: goChip,
    stop: () => {
      alive = false;
      townClosed.abort();
      contextBack?.();
      baked?.close();
      baked = null;
      eng?.dispose();
      eng = null;
      bare?.dispose();
      bare = null;
      // (Every rider's frames freed: they'd stay in memory into a game otherwise.)
      r.youRider = r.youSoon = null;
      r.riders.clear();
      r.ridersSoon.clear();
      offRiderDrops();
      dropRiders();
      loss.stop();
      offAccount();
      fpsEl?.remove();
      if (FPS === fps) setFps(null);
      recPill?.remove();
      recPanel?.remove();
      unwatchLong?.();
      cards?.stop();
      if (REC === rec) setRec(null);
      halt();
      ro.disconnect();
      document.removeEventListener("visibilitychange", onVisibility);
      removeEventListener("keydown", onKey);
      stopKeys();
      offQuarter();
      offHooks();
      painter.dispose();
      // (Dec 22: an old render's vnode can keep this screen's canvases after it's gone. `shim`'s own `getContext` holds the whole town, so it
      // comes off; both canvases' pixels go too. The town's pictures stayed in memory through every battle: 41 MB, then 53.)
      delete (cv as { getContext?: unknown }).getContext;
      cv.width = cv.height = chipCv.width = chipCv.height = 0;
      if (card?.kind === "boss") town.bosses[card.i]!.held = false;
      detach();
    },
  };
  return api;
}

/** What a table's card asks the town's screen for (Nov 27): to search from that seat ("6.0"), or to watch the ranked game there. */
type TableAsk = { kind: "ranked"; seat: string } | { kind: "watch"; code: string; stand: Stand };
/**
 * How you come into a room (`enterRoom`): by its home's door on the street (the town zooms on the door at `x`, `y` in the box; with a
 * boss's `challenge`, its intro plays in the room; `atKeeper`: you land by its keeper); through a door from another of the home's rooms
 * (`pass`); by a challenge started inside the home (its intro plays in the room you're shown: Don Dough's walk-out); or with the town
 * opening straight into it (`straight`: back from a tower floor, the last town spot; the street not loaded, its card saying `line`).
 * `arrived`: you start just inside the door from the room you left (which room that was); `at`: on this square;
 * `floor`: the Battle Tower's floor room, which floor's; `quiet`: no banner or new music as it shows (the home's rooms are one place).
 */
type Way =
  | { by: "door"; x: number; y: number; challenge?: boolean; atKeeper?: boolean }
  | { by: "pass"; arrived: RoomPart; at?: { c: number; r: number }; floor?: number; quiet?: boolean }
  | { by: "challenge" }
  | { by: "straight"; line: string; arrived?: RoomPart; at?: { c: number; r: number }; floor?: number; atKeeper?: boolean };
/** Where a floor's result takes you back (Town.tsx `towerBack`): the lobby or the floor room, and the climb as it ended (Dec 20: the clerk's lines). */
type TowerBackTo = { lobby: boolean; error: string | null; floor: number; mode: "won" | "out"; lives: number; /** The floor won, as your own climb says. */ cleared?: boolean; /** It cost your climb a life. */ life?: boolean; climb?: ClimbEnd };
/** A building the town can open you straight into (spot.ts): one of this town's homes that is a return point (shops.ts `ShopDef.returnPoint`: the Battle Tower alone, Eric, Dec 9). */
const canStartIn = (home: string): boolean => HOMES.some((h) => h.id === home) && isReturnPoint(home);
/** Where this account's last town spot is kept on this device (a guest's own id too). */
const spotKeyNow = () => spotKey(account().profile?.user.id);

// (Scratch points as classes, not literals: camera.ts `Pt`, Dec 6.)
const POSE = newPose();
/** Why the street town shows a message instead of itself (gl-fail.ts): no WebGL 2 here, or it didn't load after its one reload. */
type TownBroken = "unsupported" | "retry";
/** How long the street town's lost WebGL context may stay lost while the page shows before the street town reloads (it's usually back within a second). */
const LOST_WAIT_MS = 5000;
/** The frame-rate pill's name for each backend. */
const BACKEND_LABEL: Record<Backend, string> = { "2d": "2D", webgl: "WebGL" };
const PA = newPt();
const PB = newPt();

/** How many pixels one square ahead spans at the focus point (dragging down by this much moves the camera a square). */
function rowSpan(r: Renderer): number {
  const v = r.view;
  return proj(v, 0, -0.5, 0, PA) && proj(v, 0, 0.5, 0, PB) ? PA.y - PB.y : v.kf * 0.5;
}

/** A chip's face: a boss's head (`box`, in its first idle frame's pixels), or the Colosseum's crown, filling the round chip. */
function drawFace(c: HTMLCanvasElement, img: HTMLCanvasElement, box: readonly [x: number, y: number, size: number]) {
  const g = c.getContext("2d")!;
  g.clearRect(0, 0, c.width, c.height);
  g.imageSmoothingEnabled = false;
  g.drawImage(img, box[0], box[1], box[2], box[2], 0, 0, c.width, c.height);
}

/**
 * A pawn's picture for its card (Oct 28): its art (the pawn as it stands in the square, items and tint on) cut to what's drawn and set
 * in the middle of a square with a little room round it (the ring is round: a pawn's wide foot would be cut at the corners), as an
 * image's address. Made once as a card opens. Null if there's nothing drawn.
 */
function pawnFace(art: HTMLCanvasElement): string | null {
  const g = art.getContext("2d")!;
  const d = g.getImageData(0, 0, art.width, art.height).data;
  let x0 = art.width;
  let y0 = art.height;
  let x1 = -1;
  let y1 = -1;
  for (let y = 0; y < art.height; y++)
    for (let x = 0; x < art.width; x++)
      if (d[(y * art.width + x) * 4 + 3]! > 24) ((x0 = Math.min(x0, x)), (y0 = Math.min(y0, y)), (x1 = Math.max(x1, x)), (y1 = Math.max(y1, y)));
  if (x1 < 0) return null;
  const w = x1 - x0 + 1;
  const h = y1 - y0 + 1;
  // The figure fills 84% of the square's side, the biggest side of it; the picture is 128 px: crisp on a phone's screen, light to hold.
  const S = 128;
  const k = (S * 0.84) / Math.max(w, h);
  const out = document.createElement("canvas");
  out.width = out.height = S;
  const o = out.getContext("2d")!;
  o.imageSmoothingQuality = "high";
  o.drawImage(art, x0, y0, w, h, (S - w * k) / 2, (S - h * k) / 2, w * k, h * k);
  return out.toDataURL();
}
