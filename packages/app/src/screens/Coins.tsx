import type { ComponentChildren } from "preact";
import { useEffect, useLayoutEffect, useRef, useState } from "preact/hooks";
import { pageLocation } from "../fit/page.ts";
import { MONTHS, PAYMENTS, PLAYER_AGE, SHOP, ageClosedLine, birthYears, shopItem, type BuyPack, type BuyStatus } from "@chessroyale/core";
import { account, accountUnknown, limitedGuest, showClosed } from "../account.ts";
import { PageLayer } from "../components/PageLayer.tsx";
import { Coin } from "../components/Coin.tsx";
import { CoinReveal } from "../components/CoinReveal.tsx";
import { loadCoin } from "../components/CoinStrip.tsx";
import { Sheet } from "../components/Sheet.tsx";
import { play } from "../sound.ts";
import { guestTap } from "../signup-prompt.ts";
import { useAccount } from "./Profile.tsx";
import {
  afterBand,
  answerBuyBand,
  bestValue,
  chargebackSeen,
  checkout,
  checkoutRequest,
  earnLine,
  headsUpOff,
  heldTap,
  heldTapDue,
  loadBuy,
  loadPurchases,
  markRevealShown,
  morePercent,
  packRows,
  packTap,
  pileSize,
  playLine,
  cratesLine,
  profileLine,
  refundAskLine,
  refundButton,
  refundDoneLine,
  refundPurchase,
  refundUntilLine,
  returnAskLine,
  returnShopItem,
  revealShown,
  revealSplit,
  sendRefundComment,
  startStripeCheckout,
  statusWord,
  watchPaid,
  type BuyAnswer,
  type PaidAnswer,
  type PurchaseLine,
  type PurchasesRead,
} from "../payments.ts";
import { locale, num, t } from "../i18n/index.ts";
import { rich } from "../i18n/rich.ts";
import { percent, usd } from "../i18n/shop-parts.tsx";
import { fromServer } from "../i18n/server-line.ts";
import { Fit } from "../components/Fit.tsx";
import { worded } from "../lazy.tsx";
import { useAskAgain } from "../ask-again.ts";
import { useBackStep } from "../back-steps.ts";
import { loadStripe, openStripeForm, type StripeForm } from "../stripe-form.ts";

/**
 * The coin pop-up's moments (the heads-up, the band question, the checkout, the first purchase's pop-up): the app's normal card, as the
 * refund flow's (`fd-sheet`, in the middle of the screen, light and dark mode), with its normal buttons. Never the FF window: Eric, Dec 2,
 * of the refund boxes "the Final Fantasy style blue box ... keep our normal color scheme", and the next morning "I thought we were going
 * to get rid of all those blue boxes that had to do with the coin, like purchases and stuff". Escape is its `onEscape`, heard in a layout
 * effect (an Escape as it opens isn't lost: LESSONS.md, Nov 11).
 */
export function CoinDialog({ id, title, label, onEscape, children }: { id: string; title?: string; label: string; onEscape: () => void; children: ComponentChildren }) {
  return (
    <RefundCard id={`coin-dialog ${id}`} title={title} label={label} onEscape={onEscape}>
      {children}
    </RefundCard>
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
    <CoinDialog id="coin-heads-up" title={t("coins.headsUpTitle")} label={t("coins.headsUpTitle")} onEscape={() => done(onNotNow)}>
      <p>{t("coins.headsUp")}</p>
      <label class="coin-never">
        <input type="checkbox" checked={never} onChange={(e) => setNever(e.currentTarget.checked)} />
        {t("coins.dontShow")}
      </label>
      <div class="refund-card-actions">
        <button type="button" class="fd-btn primary" autoFocus onClick={() => done(onContinue)}>
          {t("coins.continue")}
        </button>
        <button type="button" class="fd-btn" onClick={() => done(onNotNow)}>
          {t("common.notNow")}
        </button>
      </div>
    </CoinDialog>
  );
}

/** A month's name in the language shown (0: January). */
const monthShown = (i: number) => new Date(2000, i, 1).toLocaleDateString(locale(), { month: "long" });

/** The band question (the first Buy, and an under-18 band again after 6 months): a birth month and year; only the band leaves the device. */
function BandQuestion({ minAge, onAnswer, onCancel }: { minAge: number; onAnswer: (status: BuyStatus) => void; onCancel: () => void }) {
  const [month, setMonth] = useState("");
  const [year, setYear] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  // (What was picked is asked back, whatever it is, before it counts: Dec 24. Yes waits a moment, so a double tap can't confirm.)
  const [sure, setSure] = useState<"no" | "wait" | "ask">("no");
  useEffect(() => {
    if (sure !== "wait") return;
    const t = setTimeout(() => setSure("ask"), PLAYER_AGE.sureMs);
    return () => clearTimeout(t);
  }, [sure]);
  const asked = sure !== "no";
  const answer = () => {
    setBusy(true);
    setMsg(null);
    answerBuyBand(Number(month), Number(year), minAge)
      .then((r) => ("closed" in r && typeof r.closed === "object" ? (onCancel(), showClosed(fromServer(ageClosedLine(r.closed)), true)) : onAnswer(r as BuyStatus)))
      .catch((e: unknown) => setMsg((e as Error).message))
      .finally(() => setBusy(false));
  };
  return (
    <CoinDialog id="coin-band" label={t("coins.bandLabel")} onEscape={onCancel}>
      {/* (Both questions keep their room, so the card and its buttons stay put.) */}
      <div class="coin-band-ask">
        <p class={asked ? "off" : ""} aria-hidden={asked}>
          {t("coins.band")}
        </p>
        <p class={asked ? "" : "off"} aria-hidden={!asked} aria-live="polite">
          {asked ? t("coins.picked", { month: monthShown(Number(month) - 1), year }) : ""}
        </p>
      </div>
      <div class="coin-born" role="group" aria-label={t("coins.born")}>
        <select aria-label={t("coins.birthMonth")} disabled={asked} value={month} onChange={(e) => setMonth(e.currentTarget.value)}>
          <option value="">{t("coins.month")}</option>
          {MONTHS.map((m, i) => (
            <option key={m} value={String(i + 1)}>
              {monthShown(i)}
            </option>
          ))}
        </select>
        <select aria-label={t("coins.birthYear")} disabled={asked} value={year} onChange={(e) => setYear(e.currentTarget.value)}>
          <option value="">{t("coins.year")}</option>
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
      <div class="refund-card-actions">
        <button type="button" class="fd-btn primary" disabled={busy || !month || !year || sure === "wait"} onClick={() => (asked ? answer() : setSure("wait"))}>
          <Fit k={asked ? "home.yes" : "coins.continue"} />
        </button>
        <button type="button" class="fd-btn" disabled={busy} onClick={() => (asked ? (setSure("no"), setMsg(null)) : onCancel())}>
          <Fit k={asked ? "coins.change" : "common.cancel"} />
        </button>
      </div>
    </CoinDialog>
  );
}

/**
 * The test servers' stand-in for Stripe's payment page (payments.ts `checkout`; the server's answer says `checkout: "stand-in"`): Pay
 * greyed where the server's test switches are off. It shows the server's pack, its coins and price (review M2). Kept with PR 8 so the
 * e2e's buying tests run without Stripe.
 */
function FakeCheckout({ pack, onPaid, onCancel }: { pack: BuyPack; onPaid: (r: { coins: number; first: boolean }) => void; onCancel: () => void }) {
  const on = !!account().config?.testSwitches;
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(on ? null : t("coins.fakeOff"));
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
    <CoinDialog id="coin-checkout" title={t("coins.fakeTitle")} label={t("coins.fakeTitle")} onEscape={onCancel}>
      <p>{t("coins.fake")}</p>
      <p class="coin-checkout-pack">
        <Coin size={24} /> {t("coins.packFor", { coins: num(pack.coins), price: usd(pack.cents) })}
      </p>
      <p class="coin-dialog-msg" role="status">
        {msg ?? ""}
      </p>
      <div class="refund-card-actions">
        <LicenseLine />
        <button type="button" class="fd-btn primary" disabled={!on || busy} onClick={pay}>
          {t("coins.pay", { price: usd(pack.cents) })}
        </button>
        <button type="button" class="fd-btn" disabled={busy} onClick={onCancel}>
          {t("common.cancel")}
        </button>
      </div>
    </CoinDialog>
  );
}

/** Over Pay (Dec 23): what you buy is a license, with the terms a tap away (in a new tab, so the checkout stays). */
const LicenseLine = () => (
  <p class="coin-checkout-license">
    {t("coins.license")}{" "}
    <a href="/terms" target="_blank" rel="noopener">
      {t("coins.terms")}
    </a>
  </p>
);

/**
 * Stripe's checkout (PR 8, Dec 13; the server's answer says `checkout: "stripe"`): the pack, its coins and the server's price, and Pay,
 * which turns the card into a window with Stripe's own form (Eric, Dec 30: "just like a window on top of it"; stripe-form.ts). `onDone` is
 * the window gone, by Stripe's word that it's complete or by its ✕ (`left`), with the session to ask our server about. With no publishable
 * key (`stripeKey`), or when the form doesn't open, Pay goes to Stripe's page and back to `/shop?paid=<session>`. One request id per card.
 * The browser's back from Stripe's page to this card as it was left (a page kept whole) frees its buttons (Dec 23): Pay then opens a new
 * one, or, had that payment gone through, says so, and only the next press is a new Buy, with a new id. With Stripe's test key (admins only
 * while packs aren't on sale), it says so and gives the test card. A refusal shows its line; `reload` (the price changed) reads the packs again.
 */
function StripeCheckout({ pack, test, stripeKey, up, onCancel, onReload, onDone }: {
  pack: BuyPack;
  test: boolean;
  stripeKey?: string;
  /** Is the form's window open? */
  up: { current: boolean };
  onCancel: () => void;
  onReload: (line: string) => void;
  onDone: (session: string, left: boolean) => void;
}) {
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [request, setRequest] = useState(checkoutRequest);
  const closed = useRef(false);
  const [form, setForm] = useState<StripeForm | null>(null);
  const ready = useRef<Promise<boolean> | null>(null);
  // (The session whose form is open. Its screen gone from under it, a payment that went through still shows in the coin count.)
  const paying = useRef<string | null>(null);
  const done = (left: boolean) => {
    const session = paying.current;
    paying.current = null;
    up.current = false;
    if (session) onDone(session, left);
  };
  useEffect(() => {
    if (stripeKey) ready.current = loadStripe();
  }, [stripeKey]);
  useEffect(() => {
    const back = (e: PageTransitionEvent) => e.persisted && (setBusy(false), setMsg(null));
    addEventListener("pageshow", back);
    return () => {
      closed.current = true;
      removeEventListener("pageshow", back);
      up.current = false;
      if (paying.current) watchPaid(paying.current, () => undefined);
    };
  }, []);
  const pay = async () => {
    setBusy(true);
    setMsg(t("coins.openingStripe"));
    try {
      const here = !!stripeKey && !!(await ready.current);
      if (closed.current) return;
      let start = await startStripeCheckout(pack, request, here);
      if (closed.current) return;
      if ("secret" in start) {
        const { secret, session } = start;
        const stripe = await openStripeForm(stripeKey!, secret, () => done(false));
        // (Closed before it was ready: the player stays here.)
        if (closed.current) return stripe?.destroy();
        if (stripe) {
          paying.current = session;
          up.current = true;
          return setForm(stripe);
        }
        // (Asked again for Stripe's page: the server closes the session this one was for.)
        start = await startStripeCheckout(pack, request, false);
        if (closed.current) return;
      }
      if ("url" in start) pageLocation().assign(start.url);
    } catch (e) {
      if ((e as { reload?: boolean }).reload) return onReload((e as Error).message);
      if (closed.current) return;
      if ((e as { ended?: boolean }).ended) setRequest(checkoutRequest());
      setMsg((e as Error).message);
      setBusy(false);
    }
  };
  if (form) return <StripeWindow form={form} onClose={() => done(true)} />;
  return (
    <CoinDialog id="coin-checkout" title={t("coins.checkoutTitle")} label={t("coins.checkoutTitle")} onEscape={onCancel}>
      {test && <p>{t("coins.testCard")}</p>}
      <p class="coin-checkout-pack">
        <Coin size={24} /> {t("coins.packFor", { coins: num(pack.coins), price: usd(pack.cents) })}
      </p>
      <p class="coin-dialog-msg" role="status">
        {msg ?? ""}
      </p>
      <div class="refund-card-actions">
        <LicenseLine />
        <button type="button" class="fd-btn primary" disabled={busy} onClick={pay}>
          {t("coins.pay", { price: usd(pack.cents) })}
        </button>
        {/* (Eric, Dec 13: right under Pay, in test mode too.) */}
        <p class="coin-checkout-redirect">{t("coins.redirect")}</p>
        <button type="button" class="fd-btn" disabled={busy} onClick={onCancel}>
          {t("common.cancel")}
        </button>
      </div>
    </CoinDialog>
  );
}

/**
 * The window over the game with Stripe's form in it, one size from its first frame, which scrolls inside itself. Its ✕, Escape and one Back
 * close it (a step of its own); a tap outside doesn't, so a card half typed isn't lost to a slip. Gone, the form goes with it.
 */
function StripeWindow({ form, onClose }: { form: StripeForm; onClose: () => void }) {
  const box = useRef<HTMLDivElement>(null);
  useBackStep(onClose, false, true);
  useLayoutEffect(() => {
    form.mount(box.current!);
    return () => form.destroy();
  }, []);
  return (
    <CoinDialog id="stripe-window" label={t("coins.checkoutTitle")} onEscape={onClose}>
      <div class="stripe-window-head">
        <h2 class="refund-card-title">{t("coins.checkoutTitle")}</h2>
        <button type="button" class="fd-icon-btn" aria-label={t("common.close")} autoFocus onClick={() => (play("menuClose"), onClose())}>
          ✕
        </button>
      </div>
      <div class="stripe-window-form">
        {/* (Under Stripe's form until it has drawn itself.) */}
        <p>{t("coins.openingStripe")}</p>
        <div ref={box} />
      </div>
    </CoinDialog>
  );
}

type Moment =
  | { kind: "headsUp" }
  | { kind: "band"; pack: string }
  | { kind: "checkout"; pack: BuyPack }
  | { kind: "reveal"; session: string; base: number; bonus: number; percent: number | null; img: HTMLImageElement | null }
  | null;

/**
 * The coin pop-up (Eric, Dec 2: "I don't even honestly think it needs its own page ... a whole screen pop up with an X in the top right
 * ... the same blue style that you did for the crates ... a best value type of thing ... all the text at the bottom ... just make it one
 * line"; docs/decisions/2026-12-02-coin-shop-popup.md). Opened from the shop's coin count: most of the screen over it, in the crate room's
 * blue in light mode too. A layer (PageLayer): its ✕, Escape, a tap outside it and the phone's or browser's back gesture close it.
 * Inside: your coins, one Play to earn line, the line box (the account's line, the month's money left or what a tap said), the packs as
 * cards (each with "or about N games of play"; Best value and "+N%" computed from the packs on sale), the tax line, then one line: the
 * Handbook's Refunds chapter and Purchases. Every pack is drawn from the first frame (greyed while the answer loads) and each box keeps its
 * size, so nothing moves as it arrives; a greyed pack stays in its place and a tap shows its line. Its serious moments (the heads-up, the
 * band question, the checkout, the first purchase's pop-up, Purchases) are the app's plain card over it.
 */
export function CoinsPopup({ onClose, onHandbook, returned }: { onClose: () => void; onHandbook?: (section: string) => void; returned?: string | null }) {
  const { profile, config } = useAccount();
  const coins = profile?.shop?.coins ?? 0;
  // (Not known while the account hasn't loaded: never "0". Dec 24.)
  const count = profile || (!accountUnknown() && !account().failed) ? num(coins) : "…";
  const [status, setStatus] = useState<BuyAnswer | null>(null);
  const [failed, setFailed] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [moment, setMoment] = useState<Moment>(null);
  // The first purchase's pop-up is owed from the answer that says so until the player closes it (Dec 31): it shows whenever no moment is up
  // and no coins are about to show (`coming`), so no other payment's answer or reveal can lose it.
  const [firstOwed, setFirstOwed] = useState(false);
  const [coming, setComing] = useState(false);
  const [purchases, setPurchases] = useState(false);
  // Asked once your account is in (Dec 4): the coin count tapped as a new device's shop opened asked before its guest account was made,
  // and the server's "No account on this device yet." stood in the line box for good, with no heads-up. "Loading…" shows until then.
  // (The account's load ended without one, as offline: asked anyway, so the line says why; asked again if the account comes in after.)
  const user = profile?.user.id;
  const [asks, setAsks] = useState(0);
  useAskAgain(!!failed && !status, () => setAsks((n) => n + 1));
  const ask = !!user || (!!config && !config.accounts);
  useEffect(() => {
    if (!ask) return;
    let live = true;
    loadBuy()
      .then((s) => {
        if (!live) return;
        setStatus(s);
        setFailed(null);
        // (Not on the way back from Stripe's page: the heads-up came before that Buy. Not where nothing can be bought: the line says why.)
        if (s.headsUp && !returned && !s.line) setMoment({ kind: "headsUp" });
      })
      .catch((e: unknown) => live && setFailed((e as Error).message));
    return () => {
      live = false;
    };
  }, [ask, user, asks]);
  const live = useRef(true);
  useEffect(() => () => void (live.current = false), []);
  // After Stripe's form or page: the server credits this account's checkout from Stripe's word and says how it went; still being
  // confirmed, it's asked again until it's settled (payments.ts watchPaid; closed meanwhile, the count still gets the coins). `left`: the
  // form was closed before Stripe said it's done, so only a payment that went through anyway is told.
  // (An earlier payment's answer that comes while Stripe's window is open for another waits, so a card half typed isn't lost: it's told once
  // the window is closed. The other paid too: its own coins are told, the count has both.)
  const formUp = useRef(false);
  const held = useRef<(() => void) | null>(null);
  const lastLeft = useRef(false);
  const follow = (session: string, left = false) => {
    lastLeft.current = left;
    if (!left) setNote(t("coins.checking"));
    setComing(!left);
    const tell = (r: PaidAnswer, late = false): void => {
      if (!live.current) return;
      if (r.status === "paid" && r.first) setFirstOwed(true);
      // (Another payment is followed by now: no reveal for this one, and its line only if that one's form was closed, with nothing to say.)
      if (late) return void (lastLeft.current && r.status === "paid" && setNote(t("coins.added", { n: num(r.coins) })));
      if (formUp.current) return void (held.current = () => tell(r));
      if (r.status !== "paid") return void (left || (setComing(false), setNote(r.message)));
      setNote(t("coins.added", { n: num(r.coins) }));
      // (The coin reveal, Dec 13: once a purchase (a reload of this address says the line alone), its piles split by the packs on
      // sale now, opened once the coin's image is in. The first purchase's pop-up comes after it.)
      const reveal = !revealShown(session);
      setComing(reveal);
      if (!reveal) play("menuSelect");
      const packs = loadBuy().then(
        (s) => (live.current && setStatus(s), s.packs),
        () => PAYMENTS.packs,
      );
      if (!reveal) return;
      void Promise.all([packs, loadCoin()]).then(([sold, img]) => {
        const show = (): void => {
          if (!live.current) return;
          if (formUp.current) return void (held.current = show);
          markRevealShown(session);
          setComing(false);
          setMoment({ kind: "reveal", session, ...revealSplit(r.coins, sold), img });
        };
        show();
      });
    };
    return watchPaid(session, tell);
  };
  // Back from Stripe's page (PR 8). Left without paying: says no money was taken.
  useEffect(() => {
    if (!returned || !ask) return;
    if (returned === "canceled") return void setNote(t("coins.canceled"));
    return follow(returned).stop;
  }, [returned, ask]);
  const tap = (packId: string) => {
    const did = packTap(status, packId);
    setNote(null);
    if (did.kind === "line") {
      play("menuClose");
      setNote(did.line);
      if (did.held && heldTapDue(Date.now())) void heldTap();
    } else if (did.kind === "band") setMoment({ kind: "band", pack: packId });
    else if (did.kind === "checkout") {
      play("menuSelect");
      setMoment({ kind: "checkout", pack: did.pack });
    }
  };
  const close = () => (play("menuClose"), onClose());
  // (What a tap said, else the account's line, else the 16-17 band's money left this month, else nothing: its box keeps its room.)
  // (Stripe's test key, admins only while packs aren't on sale: "Test mode: no real money.")
  const lead = failed ?? note ?? fromServer(status?.line) ?? (status?.leftCents != null ? t("coins.monthlyLimit", { age: PAYMENTS.buyers.adultAge, left: usd(Math.max(0, status.leftCents), true) }) : status ? (status.testMode ? t("coins.testMode") : "") : t("common.loading"));
  const rows = packRows(status);
  // (Best value and the chips from the packs on sale: the server's once it answers, so a pack it doesn't sell is never Best value.)
  const sold = status ? status.packs : PAYMENTS.packs;
  const best = bestValue(sold);
  return (
    <PageLayer see label={t("coins.title")} testid="coins-layer" onClose={onClose}>
      <div class="coins-scrim" onClick={(e) => e.target === e.currentTarget && close()}>
        <div class="coins-pop">
          <div class="coins-pop-head">
            <h2 class="ff-title">{t("coins.head")}</h2>
            <button type="button" class="ff-button coins-x" aria-label={t("common.close")} onClick={close}>
              ✕
            </button>
          </div>
          <div class="coins-balance">
            <span class="coins-count" aria-label={t("coins.count", { n: count })}>
              <Coin size={40} /> {count}
            </span>
            <p class="coins-earn">{earnLine()}</p>
          </div>
          <p class="coins-lead" role="status">
            {lead}
          </p>
          <div class="coins-packs">
            {rows.map(({ pack: p, greyed }, i) => {
              const more = morePercent(p, sold);
              // (A phone's last card alone on its row is the wide one, whichever is Best value, so a new Best value never moves a card.)
              const wide = i === rows.length - 1 && rows.length % 2 === 1;
              return (
                <div key={p.id} class={`coins-pack${greyed ? " greyed" : ""}${p.id === best ? " best" : ""}${wide ? " wide" : ""}`} data-pack={p.id}>
                  {p.id === best && <span class="coins-ribbon">{t("coins.bestValue")}</span>}
                  {more !== null && <span class="coins-more">+{percent(more)}</span>}
                  <span class={`coins-pile n${pileSize(p.coins)}`} aria-hidden="true">
                    {Array.from({ length: pileSize(p.coins) }, (_, i) => (
                      <Coin key={i} size={40} />
                    ))}
                  </span>
                  <div class="coins-pack-text">
                    <span class="coins-pack-n">
                      <strong>{num(p.coins)}</strong> {t("coins.coins")}
                    </span>
                    <span class="coins-pack-facts">
                      <span class="coins-pack-play">{playLine(p.coins)}</span>
                      <span class="coins-pack-play">{cratesLine(p.coins)}</span>
                    </span>
                  </div>
                  <button type="button" class="coins-buy" aria-disabled={greyed} onClick={() => tap(p.id)}>
                    {usd(p.cents)}
                  </button>
                </div>
              );
            })}
          </div>
          <p class="coins-tax">{t("coins.tax")}</p>
          {/* (One line, two links: refunds are done in Purchases, which the Handbook can't list, so it stays one tap away.) */}
          <div class="coins-foot">
            <a
              class="coins-foot-link coins-refunds-link"
              href="/refunds"
              target={onHandbook ? undefined : "_blank"}
              rel="noopener"
              onClick={(e) => {
                if (!onHandbook) return;
                e.preventDefault();
                play("menuSelect");
                onHandbook("refunds");
              }}
            >
              {t("coins.refundsLink")}
            </a>
            <button type="button" class="coins-foot-link coins-purchases-link" onClick={() => (play("menuSelect"), setPurchases(true))}>
              {t("coins.purchasesLink")}
            </button>
          </div>
        </div>
        {moment?.kind === "headsUp" && <HeadsUp onContinue={() => setMoment(null)} onNotNow={onClose} />}
        {moment?.kind === "band" && (
          <BandQuestion
            minAge={status?.minAge ?? PLAYER_AGE.min}
            onCancel={() => setMoment(null)}
            onAnswer={(s) => {
              setStatus((old) => afterBand(old, s));
              // (The new answer decides, as a tap would: its line, or the checkout with its pack.)
              const did = packTap(s, moment.pack);
              if (did.kind === "checkout") setMoment({ kind: "checkout", pack: did.pack });
              else {
                if (did.kind === "line") setNote(did.line);
                setMoment(null);
              }
            }}
          />
        )}
        {moment?.kind === "checkout" && status?.checkout === "stripe" && (
          <StripeCheckout
            pack={moment.pack}
            test={!!status.testMode}
            stripeKey={status.stripeKey}
            up={formUp}
            onCancel={() => setMoment(null)}
            onDone={(session, left) => {
              setMoment(null);
              follow(session, left);
              const late = held.current;
              held.current = null;
              if (left) late?.();
            }}
            onReload={(line) => {
              // (The price changed: the card closes, the packs show their new prices, and the line box says why.)
              setMoment(null);
              setNote(line);
              void loadBuy().then((s) => setStatus(s), () => undefined);
            }}
          />
        )}
        {moment?.kind === "checkout" && status?.checkout !== "stripe" && (
          <FakeCheckout
            pack={moment.pack}
            onCancel={() => setMoment(null)}
            onPaid={(r) => {
              play("menuSelect");
              setNote(t("coins.added", { n: num(r.coins) }));
              setMoment(null);
              if (r.first) setFirstOwed(true);
              // (The 16-17 band's money left changed: asked again.)
              void loadBuy().then((s) => setStatus(s), () => undefined);
            }}
          />
        )}
        {moment?.kind === "reveal" && (
          <CoinReveal
            key={moment.session}
            base={moment.base}
            bonus={moment.bonus}
            percent={moment.percent}
            img={moment.img}
            onClose={() => (play("menuClose"), setMoment(null))}
          />
        )}
        {!moment && firstOwed && !coming && (
          <CoinDialog id="coin-first" label={t("coins.areIn")} onEscape={() => setFirstOwed(false)}>
            <p>{t("coins.firstPurchase")}</p>
            <div class="refund-card-actions">
              <button type="button" class="fd-btn primary" autoFocus onClick={() => setFirstOwed(false)}>
                {t("common.ok")}
              </button>
            </div>
          </CoinDialog>
        )}
        {purchases && <PurchasesSheet onClose={() => setPurchases(false)} />}
      </div>
    </PageLayer>
  );
}

/** The item returns left (core's returnsLeftLine). */
export function returnsLeftWords(left: number, champions: boolean = SHOP.champions.roll.length > 0): string {
  if (left <= 0) return t("coins.returnsUsed", { n: PAYMENTS.itemReturns });
  return t(champions ? "coins.returnsLeftChampions" : "coins.returnsLeft", { n: left });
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
export const PurchasesSheet = worded(Purchases, ["coins"], "over");
function Purchases({ onClose }: { onClose: () => void }) {
  const [data, setData] = useState<PurchasesRead | null>(null);
  const [failed, setFailed] = useState<string | null>(null);
  const [moment, setMoment] = useState<PurchaseMoment>(null);
  const load = () =>
    loadPurchases().then(
      (d) => (setData(d), setFailed(null)),
      (e: unknown) => setFailed((e as Error).message),
    );
  useEffect(() => void load(), []);
  useAskAgain(!!failed && !data, load);
  const returns = data?.returns ?? { left: 0, items: [] };
  // (The sheet's Escape is heard first: with a moment over it, it closes the moment, never the sheet under it.)
  const close = () => (moment ? setMoment(null) : onClose());
  return (
    <Sheet id="purchases-title" title={t("coins.purchases")} onClose={close} class="purchases-sheet">
      <p class="purchases-line">{profileLine(data)}</p>
      {/* (The same words always: a refund's outcome is its message, a return's the returns' count, so nothing above the list moves.) */}
      <p class="purchases-note">{t("coins.refunds")}</p>
      {failed ? (
        <div class="purchases-empty">
          <p class="fd-error">{failed}</p>
          <button type="button" class="fd-btn small" onClick={() => void load()}>
            {t("common.tryAgainButton")}
          </button>
        </div>
      ) : !data ? (
        <p class="fd-note purchases-empty">{t("common.loading")}</p>
      ) : data.purchases.length === 0 ? (
        <p class="fd-note purchases-empty">{t("coins.noPurchases")}</p>
      ) : (
        <ul class="purchases-list">
          {data.purchases.map((p) => {
            const refund = p.refund ?? null;
            return (
              <li key={p.order} class="purchase-row" data-order={p.order}>
                <div class="purchase-top">
                  <strong>
                    <Coin size={18} /> {t("coins.count", { n: num(p.coins) })}
                  </strong>
                  <span>{usd(p.cents)}</span>
                </div>
                <div class="purchase-bottom">
                  <span>{new Date(p.paidAt).toLocaleDateString(locale(), { month: "short", day: "numeric", year: "numeric" })}</span>
                  <span class={`purchase-status s-${p.status}`}>{statusWord(p.status)}</span>
                </div>
                <div class="purchase-order">
                  {rich("coins.order", { order: <code>{p.order}</code> })}
                </div>
                <button
                  type="button"
                  class={`fd-btn small purchase-refund${refund ? "" : " greyed"}`}
                  aria-disabled={!refund}
                  onClick={() => (refund ? (play("menuSelect"), setMoment({ kind: "refund", line: { ...p, refund } })) : play("menuClose"))}
                >
                  {refundButton(refund)}
                </button>
                <p class="purchase-refund-line">{refund ? refundUntilLine(p.paidAt) : (fromServer(p.refundLine) ?? "")}</p>
              </li>
            );
          })}
        </ul>
      )}
      <h3 class="fd-label purchases-returns-title">{t("coins.returnsHead")}</h3>
      <p class="purchases-returns-line">{data ? returnsLeftWords(returns.left) : "…"}</p>
      {returns.items.length === 0 ? (
        <p class="fd-note purchases-empty purchases-returns-empty">{t("coins.noReturns")}</p>
      ) : (
        <ul class="purchases-list purchases-returns">
          {returns.items.map((r) => (
            <li key={r.item} class="return-row" data-item={r.item}>
              <span class="return-name">{shopItem(r.item)?.name ?? r.item}</span>
              <span class="return-coins">
                <Coin size={16} /> {num(r.coins)}
              </span>
              <button
                type="button"
                class={`fd-btn small return-btn${returns.left > 0 ? "" : " greyed"}`}
                aria-disabled={returns.left <= 0}
                onClick={() => (returns.left > 0 ? (play("menuSelect"), setMoment({ kind: "return", item: r.item, coins: r.coins, left: returns.left })) : play("menuClose"))}
              >
                {t("coins.return")}
              </button>
            </li>
          ))}
        </ul>
      )}
      {moment?.kind === "refund" && (
        <RefundAsk
          line={moment.line}
          onCancel={() => setMoment(null)}
          onRefused={() => void load()}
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

/** A refund to confirm: what comes back and what comes off; Refund, or Cancel. The server's line if it refuses, and the list under it read again (`onRefused`). */
function RefundAsk({ line, onCancel, onRefused, onDone }: { line: PurchaseLine & { refund: { coins: number; cents: number } }; onCancel: () => void; onRefused: () => void; onDone: (r: { coins: number; cents: number }) => void }) {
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
        onRefused();
      });
  };
  return (
    <RefundCard id="purchase-refund-ask" title={t("coins.refundAsk")} label={t("coins.refundAsk")} onEscape={onCancel}>
      <p>{refundAskLine(line.refund.cents, line.refund.coins)}</p>
      <p class="coin-dialog-msg" role="status">
        {msg ?? ""}
      </p>
      <div class="refund-card-actions">
        <button type="button" class="fd-btn primary" disabled={busy} onClick={go}>
          {t("coins.refund")}
        </button>
        <button type="button" class="fd-btn" disabled={busy} onClick={onCancel}>
          {t("common.cancel")}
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
      .then(() => (setSent(true), setMsg(t("coins.refundThanks"))))
      .catch((e: unknown) => setMsg((e as Error).message))
      .finally(() => setBusy(false));
  };
  return (
    <RefundCard id="purchase-refunded" label={t("coins.refunded")} onEscape={onClose}>
      <p class="refund-done">
        <strong>{refundDoneLine(cents)}</strong> {t("coins.refundWhen")}
      </p>
      <p>{t("coins.refundMessage")}</p>
      <textarea
        class="refund-comment"
        aria-label={t("coins.comment")}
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
          {t("coins.submit")}
        </button>
        <button type="button" class="fd-btn" onClick={onClose}>
          {t("common.close")}
        </button>
      </div>
    </RefundCard>
  );
}

/** An item return to confirm: its coins back and the returns left; Return, or Cancel. */
function ReturnAsk({ item, coins, left, onCancel, onDone }: { item: string; coins: number; left: number; onCancel: () => void; onDone: () => void }) {
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const title = shopItem(item) ? t("coins.returnTitle", { item: shopItem(item)!.name }) : t("coins.returnThis");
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
          {t("coins.return")}
        </button>
        <button type="button" class="fd-btn" disabled={busy} onClick={onCancel}>
          {t("common.cancel")}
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
  return !profile?.chargebackNotice || closed ? null : <ChargebackCard onClose={() => setClosed(true)} />;
}
const ChargebackCard = worded(ChargebackMessage, ["coins"], null);
function ChargebackMessage({ onClose }: { onClose: () => void }) {
  const ok = () => {
    onClose();
    void chargebackSeen();
  };
  return (
    <RefundCard id="chargeback-notice" label={t("coins.chargebackLabel")} onEscape={ok}>
      <p>{t("coins.chargeback")}</p>
      <div class="refund-card-actions">
        <button type="button" class="fd-btn primary" autoFocus onClick={ok}>
          {t("common.ok")}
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
