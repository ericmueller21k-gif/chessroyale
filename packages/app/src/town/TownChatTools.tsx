/**
 * The town square's header tools (Eric, Oct 28), at the right end of the bar on the "Town square" title's line, a phone's and a
 * computer's alike: a chat icon (two speech bubbles, both green for always on, one for new messages only, none for off; a tap goes
 * to the next of the chat's three modes: always on, new messages only, off) and a gear opening "Town settings" over the town, where the chat's mode is one of three choices,
 * and under it "Chat background" (Eric, Oct 28: a switch for the slight blur behind the chat, always on while the chat shows; off by default).
 * The mode and the background (and their memory on this device) are chat.ts'; the box that shows them is TownChat.tsx.
 * Under them, "Names" (Eric, Oct 28): two choices for who shows a name tag, "Near you" (the default) and "Everyone" (tags.ts; the town's
 * drawing reads it). docs/areas/town-square.md, "The chat log" and "Name tags".
 */
import { useEffect, useLayoutEffect, useState } from "preact/hooks";
import { createPortal } from "preact/compat";
import { OnTop } from "../back-steps.ts";
import { GearIcon } from "../components/MatchMenu.tsx";
import { t, told } from "../i18n/index.ts";
import { CHAT_BACKGROUND_LABEL, CHAT_MODES, CHAT_MODE_CHOICE, CHAT_MODE_LABEL, chatBackground, chatMode, nextChatMode, onChatBackground, onChatMode, setChatBackground, setChatMode, type ChatMode } from "./chat.ts";
import { NAMES_CHOICE, NAMES_LABEL, NAMES_MODES, namesMode, namesNote, onNamesMode, setNamesMode, type NamesMode } from "./tags.ts";
import { mapOn, onMapOn, setMapOn } from "./minimap.ts";
import { DressedPawn, FriendsIcon, GearIcon as HomeGearIcon, ShopIcon } from "../components/FrontDoor.tsx";
import { QuestsBarIcon, QuestsDot } from "../components/QuestsOverlay.tsx";
import { questsForYou } from "../quests.ts";
import { account } from "../account.ts";
import { useAccount } from "../screens/Profile.tsx";
import { friendsBadge, useFriends } from "../friends.ts";
import "./town-chat.css";

/** The chat's mode now, redrawing when it changes (the icon, the sheet and the box all read it here). */
export function useChatMode(): ChatMode {
  const [m, set] = useState(chatMode);
  useEffect(() => {
    set(chatMode());
    return onChatMode(() => set(chatMode()));
  }, []);
  return m;
}

/** The names setting now, redrawing when it changes (the settings sheet reads it here; the town's drawing reads `namesMode()` as it draws). */
export function useNamesMode(): NamesMode {
  const [m, set] = useState(namesMode);
  useEffect(() => {
    set(namesMode());
    return onNamesMode(() => set(namesMode()));
  }, []);
  return m;
}

/** "Chat background" now, redrawing when it changes (the settings sheet and the box both read it here). */
export function useChatBackground(): boolean {
  const [on, set] = useState(chatBackground);
  useEffect(() => {
    set(chatBackground());
    return onChatBackground(() => set(chatBackground()));
  }, []);
  return on;
}

/**
 * Two speech bubbles, drawn small and plain (CSS colors them): both green when the chat is always on, just the top one green (the
 * bottom gray) for new messages only, both gray when it's off (Eric, Oct 28: "make both icons green for the always on chat option,
 * then just one for the middle option"). Eric's picture is the idea; the drawing is ours.
 */
function ChatIcon({ mode }: { mode: ChatMode }) {
  return (
    <svg class="tc-icon" viewBox="0 0 24 24" width="26" height="26" aria-hidden="true">
      <path class={`tc-bub ${mode !== "off" ? "lit" : ""}`} d="M3.5 3h10a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2H8.2L5 14.6V12h-1.5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2z" />
      <path class={`tc-bub ${mode === "always" ? "lit" : ""}`} d="M10.5 10.5h10a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2H19v2.6L15.8 19.5H10.5a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2z" />
      <g class="tc-dots">
        <circle cx="5.7" cy="7.5" r="1" />
        <circle cx="8.5" cy="7.5" r="1" />
        <circle cx="11.3" cy="7.5" r="1" />
        <circle cx="12.7" cy="15" r="0.9" />
        <circle cx="15.5" cy="15" r="0.9" />
        <circle cx="18.3" cy="15" r="0.9" />
      </g>
    </svg>
  );
}

/** The dungeon's map button: a folded map. (The town's turns off in Town settings since Jan 1.) */
function MapIcon() {
  return (
    <svg class="tm-btn-icon lit" viewBox="0 0 24 24" width="24" height="24" aria-hidden="true">
      <path class="tm-btn-sheet" d="M3 6.2 8.6 4l6.8 2.4L21 4.3v13.5l-5.6 2.2-6.8-2.4L3 19.7z" />
      <path class="tm-btn-fold" d="M8.6 4v13.6M15.4 6.4V20" />
      <circle class="tm-btn-dot" cx="12" cy="11.6" r="1.9" />
    </svg>
  );
}

/** A phone's town bar's pages (Nov 22): each opens over the town (App.tsx's town layer). */
export interface TownPages {
  /** Your inventory: the first button, in the town and its buildings, on every device (Eric, Jan 1: "change equipment without leaving the town"). */
  inventory: () => void;
  quests: () => void;
  shop: () => void;
  friends: () => void;
}

/**
 * Home's phone top bar's Quests, Shop & crates and Friends (Home.tsx `.fd-top`: the same icons, order and look; Eric, Nov 22), in a phone's
 * town bar between the chat and the gear. Quests greyed until quests are yours, as home's; Friends with its count of what's new.
 */
function PageButtons({ pages }: { pages: TownPages }) {
  useFriends();
  const news = friendsBadge();
  const questsOn = questsForYou();
  return (
    <>
      <button type="button" class="fd-icon-btn fd-top-quests" aria-label={t("town.quests")} title={questsOn === false ? t("menu.questsSignIn") : t("town.quests")} disabled={questsOn !== true} onClick={pages.quests}>
        <QuestsBarIcon />
        <QuestsDot />
      </button>
      <button type="button" class="fd-icon-btn" aria-label={t("menu.shop")} onClick={pages.shop}>
        <ShopIcon />
      </button>
      <button type="button" class="fd-icon-btn fd-top-friends" aria-label={news ? t("town.friendsNew", { n: news }) : t("menu.friends")} onClick={pages.friends}>
        <FriendsIcon />
        {news > 0 && (
          <span class="fd-news" aria-hidden="true">
            {news}
          </span>
        )}
      </button>
    </>
  );
}

/**
 * The same three in the right column while you're in the Holiday Dungeon (Dec 22), each where it is in the town: the map opens the
 * dungeon's own map, and the town chat's button and the town's settings are greyed until you're back.
 */
export function DungeonTools({ onMap, mapDisabled }: { onMap: () => void; mapDisabled: boolean }) {
  return (
    <div class="town-tools">
      <button type="button" class="town-tool tm-toggle" aria-label={t("dungeon.mapOfDungeon")} title={t("dungeon.openMap")} disabled={mapDisabled} onClick={onMap}>
        <MapIcon />
      </button>
      <button type="button" class="town-tool tc-mode" aria-label={t("dungeon.townChat")} title={t("dungeon.townChatThere")} disabled>
        <ChatIcon mode="off" />
      </button>
      <button type="button" class="town-tool" aria-label={t("dungeon.townSettings")} title={t("dungeon.townSettingsThere")} disabled>
        <GearIcon size={22} />
      </button>
    </div>
  );
}

/** `bar`: a phone's bar, in home's buttons and with home's Quests, Shop & crates and Friends. */
export function TownChatTools({ bar = false, pages }: { bar?: boolean; pages?: TownPages }) {
  const mode = useChatMode();
  useAccount();
  const [open, setOpen] = useState(false);
  const btn = `town-tool${bar ? " fd-icon-btn" : ""}`;
  return (
    <div class="town-tools">
      {pages && (
        <button type="button" class={`${btn} town-pawn`} aria-label={t("menu.inventory")} title={t("menu.inventory")} onClick={pages.inventory}>
          <DressedPawn size="ring" look={account().profile?.locker?.look} own />
        </button>
      )}
      <button type="button" class={`${btn} tc-mode`} data-mode={mode} aria-label={told("town", CHAT_MODE_LABEL[mode])} title={told("town", CHAT_MODE_LABEL[mode])} onClick={() => setChatMode(nextChatMode(mode))}>
        <ChatIcon mode={mode} />
      </button>
      {bar && pages && <PageButtons pages={pages} />}
      {/* (A phone's bar: home's gear, as its other buttons are home's.) */}
      <button type="button" class={btn} aria-label={t("town.settings")} aria-haspopup="dialog" aria-expanded={open} onClick={() => setOpen(true)}>
        {bar ? <HomeGearIcon /> : <GearIcon size={22} />}
      </button>
      {/* (Over everything: on a computer the tools sit in the right column's slot, so the sheet goes to the page's top.) */}
      {open && createPortal(<Settings mode={mode} onClose={() => setOpen(false)} />, document.body)}
    </div>
  );
}

/** "Town settings": a small sheet over the town (the match options' look): the chat's mode as three choices, "Chat background", a switch, and "Names", two choices. A tap outside it, its X or Escape closes it. */
function Settings({ mode, onClose }: { mode: ChatMode; onClose: () => void }) {
  const background = useChatBackground();
  const names = useNamesMode();
  const [map, setMap] = useState(mapOn);
  useLayoutEffect(() => onMapOn(() => setMap(mapOn())), []);
  // (A layout effect: an Escape pressed straight after the open is heard.)
  useLayoutEffect(() => {
    const key = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    addEventListener("keydown", key);
    return () => removeEventListener("keydown", key);
  }, []);
  return (
    <div class="mm-scrim" onClick={onClose}>
      <OnTop close={onClose} />
      <div class="mm-panel" role="dialog" aria-label={t("town.settings")} onClick={(e) => e.stopPropagation()}>
        <div class="mm-head">
          <h2 class="mm-title">{t("town.settings")}</h2>
          <button type="button" class="mm-x" aria-label={t("town.close")} onClick={onClose}>
            <span aria-hidden="true">✕</span>
          </button>
        </div>
        <div class="mm-list" role="radiogroup" aria-label={t("town.chat")}>
          <p class="town-set-head" aria-hidden="true">
            {t("town.chat")}
          </p>
          {CHAT_MODES.map((m) => (
            <button key={m} type="button" class="mm-item town-set-row" role="radio" aria-checked={m === mode} onClick={() => setChatMode(m)}>
              <span class="mm-item-label">{told("town", CHAT_MODE_CHOICE[m])}</span>
            </button>
          ))}
        </div>
        {/* The blur's switch (the same On / Off switch as the match options'), under the chat's modes. */}
        <div class="mm-list">
          <button type="button" class="mm-item" role="switch" aria-checked={background} onClick={() => setChatBackground(!background)}>
            <span class="mm-item-label">{told("town", CHAT_BACKGROUND_LABEL)}</span>
            <span class={`mm-switch${background ? " on" : ""}`} aria-hidden="true">
              {t(background ? "town.on" : "town.modeOff")}
            </span>
          </button>
        </div>
        {/* The small map in the corner (its button was in the bar until Jan 1). */}
        <div class="mm-list">
          <button type="button" class="mm-item" role="switch" aria-checked={map} onClick={() => setMapOn(!map)}>
            <span class="mm-item-label">{t("town.map")}</span>
            <span class={`mm-switch${map ? " on" : ""}`} aria-hidden="true">
              {t(map ? "town.on" : "town.modeOff")}
            </span>
          </button>
        </div>
        {/* Names (Oct 28): who shows a name tag, under Chat. */}
        <div class="mm-list" role="radiogroup" aria-label={told("town", NAMES_LABEL)} aria-describedby="town-names-note">
          <p class="town-set-head" aria-hidden="true">
            {told("town", NAMES_LABEL)}
          </p>
          {NAMES_MODES.map((m) => (
            <button key={m} type="button" class="mm-item town-set-row" role="radio" aria-checked={m === names} onClick={() => setNamesMode(m)}>
              <span class="mm-item-label">{told("town", NAMES_CHOICE[m])}</span>
            </button>
          ))}
          <p class="town-set-note" id="town-names-note">
            {namesNote()}
          </p>
        </div>
      </div>
    </div>
  );
}
