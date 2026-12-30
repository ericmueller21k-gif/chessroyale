import type { ComponentChildren, JSX } from "preact";
import { PageLoading } from "../components/PageLoading.tsx";
import { lazyGroup, worded } from "../lazy.tsx";
import { num, t, type Key } from "../i18n/index.ts";
import { rich } from "../i18n/rich.ts";
import { aCrate, listed, offerWords, percent, wordsOf } from "../i18n/shop-parts.tsx";
import { Fit } from "../components/Fit.tsx";
import { ChatText, sayLabel } from "../chat-emoji.tsx";
import { useEffect, useLayoutEffect, useRef, useState } from "preact/hooks";
import { CHAT_PACKS_SHOP, GOD_KING_SHOP, MYTHIC_CRATE, PAYMENTS, SHOP, SHOP_CATEGORIES, SHOP_ITEMS, SHOP_COLORS, cardCrate, chatPack, chatPickCap, chatSays, crateName, offerOnSale, shopItem, shopOffersPack, wornFromLocker, type CrateOffer, type ShopOffer, type ShopSlot } from "@chessroyale/core";
import { account, accountUnknown, buyCrateKey, buyShopCrate, buyShopItem, discounted, itemPrice, priceNow, type CratesBought } from "../account.ts";
import { adminTools } from "../admin-tools.ts";
import { openProfile } from "../profile-nav.ts";
import { BetaCrateArt, BossCrateArt, BundleArt, HunchessCrateArt, KeyArt, MythicCrateArt, SpringCrateArt, WinterCrateArt } from "../components/Items.tsx";
import { play, warmCrateSounds } from "../sound.ts";
import { BundleDrop } from "../components/BundleDrop.tsx";
import { AccountTrouble } from "../components/AccountTrouble.tsx";
import { BuyOdds } from "../components/BuyOdds.tsx";
import { crateFacts } from "../components/buy-odds.ts";
import { coinSalesAsked } from "../test-switches.ts";
import { useAccount } from "./Profile.tsx";
import { ChampionsLoading, CratesPanel, KingEffectPreview, LockerPanel, type LockerDemo } from "./Crates.tsx";
import { BackButton } from "../components/FrontDoor.tsx";
import { BackStep } from "../back-steps.ts";
import { Coin } from "../components/Coin.tsx";
import { GamblingWarning } from "../components/GamblingWarning.tsx";
import { CoinsPopup } from "./Coins.tsx";
import { checkoutReturn } from "../payments.ts";
import { isPaused, useServerStatus } from "../status.ts";

/** The Champions tab (champion-tab/ChampionsTab.tsx): its own chunk, with the champions' drawings, loaded as the tab opens. */
const ChampionsTab = lazyGroup(() => import("../champion-tab/ChampionsTab.tsx")).screen("ChampionsTab", <ChampionsLoading />);

/** The shop's tabs, in their order. */
const AREAS = [["shop", "shop.tabShop"], ["crates", "shop.tabCrates"], ["champions", "shop.tabChampions"], ["locker", "shop.tabLocker"]] as const;
type Area = (typeof AREAS)[number][0];

/**
 * The shop: cosmetics by category. Get an item; it goes to your locker, where you wear it
 * with your crate items (one place to wear things, Eric, Oct 8, 2026). Chat packs are yours to use once you have
 * them. Your choices are saved to your account.
 */
function ShopTabs({ onBack, initial, onTab, crate, toSmith, onHandbook, demo }: { onBack: () => void; /** To the blacksmith with the Forge Crate's item (the shop page's; none over a game or the town). */ toSmith?: () => void; initial?: Area | "chat"; /** The tab on screen: kept in the page's step, so coming back or a reload shows it (front-steps.ts). */ onTab?: (tab: Area) => void; /** The Crates tab opened at this crate's page. */ crate?: string; onHandbook?: (section: string) => void; /** The locker walk's (tutorial/chest). */ demo?: LockerDemo }) {
  const { profile, config, failed } = useAccount();
  // (Your account still on its way: the locker opens at once all the same, its free boards ready, LockerPanel `loading`.)
  const loadingAccount = !profile && !failed && (!config || config.accounts);
  useServerStatus();
  // (A profile's locked quick chat line opens it on the chat packs.)
  // The tabs the shop shows: the God King's effects only with GOD_KING_SHOP, the chat packs only with CHAT_PACKS_SHOP (settings.ts).
  const shopCategories = SHOP_CATEGORIES.filter((c) => (c.slot !== "king" || GOD_KING_SHOP) && (c.slot !== "chat" || CHAT_PACKS_SHOP));
  const [slot, setSlot] = useState<ShopSlot>(initial === "chat" && CHAT_PACKS_SHOP ? "chat" : GOD_KING_SHOP ? "king" : (shopCategories[0]?.slot ?? "king"));
  // (A profile's "Open locker" opens it on the locker.)
  const [area, setArea] = useState<Area>(() =>
    initial && initial !== "chat" ? initial : new URLSearchParams(location.search).has("crates") ? "crates" : "shop",
  );
  const opened = !initial || initial === "chat" ? "shop" : initial;
  // (A tab tapped here is told; one asked for from outside while the page is open, the side menu's Inventory or Shop & crates, is shown.)
  const asked = useRef(opened);
  useLayoutEffect(() => {
    if (asked.current !== opened) {
      asked.current = opened;
      setArea(opened);
    } else if (area !== opened) onTab?.(area);
  }, [area, opened]);
  /** After getting a chat pack: which of its lines went into your quick chat's empty slots, and which didn't fit. */
  const [gotPack, setGotPack] = useState<{ pack: string; added: string[]; left: number } | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const shop = profile?.shop;
  // (Not known, the account not loaded yet or at all: never "0", as if your coins had gone. Dec 24.)
  const count = shop || (!accountUnknown() && !account().failed) ? num(shop?.coins ?? 0) : "…";
  // (Back from Stripe's page, /shop?paid=…: the coin pop-up opens to say how it went. PR 8.)
  const [returned, setReturned] = useState(checkoutReturn);
  const [coins, setCoins] = useState(() => returned !== null);
  // (With every tab hidden, nothing of a hidden tab shows: no blurb, no items.)
  const shown = shopCategories.some((c) => c.slot === slot);
  const category = SHOP_CATEGORIES.find((c) => c.slot === slot) ?? SHOP_CATEGORIES[0]!;
  const act = async (id: string, fn: (id: string) => Promise<void>) => {
    setBusy(id);
    setError(null);
    setGotPack(null);
    const before = account().profile?.shop?.chat;
    try {
      await fn(id);
      play("menuSelect");
      // A chat pack: its lines fill any empty slots in your quick chat; the rest you pick in your profile.
      const pack = shopItem(id)?.slot === "chat" ? chatPack(shopItem(id)!.look.pack ?? "") : undefined;
      const after = account().profile?.shop?.chat;
      if (pack && before && after) {
        const kind = pack.kind === "emoji" ? "emoji" : "lines";
        const added = after[kind].filter((x) => !before[kind].includes(x));
        setGotPack({ pack: pack.id, added, left: pack.lines.filter((l) => !after[kind].includes(l.id)).length });
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong.");
    } finally {
      setBusy(null);
    }
  };
  return (
    <div class="screen shop">
      <div class="shop-head">
        <BackButton onClick={onBack} />
        {/* (The coin count opens the coin pop-up over the shop: Eric, Dec 2, "it should be like a pop-up, big pop-up".) */}
        <button type="button" class="shop-coins shop-coins-buy" aria-label={t("shop.coinsButton", { n: shop?.coins ?? 0, coins: count })} onClick={() => (play("menuSelect"), setCoins(true))}>
          <Coin size={30} /> {count}
          <span class="shop-coins-plus" aria-hidden="true">
            +
          </span>
        </button>
        {/* (The gambling ring: in the coins pill at its right end, on the Crates tab and every crate page (Eric, Dec 6).) */}
        {area === "crates" && <GamblingWarning />}
      </div>
      <div class="area-tabs" role="tablist">
        {AREAS.map(([a, name]) => (
          <button type="button" role="tab" key={a} aria-selected={area === a} class={area === a ? "on" : ""} data-tut={a === "locker" ? "shop-locker" : undefined} onClick={() => setArea(a)}>
            <Fit k={name} />
          </button>
        ))}
      </div>
      {/* (The Shop's and the Locker's own backgrounds, the Crates tab's soft fade and checks in their own colors (Eric, Dec 13: mint to
          peach for the Shop, sunrise gold for the Locker; "we'll give it a whirl"; the Champions tab, rose to blue). The Crates tab paints its own.
          All four are plain since Dec 22: SHOP_COLORS.) */}
      {area !== "crates" && <div class={`area-backdrop crates-backdrop crates-bg-${!SHOP_COLORS ? "plain" : area === "shop" ? "mint" : area === "champions" ? "rose" : "gold"}`} aria-hidden="true" />}
      {/* (The shop resting, a kill switch: the shop and crates say so; your locker stays.) */}
      {area !== "locker" && isPaused("shop") ? (
        <p class="shop-note">{t("shop.resting")}</p>
      ) : area === "champions" ? (
        <ChampionsTab />
      ) : config?.accounts && profile && area === "crates" ? (
        <CratesPanel at={crate} toSmith={toSmith} />
      ) : area === "locker" && ((config?.accounts && profile) || loadingAccount || demo) ? (
        <LockerPanel onShop={() => setArea("shop")} onChampions={() => setArea("champions")} loading={!profile} demo={demo} />
      ) : (
        <>
      {!shop ? (
        // (Still loading on a first visit: the guest account is being made. Unavailable only once that's known.)
        // (It didn't load: why, with Try again, Dec 24.)
        failed ? <div class="fp-trouble"><AccountTrouble failed={failed} /></div> : config && (!config.accounts || profile) ? <p class="muted">{t("shop.noAccount")}</p> : <PageLoading />
      ) : (
        <>
          <ShopPage onCrates={() => setArea("crates")} />
          <div class="shop-tabs" role="tablist">
            {shopCategories.map((c) => (
              <button type="button" role="tab" key={c.slot} aria-selected={c.slot === slot} class={c.slot === slot ? "on" : ""} onClick={() => setSlot(c.slot)}>
                {c.name}
              </button>
            ))}
          </div>
          {shown && (
            <p class="muted small">
              {category.blurb}
              {slot !== "chat" && ` ${t("shop.goesToLocker")}`}
            </p>
          )}
          {error && <p class="shop-error">{error}</p>}
          {slot === "chat" && gotPack && <GotPackNote got={gotPack} />}
          <div class="shop-grid">
            {/* (A paid chat pack retired from chat, Dec 3, shows greyed until it's redrawn: nothing hidden. The free Basics left for good.) */}
            {SHOP_ITEMS.filter((i) => shown && i.slot === slot && (i.slot !== "chat" || shopOffersPack(i.look.pack ?? "") || !!chatPack(i.look.pack ?? "")?.retired && !chatPack(i.look.pack ?? "")?.free)).map((item) => {
              const owned = shop.owned.includes(item.id);
              const equipped = item.slot !== "chat" && item.slot !== "board" && shop.equipped[item.slot] === item.id;
              // Chat packs: their lines are the preview, and owning one is all it takes (nothing to equip).
              const pack = item.slot === "chat" ? chatPack(item.look.pack ?? "") : undefined;
              if (pack?.retired) {
                return (
                  <div key={item.id} class="shop-item chat-pack retired" aria-disabled="true">
                    <div class="shop-preview" />
                    <strong>{item.name}</strong>
                    <span class="muted small">{t("shop.packRedrawn")}</span>
                    <button type="button" class="btn btn-small" disabled>
                      {t(owned ? "shop.yours" : "shop.notOnSale")}
                    </button>
                  </div>
                );
              }
              return (
                <div key={item.id} class={`shop-item${equipped ? " equipped" : ""}${pack ? " chat-pack" : ""}`}>
                  <div class="shop-preview">
                    {pack ? (
                      <div class={`chat-pack-lines${pack.kind === "emoji" ? " emoji" : ""}`} aria-label={`${pack.name}: ${pack.lines.map((l) => sayLabel({ ...l, kind: pack.kind === "emoji" ? "emoji" : "phrase" })).join(", ")}`}>
                        {pack.lines.slice(0, pack.kind === "emoji" ? 8 : 4).map((l) => (
                          <span key={l.id}>
                            <ChatText text={l.text} />
                          </span>
                        ))}
                        {pack.kind !== "emoji" && pack.lines.length > 4 && <span class="more">{t("shop.moreLines", { n: pack.lines.length - 4 })}</span>}
                      </div>
                    ) : (
                      <KingEffectPreview look={item.look} />
                    )}
                  </div>
                  <strong>{item.name}</strong>
                  <span class="muted small">{item.description}</span>
                  {pack && owned ? (
                    <span class="shop-tag">{t(item.starter ? "shop.freeYours" : "shop.yours")}</span>
                  ) : owned && wornFromLocker(item) ? (
                    // Yours: you wear it from the locker, with everything else.
                    <button type="button" class="btn btn-small" onClick={() => setArea("locker")}>
                      {t(equipped ? "shop.wearingLocker" : "shop.inLocker")}
                    </button>
                  ) : (
                    <button type="button" class="btn btn-small btn-primary" disabled={busy !== null} onClick={() => void act(item.id, buyShopItem)}>
                      {itemPrice(item.id) === 0 ? (
                        t("shop.getFree")
                      ) : (
                        <>
                          {rich("shop.buyFor", { coins: <><Coin /> {itemPrice(item.id)}</> })}
                        </>
                      )}
                    </button>
                  )}
                </div>
              );
            })}
          </div>
          {slot === "chat" ? (
            <div class="shop-soon shop-chat-foot">
              <p class="muted small">{t("shop.chatNote")}</p>
              <button type="button" class="btn btn-small" onClick={pickInProfile}>
                {t("shop.chatPick")}
              </button>
            </div>
          ) : (
            GOD_KING_SHOP && <p class="muted small shop-soon">{t("shop.kingSoon")}</p>
          )}
        </>
      )}
        </>
      )}
      {coins && <CoinsPopup returned={returned} onClose={() => (setCoins(false), setReturned(null))} onHandbook={onHandbook} />}
    </div>
  );
}

/** Your profile, at its Quick chat and emoji section (closing it comes back to the shop). */
const pickInProfile = () => openProfile({ you: true, name: account().profile?.user.name ?? "", section: "chat" });

/** After getting a chat pack: what went into your quick chat, and a way to pick the rest. */
function GotPackNote({ got }: { got: { pack: string; added: string[]; left: number } }) {
  const pack = chatPack(got.pack);
  if (!pack) return null;
  const kind = pack.kind === "emoji" ? "emoji" : "lines";
  const cap = chatPickCap(kind);
  return (
    <div class="shop-note shop-got" role="status">
      <p>
        {got.added.length > 0 ? (
          <>
            {t("shop.packAdded", { lines: chatSays(got.added).map((s) => (kind === "emoji" ? s.text : `“${s.text}”`)).join(kind === "emoji" ? " " : ", ") })}
            {got.left > 0 && ` ${t(kind === "emoji" ? "shop.emojiFullNow" : "shop.linesFullNow", { cap })}`}
          </>
        ) : (
          t(kind === "emoji" ? "shop.emojiFull" : "shop.linesFull", { cap })
        )}
      </p>
      {(got.left > 0 || got.added.length === 0) && (
        <button type="button" class="btn btn-small btn-primary" onClick={pickInProfile}>
          {t("shop.packPick")}
        </button>
      )}
    </div>
  );
}

type Offer = ShopOffer;
/**
 * The grid's cards, in the mockup's order (Eric, Nov 9), then the key. Their prices are SHOP.prices; the clock is SHOP.limited (none
 * since Dec 3). The Gift and Beta crates' lines said "limited-time" until Dec 3, as their clocks did: nothing in the shop rotates yet.
 * The card the mockup called "Gift Crate" sells the Winter Crate, so since Dec 13 it says so (docs/decisions/2026-12-13-crates-for-coins.md).
 */
const CARDS: readonly { id: Exclude<Offer, "bundle">; name: () => string; line: Key; Art: () => JSX.Element }[] = [
  { id: "boss", name: () => "Boss Crate", line: "shop.lineBoss", Art: () => <BossCrateArt /> },
  { id: "hunchess", name: () => "HunChess Crate", line: "shop.lineHunchess", Art: HunchessCrateArt },
  { id: "gift", name: () => "Winter Crate", line: "shop.lineGift", Art: WinterCrateArt },
  { id: "beta", name: () => "Beta Crate", line: "shop.lineBeta", Art: BetaCrateArt },
  // (Dec 17, Eric's Spring Crate #1: the sixth card, before the key.)
  { id: "spring", name: () => "Spring Crate", line: "shop.lineSpring", Art: SpringCrateArt },
  { id: "key", name: () => t("shop.key"), line: "shop.lineKey", Art: KeyArt },
];
const POP = {
  limited: "shop.limited",
  soon: "shop.soon",
} as const;

/**
 * The Shop tab's page (Eric's mockup, Nov 9, in our own art): the special offer, then the crates and the key. Every price on sale buys
 * for coins in BuyPop (the key since Dec 3; the Boss, Winter and Beta crates and the bundle since Dec 13); a card with nothing to sell
 * yet (the HunChess Crate: core's offerOnSale) says "This crate isn't out yet." (the buttons are there, nothing hidden). With SHOP.discount on
 * (0 since Dec 3), every card and the bundle wear its red ribbon ("50% OFF") and their pills strike the full price through beside the
 * discounted one. `onCrates`: the Crates tab, where what you bought waits to be opened.
 */
function ShopPage({ onCrates }: { onCrates: () => void }) {
  const [pop, setPop] = useState<keyof typeof POP | Offer | null>(null);
  // (core's discountLabel, "50% OFF", in the language shown. Only over a price that's struck through: a sale that ended with the page open
  // takes its ribbons and line with it.)
  const off = SHOP.discount > 0 ? percent(Math.round(Math.min(1, SHOP.discount) * 100)) : null;
  const ribbon = (id: Offer) => off && discounted(id) && <span class="shop-ribbon">{t("shop.percentOff", { percent: off })}</span>;
  const sale = (Object.keys(SHOP.prices) as Offer[]).some(discounted) ? off : null;
  const tap = (id: Offer) => (offerOnSale(id) ? () => (play("menuSelect"), setPop(id)) : () => setPop("soon"));
  return (
    <>
      {sale && <p class="muted shop-line">{t("shop.introDiscount", { percent: sale })}</p>}
      <section class="shop-offer" data-offer="bundle" aria-label={t("shop.offerLabel")}>
        <span class="shop-offer-tab">
          <svg viewBox="0 0 20 14" aria-hidden="true">
            <path d="M2 12 L1 3 L6 7 L10 1 L14 7 L19 3 L18 12 Z" fill="currentColor" />
          </svg>
          <Fit k="shop.specialOffer" />
        </span>
        {ribbon("bundle")}
        <span class="shop-offer-art">
          <BundleArt />
        </span>
        <div class="shop-offer-text">
          <h2>{t("shop.bundle")}</h2>
          <strong>{t("shop.bundleHas")}</strong>
          <em>
            {rich("shop.bundleMythic", {
              crate: (
                <span class="shop-mythic-icon">
                  <MythicCrateArt />
                </span>
              ),
            })}
          </em>
          <Price id="bundle" onTap={tap("bundle")} />
        </div>
      </section>
      {/* (The cards' room: five a row on a computer where it's 540 px or more, styles.css.) */}
      <div class="shop-cards-room">
      <div class="shop-cards">
        {CARDS.map(({ id, name, line, Art }) => (
          <div key={id} class="shop-card" data-offer={id}>
            {SHOP.limited.includes(id) && (
              <button type="button" class="shop-clock" aria-label={t("shop.isLimited", { name: name() })} onClick={() => setPop("limited")}>
                <svg viewBox="0 0 20 20" aria-hidden="true">
                  <circle cx="10" cy="10" r="7.5" fill="#fffaf0" stroke="#1d1d1f" stroke-width="2" />
                  <path d="M10 5.5 V10 H13.5" fill="none" stroke="#1d1d1f" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" />
                </svg>
              </button>
            )}
            {ribbon(id)}
            <span class="shop-card-art">
              <Art />
            </span>
            <strong>{id === "key" ? <Fit k="shop.key" /> : name()}</strong>
            <span class="shop-card-line">{t(line)}</span>
            <Price id={id} onTap={tap(id)} />
          </div>
        ))}
      </div>
      </div>
      {pop === "soon" || pop === "limited" ? <ShopPop text={t(POP[pop])} onClose={() => setPop(null)} /> : pop && <BuyPop offer={pop} onClose={() => setPop(null)} onCrates={onCrates} />}
    </>
  );
}

/** A price pill (a button): the coin, the full price struck through while the discount is on, the price to pay. */
function Price({ id, onTap }: { id: Offer; onTap: () => void }) {
  const full = SHOP.prices[id];
  const now = priceNow(id);
  const was = discounted(id);
  return (
    <button type="button" class="shop-price" aria-label={was ? t("shop.priceWas", { n: now, full }) : t("shop.price", { n: now })} onClick={onTap}>
      <Coin />
      {was && <s>{full}</s>}
      <b>{now}</b>
    </button>
  );
}

/**
 * The shop's pop-up (the limited clock's words, "This crate isn't out yet.", every buy): the crate screens' blue window (`ff-window`, the
 * locker's dialog over its dimmed back, as the reward card and the token box; Eric, Dec 13: "same kind of blue visual style"). Its words
 * and ▶ OK, or `children` (a buy's own contents). Escape, a tap outside or the back gesture closes it.
 */
export function ShopPop({ text, label = t("shop.tabShop"), onClose, children, class: cls }: { text?: string; label?: string; onClose: () => void; children?: ComponentChildren; class?: string }) {
  // (The latest onClose, so the listener below stays the one added as it opened.)
  const close = useRef(onClose);
  close.current = onClose;
  const back = useRef<HTMLDivElement>(null);
  // (A layout effect: an effect waits for a paint, and an Escape pressed as it opened was lost: shop.spec.ts, CI, Nov 11.)
  useLayoutEffect(() => {
    // (Its Escape is its own, heard first: nothing under it (the inventory layer, a screen) acts on it too.)
    // (With one of these over another, the capsule's odds, only the top one's: the lower heard it first and closed under it.)
    const top = () => [...document.querySelectorAll(".locker-dialog-back")].at(-1) === back.current;
    const key = (e: KeyboardEvent) => e.key === "Escape" && top() && (e.stopImmediatePropagation(), close.current());
    addEventListener("keydown", key, true);
    return () => removeEventListener("keydown", key, true);
  }, []);
  return (
    <div class="locker-dialog-back" ref={back} onClick={() => close.current()}>
      <BackStep onClose={() => close.current()} />
      <div class={`ff-window locker-dialog shop-pop${cls ? ` ${cls}` : ""}`} role="dialog" aria-modal="true" aria-label={label} onClick={(e) => e.stopPropagation()}>
        {children ?? (
          <>
            <p>{text}</p>
            <div class="locker-dialog-actions">
              <button type="button" class="ff-button small" autoFocus onClick={onClose}>
                <Go />
                <Fit k="common.ok" />
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

/** The window's ▶ before a button's word, kept out of its name ("Buy", not "▶ Buy"). */
export const Go = () => <span aria-hidden="true">▶ </span>;

type BuyStep = { at: "ask" } | { at: "busy"; had: number } | { at: "done"; had: number; head: string; text: string; bought?: CratesBought } | { at: "refused"; text: string; short: boolean; /** The price changed: its line stays, even short of the new one. */ moved?: boolean };

/** A buy's name, its title in the pop-up: "Winter Crate", "Crate Key", "Crate + Key Bundle". */
const offerName = (offer: Offer): string => (offer === "bundle" ? t("shop.bundle") : (CARDS.find((c) => c.id === offer)?.name() ?? "Crate"));

/** What a buy is called in its pop-up's question: "a Crate Key", "a Winter Crate", "the Crate + Key Bundle". */
const buyName = (offer: Offer): string => (offer === "bundle" ? t("shop.theBundle") : offer === "key" ? t("shop.aKey") : t("shop.aCrate", { crate: offerName(offer) }));

/**
 * A crate buy's "bought" line (Dec 13), from what the server stored: "You bought Babur's Boss Crate." (none where the title names the crate already). The bundle's says each crate it gave, a
 * Mythic Crate first: "You got 3 crate keys, a Mythic Crate and 2 Winter Crates."
 */
function boughtLine(offer: Offer, b: CratesBought): string {
  if (offer !== "bundle") return cardCrate(offer) ? "" : t("shop.bought", { what: b.crates[0] ? aCrate(b.crates[0]) : buyName(offer) });
  const counts = new Map<string, number>();
  for (const id of [...b.crates].sort((x, y) => Number(y === MYTHIC_CRATE.id) - Number(x === MYTHIC_CRATE.id))) counts.set(id, (counts.get(id) ?? 0) + 1);
  const parts = [t("shop.nKeys", { n: b.keys }), ...[...counts].map(([id, n]) => (n === 1 ? aCrate(id) : t("shop.nCrates", { n, crate: crateName(id) })))];
  return t("shop.got", { what: listed(parts) });
}

/** What a buy is short of, in coins as the pop-up writes them: "You need 1,250 more coins." */
export const moreCoins = (n: number): string => t("shop.moreCoins", { n: Math.max(1, n), shown: num(Math.max(1, n)) });

/** A buy's coins: what you have, its price, and what's left (`after` null: a dash). `bought`: it's done, and `after` is what you have now. */
export function CoinRows({ had, price, after, bought }: { had: number; price: number; after: number | null; bought?: boolean }) {
  return (
    <dl class="shop-pop-rows">
      <div>
        <dt>{t("shop.yourCoins")}</dt>
        <dd>
          <Coin size={16} /> {num(had)}
        </dd>
      </div>
      <div>
        <dt>{t("shop.priceRow")}</dt>
        <dd>
          <Coin size={16} /> {num(price)}
        </dd>
      </div>
      <div class="shop-pop-after">
        <dt>{bought ? t("shop.coinsNow") : t("shop.after")}</dt>
        <dd>
          <Coin size={16} /> {after === null ? "–" : num(after)}
        </dd>
      </div>
    </dl>
  );
}

/**
 * Every Shop price's buy for coins (the Crate Key since Dec 3, docs/decisions/2026-12-03-keys-for-coins.md; the crate cards and the bundle
 * since Dec 13, docs/decisions/2026-12-13-crates-for-coins.md), in the blue window since Dec 13 (Eric: "a blue box pops up and… show the
 * gift crate and… your coins, how many it'll take… then like your new balance, and then just like hit OK";
 * docs/decisions/2026-12-13-blue-buy-pop.md). Top to bottom: the item's name, its card's art, a line ("Buy a Winter Crate for 75
 * coins?"), your coins, its price and your coins after, its odds by rarity with the rarest item's and the full cost (BuyOdds.tsx, Dec 23), what the
 * Boss Crate or the bundle gives (core's offerLine), then Buy and Cancel. On a computer the odds are beside the buy. Short of coins: "You need 60 more coins.", the after row a dash and Buy grayed. Buy sends one request
 * (buyCrateKey, buyShopCrate: the server buys once per tap, a retry included); while it's out both buttons are grayed, a second tap does
 * nothing, and a close asked for (Escape, a tap outside) waits for the answer. Bought: the coin count at the top drops, the line says
 * "Added to your crates." (the key: "Added to your keys.") and what you got (the bundle's roll), the rows keep the buy's numbers (your
 * coins before, its price, your coins now), and the buttons are Go to Crates and Done. Refused: the server's line and nothing moved. An
 * answer that never came: "We couldn't reach the server. Tap Buy to try again.", the coins read again, and Buy asks about the same buy
 * (account.ts keeps each offer's request id until the server answers, in this pop-up or a later one), so the server answers the first buy
 * and never charges a second (PR #1218's reviews, M1 and D1). Its price changed since the page was opened: nothing charged, "The price is 120
 * coins now. You weren't charged.", and the rows, Buy and the cards take the new price (account.ts priceNow, Dec 22). No animation but the bundle's drop (Dec 21: its crates stacking and keys fanning in, BundleDrop.tsx). The pop-up keeps its size through every step: its line sits
 * in a box of fixed lines, its rows and note never change, and its two buttons change their words in place.
 */
export function BuyPop({ offer, onClose, onCrates, scene }: { offer: Offer; onClose: () => void; onCrates: () => void; /** A scene's (scenes.ts `bundle-bought`): bought already, with these crates, no server. */ scene?: CratesBought }) {
  const { profile } = useAccount();
  const coins = profile?.shop?.coins ?? 0;
  const price = priceNow(offer);
  const [step, setStep] = useState<BuyStep>(() =>
    scene ? { at: "done", had: coins + price, head: t("shop.addedBoth"), text: boughtLine(offer, scene), bought: scene } : { at: "ask" },
  );
  const words = useRef<HTMLParagraphElement>(null);
  // (The bundle's drop plays its crates' landing sounds: made ahead in the sound worker as its pop-up opens, so none is made on its frames.)
  useEffect(() => {
    if (offer === "bundle") warmCrateSounds();
  }, []);
  const sending = useRef(false);
  const closeAfter = useRef(false);
  const busy = step.at === "busy";
  // (Short as the pop-up asks: once Buy is out, the coins the answer brings back don't change its words before they say it's bought.)
  const short = step.at === "refused" ? step.short || (!!step.moved && coins < price) : step.at === "ask" && coins < price;
  const buy = async () => {
    if (sending.current || short) return;
    sending.current = true;
    const had = coins;
    setStep({ at: "busy", had });
    try {
      if (offer === "key") {
        await buyCrateKey();
        const keys = account().profile?.locker?.keys ?? 0;
        play("sell");
        setStep({ at: "done", had, head: t("shop.addedKeys"), text: t("shop.keysNow", { n: keys }) });
      } else {
        const bought = await buyShopCrate(offer);
        play("sell");
        setStep({ at: "done", had, head: offer === "bundle" ? t("shop.addedBoth") : t("shop.addedCrates"), text: boughtLine(offer, bought), bought });
      }
    } catch (e) {
      const { status, price: now } = e as { status?: number; price?: number };
      setStep({ at: "refused", text: wordsOf(e), short: status === 402, moved: now !== undefined });
    } finally {
      sending.current = false;
      if (closeAfter.current) onClose();
    }
  };
  // (A close asked for while the buy is out is kept, never dropped: it closes as the answer lands.)
  const close = () => (sending.current ? (closeAfter.current = true) : onClose());
  // (The rows: while the buy is out and once it's bought, the coins it was bought from; else your coins now, as the coin count says.)
  const had = step.at === "busy" || step.at === "done" ? step.had : coins;
  const after = step.at === "done" ? coins : had - price;
  const card = CARDS.find((c) => c.id === offer);
  const Art = card?.Art ?? BundleArt;
  // (A series crate's key is in its odds' "Crate and its key" row, and a key's crates are over its odds, so neither needs a line of its own.)
  const note = offer === "key" || cardCrate(offer) ? null : offerWords(offer as CrateOffer, adminTools());
  const facts = crateFacts(offer, priceNow, PAYMENTS.live || coinSalesAsked(), adminTools());
  return (
    <ShopPop label={offerName(offer)} onClose={close} class={`shop-pop-buy${offer === "bundle" ? " shop-pop-bundle" : ""}`}>
      <h2 class="ff-title shop-pop-title">{offerName(offer)}</h2>
      <span class="shop-pop-art">{offer === "bundle" && step.at === "done" && step.bought ? <BundleDrop crates={step.bought.crates} keys={step.bought.keys} words={words} /> : <Art />}</span>
      <p ref={words} class="shop-pop-say" role="status">
        {step.at === "done" ? (
          <>
            <strong>{step.head}</strong>
            {step.text && <span>{step.text}</span>}
          </>
        ) : short && !(step.at === "refused" && step.moved) ? (
          moreCoins(price - coins)
        ) : step.at === "refused" ? (
          step.text
        ) : (
          t("shop.buyAsk", { what: buyName(offer), n: price, shown: num(price) })
        )}
      </p>
      <CoinRows had={had} price={price} after={step.at !== "done" && had < price ? null : after} bought={step.at === "done"} />
      <BuyOdds {...facts} />
      {note && <span class="shop-pop-note">{note}</span>}
      <div class="locker-dialog-actions">
        {step.at === "done" ? (
          <>
            <button type="button" class="ff-button small" onClick={() => (play("menuSelect"), onCrates())}>
              <Go />
              <Fit k="shop.goToCrates" />
            </button>
            <button type="button" class="ff-button small" autoFocus onClick={onClose}>
              <Go />
              <Fit k="common.done" />
            </button>
          </>
        ) : (
          <>
            <button type="button" class="ff-button small" autoFocus={!short} disabled={busy || short} onClick={() => void buy()}>
              <Go />
              <Fit k="shop.buy" />
            </button>
            <button type="button" class="ff-button small" autoFocus={short} disabled={busy} onClick={onClose}>
              <Go />
              <Fit k="common.cancel" />
            </button>
          </>
        )}
      </div>
    </ShopPop>
  );
}

/** (The settings' words too: the locker's boards are named as Settings names them.) */
export const ShopScreen = worded(ShopTabs, ["settings", "shop", "crates", "locker", "champions", "coins", "scoresheets"], <div class="screen"><PageLoading /></div>);
