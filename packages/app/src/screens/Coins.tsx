import type { ComponentChildren } from "preact";
import { useEffect, useLayoutEffect, useState } from "preact/hooks";
import { BUY_LINES, MONTHS, PAYMENTS, birthYears, capLine, returnsLeftLine, shopItem, type BuyPack, type BuyStatus } from "@chessroyale/core";
import { account, limitedGuest } from "../account.ts";
import { BackButton } from "../components/FrontDoor.tsx";
import { Coin } from "../components/Coin.tsx";
import { Sheet } from "../components/Sheet.tsx";
import { play } from "../sound.ts";
import { guestTap } from "../signup-prompt.ts";
import { useAccount } from "./Profile.tsx";
import {
  COIN_WORDS,
  answerBuyBand,
  chargebackSeen,
  checkout,
  count,
  earnLine,
  headsUpOff,
  heldTap,
  heldTapDue,
  loadBuy,
  loadPurchases,
  packRows,
  packTap,
  playLine,
  price,
  profileLine,
  refundAskLine,
  refundButton,
  refundDoneLine,
  refundPurchase,
  refundUntilLine,
  returnAskLine,
  returnShopItem,
  sendRefundComment,
  statusWord,
  type BuyAnswer,
  type PurchaseLine,
  type PurchasesRead,
} from "../payments.ts";

/**
 * A small FF window over the page (the crates' style), for the coin screen's moments: the heads-up, the band question, the checkout and
 * the first purchase's pop-up. Escape is its `onEscape`, heard in a layout effect (an Escape as it opens isn't lost: LESSONS.md, Nov 11).
 */
export function CoinDialog({ id, title, label, onEscape, children }: { id: string; title?: string; label: string; onEscape: () => void; children: ComponentChildren }) {
  useLayoutEffect(() => {
    const key = (e: KeyboardEvent) => e.key === "Escape" && (e.stopImmediatePropagation(), onEscape());
    addEventListener("keydown", key, true);
    return () => removeEventListener("keydown", key, true);
  }, [onEscape]);
  return (
    <div class="locker-dialog-back coin-dialog-back">
      <div class={`ff-window locker-dialog coin-dialog ${id}`} role="dialog" aria-modal="true" aria-label={label}>
        {title && <h2 class="ff-title">{title}</h2>}
        {children}
      </div>
    </div>
  );
}

/**
 * The refund flow's moments (Refund?, the refund message, Return?, the chargeback notice): the app's normal card, as the sign-up prompt's
 * (`fd-sheet`, in the middle of the screen, light and dark mode), with its normal buttons. Never the FF window: Eric, Dec 2, "the Final
 * Fantasy style blue box, that looks a bit goofy for being like on a refund ... keep our normal color scheme". Escape is `onEscape`,
 * heard in a layout effect as CoinDialog's.
 */
function RefundCard({ id, title, label, onEscape, children }: { id: string; title?: string; label: string; onEscape: () => void; children: ComponentChildren }) {
  useLayoutEffect(() => {
    const key = (e: KeyboardEvent) => e.key === "Escape" && (e.stopImmediatePropagation(), onEscape());
    addEventListener("keydown", key, true);
    return () => removeEventListener("keydown", key, true);
  }, [onEscape]);
  return (
    <div class="fd-sheet-scrim refund-card-scrim">
      <div class={`fd-sheet refund-card ${id}`} role="dialog" aria-modal="true" aria-label={label}>
        {title && <h2 class="refund-card-title">{title}</h2>}
        {children}
      </div>
    </div>
  );
}

/** The heads-up (Eric, Dec 2): shown at each Buy coins until "Don't show this again" is ticked (stored on the account). */
function HeadsUp({ onContinue, onNotNow }: { onContinue: () => void; onNotNow: () => void }) {
  const [never, setNever] = useState(false);
  const done = (next: () => void) => {
    if (never) void headsUpOff().catch(() => undefined);
    next();
  };
  return (
    <CoinDialog id="coin-heads-up" title={COIN_WORDS.headsUpTitle} label={COIN_WORDS.headsUpTitle} onEscape={() => done(onNotNow)}>
      <p>{COIN_WORDS.headsUp}</p>
      <label class="coin-never">
        <input type="checkbox" checked={never} onChange={(e) => setNever(e.currentTarget.checked)} />
        {COIN_WORDS.dontShow}
      </label>
      <div class="locker-dialog-actions">
        <button type="button" class="ff-button small" autoFocus onClick={() => done(onContinue)}>
          ▶ Continue
        </button>
        <button type="button" class="ff-button small" onClick={() => done(onNotNow)}>
          Not now
        </button>
      </div>
    </CoinDialog>
  );
}

/** The band question (the first Buy, and an under-18 band again after 6 months): a birth month and year; only the band leaves the device. */
function BandQuestion({ onAnswer, onCancel }: { onAnswer: (status: BuyStatus) => void; onCancel: () => void }) {
  const [month, setMonth] = useState("");
  const [year, setYear] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const answer = () => {
    setBusy(true);
    setMsg(null);
    answerBuyBand(Number(month), Number(year))
      .then(onAnswer)
      .catch((e: unknown) => setMsg((e as Error).message))
      .finally(() => setBusy(false));
  };
  return (
    <CoinDialog id="coin-band" label="Before you buy coins" onEscape={onCancel}>
      <p>{BUY_LINES.band}</p>
      <div class="coin-born" role="group" aria-label="Birth month and year">
        <select aria-label="Birth month" value={month} onChange={(e) => setMonth(e.currentTarget.value)}>
          <option value="">Month</option>
          {MONTHS.map((m, i) => (
            <option key={m} value={String(i + 1)}>
              {m}
            </option>
          ))}
        </select>
        <select aria-label="Birth year" value={year} onChange={(e) => setYear(e.currentTarget.value)}>
          <option value="">Year</option>
          {birthYears(new Date()).map((y) => (
            <option key={y} value={String(y)}>
              {y}
            </option>
          ))}
        </select>
      </div>
      <p class="coin-dialog-msg" role="status">
        {msg ?? ""}
      </p>
      <div class="locker-dialog-actions">
        <button type="button" class="ff-button small" disabled={busy || !month || !year} onClick={answer}>
          ▶ Continue
        </button>
        <button type="button" class="ff-button small" onClick={onCancel}>
          Cancel
        </button>
      </div>
    </CoinDialog>
  );
}

/**
 * The stand-in for Stripe's payment page until PR 8 (payments.ts `checkout`): Pay greyed where the server's test switches are off. It
 * shows the server's pack, its coins and price (review M2). TODO(payments PR 8): deleted with COIN_WORDS.fake* and the server's
 * fakeCheckout.
 */
function FakeCheckout({ pack, onPaid, onCancel }: { pack: BuyPack; onPaid: (r: { coins: number; first: boolean }) => void; onCancel: () => void }) {
  const on = !!account().config?.testSwitches;
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(on ? null : COIN_WORDS.fakeOff);
  const pay = () => {
    setBusy(true);
    setMsg(null);
    checkout(pack.id)
      .then(onPaid)
      .catch((e: unknown) => {
        setMsg((e as Error).message);
        setBusy(false);
      });
  };
  return (
    <CoinDialog id="coin-checkout" title={COIN_WORDS.fakeTitle} label={COIN_WORDS.fakeTitle} onEscape={onCancel}>
      <p>{COIN_WORDS.fake}</p>
      <p class="coin-checkout-pack">
        <Coin size={24} /> {count(pack.coins)} coins for {price(pack.cents)}
      </p>
      <p class="coin-dialog-msg" role="status">
        {msg ?? ""}
      </p>
      <div class="locker-dialog-actions">
        <button type="button" class="ff-button small" disabled={!on || busy} onClick={pay}>
          ▶ Pay {price(pack.cents)}
        </button>
        <button type="button" class="ff-button small" disabled={busy} onClick={onCancel}>
          Cancel
        </button>
      </div>
    </CoinDialog>
  );
}

type Moment = { kind: "headsUp" } | { kind: "band"; pack: string } | { kind: "checkout"; pack: BuyPack } | { kind: "first" } | null;

/**
 * The coin screen (payments PR 7, Dec 2; the design's section 10): "Play to earn" first, then the packs, each with "or about N games of
 * play" and its Buy greyed with the server's line when it can't be bought (a tap shows the line), then the notes. Opened from the coin
 * count in the shop. The heads-up comes first until it's ticked away. Every pack is drawn from the first frame (greyed while the answer
 * loads), and each box keeps its size, so nothing moves as it arrives. Once it's in, the packs are the server's, with its coins and
 * prices (payments.ts packRows; review M2).
 */
export function CoinsScreen({ onBack }: { onBack: () => void }) {
  const { profile } = useAccount();
  const coins = profile?.shop?.coins ?? 0;
  const [status, setStatus] = useState<BuyAnswer | null>(null);
  const [failed, setFailed] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [moment, setMoment] = useState<Moment>(null);
  const [purchases, setPurchases] = useState(false);
  useEffect(() => {
    let live = true;
    loadBuy()
      .then((s) => {
        if (!live) return;
        setStatus(s);
        if (s.headsUp) setMoment({ kind: "headsUp" });
      })
      .catch((e: unknown) => live && setFailed((e as Error).message));
    return () => {
      live = false;
    };
  }, []);
  const tap = (packId: string) => {
    const t = packTap(status, packId);
    setNote(null);
    if (t.kind === "line") {
      setNote(t.line);
      if (t.held && heldTapDue(Date.now())) void heldTap();
    } else if (t.kind === "band") setMoment({ kind: "band", pack: packId });
    else if (t.kind === "checkout") {
      play("menuSelect");
      setMoment({ kind: "checkout", pack: t.pack });
    }
  };
  // (What a tap said, else the account's line, else the 16-17 band's money left this month, else how to buy: never empty.)
  const lead = failed ?? note ?? status?.line ?? (status?.leftCents != null ? capLine(status.leftCents) : status ? COIN_WORDS.tapPrice : "Loading…");
  return (
    <div class="fd-page coins-page">
      <header class="fd-page-head">
        <BackButton onClick={onBack} />
        <h1>Coins</h1>
        <span class="shop-coins" aria-label={`${coins} coins`}>
          <Coin size={26} /> {count(coins)}
        </span>
      </header>

      <section class="fd-section">
        <h2 class="fd-label">PLAY TO EARN</h2>
        <div class="fd-panel coins-earn">
          <p class="fd-sub">{earnLine()}</p>
        </div>
      </section>

      <section class="fd-section">
        <h2 class="fd-label">COIN PACKS</h2>
        <p class="coins-lead" role="status">
          {lead}
        </p>
        <div class="coins-packs">
          {packRows(status).map(({ pack: p, greyed }) => (
            <div key={p.id} class={`coins-pack${greyed ? " greyed" : ""}`} data-pack={p.id}>
              <Coin size={32} />
              <div class="coins-pack-text">
                <strong>{count(p.coins)} coins</strong>
                <span>{playLine(p.coins)}</span>
              </div>
              <button type="button" class="fd-btn small coins-buy" aria-disabled={greyed} onClick={() => tap(p.id)}>
                {price(p.cents)}
              </button>
            </div>
          ))}
        </div>
        <p class="fd-note coins-tax">Prices are in US dollars, before any sales tax.</p>
      </section>

      <section class="fd-section coins-notes">
        <p>{COIN_WORDS.notes}</p>
        <h2 class="fd-label">{COIN_WORDS.refundsTitle.toUpperCase()}</h2>
        <p>{COIN_WORDS.refunds}</p>
        <h2 class="fd-label">{COIN_WORDS.problemTitle.toUpperCase()}</h2>
        <p>{COIN_WORDS.problem}</p>
        <button type="button" class="fd-row-link" onClick={() => setPurchases(true)}>
          Your purchases and their order numbers ›
        </button>
      </section>

      {moment?.kind === "headsUp" && <HeadsUp onContinue={() => setMoment(null)} onNotNow={onBack} />}
      {moment?.kind === "band" && (
        <BandQuestion
          onCancel={() => setMoment(null)}
          onAnswer={(s) => {
            setStatus((old) => ({ ...s, headsUp: old?.headsUp ?? false }));
            // (The new answer decides, as a tap would: its line, or the checkout with its pack.)
            const t = packTap(s, moment.pack);
            if (t.kind === "checkout") setMoment({ kind: "checkout", pack: t.pack });
            else {
              if (t.kind === "line") setNote(t.line);
              setMoment(null);
            }
          }}
        />
      )}
      {moment?.kind === "checkout" && (
        <FakeCheckout
          pack={moment.pack}
          onCancel={() => setMoment(null)}
          onPaid={(r) => {
            play("menuSelect");
            setNote(`${count(r.coins)} coins added.`);
            setMoment(r.first ? { kind: "first" } : null);
            // (The 16-17 band's money left changed: asked again.)
            void loadBuy().then((s) => setStatus(s), () => undefined);
          }}
        />
      )}
      {moment?.kind === "first" && (
        <CoinDialog id="coin-first" label="Your coins are in" onEscape={() => setMoment(null)}>
          <p>{COIN_WORDS.firstPurchase}</p>
          <div class="locker-dialog-actions">
            <button type="button" class="ff-button small" autoFocus onClick={() => setMoment(null)}>
              ▶ OK
            </button>
          </div>
        </CoinDialog>
      )}
      {purchases && <PurchasesSheet onClose={() => setPurchases(false)} />}
    </div>
  );
}

/** A moment over the Purchases page: a refund to confirm, a refund's message, an item return to confirm. */
type PurchaseMoment =
  | { kind: "refund"; line: PurchaseLine & { refund: { coins: number; cents: number } } }
  | { kind: "refunded"; order: string; cents: number }
  | { kind: "return"; item: string; coins: number; left: number }
  | null;

/**
 * The Purchases page (Settings → ACCOUNT, the profile's coin line, and the coin screen): the profile's line, then each purchase with its
 * order number, date, price, coins and status, newest first, each with its Refund (PR 9): with what it gives back, or greyed with the
 * server's line under it (every row keeps that line, so nothing moves); then the item returns. Every rule is the server's.
 */
export function PurchasesSheet({ onClose }: { onClose: () => void }) {
  const [data, setData] = useState<PurchasesRead | null>(null);
  const [failed, setFailed] = useState<string | null>(null);
  const [moment, setMoment] = useState<PurchaseMoment>(null);
  const load = () =>
    loadPurchases().then(
      (d) => (setData(d), setFailed(null)),
      (e: unknown) => setFailed((e as Error).message),
    );
  useEffect(() => {
    let live = true;
    loadPurchases().then(
      (d) => live && setData(d),
      (e: unknown) => live && setFailed((e as Error).message),
    );
    return () => {
      live = false;
    };
  }, []);
  const returns = data?.returns ?? { left: 0, items: [] };
  // (The sheet's Escape is heard first: with a moment over it, it closes the moment, never the sheet under it.)
  const close = () => (moment ? setMoment(null) : onClose());
  return (
    <Sheet id="purchases-title" title="Purchases" onClose={close} class="purchases-sheet">
      <p class="purchases-line">{profileLine(data)}</p>
      {/* (The same words always: a refund's outcome is its message, a return's the returns' count, so nothing above the list moves.) */}
      <p class="purchases-note">{COIN_WORDS.refunds}</p>
      {failed ? (
        <p class="fd-error">{failed}</p>
      ) : !data ? (
        <p class="fd-note purchases-empty">Loading…</p>
      ) : data.purchases.length === 0 ? (
        <p class="fd-note purchases-empty">{COIN_WORDS.noPurchases}</p>
      ) : (
        <ul class="purchases-list">
          {data.purchases.map((p) => {
            const refund = p.refund ?? null;
            return (
              <li key={p.order} class="purchase-row" data-order={p.order}>
                <div class="purchase-top">
                  <strong>
                    <Coin size={18} /> {count(p.coins)} coins
                  </strong>
                  <span>{price(p.cents)}</span>
                </div>
                <div class="purchase-bottom">
                  <span>{new Date(p.paidAt).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}</span>
                  <span class={`purchase-status s-${p.status}`}>{statusWord(p.status)}</span>
                </div>
                <div class="purchase-order">
                  Order <code>{p.order}</code>
                </div>
                <button
                  type="button"
                  class={`fd-btn small purchase-refund${refund ? "" : " greyed"}`}
                  aria-disabled={!refund}
                  onClick={() => {
                    if (!refund) return;
                    play("menuSelect");
                    setMoment({ kind: "refund", line: { ...p, refund } });
                  }}
                >
                  {refundButton(refund)}
                </button>
                <p class="purchase-refund-line">{refund ? refundUntilLine(p.paidAt) : (p.refundLine ?? "")}</p>
              </li>
            );
          })}
        </ul>
      )}
      <h3 class="fd-label purchases-returns-title">{COIN_WORDS.returnsTitle.toUpperCase()}</h3>
      <p class="purchases-returns-line">{data ? returnsLeftLine(returns.left) : "…"}</p>
      {returns.items.length === 0 ? (
        <p class="fd-note purchases-empty purchases-returns-empty">{COIN_WORDS.noReturns}</p>
      ) : (
        <ul class="purchases-list purchases-returns">
          {returns.items.map((r) => (
            <li key={r.item} class="return-row" data-item={r.item}>
              <span class="return-name">{shopItem(r.item)?.name ?? r.item}</span>
              <span class="return-coins">
                <Coin size={16} /> {count(r.coins)}
              </span>
              <button
                type="button"
                class={`fd-btn small return-btn${returns.left > 0 ? "" : " greyed"}`}
                aria-disabled={returns.left <= 0}
                onClick={() => {
                  if (returns.left <= 0) return;
                  play("menuSelect");
                  setMoment({ kind: "return", item: r.item, coins: r.coins, left: returns.left });
                }}
              >
                Return
              </button>
            </li>
          ))}
        </ul>
      )}
      {moment?.kind === "refund" && (
        <RefundAsk
          line={moment.line}
          onCancel={() => setMoment(null)}
          onDone={(r) => {
            setMoment({ kind: "refunded", order: moment.line.order, cents: r.cents });
            void load();
          }}
        />
      )}
      {moment?.kind === "refunded" && <RefundMessage order={moment.order} cents={moment.cents} onClose={() => setMoment(null)} />}
      {moment?.kind === "return" && (
        <ReturnAsk
          item={moment.item}
          coins={moment.coins}
          left={moment.left}
          onCancel={() => setMoment(null)}
          onDone={() => {
            setMoment(null);
            void load();
          }}
        />
      )}
    </Sheet>
  );
}

/** A refund to confirm: what comes back and what comes off; Refund, or Cancel. The server's line if it refuses. */
function RefundAsk({ line, onCancel, onDone }: { line: PurchaseLine & { refund: { coins: number; cents: number } }; onCancel: () => void; onDone: (r: { coins: number; cents: number }) => void }) {
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const go = () => {
    setBusy(true);
    setMsg(null);
    refundPurchase(line.order)
      .then((r) => (play("menuSelect"), onDone(r)))
      .catch((e: unknown) => {
        setMsg((e as Error).message);
        setBusy(false);
      });
  };
  return (
    <RefundCard id="purchase-refund-ask" title={COIN_WORDS.refundAsk} label={COIN_WORDS.refundAsk} onEscape={onCancel}>
      <p>{refundAskLine(line.refund.cents, line.refund.coins)}</p>
      <p class="coin-dialog-msg" role="status">
        {msg ?? ""}
      </p>
      <div class="refund-card-actions">
        <button type="button" class="fd-btn primary" disabled={busy} onClick={go}>
          Refund
        </button>
        <button type="button" class="fd-btn" disabled={busy} onClick={onCancel}>
          Cancel
        </button>
      </div>
    </RefundCard>
  );
}

/**
 * The refund's message (Eric, Nov 18; the design's section 3): what's on its way back, his words, and a box for an optional comment.
 * Submit is greyed until there's text; Close skips it. Submitted, it thanks you, and the box and Submit grey (nothing moves).
 */
function RefundMessage({ order, cents, onClose }: { order: string; cents: number; onClose: () => void }) {
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const submit = () => {
    setBusy(true);
    setMsg(null);
    sendRefundComment(order, text)
      .then(() => (setSent(true), setMsg(COIN_WORDS.refundThanks)))
      .catch((e: unknown) => setMsg((e as Error).message))
      .finally(() => setBusy(false));
  };
  return (
    <RefundCard id="purchase-refunded" label="Refunded" onEscape={onClose}>
      <p class="refund-done">
        <strong>{refundDoneLine(cents)}</strong> {COIN_WORDS.refundWhen}
      </p>
      <p>{COIN_WORDS.refundMessage}</p>
      <textarea
        class="refund-comment"
        aria-label="Your comment (optional)"
        maxLength={PAYMENTS.commentMax}
        rows={3}
        value={text}
        disabled={sent}
        onInput={(e) => setText(e.currentTarget.value)}
      />
      <p class="coin-dialog-msg" role="status">
        {msg ?? ""}
      </p>
      <div class="refund-card-actions">
        <button type="button" class="fd-btn primary" disabled={busy || sent || !text.trim()} onClick={submit}>
          Submit
        </button>
        <button type="button" class="fd-btn" onClick={onClose}>
          Close
        </button>
      </div>
    </RefundCard>
  );
}

/** An item return to confirm: its coins back and the returns left; Return, or Cancel. */
function ReturnAsk({ item, coins, left, onCancel, onDone }: { item: string; coins: number; left: number; onCancel: () => void; onDone: () => void }) {
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const title = `Return ${shopItem(item)?.name ?? "this item"}?`;
  const go = () => {
    setBusy(true);
    setMsg(null);
    returnShopItem(item)
      .then(() => (play("menuSelect"), onDone()))
      .catch((e: unknown) => {
        setMsg((e as Error).message);
        setBusy(false);
      });
  };
  return (
    <RefundCard id="purchase-return-ask" title={title} label={title} onEscape={onCancel}>
      <p>{returnAskLine(coins, left)}</p>
      <p class="coin-dialog-msg" role="status">
        {msg ?? ""}
      </p>
      <div class="refund-card-actions">
        <button type="button" class="fd-btn primary" disabled={busy} onClick={go}>
          Return
        </button>
        <button type="button" class="fd-btn" disabled={busy} onClick={onCancel}>
          Cancel
        </button>
      </div>
    </RefundCard>
  );
}

/**
 * A chargeback's one-time message (the design's section 4; Eric's words, Nov 18), on home the next time the app opens: OK, and it's
 * gone, here at once and on the server.
 */
export function ChargebackNotice() {
  const { profile } = useAccount();
  const [closed, setClosed] = useState(false);
  if (!profile?.chargebackNotice || closed) return null;
  const ok = () => {
    setClosed(true);
    void chargebackSeen();
  };
  return (
    <RefundCard id="chargeback-notice" label="About your chargeback" onEscape={ok}>
      <p>{COIN_WORDS.chargeback}</p>
      <div class="refund-card-actions">
        <button type="button" class="fd-btn primary" autoFocus onClick={ok}>
          OK
        </button>
      </div>
    </RefundCard>
  );
}

/**
 * Your own profile's coin line (Eric, Nov 17): "Total coins N · Refundable N", both from one read (review m3; "…" while it loads or if it
 * fails); a tap opens Purchases. A guest where sign-in is set up sees it greyed, and a tap opens the sign-up prompt (review m1, as Open
 * locker beside it).
 */
export function ProfileCoinLine() {
  const { profile } = useAccount();
  // (Read again when the coins change: a purchase, a spend.)
  const coins = profile?.shop?.coins;
  const [read, setRead] = useState<{ coins: number; refundable: number } | null>(null);
  const [open, setOpen] = useState(false);
  useEffect(() => {
    let live = true;
    loadPurchases().then(
      (d) => live && setRead({ coins: d.coins, refundable: d.refundable }),
      () => live && setRead(null),
    );
    return () => {
      live = false;
    };
  }, [coins]);
  return (
    <>
      <button type="button" class={`fd-row-link profile-coin-line${limitedGuest() ? " guest-locked" : ""}`} onClick={() => guestTap() || setOpen(true)}>
        <Coin size={18} /> {profileLine(read)} ›
      </button>
      {open && <PurchasesSheet onClose={() => setOpen(false)} />}
    </>
  );
}
