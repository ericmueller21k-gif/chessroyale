import { restLine } from "../rest-words.ts";
import type { ComponentChildren } from "preact";
import { useEffect, useRef, useState } from "preact/hooks";
import {
  TRADES,
  TRADE_LINES,
  frameClass,
  holdLine,
  isAdminCopy,
  itemDef,
  itemName,
  purity,
  showsPurity,
  tierInfo,
  type ItemInstance,
  type TradeHolds,
  type TradeItem,
  type TradeView,
} from "@chessroyale/core";
import { BackButton } from "./FrontDoor.tsx";
import { ItemArt } from "./Items.tsx";
import { PageLayer } from "./PageLayer.tsx";
import { colorName } from "../screens/Crates.tsx";
import { account, refreshProfile, type EtchingView } from "../account.ts";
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
 * "Can't be traded"). Both Ready: "Check your trade" lists what each of you gets, says trades are final, and each confirms. A gift is a
 * trade with their side empty; they still have to accept it.
 *
 * The page asks the server for the trade's pulse every TRADES.pollMs (one row: GET /api/trades/ID/pulse) and reads the whole trade
 * again only when it moved. Every refusal reads the trade again too, so the page always shows the trade as the server has it.
 */

/** The page's numbers' day, in the player's own time zone. */
const shortDay = (t: number) => new Date(t).toLocaleDateString("en-US", { month: "short", day: "numeric" });

/** Why a copy of yours can't go in now, or null: it can. */
export function heldLabel(id: string, holds: TradeHolds): string | null {
  if (isAdminCopy(id)) return "Can't be traded";
  if (!(id in holds)) return null;
  const at = holds[id];
  return at === null || at === undefined ? "Can't be traded" : TRADE_LINES.held(shortDay(at));
}

/** One copy, as the locker draws it: its picture, name, color and purity, and a line over it when it can't go in. */
function Cell({ it, held, inTrade, onTap, disabled, etched }: { it: TradeItem | ItemInstance; held?: string | null; inTrade?: boolean; onTap?: () => void; disabled?: boolean; /** It has etchings (Dec 17): its corner mark. */ etched?: boolean }) {
  const d = itemDef(it.def);
  const finish = showsPurity(it.def) ? `${colorName(it)}, purity ${purity(it.blemish).toFixed(1)}%` : "HunChess gold and black";
  const label = `${itemName(it)}, ${finish}${etched ? ", with a scoresheet" : ""}${held ? `. ${held}.` : inTrade ? ". In the trade." : ""}`;
  return (
    <div class="locker-cell trade-cell">
      <button
        type="button"
        class={`locker-item${d ? frameClass(d.tier) : ""}${held ? " trade-held" : ""}${inTrade ? " trade-in" : ""}`}
        style={{ "--tier": d ? tierInfo(d.tier).color : "var(--line)" }}
        aria-label={label}
        aria-pressed={onTap ? !!inTrade : undefined}
        disabled={disabled || !onTap}
        onClick={onTap}
      >
        <span class="locker-art">
          <ItemArt def={it.def} finish={{ ...it, color2: it.color2 ?? undefined }} kept later />
        </span>
        {held && <span class="trade-held-line">{held}</span>}
        <strong>{itemName(it)}</strong>
        <span class="small">{showsPurity(it.def) ? colorName(it) : "HunChess"}</span>
        <span class="small muted">{showsPurity(it.def) ? `${purity(it.blemish).toFixed(1)}%` : ""}</span>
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

const Chip = ({ on }: { on: boolean }) => <span class={`trade-ready${on ? " on" : ""}`}>{on ? "✓ Ready" : "Not ready"}</span>;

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
            <span class="muted">{showsPurity(it.def) ? `${colorName(it)} · ${purity(it.blemish).toFixed(1)}%` : "HunChess gold and black"}</span>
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
  /** Your locker's copies (an admin's admin copies too). */
  mine: readonly ItemInstance[];
  /** Your own hold's line (an email, a new sign-in, a new way in), or null. */
  hold: string | null;
  paused: boolean;
  busy: boolean;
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

/** The trade page as drawn from a trade (the layer feeds it; the sizes page's scenes give it a made-up one). */
export function TradePage(p: TradePageProps) {
  const { trade: t } = p;
  const etch = p.etchings ?? {};
  const name = t.with.name;
  const open = t.status === "open";
  const giving = new Set(t.give.map((i) => i.id));
  const gift = t.get.length === 0 && t.give.length > 0;
  const received = t.give.length === 0 && t.get.length > 0;
  const full = t.give.length >= TRADES.maxItems;
  const stopped = !open || p.paused || !!p.hold;
  const line = !open
    ? t.status === "done"
      ? TRADE_LINES.done
      : TRADE_LINES.gone
    : p.paused
    ? restLine("trades")
    : p.hold
    ? p.hold
    : "Tap your items to add or take them out. If either of you changes anything, you both press Ready again.";
  const showFinal = (open && t.final && !p.finalClosed) || t.status === "done";
  return (
    <div class="screen shop trade-page">
      <div class="area-backdrop crates-backdrop crates-bg-gold" aria-hidden="true" />
      <div class="trade-head">
        <BackButton onClick={p.onBack} />
        <h1>{gift ? `Gift to ${name}` : received ? `A gift from ${name}` : `Trade with ${name}`}</h1>
        <span />
      </div>
      <div class="trade-sides">
        <section class="trade-side" aria-label="You give">
          <div class="trade-side-head">
            <b>YOU GIVE</b>
            <Chip on={t.ready.me} />
          </div>
          <Slots items={t.give} etchings={etch} />
        </section>
        <section class="trade-side" aria-label={`${name} gives`}>
          <div class="trade-side-head">
            <b>{name.toUpperCase()} GIVES</b>
            <Chip on={t.ready.them} />
          </div>
          {gift ? (
            <div class="trade-slots">
              <div class="trade-nothing">{name} gets your items as a gift.</div>
            </div>
          ) : (
            <Slots items={t.get} etchings={etch} />
          )}
        </section>
      </div>
      <p class="trade-line">{line}</p>
      <div class="trade-label">YOUR LOCKER</div>
      <div class="trade-locker">
        {p.mine.map((it) => {
          const inTrade = giving.has(it.id);
          const held = inTrade ? null : heldLabel(it.id, p.holds);
          return <Cell key={it.id} it={it} held={held} inTrade={inTrade} etched={!!etch[it.id]?.length} disabled={stopped || p.busy || !!held || (!inTrade && full)} onTap={() => p.onToggle(it.id)} />;
        })}
        {!p.mine.length && <p class="trade-empty muted">Your locker is empty. Items you get from crates show up here.</p>}
      </div>
      <div class="trade-bar">
        <button type="button" class="fd-btn" disabled={!open || p.busy || p.paused} onClick={p.onCancel}>
          {p.cancelAsked ? "Tap again to cancel" : "Cancel"}
        </button>
        <button
          type="button"
          class="fd-btn primary"
          disabled={stopped || p.busy || (!t.ready.me && t.give.length + t.get.length === 0)}
          onClick={() => p.onReady(!t.ready.me)}
        >
          {t.ready.me ? "Not ready" : gift ? "Ready to send" : "Ready"}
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
  const t = p.trade;
  const etch = p.etchings ?? {};
  const name = t.with.name;
  const done = t.status === "done";
  const title = done ? TRADE_LINES.done : p.received ? `A gift from ${name}` : p.gift ? "Send this gift?" : "Check your trade";
  const status = done ? "" : t.confirmed.me ? (t.confirmed.them ? "" : `Waiting for ${name} to confirm.`) : t.confirmed.them ? `${name} has confirmed.` : "";
  return (
    <div class="fd-sheet-scrim trade-final-scrim">
      <div class="fd-sheet trade-final" role="dialog" aria-modal="true" aria-labelledby="trade-final-title">
        <div class="fd-sheet-head">
          <h2 id="trade-final-title">{title}</h2>
        </div>
        {!p.gift && (
          <>
            <h3>YOU GET</h3>
            <FinalList items={t.get} etchings={etch} />
          </>
        )}
        {!p.received && (
          <>
            <h3>{name.toUpperCase()} GETS</h3>
            <FinalList items={t.give} etchings={etch} />
          </>
        )}
        {done ? (
          <p class="trade-final-warn">The items are in your lockers now.</p>
        ) : (
          <p class="trade-final-warn">
            <b>{TRADE_LINES.finalTitle}</b>
            {TRADE_LINES.final}
          </p>
        )}
        <div class="trade-final-btns">
          {done ? (
            <button type="button" class="fd-btn primary trade-final-done" onClick={p.onBack}>
              Done
            </button>
          ) : (
            <>
              <button type="button" class="fd-btn" onClick={() => (p.onFinalBack ? p.onFinalBack() : p.onReady(false))}>
                Back
              </button>
              <button type="button" class="fd-btn primary" disabled={p.busy || t.confirmed.me || p.paused || !!p.hold} onClick={p.onConfirm}>
                {p.received ? "Accept gift" : p.gift ? "Send gift" : "Confirm trade"}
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
      say(e instanceof Error ? e.message : TRADE_LINES.gone);
    }
  };
  useEffect(() => {
    void load();
    myTradeHold()
      .then((r) => setHold(r.hold ? holdLine(r.hold) : null))
      .catch(() => undefined);
    return () => {
      clearTimeout(noteTimer.current);
      clearTimeout(askTimer.current);
    };
  }, [id]);
  // (The pulse: one row every TRADES.pollMs; the whole trade is read again only when it differs from what's on screen (its version, where
  // it stands, who's Ready or confirmed). Not while the tab is hidden, nor once it's ended.)
  const status = read?.trade.status;
  useEffect(() => {
    if (status && status !== "open") return;
    const timer = setInterval(async () => {
      if (document.visibilityState === "hidden" || !shown.current) return;
      try {
        const p = await tradePulse(id);
        const t = shown.current;
        if (!t) return;
        const moved =
          p.version !== t.version ||
          p.status !== t.status ||
          p.ready.me !== t.ready.me ||
          p.ready.them !== t.ready.them ||
          p.confirmed.me !== t.confirmed.me ||
          p.confirmed.them !== t.confirmed.them ||
          !!p.paused !== shownPaused.current;
        if (moved) void load();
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
      say(e instanceof Error ? e.message : "Something went wrong.");
      await load();
    } finally {
      setBusy(false);
    }
  };
  const mine = account().profile?.locker?.items ?? [];
  if (!read) {
    return (
      <PageLayer label="Trade" testid="trade-layer" inColumn={framed} onClose={onClose}>
        <Frame framed={framed}>
          <div class="screen shop trade-page">
            <div class="area-backdrop crates-backdrop crates-bg-gold" aria-hidden="true" />
            <div class="trade-head">
              <BackButton onClick={onClose} />
              <h1>Trade</h1>
              <span />
            </div>
            <p class="trade-line">{note ?? "Loading…"}</p>
          </div>
        </Frame>
      </PageLayer>
    );
  }
  const t = read.trade;
  return (
    <PageLayer label={`Trade with ${t.with.name}`} testid="trade-layer" inColumn={framed} onClose={onClose}>
      <Frame framed={framed}>
        <TradePage
          trade={t}
          holds={read.holds}
          mine={mine}
          etchings={{ ...(account().profile?.locker?.scoresheets?.etchings ?? {}), ...(read.etchings ?? {}) }}
          hold={hold}
          paused={!!read.paused}
          busy={busy}
          note={note}
          cancelAsked={cancelAsked}
          finalClosed={closedAt === t.version}
          onBack={onClose}
          onToggle={(itemId) => {
            play("menuSelect");
            const give = t.give.some((i) => i.id === itemId) ? t.give.filter((i) => i.id !== itemId).map((i) => i.id) : [...t.give.map((i) => i.id), itemId];
            if (give.length > TRADES.maxItems) return say(TRADE_LINES.tooMany);
            void act(() => changeOffer(t.id, t.version, give, t.get.map((i) => i.id)));
          }}
          onReady={(on) => {
            if (on) setClosedAt(null);
            void act(() => setTradeReady(t.id, t.version, on));
          }}
          onFinalBack={() => {
            setClosedAt(t.version);
            void act(() => setTradeReady(t.id, t.version, false));
          }}
          onConfirm={() => void act(() => confirmTrade(t.id, t.version))}
          onCancel={() => {
            if (!cancelAsked) {
              setCancelAsked(true);
              clearTimeout(askTimer.current);
              askTimer.current = setTimeout(() => setCancelAsked(false), 3000);
              return;
            }
            setCancelAsked(false);
            void act(() => cancelTrade(t.id));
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
