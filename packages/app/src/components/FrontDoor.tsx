import { t } from "../i18n/index.ts";
import { Fragment, type ComponentChildren } from "preact";
import { useEffect, useRef, useState } from "preact/hooks";
import { FRONT_DOOR, divisionTitle, levelOf, levelProgress, sideOfPawn, type ItemLook, type ItemSlot, type WornSlot } from "@chessroyale/core";
import type { HomeRankLine } from "../ranked.ts";
import { Avatar } from "./Items.tsx";
import { account, myPawnColor, onAccountChange } from "../account.ts";
import { liveLineParts, type LiveCounts } from "../live.ts";
import { testSwitchesAllowed } from "../test-switches.ts";
import { closeInner } from "../back-steps.ts";

/**
 * The front door's shared pieces (home, queue, profiles, the desktop frame), in the approved look: dark ground,
 * two panel shades, gold, green for online, Archivo and Archivo Black. Dressed pawns are always the item-builder's
 * Avatar; nothing here draws an item.
 */

/** "Hun" + "Chess" in gold, then ™ (Eric, Dec 1: wherever the wordmark shows; ™ needs no filing, never ®). */
export function Logo({ onClick }: { onClick?: () => void }) {
  const inner = (
    <>
      Hun<span>Chess</span>
      <sup class="fd-tm">™</sup>
    </>
  );
  return onClick ? (
    <button type="button" class="fd-logo" onClick={onClick} aria-label={t("home.logo")}>
      {inner}
    </button>
  ) : (
    <div class="fd-logo">{inner}</div>
  );
}

/**
 * "Chess first ⓘ" under the wordmark (Eric, Dec 1: "a little thing in blue underneath it... the whole thing is clickable, and then it
 * brings up the page"): small, in the link blue, the whole line one tap target at least 44 px tall (its padding, which takes no room:
 * styles.css `.fd-chess-first`). Opens the Handbook at Chess first.
 */
export function ChessFirst({ onClick }: { onClick: () => void }) {
  return (
    <button type="button" class="fd-chess-first" onClick={onClick} aria-label={t("home.chessFirstLabel")}>
      {t("home.chessFirst")}
      <svg viewBox="0 0 16 16" width="13" height="13" aria-hidden="true">
        <circle cx="8" cy="8" r="6.6" fill="none" stroke="currentColor" stroke-width="1.6" />
        <circle cx="8" cy="4.9" r="1" fill="currentColor" />
        <path d="M8 7.2v4.4" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" />
      </svg>
    </button>
  );
}

/**
 * A dressed pawn (the item-builder's Avatar) in a box with room for what sticks out (a weapon, a crown), and an
 * optional shadow under it. `size` picks the box from the stylesheet. `ride` (the profiles, Oct 31; home's pawn and your ring,
 * Nov 1): on its ride, if it has one on, its idle playing, fitted into the same box. `side` is its color (white unless said);
 * `own` (your pawn outside a match, Nov 7): your default color (pawn-color.ts), kept up to date as you change it.
 */
/** One hop of the hero pawn (styles.css, `fd-hop`: 1.8 s). */
const HOP_MS = 1800;

export function DressedPawn({
  look,
  size,
  shadow,
  side = "w",
  own = false,
  ride = false,
  onTap,
  tapLabel,
}: {
  look?: ItemLook;
  size: "hero" | "profile" | "ring" | "card" | "seat" | "side" | "stage" | "avatar";
  shadow?: boolean;
  side?: "w" | "b";
  /** Your pawn: drawn in your default color (pawn-color.ts), which it follows as you change it. */
  own?: boolean;
  ride?: boolean;
  /** A tap on the pawn (Home's card: your inventory). Its own root takes the tap, so the layout is the same. */
  onTap?: () => void;
  tapLabel?: string;
}) {
  const pawn = useRef<HTMLSpanElement>(null);
  const [, redraw] = useState(0);
  useEffect(() => (own ? onAccountChange(() => redraw((n) => n + 1)) : undefined), [own]);
  const pawnSide = own ? sideOfPawn(myPawnColor()) : side;
  // Home's hero pawn hops, on a computer as on a phone, not under reduced motion (Eric: "add the bounce effect every 30
  // seconds like we have in autochess"; Oct 24: it never hopped on a computer, because this check and the hop's CSS were
  // phone-only): the first hop FRONT_DOOR.heroHopFirstSec after it shows, then one every FRONT_DOOR.heroHopEverySec. The
  // timers stop when the pawn goes (home closes).
  useEffect(() => {
    if (size !== "hero") return;
    const canHop = () => !window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    let next: ReturnType<typeof setTimeout>;
    let land: ReturnType<typeof setTimeout>;
    const hop = () => {
      if (canHop()) {
        pawn.current?.classList.add("hop");
        land = setTimeout(() => pawn.current?.classList.remove("hop"), HOP_MS);
      }
      next = setTimeout(hop, FRONT_DOOR.heroHopEverySec * 1000);
    };
    next = setTimeout(hop, FRONT_DOOR.heroHopFirstSec * 1000);
    return () => {
      clearTimeout(next);
      clearTimeout(land);
    };
  }, [size]);
  // (Its items' animations play where the pawn is the focus, Nov 25: your own, bigger than the side menu's ring, and a profile's.)
  const live = own ? size !== "ring" : size === "profile" || size === "avatar";
  const box = (
    <span class="fd-pawn-box">
      {/* (`outlined`: a black pawn gets a thin light edge on the dark page. Dec 22.) */}
      <Avatar look={look} side={pawnSide} ride={ride} live={live} outlined="dark" />
    </span>
  );
  const cls = `fd-pawn fd-pawn-${size}${shadow ? " shadow" : ""}${onTap ? " fd-tap" : ""}`;
  // (Home's hero: the box sits in a pawn-sized wrapper that hops, so the hop moves the pawn and nothing in the layout.)
  const inner = size === "hero" ? <span class="fd-hop">{box}</span> : box;
  if (!onTap) return <span ref={pawn} class={cls} aria-hidden="true">{inner}</span>;
  const key = (e: KeyboardEvent) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      onTap();
    }
  };
  return (
    <span ref={pawn} class={cls} role="button" tabIndex={0} aria-label={tapLabel} onClick={onTap} onKeyDown={key}>
      {inner}
    </span>
  );
}

/** Chat: a speech bubble, drawn as the shop's and friends' icons are (a phone's top bar, Nov 11). */
export const ChatIcon = () => (
  <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
    <path d="M4 5.5h16a1.5 1.5 0 0 1 1.5 1.5v9.5a1.5 1.5 0 0 1-1.5 1.5h-9l-5 4v-4H4A1.5 1.5 0 0 1 2.5 16.5V7A1.5 1.5 0 0 1 4 5.5z" />
  </svg>
);

/** Settings: a gear (the side menu, your profile). */
export const GearIcon = () => (
  <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
    <circle cx="12" cy="12" r="3.2" />
    <path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z" />
  </svg>
);

/** The shop: a bag, drawn as the gear is (the phone's top bar). */
export const ShopIcon = () => (
  <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
    <path d="M5 8h14l-1 12.2a1 1 0 0 1-1 .8H7a1 1 0 0 1-1-.8z" />
    <path d="M9 10V7a3 3 0 0 1 6 0v3" />
  </svg>
);

/** Friends: two people, drawn as the gear is (the phone's top bar). */
export const FriendsIcon = () => (
  <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
    <circle cx="9" cy="8" r="3.2" />
    <path d="M3 19c0-3.3 2.7-5.5 6-5.5s6 2.2 6 5.5" />
    <circle cx="17" cy="9" r="2.6" />
    <path d="M16 13.6c2.8.2 5 2.2 5 5" />
  </svg>
);

export function FdButton({
  children,
  primary,
  danger,
  disabled,
  onClick,
  label,
  title,
  class: cls,
}: {
  children: ComponentChildren;
  primary?: boolean;
  danger?: boolean;
  disabled?: boolean;
  onClick?: () => void;
  label?: string;
  /** A tooltip on a computer. */
  title?: string;
  class?: string;
}) {
  return (
    <button
      type="button"
      class={`fd-btn${primary ? " primary" : ""}${danger ? " danger" : ""}${cls ? ` ${cls}` : ""}`}
      disabled={disabled}
      aria-label={label}
      title={title}
      onClick={onClick}
    >
      {children}
    </button>
  );
}

/**
 * "● 1,234 games played today" (with LIVE_LINE.showOnline, "● 214 online · 1,234 games played today"), from the server (an empty line
 * of the same height until then).
 */
/** One part of the live line, its number in HunChess gold and bold ("1,234" of "1,234 games played today": Eric, Nov 28). */
export function LivePart({ text }: { text: string }) {
  const m = /^([\d.,\u00a0\u202f]+)(.*)$/.exec(text);
  return m ? (
    <>
      <strong class="live-num">{m[1]}</strong>
      {m[2]}
    </>
  ) : (
    <>{text}</>
  );
}

export function LiveLine({ live, stacked }: { live: LiveCounts | null; stacked?: boolean }) {
  const parts = live ? liveLineParts(live) : [];
  if (!parts.length) {
    return (
      <div class="fd-live" aria-hidden="true">
        <span class="fd-dot off" />
        <span class="fd-live-wait">&nbsp;</span>
      </div>
    );
  }
  const label = parts.join(", ");
  // (The computer's side panel: one number to a line.)
  if (stacked) {
    return (
      <div class="fd-live stacked" role="status" aria-label={label}>
        <span class="fd-dot" />
        <span class="fd-live-lines">
          {parts.map((p) => (
            <span key={p}>
              <LivePart text={p} />
            </span>
          ))}
        </span>
      </div>
    );
  }
  return (
    <div class="fd-live" role="status" aria-label={label}>
      <span class="fd-dot" />
      <span class="fd-live-text">
        {parts.map((p, i) => (
          <Fragment key={p}>
            {i > 0 && " · "}
            <LivePart text={p} />
          </Fragment>
        ))}
      </span>
    </div>
  );
}

/** A profile's rating pill: the crowd rating's number ("Rating 1612"), or "No rating yet". (No rank name: since Oct 28 the rank shown is 1 v 1's.) */
export function RatingPill({ rating }: { rating: number | null }) {
  return <span class="fd-pill">{rating === null ? t("home.noRating") : t("home.rating", { n: Math.round(rating) })}</span>;
}


/**
 * The rank line under your name on home (Eric, Oct 28: "we're going with the new ranking system"): your ranked 1 v 1 rank,
 * the tier and division in the tier's color ("Gold III – 45"), "Placement 2/5", or "Unranked" before your first ranked
 * game; a non-breaking space while your account loads (the line keeps its height). An admin's `?rank=` shows that rank.
 */
export function RankLine({ line }: { line: HomeRankLine }) {
  if (!line) return <>{"\u00a0"}</>;
  if (line === "unranked") return <>{t("home.unranked")}</>;
  if (line.placement) return <>{line.label}</>;
  // (The tier and division in its color, then " – 45": the label starts with them, core's divisionTitle.)
  const title = divisionTitle(line);
  return (
    <>
      <span class="fd-rank" style={{ "--tier": line.color }}>
        {title}
      </span>
      {line.label.slice(title.length)}
    </>
  );
}

// The ring round your icon, in the viewBox's own units: the icon's 38 px, a 2 px gap and the 2 px ring, so the ring's middle
// is 3 px out from the icon (a 13 radius round the icon's 10). Its length is worked out here so the fill needs no pathLength.
const RING = 46;
const RING_R = 13;
const RING_LEN = 4 * (RING - 2 - 2 * RING_R) + 2 * Math.PI * RING_R;
const RING_PATH = `M${RING / 2} 1H${RING - 1 - RING_R}A${RING_R} ${RING_R} 0 0 1 ${RING - 1} ${1 + RING_R}V${RING - 1 - RING_R}A${RING_R} ${RING_R} 0 0 1 ${RING - 1 - RING_R} ${RING - 1}H${1 + RING_R}A${RING_R} ${RING_R} 0 0 1 1 ${RING - 1 - RING_R}V${1 + RING_R}A${RING_R} ${RING_R} 0 0 1 ${1 + RING_R} 1H${RING / 2}`;

/**
 * Your level on home (Nov 9: real, from your XP; it was an admin's placeholder, Oct 28): a thin green ring round your icon, filled
 * clockwise from the top to your share of the level over a faint track, and "LVL 7" above it. Both sit outside the icon's box
 * (styles.css, `fd-level`), so home is the same size and shape with or without them.
 */
export function LevelRing({ xp }: { xp: number }) {
  const level = levelOf(xp);
  const progress = levelProgress(xp);
  return (
    <>
      <span class="fd-level">{t("home.level", { n: level })}</span>
      <svg class="fd-level-ring" viewBox={`0 0 ${RING} ${RING}`} aria-hidden="true" focusable="false">
        <path class="track" d={RING_PATH} />
        <path class="fill" d={RING_PATH} stroke-dasharray={`${(progress * RING_LEN).toFixed(2)} ${RING_LEN.toFixed(2)}`} />
      </svg>
    </>
  );
}

/** The order worn items are listed in (a ride last, Oct 31; an outfit first, Nov 10: with one on, only it and eyewear show). */
export const WORN_ORDER: readonly WornSlot[] = ["outfit", "skin", "head", "face", "weapon", "ride"];

/**
 * The 44 px back button at the top left of a front-door page. One screen back (Eric, Dec 21): an inner view open on top (a crate's page)
 * closes first; else its own `onClick` (a page's `pageBack`: the step before, else its parent).
 */
export function BackButton({ onClick, label = t("common.back") }: { onClick: () => void; label?: string }) {
  return (
    <button type="button" class="fd-back" aria-label={label} onClick={() => closeInner() || onClick()}>
      <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <path d="M15 5l-7 7 7 7" />
      </svg>
    </button>
  );
}

