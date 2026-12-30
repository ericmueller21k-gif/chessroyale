import type { ComponentChildren, FunctionComponent } from "preact";
import { useEffect, useLayoutEffect, useState } from "preact/hooks";
import type { ItemLook } from "@chessroyale/core";
import { account, onAccountChange } from "../account.ts";
import { FrontFrame, type FrontNav, type FrontPage } from "../components/FrontMenu.tsx";
import type { Stand } from "./world.ts";
import { LoadFailed, lazyGroup } from "../lazy.tsx";
import { pauseEngines } from "../engine.ts";
import { holdOpening } from "../crate-open/cover.ts";

export type { Stand };

/**
 * A game with a town bot, asked for as you both sit down: the seat to come back to ("6.0.3": the table, your stool, the
 * bot; world.ts `seatText`), the bot's name as shown ("Tempo Tess (bot)"), its rating and its crate items (or a
 * sidekick's face). (Plain data:
 * the main bundle never loads the town's code.)
 */
import type { TowerBack } from "./Town.tsx";
import type { TownPages } from "./TownChatTools.tsx";
import type { LeaveTo } from "./LeaveTown.tsx";
export interface BotGameAsk {
  seat: string;
  name: string;
  rating: number;
  look: ItemLook | null;
  /** A sidekick's face (its idle's first frame, an image's address) for its strip, in place of the pawn; null: a pawn. */
  face: string | null;
}

type Props = {
  onBack: () => void;
  /** Leaving for another screen: asked first ("Leave Chess Town?", LeaveTown.tsx); the town's back button and chat sign-up use it. */
  askLeave: (to: LeaveTo, go: () => void) => void;
  /** Away too long (town/afk.ts): out of the town, home, with "You've been dropped from the town". */
  onAway: () => void;
  /** A guest's town time is up and they tapped Sign up: out of the town to the app's sign-in. */
  onSignIn: () => void;
  onBossAlone: (id: string) => void;
  /** A boss with an intro challenged (Alfil, Big Boy, Babur, Puddles): start its battle under its transition; resolves once the battle shows. */
  onBossChallenge: (id: string, stand: Stand | null) => Promise<void>;
  /** The Hidden Boss's room's four go in (hidden-net.ts): the summoning has played to black; into his fight with your pass and seat. */
  onHiddenFight: (lobby: string, pass: string, seat: number, stand: Stand | null) => void;
  onPlayBot: (game: BotGameAsk) => void;
  /** A table's Ranked (Nov 27): you sit at that seat ("6.0") and the 1 v 1 search opens over the town. */
  onRanked: (seat: string) => void;
  /** A table's Spectate on a ranked game there: its spectator view; back to where you stood. */
  onWatchGame: (code: string, stand: Stand) => void;
  /** The search from a table is up over the town (it holds the away clock and the keys). */
  searching: boolean;
  onColosseum: () => void;
  /** The Holiday Dungeon's Enter (the west gate's card, Dec 18): into the dungeon, with where you stand. None: Enter is greyed. */
  onDungeon?: (stand: Stand | null) => void;
  seat: string | null;
  /** Back from a boss's challenge: where you stood as you challenged it. */
  stand: Stand | null;
  /** Back from a Battle Tower floor's match (PR 11b): the town opens in the tower (Town.tsx TowerBack). */
  tower: TowerBack | null;
  /** Your Battle Tower party is over and you didn't leave it (Town.tsx's `partyOver`). */
  partyOver: { text: string; onOk: () => void } | null;
  /** A party's floor on its way in (Town.tsx's `floorWait`). */
  floorWait: { names: () => readonly string[]; leave: () => void } | null;
  /** Back from a table's Spectate, read once as the town opens (Town.tsx's `fromWatch`). */
  fromWatch?: () => boolean;
  /** A phone's bar's Quests, Shop & crates and Friends (Nov 22): each opens over the town (App.tsx's town layer). */
  pages?: TownPages;
};
type Screen = FunctionComponent<Props & { framed: boolean; covered: boolean }>;

/**
 * A computer: 1024 px wide or more with a mouse. The town sits in the front door's frame there (Eric, Oct 29), in the center
 * column's box, between the side menu and the live panel. A phone or a tablet (a tablet on its side included: touch) has the
 * whole screen, as it always had.
 */
export const COMPUTER = "(min-width: 1024px) and (hover: hover) and (pointer: fine)";

type WorldLayer = { page?: FrontPage; node: ComponentChildren; /** A card over the world, which shows round it (PageLayer.tsx `see`). */ see?: boolean } | null;
/**
 * The frame Chess Town and the Holiday Dungeon share (Eric, Dec 22, the dungeon over his whole window: "where's my screen, buddy? The left
 * column, the right column"): on a computer (`COMPUTER`) the front door's side menu and right column with the world in the middle, and
 * `layer` a side menu's page over the middle column (App.tsx townLayer); on a phone the world is the whole screen. App.tsx draws it at one
 * place for both, so the columns stay as they are, the chat too, on the way into the dungeon and back. `slot`: the right column's heading.
 * On a phone `layer` is over the whole screen (PageLayer.tsx), and a new invite or friend request shows under the top bar, as on every
 * other front-door page.
 */
export function WorldFrame({ framed, nav, layer, slot, children }: { framed: boolean; nav: FrontNav; layer: WorldLayer; slot?: string; children: ComponentChildren }) {
  // (Always the one FrontFrame, `bare` on a phone: two different trees closed the town and opened a new one as the window crossed 1024 px,
  // so a climb just started, your walk and any open card were lost. Dec 22, the layout audit's 18.)
  return (
    <FrontFrame page="town" nav={framed ? nav : undefined} layer={layer} slot={slot} bare={!framed}>
      {children}
    </FrontFrame>
  );
}

/** Whether your account is known: the server's answer, and your profile where there are accounts (or none: no server). */
const accountKnown = () => {
  const a = account();
  return !!a.config && (!a.config.accounts || !!a.profile);
};
/** The longest the town waits for your account before it loads without it (ms). */
const ACCOUNT_WAIT_MS = 3000;

/** The town's code and styles. */
const town = lazyGroup(() => import("./Town.tsx"), ["town", "tower", "crates", "locker", "scoresheets"]);

/**
 * The town square's page (/town), loaded when it opens: its code, art and styles are their own chunk, never in the main bundle. Until
 * it arrives (a moment) the page is its plain background: no loading bar; not arriving, it says so, with Try again (lazy.tsx).
 * `onBossAlone`: a boss's card's "Challenge alone", confirmed: out of the town square to the Boss raid screen, that boss's tile picked.
 * `onBossChallenge`: the same for a boss with an intro (Pokémon-gym style: town/shops/challenge.ts), its battle started at once under
 * its transition; `stand`: back from that battle, where you stood. `onPlayBot`: you and a bot sit down at a table, and the game opens;
 * `seat`: back from that game, you sit at that table again, the bot across.
 */
export function TownPage({ framed, layer, ...props }: Props & { framed: boolean; layer: WorldLayer }) {
  const [Town, setTown] = useState<Screen | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    if (failed) return;
    let live = true;
    /** What the town didn't take of your pawn made ready (Town.tsx readyYou), given back as the page closes. */
    let release = () => {};
    // The town shows once your pawn is ready on its ride (Eric, Nov 10: "your rider doesnt appear for a few seconds"), or after a moment
    // (TOWN_FEEL.youWaitMs) without it.
    const load = () =>
      void town.preload().then((m) => {
        if (!live) return;
        if (!m) return setFailed(true);
        const you = m.readyYou();
        release = you.done;
        // (In a task of its own: the town's start isn't added to the long task that composed your ride, Nov 10.)
        void you.ready.then(() => setTimeout(() => live && setTown(() => m.TownScreen)));
      });
    // Your account first (a moment, on a page opened at /town; at once from home): an admin's town has the homes of the bosses in
    // the game for admins first (admin-town.ts), read as the town's code loads. Not waiting past ACCOUNT_WAIT_MS: a town without them.
    if (accountKnown()) load();
    else {
      const go = () => {
        off();
        clearTimeout(timer);
        load();
      };
      const off = onAccountChange(() => accountKnown() && go());
      const timer = setTimeout(go, ACCOUNT_WAIT_MS);
      return () => {
        live = false;
        release();
        off();
        clearTimeout(timer);
      };
    }
    return () => {
      live = false;
      release();
    };
  }, [failed]);
  // (Stockfish's workers end while the town is open and start again as it closes (engine.ts pauseEngines; Nov 27): nothing in the town
  // asks them anything, and back from a battle they were up to four of about 56 MB each beside the town's pictures on a phone, which
  // iOS reloads when a page runs out of memory.)
  useEffect(() => {
    let open = () => {};
    void pauseEngines(new Promise<void>((go) => (open = go)));
    return () => open();
  }, []);
  // (A page over a shop's room stops the room's frames too, as a crate opening does: crate-open/cover.ts, Dec 22. Not a card the room shows
  // round. A layout effect: the room is drawn again in the frame the page goes, never a frame late.)
  const hides = !!layer && !layer.see;
  useLayoutEffect(() => (hides ? holdOpening() : undefined), [hides]);
  if (failed) return <LoadFailed load={town.preload} onLoad={() => setFailed(false)} />;
  return Town ? <Town {...props} framed={framed} covered={!!layer} /> : <div class="screen" />;
}
