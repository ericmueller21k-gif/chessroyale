import { Fragment, type ComponentChildren } from "preact";
import { t, type Key } from "../i18n/index.ts";
import { Fit } from "./Fit.tsx";
import { useLayoutEffect, useRef } from "preact/hooks";
import { account, limitedGuest } from "../account.ts";
import { friendsBadge, useFriends } from "../friends.ts";
import { liveLineParts, useLive } from "../live.ts";
import { ChessFirst, DressedPawn, GearIcon, LivePart, Logo } from "./FrontDoor.tsx";
import { GlobalChat } from "./GlobalChat.tsx";
import { FriendsBadge, FriendToast } from "./Friends.tsx";
import { AwayNote } from "./AwayNote.tsx";
import { ConfirmEmail } from "./ConfirmEmail.tsx";
import { PasswordCard } from "./PasswordCard.tsx";
import { Pic } from "../home-art/Pic.tsx";
import { ARENA_TOWN_BADGE } from "../home-art/arena-town-badge.ts";
import { GAME_MENU } from "./MatchMenu.tsx";
import { useMedia } from "./QuickChat.tsx";
import { questsForYou } from "../quests.ts";
import { StreakBadge, yourStreak } from "./StreakTrack.tsx";
import { QuestsDot } from "./QuestsOverlay.tsx";
import { TROPHY_PATHS } from "../ladder.ts";
import { useQuiet } from "../scoresheets/focus.ts";

/** Where the computer's side menu can take you. */
export interface FrontNav {
  home: () => void;
  /** Chess Town: the town square (/town; Eric, Oct 26, as Boss Arena; renamed Nov 1). */
  chessTown: () => void;
  /** Solo Boss Mode: the solo boss screen (the tiles, the stage, Boss alone; Eric, Oct 26). */
  soloBoss: () => void;
  friends: () => void;
  /** Daily Quests: home with its quests overlay open (Eric, Nov 10). */
  quests: () => void;
  shop: () => void;
  /** Your inventory: the shop's page on its Inventory tab (Eric, Dec 30: "a shortcut directly to it on the left menu"). */
  inventory: () => void;
  profile: () => void;
  settings: () => void;
  /** Your friends list (the live panel's Friends section, the phone home's line). */
  friendsList: () => void;
  /** The season ladder (/ladder; Eric, Nov 25: "visible from the left panel on desktop"); over the town in the town, as the shop. */
  ladder: () => void;
  /** The HunChess Handbook (Eric, Dec 1: "near the top", on the side menu; its "Chess first ⓘ" under the logo opens it at Chess first). */
  handbook: (section?: string) => void;
  /** The Weekly Cup (Dec 3; docs/areas/events.md): the live or next event's page (/events). */
  events: () => void;
  /** Sign in (the global chat's guests). */
  signIn?: () => void;
}

export type FrontPage = "home" | "town" | "raid" | "queue" | "profile" | "settings" | "shop" | "inventory" | "lobby" | "friends" | "autochess" | "quests" | "ladder" | "handbook" | "events";

const Icon = ({ d, children }: { d?: string; children?: ComponentChildren }) => (
  <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
    {d ? <path d={d} /> : children}
  </svg>
);

/** The crown: Boss Battle's icon (Chess Town has the crest). */
const crown = () => (
  <Icon>
    <path d="M5 20h14M6 20l-1.5-11 4.5 3.5L12 5l3 7.5L19.5 9 18 20" />
  </Icon>
);

/** Your profile's icon with no pawn (a game in Focus mode). */
const person = () => (
  <Icon>
    <circle cx="12" cy="8" r="3.6" />
    <path d="M5 20c0-3.9 3.1-6.5 7-6.5s7 2.6 7 6.5" />
  </Icon>
);

function Item({ k, icon, on, tip, tour, title, disabled, locked, end, onClick }: { k: Key; icon: ComponentChildren; on?: boolean; tip?: boolean; tour?: string; title?: string; disabled?: boolean; locked?: boolean; end?: ComponentChildren; onClick: () => void }) {
  // (`locked`: a guest's, where sign-in is set up (Dec 2): greyed in place, its tap the sign-up prompt (App.tsx's nav), so not disabled.)
  const label = t(k);
  return (
    <button type="button" class={`fd-menu-item${on ? " on" : ""}${locked ? " guest-locked" : ""}`} data-tour={tour} aria-current={on ? "page" : undefined} title={title ?? (tip ? label : undefined)} disabled={disabled} onClick={onClick}>
      <span class="fd-menu-icon">{icon}</span>
      <Fit k={k} />
      {end}
    </button>
  );
}

/**
 * The computer's left column: the logo, where to go, and Settings at the bottom (like the big chess sites). `game`: on a
 * match's screen (GameFrame, Nov 1), where each item leaves the match first (App.tsx), its labels as tooltips.
 */
export function SideMenu({ page, nav, game = false }: { page?: FrontPage; nav: FrontNav; game?: boolean }) {
  const p = account().profile;
  const tip = game;
  const questsOn = questsForYou();
  const guest = limitedGuest();
  // (Focus mode, Dec 30: no pawn on the screen while you play, your own in the menu too.)
  const quiet = useQuiet();
  return (
    <nav class="fd-side" aria-label={t("menu.label")}>
      <Logo onClick={nav.home} />
      {/* (Under the logo on the front door's pages; a game screen's menu is icons beside the board.) */}
      {!game && <ChessFirst onClick={() => nav.handbook("chess-first")} />}
      <div class="fd-menu">
        {/* (Main menu, the home screen (Eric, Nov 22: "instead of making it say play ... home"; then "We don't need to call it home ... Main menu?": it was Play, then briefly Home, which clashed with the results screen's own Home button).
            Not a walkthrough spot: the PLAY slide is home's PLAY button's.) */}
        <Item tip={tip} k="menu.home" on={page === "home" || page === "queue"} onClick={nav.home} icon={<Icon d="M7 4.5v15l12-7.5z" />} />
        {/* (The HunChess Handbook, near the top: Eric, Dec 1.) */}
        <Item
          tip={tip}
          tour="handbook"
          k="menu.handbook"
          on={page === "handbook"}
          onClick={() => nav.handbook()}
          icon={<Icon d="M4 5.5A1.5 1.5 0 0 1 5.5 4H11v16H5.5A1.5 1.5 0 0 1 4 18.5zM20 5.5A1.5 1.5 0 0 0 18.5 4H13v16h5.5a1.5 1.5 0 0 0 1.5-1.5z" />}
        />
        <Item tip={tip} tour="chess-town" k="menu.chessTown" on={page === "town"} locked={guest} title={guest ? t("signin.guestTown") : undefined} onClick={nav.chessTown} icon={<Pic ch={ARENA_TOWN_BADGE} scale={1} class="fd-menu-crest" />} />
        <Item tip={tip} tour="boss-battle" k="menu.bossBattle" on={page === "raid"} onClick={nav.soloBoss} icon={crown()} />
        <Item
          tip={tip}
          tour="play-with-friends"
          k="menu.friends"
          on={page === "lobby"}
          locked={guest}
          title={guest ? t("signin.guestMode") : undefined}
          onClick={nav.friends}
          icon={
            <Icon>
              <circle cx="9" cy="8" r="3.2" />
              <path d="M3 19c0-3.3 2.7-5.5 6-5.5s6 2.2 6 5.5" />
              <circle cx="17" cy="9" r="2.6" />
              <path d="M16 13.6c2.8.2 5 2.2 5 5" />
            </Icon>
          }
        />
        {/* (The season ladder (Eric, Nov 25: "visible from the left panel on desktop"): the ranked modes' standings this season.) */}
        <Item
          tip={tip}
          k="menu.ladder"
          on={page === "ladder"}
          locked={guest}
          onClick={nav.ladder}
          icon={
            <Icon>
              {TROPHY_PATHS.map((d) => (
                <path key={d} d={d} />
              ))}
            </Icon>
          }
        />
        {/* (The Weekly Cup (Dec 3): its live or next event's page. Home's Events card opens its pop-up; a computer moves between pages here.) */}
        <Item
          tip={tip}
          k="menu.events"
          on={page === "events"}
          locked={guest}
          onClick={nav.events}
          icon={
            <Icon>
              <path d="M7.5 2.5l3.2 7M16.5 2.5l-3.2 7M9.5 2.5h5" />
              <circle cx="12" cy="15.5" r="6" />
            </Icon>
          }
        />
        {/* (Daily Quests (Eric, Nov 10): the quests overlay, over home. Greyed until quests are yours, as the phone's top-bar button.) */}
        <Item
          tip={tip}
          tour="quests"
          k="menu.quests"
          title={questsOn === false ? t("menu.questsSignIn") : tip ? t("menu.quests") : undefined}
          on={page === "quests"}
          locked={guest}
          disabled={questsOn !== true && !guest}
          onClick={nav.quests}
          // (Your day streak's flame and count (Dec 4): the streak is in the pop-up this opens. Not on a game's screen, whose menu is icons.)
          end={game ? undefined : <StreakBadge streak={yourStreak(p?.streak)} />}
          // (The green dot on the icon's corner, Dec 17: a quest moved since you last opened them.)
          icon={
            <>
              <Icon>
                <path d="M8 4H6.5A2.5 2.5 0 0 0 4 6.5v13A2.5 2.5 0 0 0 6.5 22h11a2.5 2.5 0 0 0 2.5-2.5v-13A2.5 2.5 0 0 0 17.5 4H16" />
                <rect x="8" y="2" width="8" height="4" rx="1.2" />
                <path d="M8.5 13.2l2.3 2.3 4.2-4.4" />
              </Icon>
              <QuestsDot />
            </>
          }
        />
        <Item
          tip={tip}
          tour="shop"
          k="menu.shop"
          on={page === "shop"}
          locked={guest}
          title={guest ? t("signin.guestShop") : undefined}
          onClick={nav.shop}
          icon={
            <Icon>
              <path d="M5 8h14l-1.2 12H6.2z" />
              <path d="M9 8V6.5a3 3 0 0 1 6 0V8" />
            </Icon>
          }
        />
        {/* (Your inventory, right under the shop (Eric, Dec 30): the same page on its Inventory tab. A backpack: the shop has the bag.) */}
        <Item
          tip={tip}
          k="menu.inventory"
          on={page === "inventory"}
          locked={guest}
          title={guest ? t("signin.guestShop") : undefined}
          onClick={nav.inventory}
          icon={
            <Icon>
              <path d="M9.5 5V4a1.5 1.5 0 0 1 1.5-1.5h2A1.5 1.5 0 0 1 14.5 4v1" />
              <path d="M5 11.5A6.5 6.5 0 0 1 11.5 5h1a6.5 6.5 0 0 1 6.5 6.5V19a2.5 2.5 0 0 1-2.5 2.5h-9A2.5 2.5 0 0 1 5 19z" />
              <path d="M8.5 21.5V16a1.5 1.5 0 0 1 1.5-1.5h4a1.5 1.5 0 0 1 1.5 1.5v5.5M9.5 10h5" />
            </Icon>
          }
        />
        <Item tip={tip} tour="profile" k="menu.profile" on={page === "profile"} onClick={nav.profile} icon={quiet ? person() : <DressedPawn size="ring" look={p?.locker?.look} ride own />} />
      </div>
      <div class="fd-menu fd-menu-end">
        <Item tip={tip} tour="settings" k="menu.settings" on={page === "settings"} onClick={nav.settings} icon={<GearIcon />} />
      </div>
    </nav>
  );
}

/** The right column's top slot: the town's (TOWN and its tools, which Town.tsx draws into it), auto chess's (AUTO CHESS and the round, AutoChess.tsx), else empty (RightPanel). */
export const RIGHT_SLOT_TOOLS = "rc-slot-tools";

/**
 * The computer's right column (Eric's approved mockup, Nov 7: notes/briefs/assets/chat-column-*.png), the same place and size on
 * every front-door page (home and every mode, the queue, the town and its rooms, the pages): flat, no boxes, thin lines between.
 * From the top: a slot of fixed height (in the town "TOWN" with its tools under it; elsewhere empty, so nothing below ever moves),
 * "FRIENDS ›" (opens your friends) and the live line under it, then the global chat (components/GlobalChat.tsx) filling the rest.
 * docs/decisions/2026-11-07-typed-chat-column.md.
 */
export function RightPanel({ onFriends, onSignIn, slot }: { onFriends: () => void; onSignIn?: () => void; slot?: string }) {
  // (A computer's: under 1024 px the column isn't shown, so nothing in it is drawn, fetched or polled.)
  const computer = useMedia("(min-width: 1024px)");
  return computer ? <RightColumn onFriends={onFriends} onSignIn={onSignIn} slot={slot} /> : <aside class="fd-right" aria-label={t("home.live")} />;
}

function RightColumn({ onFriends, onSignIn, slot }: { onFriends: () => void; onSignIn?: () => void; slot?: string }) {
  const live = useLive();
  // (Your friends' news for the badge: requests and invites, refreshed while the column shows.)
  useFriends(true);
  const words = live ? liveLineParts(live) : [];
  const label = words.length ? words.join(", ") : undefined;
  return (
    <aside class="fd-right" aria-label={t("home.live")}>
      <div class="rc-slot">
        {slot && (
          <>
            <h2 class="rc-h">{slot}</h2>
            <div class="rc-tools" id={RIGHT_SLOT_TOOLS} />
          </>
        )}
      </div>
      <div class="rc-sep" />
      <button type="button" class={`rc-h rc-friends${limitedGuest() ? " guest-locked" : ""}`} onClick={onFriends}>
        {t("home.friendsLink")}<FriendsBadge n={friendsBadge()} />
      </button>
      <p class="rc-online" role="status" aria-label={label}>
        <span class={`fd-dot${words.length ? "" : " off"}`} />
        {words.length ? (
          <>
            {words.map((p, i) => (
              <Fragment key={p}>
                {i > 0 && " · "}
                <LivePart text={p} />
              </Fragment>
            ))}
          </>
        ) : (
          " "
        )}
      </p>
      <div class="rc-sep" />
      <GlobalChat onSignIn={onSignIn} />
    </aside>
  );
}

/**
 * A match's screen on a computer with a mouse (Nov 1; from 1024 px since Dec 17, GAME_MENU): the side menu beside it, the match in the rest (game-frame.css). A
 * phone or a tablet has no frame: the screen is as it was.
 */
export function GameFrame({ children, nav, width }: { children: ComponentChildren; nav: FrontNav; /** Coming back into a game: as wide as its frame was, px (the 1 v 1's is its screen's width, centered: match-wait.tsx). */ width?: number }) {
  // (Not on a touch screen: the front door's side menu is shown at 1024 px and wider whatever the pointer, which would move a
  // tablet's screen, so it isn't drawn there. The frame is the same element either way (no box of its own on a phone or a
  // tablet: game-frame.css), so a window that crosses the line keeps its screen mounted.)
  const mouse = useMedia(GAME_MENU);
  const frame = useRef<HTMLDivElement>(null);
  useMenuLabels(frame, mouse);
  return (
    <div class="gm-frame" ref={frame} style={width ? { width: `${width}px` } : undefined}>
      {mouse && <SideMenu nav={nav} game />}
      <div class="gm-main">{children}</div>
    </div>
  );
}

/**
 * The side menu's labels wherever the board keeps its size (Eric, Nov 25: "Why isn't the names on the left appearing there's plenty of
 * space?", then, in this order: "why would this be the case when there's ample room on the right to shrink the chat box in order to make the
 * left menus their necessary size"; docs/decisions/2026-11-25-menu-labels-2.md). On every game screen with a board: (1) the board never
 * shrinks for the menu; (2) the labels show; (3) to make their room the column beside the board narrows first, down to its least, 280 px
 * (board-size.css `--side-w`: every screen's chat lines, emoji row, panel and status still fit there, game-frame.css); (4) icons only where
 * the board would still shrink or leave its column. So the frame tries the labels (`gm-labels`, game-frame.css: 232 px in place of the 80 px
 * icons) and keeps them where the board is the same size and still inside its own column, at every width. A screen without a board (a
 * result page) has the old rule: the labels from 1800 px. Done before the screen is drawn (a layout effect, a resize, the board resizing or
 * a new screen), so nothing is seen to move.
 */
function useMenuLabels(frame: { current: HTMLDivElement | null }, on: boolean) {
  useLayoutEffect(() => {
    const el = frame.current;
    if (!on || !el) return;
    let board: Element | null = null;
    const fit = () => {
      // (A two-board match sizes its boards itself, so it says: TwoBoards.tsx useSizes.)
      if (el.querySelector(".tb-screen")) return;
      // (Coming back into a game, its page before it's in: as its menu was. match-wait.tsx.)
      const wait = el.querySelector<HTMLElement>(".match-wait");
      if (wait) return void el.classList.toggle("gm-labels", wait.dataset.labels === "1");
      const wrap = el.querySelector(".board-area .board-row > .board-wrap");
      const area = wrap?.closest(".board-area");
      if (!wrap || !area) {
        el.classList.toggle("gm-labels", innerWidth >= 1800);
        return;
      }
      const read = () => {
        const a = area.getBoundingClientRect();
        const b = wrap.getBoundingClientRect();
        return { w: b.width, inside: b.left >= a.left - 0.5 && b.right <= a.right + 0.5 };
      };
      el.classList.remove("gm-labels");
      const icons = read();
      el.classList.add("gm-labels");
      const labels = read();
      // (The column beside the board takes the labels' room first: its width is free down to its least, `--side-w`'s 280 px.)
      el.classList.toggle("gm-labels", labels.inside && Math.abs(labels.w - icons.w) < 0.5);
    };
    // (Its board: watched for its size, and found again when the screen changes.)
    const sized = new ResizeObserver(fit);
    const look = () => {
      const now = el.querySelector(".board-area .board-row > .board-wrap");
      if (now === board) return;
      board = now;
      sized.disconnect();
      if (now) sized.observe(now);
      fit();
    };
    const changed = new MutationObserver(look);
    changed.observe(el, { childList: true, subtree: true });
    addEventListener("resize", fit);
    look();
    fit();
    return () => {
      sized.disconnect();
      changed.disconnect();
      removeEventListener("resize", fit);
      el.classList.remove("gm-labels");
    };
  }, [on]);
}

/**
 * The front door's frame: the page's background and its center column. On a computer (1024 px and wider) with `nav`,
 * the side menu on the left and the live panel on the right; on a phone, just the center. (The queue is a state of
 * the home screen, in the same frame: see HomeScreen.) `layer`: a page over the center (Chess Town's on a computer, Nov 22:
 * PageLayer.tsx), its side menu item lit in place of the page's.
 */
export function FrontFrame({ children, page, nav, layer, slot, bare = false, invited = false }: { children: ComponentChildren; page?: FrontPage; nav?: FrontNav; layer?: { page?: FrontPage; node: ComponentChildren } | null; /** The right column's heading, where it isn't the page's own (the dungeon's, in the town's frame). */ slot?: string; /** Its boxes let their contents through (a phone's town, the whole screen): the same tree as the frame's, so what's in it lives on as the window crosses the frame's width. */ bare?: boolean; /** An invite's window is open over home: the account's cards wait for it (Dec 26). */ invited?: boolean }) {
  return (
    <div class={bare ? "fd-bare" : `fd-root${nav ? " framed" : ""}${page ? ` fd-on-${page === "inventory" ? "shop" : page}` : ""}`}>
      {nav && <SideMenu page={layer ? layer.page : page} nav={nav} />}
      <main class={bare ? "fd-bare" : "fd-center"}>
        {children}
        {layer?.node}
      </main>
      {/* (The global chat on every page with the column: it was home's and the town's only, so the queue, 1 v 1's search among them, had none. Nov 7.) */}
      {nav && <RightPanel onFriends={nav.friendsList} onSignIn={nav.signIn} slot={slot ?? (page === "town" ? t("home.townHead") : page === "autochess" ? t("home.autoChessHead") : undefined)} />}
      {/* A new invite or friend request: front-door pages only (never over a match, nor in the queue; nor on the friends page, whose
          list shows them). */}
      {(nav || bare) && page !== "queue" && page !== "friends" && <FriendToast />}
      {/* Back from the town for being away (town/afk.ts): "You've been dropped from the town" on home. */}
      {page === "home" && <AwayNote />}
      {/* The code for an email typed at sign-up or in Settings, and a new password (Dec 24): front-door pages, never a queue or a game. */}
      {(nav || bare) && page !== "queue" && page !== "autochess" && !invited && (
        <>
          <ConfirmEmail />
          <PasswordCard />
        </>
      )}
    </div>
  );
}
