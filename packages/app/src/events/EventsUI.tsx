/**
 * The Weekly Cup's screens (Eric, Dec 3; the approved mockups on stills/weekly-tournament; docs/areas/events.md): home's Events chip, the
 * Weekly Cup pop-up (the Quests card's frame, the countdown to the second, the gold pile and the secret chest, Sign up and View all
 * payouts), the event's page (sign up, who's in, check-in, your game, the standings and the round's games, the end and its prizes), Past
 * winners, and home's note for a prize won (with the chest's opening). They draw the server's answers (events.ts) and call back.
 */
import { locale, num, t } from "../i18n/index.ts";
import { rich } from "../i18n/rich.ts";
import { rankShown } from "../rank-words.ts";
import { Fit, useFitLines } from "../components/Fit.tsx";
import { PageLoading } from "../components/PageLoading.tsx";
import { useEffect, useLayoutEffect, useRef, useState } from "preact/hooks";
import type { ComponentChildren } from "preact";
import { BackStep } from "../back-steps.ts";
import {
  WEEKLY_CUP,
  PLAYER_COUNTS,
  checkInOpensAt,
  itemDef,
  type CupList,
  type CupPage,
  type CupPast,
  type CupPayout,
  type CupPlayer,
  type CupStandingRow,
  type CupSummary,
} from "@chessroyale/core";
import { BackButton, DressedPawn } from "../components/FrontDoor.tsx";
import { RankEmblem } from "../components/RankEmblem.tsx";
import { Coin as CoinIcon } from "../components/Coin.tsx";
import { ItemArt } from "../components/Items.tsx";
import { account, api, failureOf, type AccountFailure } from "../account.ts";
import { STAYS, useSeenOnce } from "../seen-once.ts";
import { AccountTrouble, PAGE_TROUBLE } from "../components/AccountTrouble.tsx";
import { useAskAgain } from "../ask-again.ts";
import {
  chipState,
  clockTime,
  countParts,
  cupLine,
  currentEvent,
  eventAction,
  eventsTrouble,
  fetchEventPage,
  fetchPast,
  localStart,
  longLeft,
  minutesToNextRound,
  ordinal,
  refreshEvents,
  roundStartLine,
  scoreText,
  seenPrizes,
  serverNow,
  shortLeft,
  startsNow,
  type EventAction,
} from "../events.ts";
import "./events.css";

/** A clock for a screen: the server's time, every second while it's shown. */
function useNow(everyMs = 1000): number {
  const [now, setNow] = useState(serverNow);
  useEffect(() => {
    const t = setInterval(() => setNow(serverNow()), everyMs);
    return () => clearInterval(t);
  }, [everyMs]);
  return now;
}

/** The Events icon: a medal on its ribbon (the Ladder's is the trophy). */
export function MedalIcon({ size = 18 }: { size?: number }) {
  return (
    <svg
      viewBox="0 0 24 24"
      width={size}
      height={size}
      fill="none"
      stroke="currentColor"
      stroke-width="2"
      stroke-linecap="round"
      stroke-linejoin="round"
      aria-hidden="true"
    >
      <path d="M7.5 2.5l3.2 7M16.5 2.5l-3.2 7M9.5 2.5h5" />
      <circle cx="12" cy="15.5" r="6" />
      <path
        d="M12 12.4l.95 1.95 2.15.3-1.55 1.5.37 2.13L12 17.27l-1.92 1.01.37-2.13-1.55-1.5 2.15-.3z"
        fill="currentColor"
        stroke-width="1"
      />
    </svg>
  );
}

const CheckMark = () => (
  <svg
    viewBox="0 0 24 24"
    width="14"
    height="14"
    fill="none"
    stroke="currentColor"
    stroke-width="3.2"
    stroke-linecap="round"
    stroke-linejoin="round"
    aria-hidden="true"
  >
    <path d="M5 12.5l4.5 4.5L19 7.5" />
  </svg>
);

/**
 * The Events card's chip, where Boss Battle and Auto chess have their picture (the same height, so the three names line up): the time
 * left, a ✓ once you're in, Check in in its last 15 minutes, LIVE while it runs, the medal alone with nothing scheduled. Its box has a
 * fixed least width, so nothing moves as its words change.
 */
export function EventsChip({ list }: { list: CupList | null }) {
  const now = useNow();
  const st = chipState(list, now);
  if (st.kind === "live")
    return (
      <span class="ev-chip live" aria-hidden="true">
        <span class="ev-dot" /> {t("events.live")}
      </span>
    );
  if (st.kind === "checkin")
    return (
      <span class="ev-chip go" aria-hidden="true">
        <Fit k="events.checkIn" />
      </span>
    );
  if (st.kind === "none")
    return (
      <span class="ev-chip" aria-hidden="true">
        <MedalIcon size={20} />
      </span>
    );
  return (
    <span class={`ev-chip${st.kind === "in" ? " in" : ""}`} aria-hidden="true">
      {st.kind === "in" ? <CheckMark /> : <MedalIcon size={15} />}
      {shortLeft(st.left)}
    </span>
  );
}

/** The chip's words for a screen reader (the card's label). */
export function chipLabel(list: CupList | null): string {
  const st = chipState(list);
  if (st.kind === "live") return t("events.sayLive");
  if (st.kind === "checkin") return t("events.sayCheckIn");
  if (st.kind === "none") return t("events.events");
  return t(st.kind === "in" ? "events.sayIn" : "events.saySoon", { time: shortLeft(st.left) });
}

/** The secret chest (Eric, Dec 3): a dark chest with gold bands, a "?" on its lock and a faint glow; nothing of what's inside shows. */
export function SecretChest({ size = 40 }: { size?: number }) {
  return (
    <svg
      viewBox="0 0 48 44"
      width={size}
      height={(size * 44) / 48}
      aria-hidden="true"
      class="ev-secret"
    >
      <defs>
        <radialGradient id="ev-chest-glow" cx="50%" cy="55%" r="55%">
          <stop offset="0" stop-color="#b26bff" stop-opacity="0.55" />
          <stop offset="1" stop-color="#b26bff" stop-opacity="0" />
        </radialGradient>
        <linearGradient id="ev-chest-wood" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stop-color="#5a3216" />
          <stop offset="1" stop-color="#3a1f0c" />
        </linearGradient>
      </defs>
      <ellipse cx="24" cy="24" rx="24" ry="20" fill="url(#ev-chest-glow)" />
      <path
        d="M7 19 Q7 7 24 7 Q41 7 41 19 Z"
        fill="url(#ev-chest-wood)"
        stroke="#f2c14e"
        stroke-width="2"
      />
      <rect
        x="6"
        y="19"
        width="36"
        height="20"
        rx="2"
        fill="url(#ev-chest-wood)"
        stroke="#f2c14e"
        stroke-width="2"
      />
      <path d="M14 8.5 V39 M34 8.5 V39" stroke="#f2c14e" stroke-width="3" />
      <rect x="6" y="18" width="36" height="3" fill="#f2c14e" />
      <rect
        x="19"
        y="16"
        width="10"
        height="13"
        rx="2"
        fill="#1b1608"
        stroke="#f2c14e"
        stroke-width="1.6"
      />
      <text
        x="24"
        y="27"
        text-anchor="middle"
        font-family="Archivo Black, Archivo, sans-serif"
        font-size="10"
        fill="#f2c14e"
      >
        ?
      </text>
    </svg>
  );
}

/** A pile of gold (Eric: "the top prize showing a pile of gold"): the game's own coin, heaped, a glow behind. */
export function GoldPile({ size = 64 }: { size?: number }) {
  const c = Math.round(size * 0.34);
  const rows = [4, 3, 2, 1];
  return (
    <span
      class="ev-pile"
      style={{ width: `${size}px`, height: `${Math.round(size * 0.78)}px` }}
      aria-hidden="true"
    >
      {rows.flatMap((n, r) =>
        Array.from({ length: n }, (_, k) => (
          <span
            key={`${r}-${k}`}
            class="ev-pile-coin"
            style={{
              left: `${(size - c * (n * 0.62 + 0.38)) / 2 + k * c * 0.62}px`,
              bottom: `${r * c * 0.5}px`,
              width: `${c}px`,
              height: `${c}px`,
            }}
          >
            <CoinIcon size={c} />
          </span>
        )),
      )}
    </span>
  );
}

/** The cup on the event's page (a computer): a gold trophy on its stand, the Weekly Cup's own picture. */
export function Trophy({ size = 64 }: { size?: number }) {
  return (
    <svg viewBox="0 0 64 64" width={size} height={size} aria-hidden="true" class="ev-trophy">
      <defs>
        <linearGradient id="ev-trophy-gold" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stop-color="#c8901f" />
          <stop offset="0.45" stop-color="#ffe08a" />
          <stop offset="1" stop-color="#d79b26" />
        </linearGradient>
      </defs>
      <path d="M17 12H8v5a10 10 0 0 0 11 10M47 12h9v5a10 10 0 0 1-11 10" fill="none" stroke="#e2b33c" stroke-width="4" />
      <path d="M15 6h34v14a17 17 0 0 1-34 0z" fill="url(#ev-trophy-gold)" stroke="#8a5a12" stroke-width="1.5" />
      <path d="M32 12l2.4 4.9 5.4.8-3.9 3.8.9 5.3-4.8-2.5-4.8 2.5.9-5.3-3.9-3.8 5.4-.8z" fill="#fff6d6" opacity="0.9" />
      <rect x="28" y="36" width="8" height="9" fill="url(#ev-trophy-gold)" />
      <rect x="21" y="44" width="22" height="6" rx="2" fill="url(#ev-trophy-gold)" stroke="#8a5a12" stroke-width="1" />
      <rect x="16" y="50" width="32" height="9" rx="2" fill="#4a2a12" stroke="#e2b33c" stroke-width="1.5" />
    </svg>
  );
}

/** Each place's pile of coins (Eric, Dec 13: "the prizes drawn as piles of cash"), rows from the bottom up; 1st the biggest. */
const PILES: readonly (readonly number[])[] = [[5, 4, 3, 2, 1], [4, 3, 2, 1], [3, 2, 1], [3, 2, 1], [2, 1], [2, 1], [1, 1], [1]];
const PILE_COIN = [1, 0.95, 0.95, 0.8, 0.85, 0.75, 0.75, 0.8];

/**
 * A place's pile: the game's coin heaped in rows, each coin `--ev-coin` (events.css) times the place's scale, so the piles grow with a tall
 * window. Drawn on a computer's page only.
 */
function CashPile({ place }: { place: number }) {
  const rows = PILES[Math.min(place, PILES.length) - 1]!;
  const k = PILE_COIN[Math.min(place, PILE_COIN.length) - 1]!;
  const wide = Math.max(...rows);
  const u = (n: number) => `calc(var(--ev-coin) * ${+(n * k).toFixed(3)})`;
  return (
    <span class="ev-cash" style={{ width: u(wide * 0.62 + 0.38), height: u(1 + (rows.length - 1) * 0.5) }} aria-hidden="true">
      {rows.flatMap((n, r) =>
        Array.from({ length: n }, (_, i) => (
          <span key={`${r}-${i}`} class="ev-cash-coin" style={{ left: u(((wide - n) * 0.62) / 2 + i * 0.62), bottom: u(r * 0.5), width: u(1), height: u(1) }}>
            <CoinIcon size={40} />
          </span>
        )),
      )}
    </span>
  );
}

const Coin = () => <span class="ev-coin" aria-hidden="true" />;

const TILES = ["events.days", "events.hours", "events.minutes", "events.seconds"] as const;

/**
 * The countdown to the second (Eric, Dec 7: "we don't need the milliseconds, just all the way through till seconds"): four tiles whose
 * digits are written straight into them once a second, never a redraw of the card.
 */
function Countdown({ at }: { at: number }) {
  const digits = useRef<(HTMLSpanElement | null)[]>([]);
  const put = (parts: string[]) =>
    parts.forEach(
      (v, i) => digits.current[i] && (digits.current[i]!.textContent = v),
    );
  useLayoutEffect(() => {
    const t = setInterval(() => put(countParts(at - serverNow())), 1000);
    return () => clearInterval(t);
  }, [at]);
  const first = countParts(at - serverNow());
  return (
    <div
      class="ev-ms"
      role="timer"
      aria-label={t("events.startsInTime", { time: longLeft(at - serverNow()) })}
    >
      {TILES.map((label, i) => (
        <span key={label} class="ev-tile" aria-hidden="true">
          <span
            class="ev-tile-d"
            ref={(el) => {
              digits.current[i] = el;
            }}
          >
            {first[i]}
          </span>
          <small>
            <Fit k={label} />
          </small>
        </span>
      ))}
    </div>
  );
}

// ---------------- The pop-up ----------------

/**
 * The Weekly Cup pop-up (Eric, Dec 3: "just once per week, nice good eye popping like the quests, a sign up option which takes you to the
 * page, a countdown timer in milliseconds even, days hours etc, and the top prize showing a pile of gold and the secret chest, with another
 * button to view all payouts"). Its middle shows the countdown and the top prize, or, after View all payouts, the paid places: both in one
 * grid cell, so the card keeps its size and the buttons their place.
 */
export function EventsPopup({
  list,
  onClose,
  onPage,
  onPast,
}: {
  list: CupList | null;
  onClose: () => void;
  onPage: (id: string) => void;
  onPast: () => void;
}) {
  const ev = currentEvent(list);
  const [payouts, setPayouts] = useState(false);
  const ok = useRef<HTMLButtonElement>(null);
  useLayoutEffect(() => {
    ok.current?.focus({ preventScroll: true });
    const key = (e: KeyboardEvent) =>
      e.key === "Escape" && (e.stopImmediatePropagation(), onClose());
    window.addEventListener("keydown", key, true);
    return () => window.removeEventListener("keydown", key, true);
  }, [onClose]);
  const live = ev?.status === "running";
  const you = ev && list ? list.you[ev.id] : null;
  const signed = !!you?.registered;
  const prizes = ev?.prizes ?? WEEKLY_CUP.prizes;
  const next = list?.events.find(
    (e) => e !== ev && e.startsAt > (ev?.startsAt ?? 0),
  );
  const paused = !!list?.paused;
  return (
    <div
      class="qo-back"
      onClick={(e) => e.target === e.currentTarget && onClose()}
    >
      <BackStep onClose={onClose} />
      <div
        class="qo-card ev-pop"
        role="dialog"
        aria-modal="true"
        aria-labelledby="ev-title"
      >
        <span class="qo-crest ev-crest" aria-hidden="true">
          <MedalIcon size={34} />
        </span>
        <button type="button" class="qo-x" aria-label={t("common.close")} onClick={onClose}>
          <svg
            viewBox="0 0 24 24"
            width="18"
            height="18"
            fill="none"
            stroke="currentColor"
            stroke-width="3"
            stroke-linecap="round"
            aria-hidden="true"
          >
            <path d="M6 6l12 12M18 6L6 18" />
          </svg>
        </button>
        <header class="qo-head">
          <h2 id="ev-title" class="qo-title">
            {t("events.name")}
          </h2>
          <span class="qo-when">
            {/* (Its day in every state: the box under it says it's live, or why it was called off.) */}
            {ev ? localStart(ev.startsAt) : t("events.everySaturday")}
          </span>
        </header>
        <div class="ev-swap">
          <section
            class="ev-view"
            aria-hidden={payouts}
            style={{ visibility: payouts ? "hidden" : "visible" }}
          >
            {live ? (
              <div class="ev-livebox">
                <span class="ev-chip live">
                  <span class="ev-dot" /> {t("events.live")}
                </span>
                <strong>
                  {t("events.round", { n: ev!.round, of: ev!.rounds ?? WEEKLY_CUP.rounds })}
                </strong>
              </div>
            ) : ev && ev.status === "scheduled" ? (
              <>
                <span class="ev-ms-label">{t("events.startsIn")}</span>
                <Countdown at={ev.startsAt} />
              </>
            ) : (
              <div class="ev-livebox none">
                <strong>{ev?.note ? cupLine(ev.note) : t("events.noneThisWeek")}</strong>
              </div>
            )}
            <div class="ev-top">
              <span class="ev-top-label">{t("events.firstWins")}</span>
              <div class="ev-top-row">
                <GoldPile size={78} />
                <span class="ev-top-coins">
                  <strong>{num(prizes[0]!)}</strong>
                  <small>
                    <Fit k="events.coins" />
                  </small>
                </span>
                <span class="ev-plus" aria-hidden="true">
                  +
                </span>
                <span class="ev-top-chest">
                  <SecretChest size={58} />
                  <small>
                    <Fit k="events.secretChest" />
                  </small>
                </span>
              </div>
              <span class="ev-top-line">
                {t("events.topWin", { n: prizes.length })}
              </span>
            </div>
          </section>
          <section
            class="ev-view ev-payouts"
            aria-hidden={!payouts}
            style={{ visibility: payouts ? "visible" : "hidden" }}
          >
            <span class="ev-top-label">{t("events.allPayouts")}</span>
            <ol class="ev-pay">
              {prizes.map((c, i) => (
                <li key={i} class={i === 0 ? "first" : undefined}>
                  <span class="ev-pay-place">{ordinal(i + 1)}</span>
                  <span class="ev-pay-coins">
                    <CoinIcon size={18} />
                    {num(c)}
                  </span>
                  {i === 0 && (
                    <span class="ev-pay-chest">
                      + <SecretChest size={26} />
                    </span>
                  )}
                </li>
              ))}
            </ol>
            <span class="ev-top-line">
              {t("events.fewer")}
            </span>
          </section>
        </div>
        <div class="ev-actions">
          {live ? (
            <button
              type="button"
              class="fd-btn primary ev-cta"
              ref={ok}
              onClick={() => onPage(ev!.id)}
            >
              <Fit k={signed ? "events.yourGames" : "events.watchGames"} />
            </button>
          ) : signed ? (
            <button
              type="button"
              class="fd-btn ev-cta ev-signed"
              ref={ok}
              onClick={() => onPage(ev!.id)}
            >
              <CheckMark /> <Fit k="events.youreIn" />
            </button>
          ) : (
            <button
              type="button"
              class="fd-btn primary ev-cta"
              ref={ok}
              disabled={!ev || paused || ev.status !== "scheduled"}
              title={paused ? t("events.why.paused") : undefined}
              onClick={() => ev && onPage(ev.id)}
            >
              <Fit k="events.enter" />
            </button>
          )}
          <button
            type="button"
            class="fd-btn ev-cta2"
            onClick={() => setPayouts((p) => !p)}
          >
            <Fit k={payouts ? "common.back" : "events.viewPayouts"} />
          </button>
        </div>
        {paused && <p class="ev-note ev-center">{t("events.why.paused")}</p>}
        <div class="ev-foot">
          <span>{next ? t("events.next", { when: localStart(next.startsAt) }) : ""}</span>
          <button type="button" class="ev-past" onClick={onPast}>
            <Fit k="events.pastLink" />
          </button>
        </div>
      </div>
    </div>
  );
}

// ---------------- Home's note for a prize won ----------------

/**
 * A prize you won, once it's paid (a pop-up note over home: it pushes nothing): "You won 12,000 coins in the Weekly Cup (2nd)." 1st's
 * says the secret chest is yours too, with Open it here (its ride shown in the note). OK closes it for good, and so do
 * three seconds on the screen, from the next home on (seen-once.ts); with the chest still shut, neither does.
 */
export function PrizeNote({ list }: { list: CupList | null }) {
  const [closed, setClosed] = useState(false);
  const [ride, setRide] = useState<{
    def: string;
    color: string;
    color2?: string;
    blemish: number;
    seed: number;
  } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const due = list?.prizes[0];
  // (A chest still to open is opened only here, so that one waits for you.)
  const chest = due?.chest && list?.chest === "ready";
  const one = useSeenOnce(due ? [`${chest ? STAYS : ""}prize:${due.event}`] : [], null, () => void seenPrizes());
  // (Seen, it's gone from the list: what it's showing is kept.)
  const shown = useRef(due);
  if (due) shown.current = due;
  const p = shown.current;
  if (!p || one.up === null || closed) return null;
  const open = async () => {
    try {
      const r = await api<{
        ok: boolean;
        item: {
          def: string;
          color: string;
          color2?: string;
          blemish: number;
          seed: number;
        };
      }>("/api/events/chest/open", { method: "POST", body: "{}" });
      setRide(r.item);
    } catch (e) {
      setError((e as Error).message);
    }
  };
  return (
    <div class="fd-notice ev-prize-note" role="status" ref={one.box}>
      <div class="ev-prize-note-body">
        {p.chest ? <SecretChest size={40} /> : <GoldPile size={44} />}
        <span>
          {t(p.chest && list?.chest === "ready" && !ride ? "events.wonChest" : "events.won", { coins: num(p.coins), cup: t("events.name"), place: ordinal(p.place) })}
        </span>
      </div>
      {ride && (
        <div class="ev-ride">
          <ItemArt
            def={ride.def}
            finish={{
              color: ride.color,
              color2: ride.color2 ?? null,
              blemish: ride.blemish,
              seed: ride.seed,
            }}
          />
          <span>
            {rich("events.chestHeld", { ride: <strong>{itemDef(ride.def)?.name ?? t("events.aRide")}</strong> })}
          </span>
        </div>
      )}
      {error && <p class="ev-note">{error}</p>}
      <div class="ev-prize-note-actions">
        {p.chest && list?.chest === "ready" && !ride && (
          <button type="button" class="fd-btn primary small" onClick={open}>
            <Fit k="events.openChest" />
          </button>
        )}
        <button
          type="button"
          class="fd-btn small"
          onClick={() => {
            setClosed(true);
            // (OK with the chest still shut only puts the note away: it's back next time, as nothing else opens the chest.)
            if (!chest || ride) one.close();
          }}
        >
          {t("common.ok")}
        </button>
      </div>
    </div>
  );
}

// ---------------- The event's page ----------------

function Head({ p }: { p: CupPlayer }) {
  return (
    <span class="ld-face">
      <DressedPawn size="seat" look={p.look ?? undefined} />
    </span>
  );
}

function PlayerRow({
  p,
  place,
  you,
  right,
  onOpen,
}: {
  p: CupPlayer;
  place?: number;
  you?: boolean;
  right?: ComponentChildren;
  onOpen?: () => void;
}) {
  return (
    <div
      class={`ld-row ev-row${place && place <= 3 ? ` top t${place}` : ""}${you ? " you" : ""}`}
      onClick={onOpen}
    >
      {place !== undefined &&
        (place <= 3 ? (
          <span class={`ld-place ld-medal m${place}`}>{place}</span>
        ) : (
          <span class="ld-place">{place}</span>
        ))}
      <Head p={p} />
      <span class="ld-who">
        <strong class="ld-name">
          <span class="ld-name-text">{p.name}</span>
          {you && <span class="ld-tag">{t("common.you")}</span>}
        </strong>
        <span class="ld-rank" style={{ "--tier": p.rank.color }}>
          {rankShown(p.rank)}
        </span>
      </span>
      <RankEmblem rank={p.rank} class="ld-emblem" />
      {right}
    </div>
  );
}

function ResultChips({ rounds }: { rounds: string[] }) {
  return (
    <span class="ev-chips" aria-hidden="true">
      {rounds.map((r, i) => (
        <span
          key={i}
          class={`ev-res ${r === "W" || r === "+" ? (r === "+" ? "bye" : "w") : r === "L" || r === "-" ? "l" : r === "D" ? "d" : "bye"}`}
        >
          {r || "·"}
        </span>
      ))}
    </span>
  );
}

/** The rules as the page says them (docs/rules/writing.md), from the settings and, once it has started, the event's own rounds. */
function rules(ev: CupSummary): string[] {
  const c = WEEKLY_CUP;
  return [
    t(ev.rounds ? "events.rule1" : "events.rule1Big", { n: ev.rounds ?? c.rounds }),
    t("events.rule2", { n: c.drawFromMove }),
    t("events.rule3", { n: c.checkInMinutes, round: c.lateJoinThrough }),
    t("events.rule4", { n: minutesToNextRound() }),
    t("events.rule5", { n: c.firstMoveSeconds }),
    t("events.rule6"),
    t("events.rule7", { n: c.prizes.length, per: c.paidPer }),
    t("events.rule8", { n: c.minEntrants }),
    t("events.rule9"),
  ];
}

/** The end's prize table: the winners' names, each in smaller letters before it's ever cut, and where each payout is. */
function Payouts({ page, payouts }: { page: CupPage; payouts: CupPayout[] }) {
  const list = useRef<HTMLOListElement>(null);
  useFitLines(list, payouts.map((p) => p.name).join("\n"), 8);
  return (
    <ol class="ev-prizes" ref={list}>
      {payouts.map((p) => (
        <li key={p.uid} class={`ev-prize p${Math.min(p.place, 9)}`}>
          <CashPile place={p.place} />
          <span class="ev-prize-place">{ordinal(p.place)}</span>
          <span class="ev-prize-who" data-fit="1">{p.name}</span>
          <span class="ev-prize-coins">
            <Coin />
            {num(p.coins)}
          </span>
          {p.chest && (
            <span class="ev-prize-chest">
              <SecretChest size={24} />
            </span>
          )}
          <span class={`ev-paid ${p.status}`}>
            <Fit k={p.status === "paid" ? "events.paid" : p.status === "void" ? "events.void" : "events.checking"} />
          </span>
        </li>
      ))}
      {/* (A computer keeps every place of the table in its place at the end: the unpaid ones greyed.) */}
      {page.event.prizes.slice(payouts.length).map((c, k) => {
        const place = payouts.length + k + 1;
        return (
          <li key={`pad${place}`} class={`ev-prize ev-pad unpaid p${Math.min(place, 9)}`}>
            <CashPile place={place} />
            <span class="ev-prize-place">{ordinal(place)}</span>
            <span class="ev-prize-coins">
              <Coin />
              {num(c)}
            </span>
          </li>
        );
      })}
    </ol>
  );
}

/** The prize table: 1st with the gold pile and the chest; at the end, the winners (Payouts). */
function Prizes({ page }: { page: CupPage }) {
  if (page.payouts) return <Payouts page={page} payouts={page.payouts} />;
  return (
    <ol class="ev-prizes">
      {page.event.prizes.map((c, i) => (
        // (Once it starts, a place past the paid ones (a small field) shows greyed: still there, no prize this week.)
        <li key={i} class={`ev-prize p${i + 1}${page.event.paid !== null && i >= page.event.paid ? " unpaid" : ""}`}>
          <CashPile place={i + 1} />
          <span class="ev-prize-place">{ordinal(i + 1)}</span>
          {i === 0 && <GoldPile size={44} />}
          <span class="ev-prize-coins">
            <Coin />
            {num(c)}
          </span>
          {i === 0 && (
            <span class="ev-prize-chest">
              <SecretChest size={34} />
            </span>
          )}
        </li>
      ))}
    </ol>
  );
}

/** Your line between your game and the next round: who's still playing, or how soon the next round (or the results) come. */
function waitLine(
  ev: CupSummary,
  games: readonly { black: unknown; result: string | null }[],
  bye: boolean,
): string {
  if (bye) return t("events.byeLine");
  const last = ev.round >= (ev.rounds ?? WEEKLY_CUP.rounds);
  const on = games.some((g) => g.black && g.result === null);
  const mins = Math.max(1, Math.round(WEEKLY_CUP.breakMs / 60_000));
  const next = minutesToNextRound();
  if (on)
    return last
      ? t("events.overLast")
      : t("events.overNext", { round: ev.round + 1, n: next });
  return last
    ? t(mins === 1 ? "events.allOverMinute" : "events.allOver", { n: mins })
    : t("events.allOverNext", { round: ev.round + 1, n: next });
}

/** Why a Weekly Cup page didn't load, with Try again, in the page's middle. */
const EventTrouble = ({ failed, onRetry }: { failed: AccountFailure; onRetry: () => Promise<unknown> }) => (
  <div class="ld-empty">
    <AccountTrouble failed={failed} onRetry={onRetry} lines={PAGE_TROUBLE} />
  </div>
);

/**
 * The Weekly Cup's page while it loads (its own, or the list that says which event is on): its head, and the loading view under it, or why
 * the list didn't load.
 */
export function EventLoading({ onBack }: { onBack: () => void }) {
  const trouble = eventsTrouble();
  // (`ev-event`: its head as the event's, the name left to the hero on a computer, so nothing in it moves when the page comes.)
  return (
    <div class="fd-page ld ev-page ev-event">
      <header class="fd-page-head ld-head">
        <BackButton onClick={onBack} />
        <h1>{t("events.name")}</h1>
        <span class="fd-head-spacer" />
      </header>
      {trouble ? <EventTrouble failed={trouble} onRetry={refreshEvents} /> : <PageLoading />}
    </div>
  );
}

/** The side menu's Events with no event coming: one line in the page's middle, as the ladder's empty list (Dec 22: it was an empty page). */
export function NoEvents({ onBack }: { onBack: () => void }) {
  return (
    <div class="fd-page ld ev-page">
      <header class="fd-page-head ld-head">
        <BackButton onClick={onBack} />
        <h1>{t("events.events")}</h1>
        <span class="fd-head-spacer" />
      </header>
      <p class="ld-empty">{t("events.noEvents")}</p>
    </div>
  );
}

/**
 * The event's page (/events/ID): before it starts, the countdown, Sign up (or Check in, or You're in · Unregister), the prizes, how it
 * works and who's in; while it runs, your game (Play your game), the standings and the round's games with Watch (a phone: two tabs of one
 * box; a computer: both at once), I'm back and Withdraw; at the end, the podium, your place and the prizes with where each payout is. It
 * asks again every few seconds while it runs.
 */
export function EventPage({
  id,
  onBack,
  onPlay,
  onWatch,
  onProfile,
  onRules,
}: {
  id: string;
  onBack: () => void;
  onPlay: (code: string) => void;
  onWatch: (code: string) => void;
  onProfile?: (uid: string) => void;
  /** The Handbook's Weekly Cup rules. */
  onRules?: () => void;
}) {
  const [page, setPage] = useState<CupPage | null>(null);
  const [failed, setFailed] = useState<{ why: AccountFailure; none?: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const [tab, setTab] = useState<"standings" | "games">("standings");
  const now = useNow();
  const load = async () => {
    try {
      setPage(await fetchEventPage(id));
      setFailed(null);
    } catch (e) {
      // (No such event, an old or mistyped link: the server's line, and nothing to try again.)
      setFailed({ why: failureOf(e), ...((e as { status?: number }).status === 404 ? { none: (e as Error).message } : {}) });
    }
  };
  useAskAgain(!page && !!failed && !failed.none, load);
  useEffect(() => {
    void load();
  }, [id]);
  const running = page?.event.status === "running";
  // (Asked as often in its last seconds, so the countdown's 0:00 turns into round 1.)
  const often = running || (!!page && startsNow(page.event, now));
  const near = page
    ? page.event.status === "scheduled" &&
      page.event.startsAt - serverNow() < 3_600_000
    : false;
  useEffect(() => {
    const t = setInterval(
      () => void load(),
      often
        ? WEEKLY_CUP.pollLiveMs
        : near
          ? WEEKLY_CUP.pollLiveMs * 2
          : WEEKLY_CUP.pollIdleMs,
    );
    return () => clearInterval(t);
  }, [id, often, near]);
  // (A refusal's note floats over the page, pushing nothing (Eric, Nov 16), and goes after a few seconds.)
  useEffect(() => {
    if (!note) return;
    const t = setTimeout(() => setNote(null), 6000);
    return () => clearTimeout(t);
  }, [note]);
  const act = async (a: EventAction) => {
    setBusy(true);
    const r = await eventAction(id, a);
    setNote(r.ok || !r.message ? null : cupLine(r.message));
    await load();
    setBusy(false);
  };
  const head = (
    <header class="fd-page-head ld-head">
      <BackButton onClick={onBack} />
      <h1>{t("events.name")}</h1>
      <span class="fd-head-spacer" />
    </header>
  );
  if (!page && !failed) return <EventLoading onBack={onBack} />;
  if (!page)
    return (
      <div class="fd-page ld ev-page">
        {head}
        {failed!.none ? <p class="ld-empty">{failed!.none}</p> : <EventTrouble failed={failed!.why} onRetry={load} />}
      </div>
    );
  const ev = page.event;
  const you = page.you;
  const ended = ev.status === "checking" || ev.status === "done";
  const calledOff = ev.status === "cancelled" || ev.status === "called_off";
  const myRow = page.standings?.find((s) => s.uid === account_uid(page));
  const mine = you?.game;
  const opponentName = mine?.opponent.name;
  // (While it runs: why Join now is greyed, or null. A registered player who missed check-in joins with it while late join is open.)
  const joinLine = you?.withdrawn
    ? t("events.withdrew")
    : you?.registered
      ? ev.round < WEEKLY_CUP.lateJoinThrough
        ? null
        : t("events.why.closed")
      : page.refusal && cupLine(page.refusal);
  // (A computer's cup: the trophy, the event's name and its start, at the top of the hero in every state.)
  const cupHead = (
    <div class="ev-cup-head ev-wide-only">
      <Trophy size={56} />
      <span class="ev-cup-name">
        <strong>{t("events.name")}</strong>
        <span>{localStart(ev.startsAt)}</span>
      </span>
    </div>
  );
  const hero = ended ? (
    <section class="ev-hero ev-end">
      {cupHead}
      <div class="ev-podium" aria-label={t("events.topThree")}>
        {[1, 0, 2].map((k) => {
          const s = page.standings?.[k];
          if (!s) return <div key={k} class={`ev-pod p${k + 1}`} />;
          return (
            <div key={k} class={`ev-pod p${k + 1}`}>
              <DressedPawn size="card" look={s.look ?? undefined} />
              <span class="ev-pod-step">{s.place}</span>
              <span class="ev-pod-name">{s.name}</span>
              <span class="ev-pod-score">
                {scoreText(s.points)} / {ev.rounds ?? WEEKLY_CUP.rounds}
              </span>
            </div>
          );
        })}
      </div>
      {myRow && (
        <p class="ev-you-line">
          {rich("events.finished", { place: <strong>{ordinal(myRow.place)}</strong> }, { points: scoreText(myRow.points), of: ev.rounds ?? WEEKLY_CUP.rounds })}
        </p>
      )}
      <p class="ev-note">
        {t("events.paidOnce")}
      </p>
    </section>
  ) : calledOff ? (
    <section class="ev-hero">
      {cupHead}
      <strong class="ev-round-sub">
        {ev.note ? cupLine(ev.note) : t("events.why.cancelled")}
      </strong>
    </section>
  ) : running ? (
    <section class="ev-hero ev-live">
      {cupHead}
      <div class="ev-round">
        <span class="ev-chip live small">
          <span class="ev-dot" /> {t("events.live")}
        </span>
        <strong>
          {t("events.round", { n: ev.round, of: ev.rounds ?? WEEKLY_CUP.rounds })}
        </strong>
        <span class="ev-round-sub">
          {roundStartLine(ev, now) ??
            t("events.stillOn", { n: page.games.filter((g) => g.black && g.result === null).length })}
        </span>
      </div>
      {you?.registered && !you.withdrawn && you.checkedIn ? (
        <div class="ev-yours">
          {mine && !mine.over ? (
            <>
              <span class="ev-yours-line">
                {rich("events.board", { side: <strong>{t(mine.color === "w" ? "events.white" : "events.black")}</strong>, name: <strong>{opponentName}</strong> }, { n: mine.board })}
              </span>
              <button
                type="button"
                class="fd-btn primary ev-big"
                onClick={() => onPlay(mine.code)}
              >
                <Fit k="events.playGame" />
              </button>
              <span class="ev-yours-sub">
                {ev.roundStartsAt !== null && now < ev.roundStartsAt
                  ? t("events.gameStarts", { time: clockTime(ev.roundStartsAt), n: WEEKLY_CUP.firstMoveSeconds })
                  : t("events.moveSoon", { n: WEEKLY_CUP.firstMoveSeconds })}
              </span>
            </>
          ) : you.paused ? (
            <>
              <span class="ev-yours-line">
                {t("events.satOut")}
              </span>
              <button
                type="button"
                class="fd-btn primary ev-big"
                disabled={busy}
                onClick={() => void act("back")}
              >
                <Fit k="events.imBack" />
              </button>
            </>
          ) : (
            <>
              <span class="ev-yours-line">
                {waitLine(ev, page.games, you.bye)}
              </span>
              <button type="button" class="fd-btn ev-big" disabled>
                {ev.round >= (ev.rounds ?? WEEKLY_CUP.rounds) ? <Fit k="events.waitResults" /> : <Fit k="events.waitRound" vars={{ n: ev.round + 1 }} />}
              </button>
            </>
          )}
          <button
            type="button"
            class="ev-withdraw"
            disabled={busy}
            onClick={() =>
              confirm(
                t("events.withdrawAsk"),
              ) && void act("withdraw")
            }
          >
            <Fit k="events.withdraw" />
          </button>
        </div>
      ) : (
        <div class="ev-yours">
          {/* (Join now always shows, greyed with the reason when you can't: a registered player who missed check-in joins with it
              until round lateJoinThrough begins.) */}
          <button
            type="button"
            class="fd-btn primary ev-big"
            disabled={busy || !!joinLine}
            onClick={() => void act("register")}
          >
            <Fit k="events.joinNow" />
          </button>
          <span class="ev-yours-sub">
            {joinLine ?? t("events.missed")}
          </span>
        </div>
      )}
    </section>
  ) : (
    <section class="ev-hero">
      {cupHead}
      <span class="ev-next-when ev-narrow-only">{localStart(ev.startsAt)}</span>
      <div
        class="ev-count big ev-narrow-only"
        aria-label={t("events.startsInTime", { time: longLeft(ev.startsAt - now) })}
      >
        <small>{t("events.startsIn")}</small>
        <strong>{longLeft(ev.startsAt - now)}</strong>
      </div>
      {/* (A computer: the countdown much bigger (Eric, Dec 13), the pop-up's tiles to the second.) */}
      <div class="ev-bigcount ev-wide-only">
        <span class="ev-ms-label">{t("events.startsIn")}</span>
        <Countdown at={ev.startsAt} />
      </div>
      {you?.registered ? (
        !you.checkedIn && now >= checkInOpensAt(ev.startsAt) ? (
          <>
            <button
              type="button"
              class="fd-btn primary ev-big ev-pulse"
              disabled={busy}
              onClick={() => void act("checkin")}
            >
              <Fit k="events.checkIn" />
            </button>
            <span class="ev-yours-sub">
              {t("events.registered")}
            </span>
          </>
        ) : (
          <>
            <button
              type="button"
              class="fd-btn ev-big ev-signed"
              disabled={busy}
              onClick={() =>
                confirm(t("events.unregisterAsk")) &&
                void act("unregister")
              }
            >
              <CheckMark /> <Fit k={you.checkedIn ? "events.checkedInOut" : "events.inOut"} />
            </button>
            <span class="ev-yours-sub">
              {you.checkedIn
                ? t("events.paired")
                : t("events.checkInOpens", { n: WEEKLY_CUP.checkInMinutes })}
            </span>
          </>
        )
      ) : (
        <>
          <button
            type="button"
            class="fd-btn primary ev-big"
            disabled={busy || !!page.refusal}
            onClick={() => void act("register")}
          >
            <Fit k="events.register" />
          </button>
          <span class="ev-yours-sub">
            {page.refusal ? cupLine(page.refusal) : t("events.free")}
          </span>
        </>
      )}
    </section>
  );
  const standings = page.standings && (
    <>
      <div class="ev-list">
        {page.standings.map((s) => (
          <StandingRow
            key={s.uid}
            s={s}
            you={s.uid === account_uid(page)}
            onProfile={onProfile}
          />
        ))}
      </div>
      {myRow && myRow.place > 8 && (
        <div class="ev-pin">
          <StandingRow s={myRow} you onProfile={onProfile} />
        </div>
      )}
    </>
  );
  const games = (
    <div class="ev-list ev-games">
      {page.games.map((g) => {
        const mineG =
          g.white.uid === account_uid(page) ||
          g.black?.uid === account_uid(page);
        return (
          <div key={g.board} class={`ev-game${mineG ? " you" : ""}`}>
            <span class="ev-board">{g.board || "–"}</span>
            <span class="ev-side w">
              <span class="ev-piece w" /> {g.white.name}{" "}
              <em>{scoreText(g.white.points)}</em>
            </span>
            <span class="ev-side b">
              {g.black ? (
                <>
                  <span class="ev-piece b" /> {g.black.name}{" "}
                  <em>{scoreText(g.black.points)}</em>
                </>
              ) : (
                <em>{t("events.bye")}</em>
              )}
            </span>
            {g.result ? (
              <span class="ev-result">
                {g.result === "1/2-1/2"
                  ? "½-½"
                  : g.result === "0-0"
                    ? "0-0"
                    : g.result}
              </span>
            ) : g.code ? (
              <button
                type="button"
                class="ev-watch"
                onClick={() => onWatch(g.code!)}
              >
                <Fit k="events.watch" />
              </button>
            ) : (
              <span class="ev-result" />
            )}
          </div>
        );
      })}
    </div>
  );
  // The lists' box: who's in (before the start) or the standings, and the round's games. A phone shows one at a time (tabs while it
  // runs, as before); a computer keeps the box in its place in every state, its Games tab greyed until there are games.
  const hasGames = (running || ended) && page.games.length > 0;
  const first = running
    ? { label: t("events.standings"), sub: t("events.liveIn", { n: ev.round }) }
    : ended
      ? { label: t("events.final"), sub: t("events.rounds", { n: ev.rounds ?? WEEKLY_CUP.rounds }) }
      : {
          label: PLAYER_COUNTS.show ? t("events.whosInCount", { n: page.players.length }) : t("events.whosIn"),
          sub: t("events.signedUp"),
        };
  const shown = hasGames ? tab : "standings";
  const whos = page.players.length ? (
    <div class="ev-list">
      {page.players.map((p) => (
        <PlayerRow
          key={p.uid}
          p={p}
          you={p.uid === account_uid(page)}
          onOpen={onProfile ? () => onProfile(p.uid) : undefined}
        />
      ))}
    </div>
  ) : (
    <p class="ev-note">{t("events.nobody")}</p>
  );
  return (
    <div class={`fd-page ld ev-page ev-event ev-${ev.status}`}>
      {head}
      {note && (
        <p class="fd-notice ev-note-top" role="alert">
          {note}
        </p>
      )}
      <div class="ev-body">
        <div class="ev-main">
          {hero}
          {/* (A phone shows the prizes and how it works before it runs, as before; a computer has them as columns in every state.) */}
          {!calledOff && (
            <section class={`ev-sec ev-prize-col${running ? " ev-wide-only" : ""}`}>
              <h2 class="ev-h">{t("events.prizes")}</h2>
              <Prizes page={page} />
            </section>
          )}
          <section class={`ev-sec ev-rules${running || ended ? " ev-wide-only" : ""}`}>
            <h2 class="ev-h">{t("events.how")}</h2>
            <ul>
              {rules(ev).map((r) => (
                <li key={r}>{r}</li>
              ))}
            </ul>
            {onRules && (
              <button type="button" class="ev-rules-link" onClick={onRules}>
                {t("events.readRules")}
              </button>
            )}
          </section>
        </div>
        <div class="ev-side-col">
          <section class={`ev-sec ev-lists ${running ? "ev-tabbed" : "ev-whos"}`}>
            <div class={`ld-tabs ev-tabs${running ? "" : " ev-wide-only"}`} role="tablist">
              <button
                type="button"
                role="tab"
                aria-selected={shown === "standings"}
                class={shown === "standings" ? "on" : "off2"}
                onClick={() => setTab("standings")}
              >
                {first.label}
                <span>{first.sub}</span>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={shown === "games"}
                class={shown === "games" ? "on" : hasGames ? "off2" : "off"}
                disabled={!hasGames}
                onClick={() => setTab("games")}
              >
                {t("events.games")}
                <span>{hasGames ? t("events.roundN", { n: page.gamesRound ?? 1 }) : t("events.fromRound1")}</span>
              </button>
            </div>
            {!running && <h2 class="ev-h ev-narrow-only">{first.label}</h2>}
            <div class={`ev-panes on-${shown}`}>
              <div class="ev-tabbody ev-pane ev-pane-first">{running || ended ? standings : whos}</div>
              <div class="ev-tabbody ev-pane ev-pane-games">
                {hasGames ? games : <p class="ev-note ev-pane-empty">{t("events.gamesSoon")}</p>}
              </div>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}

/** Your account's id (your rows marked You). */
const account_uid = (_page: CupPage): string | null =>
  account().profile?.user.id ?? null;

function StandingRow({
  s,
  you,
  onProfile,
}: {
  s: CupStandingRow;
  you: boolean;
  onProfile?: (uid: string) => void;
}) {
  return (
    <PlayerRow
      p={s}
      place={s.place}
      you={you}
      onOpen={onProfile ? () => onProfile(s.uid) : undefined}
      right={
        <span class="ev-score">
          <strong>{scoreText(s.points)}</strong>
          <ResultChips rounds={s.rounds} />
        </span>
      }
    />
  );
}

// ---------------- Past winners ----------------

/** Past winners (/events/past): each finished event's date and its top three, each opening its page. */
export function PastPage({
  onBack,
  onOpen,
}: {
  onBack: () => void;
  onOpen: (id: string) => void;
}) {
  const [past, setPast] = useState<CupPast[] | null>(null);
  const [failed, setFailed] = useState<AccountFailure | null>(null);
  const load = () => fetchPast().then(setPast, (e: unknown) => setFailed(failureOf(e)));
  useEffect(() => void load(), []);
  useAskAgain(!past && !!failed, load);
  return (
    <div class="fd-page ld ev-page">
      <header class="fd-page-head ld-head">
        <BackButton onClick={onBack} />
        <h1>{t("events.past")}</h1>
        <span class="fd-head-spacer" />
      </header>
      {past?.length === 0 ? (
        <p class="ld-empty">{t("events.noneYet")}</p>
      ) : (
      <div class="ev-body">
        <div class="ev-list">
          {past === null ? (
            failed ? <EventTrouble failed={failed} onRetry={load} /> : <PageLoading />
          ) : (
            past.map((p) => (
              <button
                key={p.id}
                type="button"
                class="ev-past-row"
                onClick={() => onOpen(p.id)}
              >
                <span class="ev-past-when">
                  {new Intl.DateTimeFormat(locale(), {
                    month: "short",
                    day: "numeric",
                    year: "numeric",
                  }).format(p.startsAt)}
                </span>
                <span class="ev-past-top">
                  {p.top.map((t) => (
                    <span key={t.uid} class={`ev-past-who p${t.place}`}>
                      <span class="ld-medal m1">{t.place}</span> {t.name}
                    </span>
                  ))}
                  {!p.top.length && (
                    <span class="ev-note">{t("events.beingChecked")}</span>
                  )}
                </span>
              </button>
            ))
          )}
        </div>
      </div>
      )}
    </div>
  );
}

/** Asks the list again (after an action elsewhere). */
export const eventsChanged = () => void refreshEvents();
