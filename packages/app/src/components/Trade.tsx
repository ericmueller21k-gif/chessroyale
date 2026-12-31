import { restLine } from "../rest-words.ts";
import type { ComponentChildren } from "preact";
import { useEffect, useRef, useState } from "preact/hooks";
import { BackStep } from "../back-steps.ts";
import {
  TRADES,
  frameClass,
  isAdminCopy,
  itemDef,
  itemName,
  purity,
  showsPurity,
  tierInfo,
  type ItemInstance,
  type TradeHolds,
  type TradeItem,
  type TradePulse,
  type TradeView,
  type TradeWhys,
  type TraderHold,
  SHOP_COLORS,
} from "@chessroyale/core";
import { BackButton } from "./FrontDoor.tsx";
import { Fit, FitWords, useFitRows } from "./Fit.tsx";
import { ItemArt } from "./Items.tsx";
import { TradeCheckLive } from "./TradeCheck.tsx";
import { PageLayer } from "./PageLayer.tsx";
import { colorName } from "../screens/Crates.tsx";
import { account, refreshProfile, type EtchingView } from "../account.ts";
import { asEnglish, lang, locale, t } from "../i18n/index.ts";
import { percent } from "../i18n/shop-parts.tsx";
import { EtchPlate, SheetMark } from "../scoresheets/etchings.tsx";

/** Etchings by copy (Dec 17, scoresheets). */
type Etchings = Readonly<Record<string, EtchingView[]>>;
import { play } from "../sound.ts";
import { cancelTrade, changeOffer, confirmTrade, myTradeHold, readTrade, setTradeReady, tradePulse, type TradeRead } from "../trades.ts";
import "../trade.css";

/**
 * Friend trades' page (Dec 16; Eric's pick, option A of the mockups on branch stills/friend-trades; docs/decisions/2026-12-16-friend-trades.md):
 * opened from a friend's profile (its Trade button), in the shop's own frame and its Locker's gold. YOU GIVE and <NAME> GIVES side by side,
 * each with its Ready, in fixed slots (TRADES.maxItems: nothing shifts as items go in); your locker under them, where a tap puts a copy in
 * or takes it out (each side adds only its own items). A copy that can't be traded stays in place, greyed, with why ("Tradeable Dec 30",
 * "Can't be traded"), and a tap on it says the reason. Both Ready: "Check your trade" lists what each of you gets, says trades are final, and each confirms. A gift is a
 * trade with their side empty; they still have to accept it.
 *
 * The page asks the server for the trade's pulse every TRADES.pollMs (one row: GET /api/trades/ID/pulse) and reads the whole trade
 * again only when it moved. Every refusal reads the trade again too, so the page always shows the trade as the server has it.
 */

/** The page's numbers' day, in the player's own time zone. */
/** A day over a copy's picture: "Dec 30", and in another language its digits ("30/12"), as the month's name wouldn't fit ("30 de dez."). */
const shortDay = (at: number) => new Date(at).toLocaleDateString(locale(), { month: lang() === "en" ? "short" : "numeric", day: "numeric" });

/** Why a copy of yours can't go in now, or null: it can. */
export function heldLabel(id: string, holds: TradeHolds): string | null {
  if (isAdminCopy(id)) return t("trades.never");
  if (!(id in holds)) return null;
  const at = holds[id];
  return at === null || at === undefined ? t("trades.never") : t("trades.held", { day: shortDay(at) });
}

/** Each reason's line (core CopyWhy). */
const WHY = {
  bought: "trades.whyBought",
  traded: "trades.whyTraded",
  forged: "trades.whyForged",
  given: "trades.whyGiven",
  givenForged: "trades.whyGivenForged",
  ride: "trades.whyRide",
  starter: "trades.whyStarter",
  cup: "trades.whyCup",
  crate: "trades.whyCrate",
  forgeCrate: "trades.whyForgeCrate",
} as const satisfies Record<TradeWhys[string], string>;

/** Why a copy of yours is greyed, in a sentence: what a tap on it says. Null: no reason came (an older server). */
export function heldWhy(id: string, holds: TradeHolds, whys: TradeWhys = {}): string | null {
  if (isAdminCopy(id)) return t("trades.whyAdmin");
  const why = whys[id];
  return why ? t(WHY[why], { day: shortDay(holds[id] ?? 0) }) : null;
}

/** Your own hold's line (core's holdLine), its day in UTC as the server's refusals say it. */
export function holdWords(h: TraderHold): string {
  if (h.kind === "account") return t(h.now ? "trades.holdNow" : "trades.holdAccount");
  if (h.kind === "email") return t("trades.holdEmail");
  const day = new Date(h.until ?? 0).toLocaleDateString(locale(), { month: "short", day: "numeric", timeZone: "UTC" });
  if (h.kind === "newAccount") return t("trades.holdNewAccount", { day });
  return h.kind === "newSignIn" ? t("trades.holdSignIn", { n: TRADES.sessionHours / 24, day }) : t("trades.holdWayIn", { day });
}

/** A copy's purity: "97.2%". */
const pureWords = (it: { blemish: number }) => percent(purity(it.blemish).toFixed(1));

/** A copy's color and purity, a line each. In another language they take the rows the English takes, so the picture stays as it is (useFitRows). */
function Finish({ it }: { it: TradeItem | ItemInstance }) {
  const pure = showsPurity(it.def);
  return (
    <span class="trade-finish" data-en={pure ? asEnglish(() => `${colorName(it)}\n${pureWords(it)}`) : undefined}>
      <span data-rows>
        <span class="small">{pure ? colorName(it) : "HunChess"}</span> <span class="small muted">{pure ? pureWords(it) : ""}</span>
      </span>
    </span>
  );
}

/** One copy, as the locker draws it: its picture, name, color and purity, and a line over it when it can't go in (`why`: the reason, which a tap says: `onWhy`). */
function Cell({ it, held, why, onWhy, inTrade, onTap, disabled, off, etched }: { it: TradeItem | ItemInstance; held?: string | null; why?: string | null; onWhy?: (line: string) => void; inTrade?: boolean; onTap?: () => void; disabled?: boolean; /** Your whole locker waits (the emailed check): greyed as a held copy is, and no tap says anything. */ off?: boolean; /** It has etchings (Dec 17): its corner mark. */ etched?: boolean }) {
  const d = itemDef(it.def);
  const finish = showsPurity(it.def) ? t("trades.finish", { color: colorName(it), purity: pureWords(it) }) : t("trades.goldBlack");
  const label = `${itemName(it)}, ${finish}${etched ? t("trades.withSheet") : ""}${held ? `. ${held}.${why ? ` ${why}` : ""}` : inTrade ? t("trades.inTrade") : ""}`;
  return (
    <div class="locker-cell trade-cell">
      <button
        type="button"
        class={`locker-item${d ? frameClass(d.tier) : ""}${held ? " trade-held" : ""}${off ? " trade-off" : ""}${inTrade ? " trade-in" : ""}`}
        style={{ "--tier": d ? tierInfo(d.tier).color : "var(--line)" }}
        aria-label={label}
        aria-pressed={onTap ? !!inTrade : undefined}
        disabled={off || (why ? false : disabled || !onTap)}
        aria-disabled={why ? true : undefined}
        onClick={why ? () => onWhy?.(why) : onTap}
      >
        <span class="locker-art">
          <ItemArt def={it.def} finish={{ ...it, color2: it.color2 ?? undefined }} kept later />
        </span>
        {held && <span class="trade-held-line">{held}</span>}
        <strong>{itemName(it)}</strong>
        <Finish it={it} />
        {etched && <SheetMark />}
      </button>
    </div>
  );
}

/** A side's fixed slots: its copies, then empty ones up to TRADES.maxItems. */
function Slots({ items, etchings }: { items: readonly TradeItem[]; etchings: Etchings }) {
  return (
    <div class="trade-slots">
      {items.map((it) => (
        <Cell key={it.id} it={it} etched={!!etchings[it.id]?.length} />
      ))}
      {Array.from({ length: Math.max(0, TRADES.maxItems - items.length) }, (_, i) => (
        <div key={`e${i}`} class="trade-slot" />
      ))}
    </div>
  );
}

const chipSays = (on: boolean) => (on ? `✓ ${t("trades.ready")}` : t("trades.notReady"));
const Chip = ({ on }: { on: boolean }) => <span class={`trade-ready${on ? " on" : ""}`}><FitWords key={String(on)} words={chipSays(on)} en={asEnglish(() => chipSays(on))} hold /></span>;

/** A list of copies on the final screen: each one's picture, name, color and purity. */
function FinalList({ items, etchings }: { items: readonly TradeItem[]; etchings: Etchings }) {
  return (
    <ul class="trade-final-list">
      {items.map((it) => (
        <li key={it.id}>
          <span class="trade-final-art">
            <ItemArt def={it.def} finish={{ ...it, color2: it.color2 ?? undefined }} kept />
          </span>
          <span>
            <b>{itemName(it)}</b>
            <span class="muted">{showsPurity(it.def) ? `${colorName(it)} · ${pureWords(it)}` : t("trades.goldBlack")}</span>
            {/* (Its Scoresheet, Dec 17: the etchings go with the copy, counts and all.) */}
            <EtchPlate list={etchings[it.id]} />
          </span>
        </li>
      ))}
    </ul>
  );
}

export interface TradePageProps {
  trade: TradeView;
  holds: TradeHolds;
  /** Why each of those is held. */
  whys?: TradeWhys;
  /** A greyed copy tapped: its reason, to show. */
  onWhy?: (line: string) => void;
  /** Your locker's copies (an admin's admin copies too). */
  mine: readonly ItemInstance[];
  /** Your own hold's line (an email, a new sign-in, a new way in), or null. */
  hold: string | null;
  paused: boolean;
  busy: boolean;
  /** The emailed check the trade waits for (components/TradeCheck.tsx), over the line under the sides and the locker's first row. */
  check?: ComponentChildren;
  /** A refusal or a done line, floating over the page. */
  note: string | null;
  /** The etchings on every copy shown (yours, the trade's, theirs: Dec 17, scoresheets), by copy; none: {}. */
  etchings?: Etchings;
  /** Cancel asked once: the second tap cancels. */
  cancelAsked: boolean;
  onToggle: (id: string) => void;
  onReady: (on: boolean) => void;
  onCancel: () => void;
  onConfirm: () => void;
  onBack: () => void;
  /** "Check your trade"'s Back: un-Ready. Optional: without it, Back calls onReady(false). */
  onFinalBack?: () => void;
  /** The player backed out of this version's "Check your trade": it stays closed on this device even if the un-Ready was refused. */
  finalClosed?: boolean;
}

/** Whether the pulse differs from the trade on screen, so the whole trade is read again. */
export const pulseMoved = (p: TradePulse, now: TradeView, paused: boolean): boolean =>
  p.version !== now.version ||
  p.status !== now.status ||
  p.ready.me !== now.ready.me ||
  p.ready.them !== now.ready.them ||
  !!p.needsEmail !== !!now.needsEmail ||
  p.check?.n !== now.check?.n ||
  p.check?.full !== now.check?.full ||
  p.confirmed.me !== now.confirmed.me ||
  p.confirmed.them !== now.confirmed.them ||
  !!p.paused !== paused;

/** The line under the sides: how the trade ended, the pause, your own hold, what your friend has to do, or how it goes. */
export function pageLine(trade: TradeView, paused: boolean, hold: string | null): string {
  const { name } = trade.with;
  if (trade.status !== "open") return trade.status === "done" ? t("trades.done") : t("trades.gone");
  if (paused) return restLine("trades");
  if (hold) return hold;
  if (trade.needsEmail) return t("trades.theyNeedEmail", { name });
  return trade.ready.me && !trade.ready.them ? t("trades.waitReady", { name }) : t("trades.how");
}

/** The trade page as drawn from a trade (the layer feeds it; the sizes page's scenes give it a made-up one). */
export function TradePage(p: TradePageProps) {
  const { trade } = p;
  const etch = p.etchings ?? {};
  const name = trade.with.name;
  const open = trade.status === "open";
  const giving = new Set(trade.give.map((i) => i.id));
  const gift = trade.get.length === 0 && trade.give.length > 0;
  const received = trade.give.length === 0 && trade.get.length > 0;
  const full = trade.give.length >= TRADES.maxItems;
  const stopped = !open || p.paused || !!p.hold || !!p.check;
  // (The emailed check's card is shown: only then does the locker wait for it.)
  const waits = open && !p.paused && !p.hold && !!p.check;
  const line = pageLine(trade, p.paused, p.hold);
  const showFinal = (open && trade.final && !p.finalClosed) || trade.status === "done";
  const page = useRef<HTMLDivElement>(null);
  useFitRows(page, [...trade.give, ...trade.get, ...p.mine].map((it) => it.id).join());
  return (
    <div class="screen shop trade-page" ref={page}>
      <div class={`area-backdrop crates-backdrop crates-bg-${SHOP_COLORS ? "gold" : "plain"}`} aria-hidden="true" />
      <div class="trade-head">
        <BackButton onClick={p.onBack} />
        <h1>{gift ? t("trades.giftTo", { name }) : received ? t("trades.giftFrom", { name }) : t("trades.with", { name })}</h1>
        <span />
      </div>
      <div class="trade-sides">
        <section class="trade-side" aria-label={t("trades.youGive")}>
          <div class="trade-side-head">
            <b>{t("trades.youGiveHead")}</b>
            <Chip on={trade.ready.me} />
          </div>
          <Slots items={trade.give} etchings={etch} />
        </section>
        <section class="trade-side" aria-label={t("trades.gives", { name })}>
          <div class="trade-side-head">
            <b>{t("trades.givesHead", { name: name.toUpperCase() })}</b>
            <Chip on={trade.ready.them} />
          </div>
          {gift ? (
            <div class="trade-slots">
              <div class="trade-nothing">{t("trades.asGift", { name })}</div>
            </div>
          ) : (
            <Slots items={trade.get} etchings={etch} />
          )}
        </section>
      </div>
      <div class="trade-line">
        {line}
        {waits && p.check}
      </div>
      <div class="trade-label">{t("trades.yourLocker")}</div>
      <div class="trade-locker">
        {p.mine.map((it) => {
          const inTrade = giving.has(it.id);
          const held = inTrade ? null : heldLabel(it.id, p.holds);
          return <Cell key={it.id} it={it} held={held} why={held ? heldWhy(it.id, p.holds, p.whys) : null} onWhy={p.onWhy} inTrade={inTrade} off={waits} etched={!!etch[it.id]?.length} disabled={stopped || p.busy || !!held || (!inTrade && full)} onTap={() => p.onToggle(it.id)} />;
        })}
        {!p.mine.length && <p class="trade-empty muted">{t("trades.lockerEmpty")}</p>}
      </div>
      <div class="trade-bar">
        <button type="button" class="fd-btn" disabled={!open || p.busy || p.paused} onClick={p.onCancel}>
          {p.cancelAsked ? t("trades.cancelAgain") : t("common.cancel")}
        </button>
        <button
          type="button"
          class="fd-btn primary"
          disabled={stopped || p.busy || (!trade.ready.me && trade.give.length + trade.get.length === 0)}
          onClick={() => p.onReady(!trade.ready.me)}
        >
          <Fit k={trade.ready.me ? "trades.notReady" : gift ? "trades.readyToSend" : "trades.ready"} />
        </button>
      </div>
      {p.note && (
        <div class="fd-notice trade-note" role="status">
          <span class="fd-notice-text">{p.note}</span>
        </div>
      )}
      {showFinal && <FinalSheet {...p} gift={gift} received={received} />}
    </div>
  );
}

/** "Check your trade": exactly what each of you gets, that trades are final, and Confirm (or the trade done). */
function FinalSheet(p: TradePageProps & { gift: boolean; received: boolean }) {
  const { trade } = p;
  const etch = p.etchings ?? {};
  const name = trade.with.name;
  const done = trade.status === "done";
  const title = done ? t("trades.done") : p.received ? t("trades.giftFrom", { name }) : p.gift ? t("trades.sendAsk") : t("trades.check");
  const status = done ? "" : trade.confirmed.me ? (trade.confirmed.them ? "" : t("trades.waiting", { name })) : trade.confirmed.them ? t("trades.hasConfirmed", { name }) : "";
  return (
    <div class="fd-sheet-scrim trade-final-scrim">
      <BackStep onClose={() => (done ? p.onBack() : p.onFinalBack ? p.onFinalBack() : p.onReady(false))} />
      <div class="fd-sheet trade-final" role="dialog" aria-modal="true" aria-labelledby="trade-final-title">
        <div class="fd-sheet-head">
          <h2 id="trade-final-title">{title}</h2>
        </div>
        {!p.gift && (
          <>
            <h3>{t("trades.youGet")}</h3>
            <FinalList items={trade.get} etchings={etch} />
          </>
        )}
        {!p.received && (
          <>
            <h3>{t("trades.getsHead", { name: name.toUpperCase() })}</h3>
            <FinalList items={trade.give} etchings={etch} />
          </>
        )}
        {done ? (
          <p class="trade-final-warn">{t("trades.inLockers")}</p>
        ) : (
          <p class="trade-final-warn">
            <b>{t("trades.finalTitle")}</b>
            {t("trades.final")}
          </p>
        )}
        <div class="trade-final-btns">
          {done ? (
            <button type="button" class="fd-btn primary trade-final-done" onClick={p.onBack}>
              {t("common.done")}
            </button>
          ) : (
            <>
              <button type="button" class="fd-btn" onClick={() => (p.onFinalBack ? p.onFinalBack() : p.onReady(false))}>
                {t("common.back")}
              </button>
              <button type="button" class="fd-btn primary" disabled={p.busy || (trade.confirmed.me && !trade.confirmed.them) || p.paused || !!p.hold} onClick={p.onConfirm}>
                {p.received ? t("trades.acceptGift") : p.gift ? t("trades.sendGift") : t("trades.confirm")}
              </button>
            </>
          )}
        </div>
        <p class="trade-final-status">{status}</p>
      </div>
    </div>
  );
}

/** How long a floating note stays. */
const NOTE_MS = 4000;

/**
 * The trade page as a page layer (the shop's frame: on a computer between the side menu and the right column, which stay; on a phone the
 * whole screen), over the friend's profile it opened from. `framed`: a computer's frame is under it (its column's sizes).
 */
export function TradeLayer({ id, framed, onClose }: { id: string; framed: boolean; onClose: () => void }) {
  const [read, setRead] = useState<TradeRead | null>(null);
  const [hold, setHold] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const [cancelAsked, setCancelAsked] = useState(false);
  // (The version whose "Check your trade" the player backed out of: it closes on the device at once, even when the un-Ready is refused
  // (a pause, a hold, the friend can't trade), so the sheet's scrim never traps them. The review of #1439, M2.)
  const [closedAt, setClosedAt] = useState<number | null>(null);
  const shown = useRef<TradeView | null>(null);
  shown.current = read?.trade ?? null;
  const shownPaused = useRef(false);
  shownPaused.current = !!read?.paused;
  const noteTimer = useRef<ReturnType<typeof setTimeout>>();
  const askTimer = useRef<ReturnType<typeof setTimeout>>();
  const say = (line: string) => {
    setNote(line);
    clearTimeout(noteTimer.current);
    noteTimer.current = setTimeout(() => setNote(null), NOTE_MS);
  };
  const load = async () => {
    try {
      const r = await readTrade(id);
      // (Done, here or by the other person's confirmation: your locker as it is now.)
      if (r.trade.status === "done" && shown.current?.status !== "done") void refreshProfile().catch(() => undefined);
      // (Once the trade isn't on its final list, a later one (even on the same version) opens the sheet again.)
      if (!r.trade.final) setClosedAt(null);
      setRead(r);
    } catch (e) {
      say(e instanceof Error ? e.message : t("trades.gone"));
    }
  };
  useEffect(() => {
    void load();
    myTradeHold()
      .then((r) => setHold(r.hold ? holdWords(r.hold) : null))
      .catch(() => undefined);
    return () => {
      clearTimeout(noteTimer.current);
      clearTimeout(askTimer.current);
    };
  }, [id]);
  // (The pulse: one row every TRADES.pollMs; the whole trade is read again only when it differs from what's on screen (its version, where
  // it stands, who's Ready or confirmed, a friend's missing email: pulseMoved). Not while the tab is hidden, nor once it's ended.)
  const status = read?.trade.status;
  useEffect(() => {
    if (status && status !== "open") return;
    const timer = setInterval(async () => {
      if (document.visibilityState === "hidden" || !shown.current) return;
      try {
        const p = await tradePulse(id);
        const now = shown.current;
        if (!now) return;
        if (pulseMoved(p, now, shownPaused.current)) void load();
      } catch {
        // Offline for a moment: the next pulse asks again.
      }
    }, TRADES.pollMs);
    return () => clearInterval(timer);
  }, [id, status]);
  const act = async (fn: () => Promise<{ trade: TradeView; done?: boolean }>, after?: (r: { trade: TradeView; done?: boolean }) => void) => {
    setBusy(true);
    try {
      const r = await fn();
      after?.(r);
      await load();
      if (r.done) play("menuSelect");
    } catch (e) {
      say(e instanceof Error ? e.message : t("common.wrong"));
      await load();
    } finally {
      setBusy(false);
    }
  };
  const mine = account().profile?.locker?.items ?? [];
  if (!read) {
    return (
      <PageLayer label={t("trades.trade")} testid="trade-layer" inColumn={framed} onClose={onClose}>
        <Frame framed={framed}>
          <div class="screen shop trade-page">
            <div class={`area-backdrop crates-backdrop crates-bg-${SHOP_COLORS ? "gold" : "plain"}`} aria-hidden="true" />
            <div class="trade-head">
              <BackButton onClick={onClose} />
              <h1>{t("trades.trade")}</h1>
              <span />
            </div>
            <p class="trade-line">{note ?? t("common.loading")}</p>
          </div>
        </Frame>
      </PageLayer>
    );
  }
  const { trade } = read;
  return (
    <PageLayer label={t("trades.with", { name: trade.with.name })} testid="trade-layer" inColumn={framed} onClose={onClose}>
      <Frame framed={framed}>
        <TradePage
          trade={trade}
          holds={read.holds}
          whys={read.whys}
          onWhy={say}
          mine={mine}
          etchings={{ ...(account().profile?.locker?.scoresheets?.etchings ?? {}), ...(read.etchings ?? {}) }}
          hold={hold}
          check={
            trade.check && (
              <TradeCheckLive
                id={trade.id}
                check={trade.check}
                onDone={async () => {
                  say(t("trades.checkDone"));
                  await load();
                }}
              />
            )
          }
          paused={!!read.paused}
          busy={busy}
          note={note}
          cancelAsked={cancelAsked}
          finalClosed={closedAt === trade.version}
          onBack={onClose}
          onToggle={(itemId) => {
            play("menuSelect");
            const give = trade.give.some((i) => i.id === itemId) ? trade.give.filter((i) => i.id !== itemId).map((i) => i.id) : [...trade.give.map((i) => i.id), itemId];
            if (give.length > TRADES.maxItems) return say(t("trades.tooMany", { n: TRADES.maxItems }));
            void act(() => changeOffer(trade.id, trade.version, give, trade.get.map((i) => i.id)));
          }}
          onReady={(on) => {
            if (on) setClosedAt(null);
            void act(() => setTradeReady(trade.id, trade.version, on));
          }}
          onFinalBack={() => {
            setClosedAt(trade.version);
            void act(() => setTradeReady(trade.id, trade.version, false));
          }}
          onConfirm={() => void act(() => confirmTrade(trade.id, trade.version))}
          onCancel={() => {
            if (!cancelAsked) {
              setCancelAsked(true);
              clearTimeout(askTimer.current);
              askTimer.current = setTimeout(() => setCancelAsked(false), 3000);
              return;
            }
            setCancelAsked(false);
            void act(() => cancelTrade(trade.id));
          }}
        />
      </Frame>
    </PageLayer>
  );
}

/** The page's frame: a computer's column inside the frame already there, or a phone's whole screen in the shop's own frame. */
function Frame({ framed, children }: { framed: boolean; children: ComponentChildren }) {
  return framed ? (
    <div class="fd-center">{children}</div>
  ) : (
    <div class="fd-root fd-on-shop">
      <main class="fd-center">{children}</main>
    </div>
  );
}
