import { rich } from "../i18n/rich.ts";
import { t, type Key } from "../i18n/index.ts";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "preact/hooks";
import { BackStep } from "../back-steps.ts";
import type { ComponentChildren } from "preact";
import { pawnColorOf, rankView, sideOfPawn, type RankView } from "@chessroyale/core";
import { BackButton, DressedPawn } from "../components/FrontDoor.tsx";
import { BossArt } from "../components/BossPortrait.tsx";
import { Fit } from "../components/Fit.tsx";
import { FriendsBadge, InviteButton, useProfileActions } from "../components/Friends.tsx";
import { lazyGroup } from "../lazy.tsx";
import { onTradesChange, openTradeWith, tradesWaiting, tradingOn } from "../trades.ts";
import { useRedrawOn } from "../hooks.ts";
import { ItemArt } from "../components/Items.tsx";
import { SheetMark } from "../scoresheets/etchings.tsx";
import { Recent, RecluseForms, ReportSheet, TowerBests, WearingRows } from "../components/ProfileParts.tsx";
import { RankEmblem } from "../components/RankEmblem.tsx";
import { RankTap } from "../components/DuelRankPill.tsx";
import { Sheet } from "../components/Sheet.tsx";
import { SELECT_TINT } from "../characters/boss-select.ts";
import { account, failureOf, fetchProfile, onAccountChange, type AccountFailure, type PublicProfile } from "../account.ts";
import { AccountTrouble, PAGE_TROUBLE } from "../components/AccountTrouble.tsx";
import { useAskAgain } from "../ask-again.ts";
import type { ProfileTarget } from "../profile-nav.ts";
import { yourRankShown } from "../ranked.ts";
import { pgnHref } from "../pgn-download.ts";
import {
  modeStats,
  RANKED_MODES,
  RECENT_SHOWN,
  hasOwnIcon,
  levelLine,
  streakLine,
  peakLine,
  rankedState,
  recentRows,
  recordText,
  seenLine,
  streakText,
  tierTitle,
  tileWeight,
  winRate,
  wornTiles,
  type RankedModeId,
  type RecentRow,
} from "../public-profile.ts";
import { Flame } from "../components/StreakFire.tsx";
import { Glyph } from "../components/Glyph.tsx";
import { legacyIconGlyph } from "../glyph-art.ts";
import "../public-profile.css";

/** The trade page: its own chunk, asked for with the trade itself (Dec 24). */
const trades = lazyGroup(() => import("../components/Trade.tsx"), ["trades", "crates", "locker", "scoresheets"]);
const TradeLayer = trades.screen("TradeLayer", "over");

/**
 * The public profile (docs/decisions/2026-10-28-public-profile.md; Eric's mockup, Oct 28): the one page everyone has, the same
 * for every viewer. A tap on another player's name or face opens it; yours opens it from "View public profile" at the top of
 * your own profile, with Challenge and Add Friend greyed and, in •••'s place, a tab that says so and the way to your own page (Dec 30). Nothing private is ever on it: no email, sign-in method, age,
 * the hidden 1 v 1 rating or fair-play details. Classes start with `pp-`.
 *
 * Nothing hidden, nothing shifts (docs/rules/eric.md): the page takes the same room while it loads (the same markup, its
 * text clear on gray bars) and after; the Ranked Standing card is one height in every mode of its menu; the level line, the
 * note line and the cards' lists keep their height when empty.
 */

// ---------------- Icons ----------------

const Svg = ({ children, size = 22, fill = "none", stroke = "currentColor", width = 2 }: { children: ComponentChildren; size?: number; fill?: string; stroke?: string; width?: number }) => (
  <svg viewBox="0 0 24 24" width={size} height={size} fill={fill} stroke={stroke} stroke-width={width} stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">
    {children}
  </svg>
);

const Dots = () => (
  <Svg fill="currentColor" stroke="none">
    <circle cx="5" cy="12" r="2" />
    <circle cx="12" cy="12" r="2" />
    <circle cx="19" cy="12" r="2" />
  </Svg>
);
const ChevronDown = () => (
  <Svg size={16} width={2.4}>
    <path d="M6 9l6 6 6-6" />
  </Svg>
);
const ChevronRight = () => (
  <Svg size={16} width={2.4}>
    <path d="M9 5l7 7-7 7" />
  </Svg>
);
/** Two arrows passing each other: a trade. */
const TradeArrows = () => (
  <Svg size={22} width={2.2}>
    <path d="M4 8h14l-4-4" />
    <path d="M20 16H6l4 4" />
  </Svg>
);
/** Two swords crossed: a blade each from the top corners, a crossguard and a grip with its pommel at the bottom. */
const Swords = () => (
  <Svg size={24} fill="currentColor" width={1.4}>
    <path d="M3 3l4.2.8 8.3 8.5-3.2 3.2L3.8 7.2z" />
    <path d="M21 3l-4.2.8-8.3 8.5 3.2 3.2 8.5-8.3z" />
    <path d="M10.5 17.5l6.5-6.5M13.5 17.5L7 11" fill="none" stroke-width="2.2" />
    <path d="M15.5 15.5l3.2 3.2M8.5 15.5l-3.2 3.2" fill="none" stroke-width="2.4" />
    <circle cx="19.8" cy="19.8" r="1.4" />
    <circle cx="4.2" cy="19.8" r="1.4" />
  </Svg>
);
const PersonPlus = () => (
  <Svg size={24}>
    <circle cx="9" cy="8" r="3.6" />
    <path d="M2.5 20c0-3.6 2.9-6 6.5-6s6.5 2.4 6.5 6" />
    <path d="M19 8v6M16 11h6" />
  </Svg>
);
const Trophy = () => (
  <Svg size={22} fill="var(--fd-gold)" stroke="color-mix(in srgb, var(--fd-gold) 50%, #000)" width={1.6}>
    <path d="M7 4h10v5a5 5 0 0 1-10 0z" />
    <path d="M7 6H4v1.5A3 3 0 0 0 7 10.5M17 6h3v1.5a3 3 0 0 1-3 3" />
    <path d="M12 14v3M9 20h6M10 17h4v3h-4z" />
  </Svg>
);
const Clock = () => (
  <Svg size={22}>
    <circle cx="12" cy="12" r="9" />
    <path d="M12 7v5l3 2" />
  </Svg>
);
const Shirt = () => (
  <Svg size={22} fill="var(--fd-gold)" stroke="color-mix(in srgb, var(--fd-gold) 50%, #000)" width={1.6}>
    <path d="M8 3L3 6l2.5 4L8 9v12h8V9l2.5 1L21 6l-5-3a4 4 0 0 1-8 0z" />
  </Svg>
);
const ModeIcon = ({ mode }: { mode: "crowd" | "squads" | "classic" }) =>
  mode === "crowd" ? (
    <Svg size={20}>
      <circle cx="9" cy="8" r="3" />
      <path d="M3 19c0-3.2 2.7-5.2 6-5.2s6 2 6 5.2" />
      <circle cx="17" cy="9" r="2.4" />
      <path d="M16 13.8c2.7.2 5 2 5 5" />
    </Svg>
  ) : mode === "squads" ? (
    <Svg size={20}>
      <path d="M12 3l8 3v5.5c0 4.5-3.2 8-8 9.5-4.8-1.5-8-5-8-9.5V6z" />
    </Svg>
  ) : (
    <span class="pp-glyph" aria-hidden="true">
      <Glyph id="pawn" />
    </span>
  );

// ---------------- A small menu ----------------

/**
 * A button that opens a small menu under it (over the page: nothing moves). A tap outside, Escape or a choice closes it.
 * Its items are `role="menuitem"` (or "menuitemradio") buttons; `children` gets `close`.
 */
function Menu({
  label,
  trigger,
  triggerClass,
  align = "left",
  disabled,
  children,
}: {
  label: string;
  trigger: ComponentChildren;
  triggerClass: string;
  align?: "left" | "right";
  disabled?: boolean;
  children: (close: () => void) => ComponentChildren;
}) {
  const [open, setOpen] = useState(false);
  const button = useRef<HTMLButtonElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const close = () => {
    setOpen(false);
    button.current?.focus();
  };
  // (A layout effect: the keys work from the very frame the menu shows in.)
  useLayoutEffect(() => {
    if (!open) return;
    const items = () => [...(list.current?.querySelectorAll<HTMLElement>('[role^="menuitem"]:not(:disabled)') ?? [])];
    items()[0]?.focus();
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        close();
      } else if (e.key === "ArrowDown" || e.key === "ArrowUp") {
        e.preventDefault();
        const all = items();
        const at = all.indexOf(document.activeElement as HTMLElement);
        all[(at + (e.key === "ArrowDown" ? 1 : all.length - 1)) % all.length]?.focus();
      }
    };
    document.addEventListener("keydown", key, true);
    return () => document.removeEventListener("keydown", key, true);
  }, [open]);
  // (A menu left open on a page that has gone greyed, say a new page's load.)
  useEffect(() => {
    if (disabled) setOpen(false);
  }, [disabled]);
  return (
    <div class="pp-menu-wrap">
      <button ref={button} type="button" class={triggerClass} aria-label={label} aria-haspopup="menu" aria-expanded={open} disabled={disabled} onClick={() => setOpen(!open)}>
        {trigger}
      </button>
      {open && (
        <>
          <BackStep onClose={close} />
          <div class="pp-menu-scrim" onClick={() => setOpen(false)} />
          <div ref={list} class={`pp-menu ${align}`} role="menu" aria-label={label}>
            {children(close)}
          </div>
        </>
      )}
    </div>
  );
}

// ---------------- The picture ----------------

/**
 * Their dressed pawn in a circle. Behind it their icon, filling the circle, blurred and faded (Eric: "whatever you design for
 * your icon will be there… it should be like faded or blurred"); with no icon of their own (the default pawn), the theme's
 * light yellow. A green dot at the lower right while they're online (never when they hide it).
 */
function Picture({ p, loading }: { p: PublicProfile | null; loading: boolean }) {
  const icon = p?.icon;
  const own = hasOwnIcon(icon);
  return (
    <div class="pp-avatar">
      <span class="pp-circle" data-backdrop={loading ? "loading" : own ? "icon" : "default"}>
        {own &&
          (icon.startsWith("data:image/png") ? (
            <img class="pp-backdrop" src={icon} alt="" draggable={false} />
          ) : (
            <span class="pp-backdrop pp-backdrop-emoji" aria-hidden="true">
              <Glyph id={legacyIconGlyph(icon)} />
            </span>
          ))}
        {!loading && <DressedPawn size="avatar" ride look={p?.look} side={sideOfPawn(pawnColorOf(p?.pawn))} own={own} />}
      </span>
      {p?.online && !p.hidden && <span class="pp-online" role="img" aria-label={t("profile.online")} />}
    </div>
  );
}

// ---------------- Ranked Standing ----------------

/** A plain badge where the emblem goes (placements, or no games yet): a shield, with what it says inside. It fills the emblem's box. */
function PlainBadge({ text }: { text: string }) {
  return (
    <span class="pp-badge" aria-hidden="true">
      <svg viewBox="0 0 48 48" preserveAspectRatio="xMidYMid meet">
        <path d="M24 4l17 6v12c0 10-7 17-17 22C14 39 7 32 7 22V10z" />
      </svg>
      <span>{text}</span>
    </span>
  );
}

function RankedCard({ p, own, loading, wide }: { p: PublicProfile | null; own: boolean; loading: boolean; wide: boolean }) {
  const [mode, setMode] = useState<RankedModeId>("1v1");
  const current = RANKED_MODES.find((m) => m.id === mode)!;
  const banned = !!p?.banned;
  // (The picked mode's entry: 1 v 1's record, or 50 v 50's or Squads' (R2, Dec 5); null: that mode's rank isn't shown right now.)
  const entry = modeEntry(p, mode, own);
  const rank = entry?.rank ?? rankView(null);
  const state = loading ? "ranked" : rankedState(rank, banned);
  const shown = state !== "banned" && (loading || !!entry);
  const resting = !loading && state !== "banned" && !entry;
  const title = state === "unranked" ? t("profile.unranked") : tierTitle(rank);
  // (Rank points: none in placements or before a first game.)
  const rp = loading ? "00" : rank.placement ? null : String(rank.points);
  const sk = loading ? " sk" : "";
  return (
    <section class="pp-panel pp-ranked" aria-labelledby="pp-ranked-title">
      <div class="pp-panel-head">
        <h2 class="pp-h" id="pp-ranked-title">
          {t("profile.rankedStanding")}
        </h2>
        <Menu label={t("profile.rankedMode", { mode: current.label() })} triggerClass="pp-mode" trigger={<>{current.label()}<ChevronDown /></>} disabled={loading || banned}>
          {(close) =>
            RANKED_MODES.map((m) => (
              <button
                key={m.id}
                type="button"
                role="menuitemradio"
                aria-checked={m.id === mode}
                class="pp-menu-item"
                onClick={() => {
                  setMode(m.id);
                  close();
                }}
              >
                {m.label()}
              </button>
            ))
          }
        </Menu>
        <span class="pp-season">{t("common.season", { n: 1 })}</span>
      </div>
      {/* (Every layer sits in one cell, so the card keeps one height in every mode: each mode's rank uses the same layer.) */}
      <div class="pp-body">
        <div class={`pp-layer pp-one${shown ? "" : " off"}`} data-mode={mode} aria-hidden={shown ? undefined : "true"}>
          <div class="pp-rk-main">
            {/* (Your own rank opens the ranks: a clear button over the emblem and its words, so nothing about them changes.) */}
            {own && shown && !loading && <RankTap rank={rank} mode={mode === "1v1" ? null : mode === "50v50" ? "crowd" : "squads"} shown={title} class="pp-rk-tap" />}
            {/* (The emblem's art in whole steps of its 48 px: 96 on a phone, 144 on a computer; the card's CSS shows it at the mockup's size.) */}
            <span class="pp-emblem">{loading ? null : state === "ranked" ? <RankEmblem rank={rank} scale={wide ? 3 : 2} /> : <PlainBadge text={state === "placement" ? `${rank.placement!.played}/${rank.placement!.of}` : "?"} />}</span>
            <div class="pp-rk-words">
              <span class="pp-cap">{t("profile.currentTier")}</span>
              <strong class={`pp-tier${sk}`}>{loading ? "Platinum III" : title}</strong>
              <span class={`pp-rp${sk}`}>
                {(loading || rp) && (
                  <>
                    <Trophy />
                    <span>
                      {rich("common.rankFrom", { n: <b>{rp}</b> })}
                    </span>
                  </>
                )}
              </span>
              <span class={`pp-peak${sk}`}>{loading ? t("profile.peak", { rank: "Platinum III" }) : peakLine(entry?.peak)}</span>
            </div>
          </div>
          <div class="pp-stats">
            {(entry && !loading ? entry.stats : duelStats("00%", "00 – 00", "0")).map(([v, k]) => (
              <div key={k} class="pp-stat">
                <strong class={sk}>{v}</strong>
                <span>{k}</span>
              </div>
            ))}
          </div>
        </div>
        {resting && (
          <div class="pp-layer pp-center">
            <p class="pp-soon">{t("profile.notRankedNow")}</p>
          </div>
        )}
        {state === "banned" && (
          <div class="pp-layer pp-center">
            <span class="fd-pill fp-banned">{t("profile.banned")}</span>
          </div>
        )}
      </div>
    </section>
  );
}

/** A 1 v 1 record's three stats (while the page loads: zeros, clear on gray bars). */
const duelStats = (rate: string, record: string, streak: string): readonly (readonly [string, string])[] => [
  [rate, t("profile.winRate")],
  [record, t("profile.winsLosses")],
  [streak, t("profile.winStreak")],
];

/**
 * The card's entry for a mode: its rank, peak and three stats. 1 v 1: win rate, W / L and the win streak (your own: an admin's `?rank=`
 * in its place). 50 v 50 and Squads (R2, Dec 5): matches, 1st places and the share of 1st places. Null: that mode's rank isn't on the
 * profile (banned, an older server, or the mode's rank resting).
 */
function modeEntry(p: PublicProfile | null, mode: RankedModeId, own: boolean): { rank: RankView; peak: RankView | null | undefined; stats: readonly (readonly [string, string])[] } | null {
  if (!p) return null;
  if (mode === "1v1") {
    const r = p.ranked1v1;
    const real = r?.rank ?? rankView(null);
    return {
      rank: own ? yourRankShown(real) : real,
      peak: r?.peak,
      stats: duelStats(winRate(r?.wins ?? 0, r?.games ?? 0), recordText(r?.wins ?? 0, r?.losses ?? 0), streakText(r ? r.streak : 0)),
    };
  }
  const m = mode === "50v50" ? p.crowdRank : p.squadsRank;
  if (!m) return null;
  return { rank: m.rank, peak: m.peak, stats: modeStats(m) };
}

// ---------------- Recent Matches ----------------

function Face({ face }: { face: RecentRow["face"] }) {
  if (face.kind === "pawn")
    return (
      <span class="pp-face">
        <DressedPawn size="seat" look={face.look} />
      </span>
    );
  if (face.kind === "boss") {
    return (
      <span class="pp-face pp-face-boss" style={{ "--bs-tint": SELECT_TINT[face.id ?? ""] ?? "#8a8f9a" }}>
        {face.id ? <BossArt boss={{ id: face.id, name: face.name, icon: face.icon }} /> : <Glyph id="crown" />}
      </span>
    );
  }
  return (
    <span class="pp-face pp-face-mode">
      <ModeIcon mode={face.mode} />
    </span>
  );
}

const PLACEHOLDER_ROW: RecentRow = {
  key: "",
  at: 0,
  face: { kind: "mode", mode: "classic" },
  pill: { text: "WIN", tone: "win" },
  title: "vs. Playername",
  sub: "Ranked · 2h ago",
  rp: { text: "+18", tone: "none" },
};

/**
 * A 1 v 1 game's Download PGN on your own page (Eric, Dec 13: "it's in your match history ... download the move list"). Every row on your own
 * page keeps its room: a 1 v 1 game whose moves are no longer kept shows it greyed with why; another mode's game, which has no PGN, an
 * empty slot of the same size.
 */
function PgnSlot({ row }: { row: RecentRow }) {
  if (!row.pgn) return <span class="pp-pgn pp-pgn-none" aria-hidden="true" />;
  if (!row.pgn.kept)
    return (
      <span class="pp-pgn" role="link" aria-disabled="true" title={t("profile.pgnGone")}>
        {t("profile.pgn")}
      </span>
    );
  return (
    <a class="pp-pgn" href={pgnHref(row.pgn.game)} download aria-label={t("profile.pgnDownload", { title: row.title })} data-testid="pp-pgn">
      {t("profile.pgn")}
    </a>
  );
}

function RecentCard({ rows, loading, onAll, none, own = false }: { rows: RecentRow[]; loading: boolean; onAll: () => void; none: boolean; own?: boolean }) {
  const list = loading ? Array.from({ length: RECENT_SHOWN }, (_, i) => ({ ...PLACEHOLDER_ROW, key: `sk${i}` })) : rows;
  return (
    <section class="pp-panel pp-recent" aria-labelledby="pp-recent-title">
      <div class="pp-panel-head">
        <span class="pp-ico">
          <Clock />
        </span>
        <h2 class="pp-h" id="pp-recent-title">
          {t("profile.recentMatches")}
        </h2>
        <button type="button" class="pp-all" disabled={loading || none} onClick={onAll}>
          {t("profile.viewAll")} <ChevronRight />
        </button>
      </div>
      <ol class="pp-rows">
        {list.map((r) => (
          <li key={r.key} class={`pp-row${loading ? " sk-row" : ""}`}>
            <span class={`pp-pill ${r.pill.tone}`}>{r.pill.text}</span>
            {loading ? <span class="pp-face" /> : <Face face={r.face} />}
            <span class="pp-row-text">
              <strong>{r.title}</strong>
              <span>{r.sub}</span>
            </span>
            {/* (The Hidden Boss's row: his three forms in the RP change's place, a 1 v 1's alone.) */}
            {r.forms !== undefined ? <RecluseForms beaten={r.forms} class="pp-forms" /> : <span class={`pp-rpchange ${r.rp.tone}`}>{r.rp.text}</span>}
            {own && !loading && <PgnSlot row={r} />}
          </li>
        ))}
        {!loading && none && <li class="pp-empty">{t("profile.noMatches")}</li>}
      </ol>
    </section>
  );
}

// ---------------- Equipped Cosmetics ----------------

function CosmeticsCard({ p, loading, onAll, onItem }: { p: PublicProfile | null; loading: boolean; onAll: () => void; onItem: (slot: string) => void }) {
  const tiles = p ? wornTiles(p.look) : [];
  return (
    <section class="pp-panel pp-cosmetics" aria-labelledby="pp-cosmetics-title">
      <div class="pp-panel-head">
        <span class="pp-ico">
          <Shirt />
        </span>
        <h2 class="pp-h" id="pp-cosmetics-title">
          {t("profile.equippedCosmetics")}
        </h2>
        <button type="button" class="pp-all" disabled={loading || !tiles.length} onClick={onAll}>
          {t("profile.viewAll")} <ChevronRight />
        </button>
      </div>
      {/* (One row of three tiles, or of four when four are worn: the card is one size whatever is worn.) */}
      <div class={`pp-tiles n${Math.max(3, tiles.length)}`}>
        {loading &&
          [0, 1, 2].map((i) => (
            <div key={i} class="pp-tile sk-tile">
              <span class="pp-tile-art" />
              <span class="pp-tile-text">
                <strong>Pirate Hat</strong>
                <span>Head · Opal</span>
                <span class="pp-rarity">Legendary</span>
              </span>
            </div>
          ))}
        {tiles.map((w) => {
          // (An item with etchings, Dec 30: the Inventory's mark on its picture, and a tap shows them. The same tile otherwise.)
          const etched = !!p?.etchings?.[w.slot]?.length;
          const Tile = etched ? "button" : "div";
          return (
          <Tile key={w.slot} class="pp-tile" style={`--w:${tileWeight(w.line)}`} {...(etched ? { type: "button" as const, "aria-label": `${w.name}, ${w.line}. ${t("scoresheets.has")}`, onClick: () => onItem(w.slot) } : {})}>
            <span class="pp-tile-art" aria-hidden="true">
              <ItemArt def={w.def} finish={w.finish} live />
              {etched && <SheetMark />}
            </span>
            <span class="pp-tile-text">
              <strong>{w.name}</strong>
              <span>{w.line}</span>
              <span class="pp-rarity" style={{ background: w.tier.color }}>
                {w.tier.name}
              </span>
            </span>
          </Tile>
          );
        })}
        {!loading && !tiles.length && <p class="pp-nothing">{t("profile.nothingEquipped")}</p>}
      </div>
    </section>
  );
}

// ---------------- Sheets ----------------

// (`Sheet`: components/Sheet.tsx, shared with the 1 v 1 Ranks pop-up since Nov 26.)

// ---------------- The page ----------------

/** The page is two columns from this wide (its own width, so it holds in the computer's frame and not in a narrower one). */
const WIDE_FROM = 744;

export function PublicProfileScreen({ target, onBack, onPrivate, match }: { target: ProfileTarget; onBack: () => void; /** Yours: to your own page. */ onPrivate: () => void; /** Opened during an online match: its lobby's code (a report made here is about this match). */ match?: string }) {
  useRedrawOn(onAccountChange);
  const { profile: me } = account();
  const uid = target.uid ?? (target.you ? me?.user.id : undefined);
  const own = !!me && uid === me.user.id;
  // (Yours from the first draw, before your account has loaded.)
  const yours = own || !!target.you;
  const [fetched, setFetched] = useState<PublicProfile | null>(null);
  const [error, setError] = useState<{ why: AccountFailure; none?: string } | null>(null);
  const [asks, setAsks] = useState(0);
  const [sheet, setSheet] = useState<null | "report" | "matches" | "cosmetics" | { item: string }>(null);
  // Yours reloads when your account changes (a new name or icon, something new to wear).
  const version = own ? `${me?.user.name}|${me?.user.icon}|${JSON.stringify(me?.locker?.look ?? {})}` : "";
  useEffect(() => {
    if (!uid) return;
    let live = true;
    fetchProfile(uid)
      .then((x) => live && (setFetched(x), setError(null)))
      // (Refused, no such player say: the server's line, and nothing to try again.)
      .catch((e: Error & { status?: number }) => live && setError({ why: failureOf(e), ...(e.status && e.status < 500 ? { none: e.message } : {}) }));
    return () => {
      live = false;
    };
  }, [uid, version, asks]);
  const again = async () => setAsks((n) => n + 1);
  useAskAgain(!!error && !error.none, again);
  const p = fetched && fetched.id === uid ? fetched : null;
  const loading = !p;
  const act = useProfileActions(uid ?? "", p?.name ?? target.name);
  const now = useMemo(() => Date.now(), [p]);

  // Two columns when the page is wide enough (measured here once, as it opens and when it's resized, not by the window).
  const root = useRef<HTMLDivElement>(null);
  const [wide, setWide] = useState(false);
  useLayoutEffect(() => {
    const el = root.current;
    if (!el) return;
    const measure = () => setWide(el.clientWidth >= WIDE_FROM);
    measure();
    if (typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const name = p?.name ?? target.name;
  // (Friend trades: the open trade with them, its page over this one; the count of theirs waiting for you on the button.)
  const [trade, setTrade] = useState<{ id: string; framed: boolean } | null>(null);
  const [trading, setTrading] = useState(false);
  useRedrawOn(onTradesChange);
  const waiting = uid ? tradesWaiting(uid) : 0;
  const startTrade = async (button: HTMLElement) => {
    if (!uid) return;
    // (A computer's frame under the profile: the trade page takes its middle column, the side menu and the right column staying.)
    const framed = !!button.closest(".fd-root.framed") && matchMedia("(min-width: 1024px)").matches;
    setTrading(true);
    try {
      void trades.preload();
      const r = await openTradeWith(uid);
      setTrade({ id: r.trade.id, framed });
    } catch (e) {
      act.setNote(e instanceof Error ? e.message : t("profile.failed"));
    } finally {
      setTrading(false);
    }
  };
  const seen = p ? seenLine(p, now) : null;
  const level = levelLine(p?.level);
  const rows = p ? recentRows(p.ranked1v1?.recent ?? [], p.recent, now) : [];
  const blocked = act.rel === "blocked";
  // The buttons: greyed (never gone) on your own page, with a guest or a young device where friends are off, while loading, and for someone you blocked.
  const idle = loading || own;
  const friendOff = idle || !act.on || blocked;
  const friend: { k: Key; go: () => void } =
    act.rel === "friend"
      ? { k: act.confirm === "remove" ? "profile.removeAgain" : "profile.removeFriend", go: act.remove }
      : act.rel === "sent"
        ? { k: "profile.cancelRequest", go: act.cancel }
        : act.rel === "received"
          ? { k: "profile.acceptFriend", go: act.accept }
          : { k: "profile.addFriend", go: act.add };
  const sk = loading && !name ? " sk" : "";
  const note = loading ? error?.none : act.note;

  return (
    <div ref={root} class={`fd-page pp${wide ? " pp-wide" : ""}${loading ? " pp-loading" : ""}${loading && error ? " pp-failed" : ""}`} aria-busy={loading && !error}>
      <header class="fd-page-head pp-head">
        <BackButton onClick={onBack} />
        <h1 class="pp-title">{t("profile.title")}</h1>
        {yours ? <span class="fd-head-spacer" /> : <Menu label={t("profile.more")} triggerClass="fd-icon-btn pp-dots" trigger={<Dots />} align="right" disabled={idle}>
          {(close) => (
            <>
              <button
                type="button"
                role="menuitem"
                class="pp-menu-item"
                disabled={!act.on}
                onClick={() => {
                  if (blocked) {
                    act.unblock();
                    close();
                  } else {
                    act.block();
                    // (The first tap asks "Tap again to block" and the menu stays; the second blocks.)
                    if (act.confirm === "block") close();
                  }
                }}
              >
                {t(blocked ? "profile.unblock" : act.confirm === "block" ? "profile.blockAgain" : "profile.block")}
              </button>
              <button
                type="button"
                role="menuitem"
                class="pp-menu-item danger"
                onClick={() => {
                  close();
                  setSheet("report");
                }}
              >
                {t("profile.report")}
              </button>
            </>
          )}
        </Menu>}
      </header>

      <section class="pp-card" aria-label={t("common.player")}>
        {/* (Yours alone, Eric, Dec 30: a folder's tab out of the card's top right corner, over the page's flow, so everything else is where
            everyone sees it. A phone has no card there: the tab comes in from the screen's edge.) */}
        {yours && (
          <div class="pp-yours">
            <span class="pp-yours-tab">{t("profile.viewingPublic")}</span>
            <button type="button" class="pp-yours-link" onClick={onPrivate}>
              <span>{t("profile.viewPrivate")}</span>
            </button>
          </div>
        )}
        <Picture p={p} loading={loading} />
        <h2 class={`pp-name${sk}`}>{name || t("profile.loadingName")}</h2>
        <div class="pp-seen">
          {seen?.dot && <span class="fd-dot small" aria-hidden="true" />}
          <span class={loading ? "sk" : undefined}>{seen?.text ?? t("profile.onlineJoined", { joined: t("profile.joined", { date: "Oct 2026" }) })}</span>
        </div>
        {/* (Its line is there while the page loads too, so nothing moves when the level comes. The longest day streak (Dec 3) ends it as a
            flame and the number, "Longest streak: 12 days" read aloud: in the line, so the mockup's sizes hold; "Level 38 · 🔥 120" fits one line at 320 px.) */}
        <div class="pp-level">
          {level || "\u00a0"}
          {level && streakLine(p?.bestStreak) ? (
            <span class="pp-streak streak-fire" role="img" aria-label={streakLine(p?.bestStreak)} title={streakLine(p?.bestStreak)}>
              <span aria-hidden="true">·</span>
              <Flame width={11} height={15} />
              {p?.bestStreak}
            </span>
          ) : null}
        </div>
        {/* (Their best Battle Tower floors, solo and squad (Dec 4): its own line, there while the page loads too, so nothing moves.) */}
        <TowerBests bests={p?.towerBests} class="pp-tower" />
        <div class="pp-actions">
          <InviteButton uid={uid ?? ""} onNote={act.setNote} label={t("profile.challenge")} small={false} primary greyed disabled={idle || blocked} icon={<Swords />} title={t("profile.inviteToPlay")} />
          <button type="button" class="fd-btn pp-friend" disabled={friendOff} onClick={friend.go}>
            {act.confirm === "remove" ? null : <PersonPlus />}
            <Fit k={friend.k} />
          </button>
          {/* (Friend trades, Dec 16: under Challenge and the friend button, the whole row; greyed until you're friends. Only where trading
              is open to you: TRADES.enabled, or an admin while it's off.) */}
          {tradingOn() && (
            <button type="button" class="fd-btn pp-trade" disabled={idle || blocked || act.rel !== "friend" || trading} onClick={(e) => void startTrade(e.currentTarget)}>
              <TradeArrows />
              {t("profile.trade")}
              <FriendsBadge n={waiting} />
            </button>
          )}
        </div>
      </section>

      <div class="pp-cols">
        <RankedCard p={p} own={own} loading={loading} wide={wide} />
        <RecentCard rows={rows} loading={loading} none={!rows.length} own={own} onAll={() => setSheet("matches")} />
        <CosmeticsCard p={p} loading={loading} onAll={() => setSheet("cosmetics")} onItem={(item) => setSheet({ item })} />
      </div>

      {/* (What just happened: "Request sent.", "Invited…", a refusal. A note over the bottom of the screen for a few seconds, never in the page's flow, so it moves nothing.) */}
      {(note ?? (blocked ? t("profile.youBlocked", { name }) : "")) && (
        <p key={note ?? "blocked"} class="fd-note fr-note pp-note" role="status">
          {note ?? t("profile.youBlocked", { name })}
        </p>
      )}

      {/* (It didn't load: why and Try again, in the same place, until it does. Dec 24: the note went after 6 s and left gray boxes for good.) */}
      {loading && error && !error.none && (
        <div class="pp-note">
          <AccountTrouble failed={error.why} onRetry={again} lines={PAGE_TROUBLE} />
        </div>
      )}

      {trade && <TradeLayer id={trade.id} framed={trade.framed} onClose={() => setTrade(null)} />}
      {sheet === "report" && p && <ReportSheet p={p} match={match} onClose={() => setSheet(null)} />}
      {sheet === "matches" && p && (
        <Sheet id="pp-matches-title" title={t("profile.recentSheet")} onClose={() => setSheet(null)}>
          <Recent p={p} bare />
        </Sheet>
      )}
      {(sheet === "cosmetics" || (sheet && typeof sheet === "object")) && p && (
        <Sheet id="pp-cosmetics-title" title={t("profile.cosmeticsSheet")} onClose={() => setSheet(null)}>
          <WearingRows look={p.look} etchings={p.etchings} only={typeof sheet === "object" ? sheet.item : undefined} />
        </Sheet>
      )}
    </div>
  );
}
