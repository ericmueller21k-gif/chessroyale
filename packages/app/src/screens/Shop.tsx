import type { ComponentChildren, JSX } from "preact";
import { ChatText, sayLabel } from "../chat-emoji.tsx";
import { useLayoutEffect, useRef, useState } from "preact/hooks";
import { CHAT_PACKS_SHOP, GOD_KING_SHOP, MYTHIC_CRATE, SHOP, SHOP_CATEGORIES, SHOP_FREE, SHOP_ITEMS, chatPack, chatPickCap, chatSays, crateName, keyPrice, offerLine, offerOnSale, offerPrice, pausedLine, shopItem, shopOffersPack, shopPrice, shortOfCoins, discountLabel, wornFromLocker, type CrateOffer, type ShopOffer, type ShopSlot } from "@chessroyale/core";
import { account, buyCrateKey, buyShopCrate, buyShopItem, type CratesBought } from "../account.ts";
import { openProfile } from "../profile-nav.ts";
import { KingEffectPreview } from "../components/Cosmetics.tsx";
import { BetaCrateArt, BossCrateArt, BundleArt, HunchessCrateArt, KeyArt, MythicCrateArt, WinterCrateArt } from "../components/Items.tsx";
import { play } from "../sound.ts";
import { useAccount } from "./Profile.tsx";
import { CratesPanel, LockerPanel } from "./Crates.tsx";
import { BackButton } from "../components/FrontDoor.tsx";
import { Coin } from "../components/Coin.tsx";
import { GamblingWarning } from "../components/GamblingWarning.tsx";
import { CoinsPopup } from "./Coins.tsx";
import { checkoutReturn } from "../payments.ts";
import { isPaused, useServerStatus } from "../status.ts";

/**
 * The shop: cosmetics by category. Get an item; it goes to your locker, where you wear it
 * with your crate items (one place to wear things, Eric, Oct 8, 2026). Chat packs are yours to use once you have
 * them. Your choices are saved to your account.
 */
export function ShopScreen({ onBack, initial, onHandbook }: { onBack: () => void; initial?: "shop" | "crates" | "locker" | "chat"; onHandbook?: (section: string) => void }) {
  const { profile, config } = useAccount();
  useServerStatus();
  // (A profile's locked quick chat line opens it on the chat packs.)
  // The tabs the shop shows: the God King's effects only with GOD_KING_SHOP, the chat packs only with CHAT_PACKS_SHOP (settings.ts).
  const shopCategories = SHOP_CATEGORIES.filter((c) => (c.slot !== "king" || GOD_KING_SHOP) && (c.slot !== "chat" || CHAT_PACKS_SHOP));
  const [slot, setSlot] = useState<ShopSlot>(initial === "chat" && CHAT_PACKS_SHOP ? "chat" : GOD_KING_SHOP ? "king" : (shopCategories[0]?.slot ?? "king"));
  // (A profile's "Open locker" opens it on the locker.)
  const [area, setArea] = useState<"shop" | "crates" | "locker">(() =>
    initial && initial !== "chat" ? initial : new URLSearchParams(location.search).has("crates") ? "crates" : "shop",
  );
  /** After getting a chat pack: which of its lines went into your quick chat's empty slots, and which didn't fit. */
  const [gotPack, setGotPack] = useState<{ pack: string; added: string[]; left: number } | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const shop = profile?.shop;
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
        <button type="button" class="shop-coins shop-coins-buy" aria-label={`${shop?.coins ?? 0} coins. Get coins`} onClick={() => (play("menuSelect"), setCoins(true))}>
          <Coin size={30} /> {shop?.coins ?? 0}
          <span class="shop-coins-plus" aria-hidden="true">
            +
          </span>
        </button>
        {/* (The gambling ring: in the coins pill at its right end, on the Crates tab and every crate page (Eric, Dec 6).) */}
        {area === "crates" && <GamblingWarning />}
      </div>
      <div class="area-tabs" role="tablist">
        {(["shop", "crates", "locker"] as const).map((a) => (
          <button type="button" role="tab" key={a} aria-selected={area === a} class={area === a ? "on" : ""} onClick={() => setArea(a)}>
            {a === "shop" ? "Shop" : a === "crates" ? "Crates" : "Locker"}
          </button>
        ))}
      </div>
      {/* (The shop resting, a kill switch: the shop and crates say so; your locker stays.) */}
      {area !== "locker" && isPaused("shop") ? (
        <p class="shop-note">{pausedLine("shop")}</p>
      ) : config?.accounts && profile && area === "crates" ? (
        <CratesPanel />
      ) : config?.accounts && profile && area === "locker" ? (
        <LockerPanel onShop={() => setArea("shop")} />
      ) : (
        <>
      {!shop ? (
        // (Still loading on a first visit: the guest account is being made. Unavailable only once that's known.)
        <p class="muted">{config && (!config.accounts || profile) ? "The shop needs your account, which isn't available here." : "Loading the shop…"}</p>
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
              {slot !== "chat" && " What you get goes to your Locker, where you wear it."}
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
                    <span class="muted small">{RETIRED_PACK}</span>
                    <button type="button" class="btn btn-small" disabled>
                      {owned ? "Yours" : "Not on sale"}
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
                        {pack.kind !== "emoji" && pack.lines.length > 4 && <span class="more">+{pack.lines.length - 4} more</span>}
                      </div>
                    ) : (
                      <KingEffectPreview look={item.look} />
                    )}
                  </div>
                  <strong>{item.name}</strong>
                  <span class="muted small">{item.description}</span>
                  {pack && owned ? (
                    <span class="shop-tag">{item.starter ? "Free · yours" : "Yours"}</span>
                  ) : owned && wornFromLocker(item) ? (
                    // Yours: you wear it from the locker, with everything else.
                    <button type="button" class="btn btn-small" onClick={() => setArea("locker")}>
                      {equipped ? "Wearing · Locker ›" : "In your Locker ›"}
                    </button>
                  ) : (
                    <button type="button" class="btn btn-small btn-primary" disabled={busy !== null} onClick={() => void act(item.id, buyShopItem)}>
                      {SHOP_FREE || item.price === 0 ? (
                        "Get · Free"
                      ) : (
                        <>
                          Buy · <Coin /> {item.price}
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
              <p class="muted small">Your quick lines and emoji are one tap away in every match's chat.</p>
              <button type="button" class="btn btn-small" onClick={pickInProfile}>
                Choose your lines and emoji in your profile ›
              </button>
            </div>
          ) : (
            GOD_KING_SHOP && <p class="muted small shop-soon">Coming later: King kill moves and more animations.</p>
          )}
        </>
      )}
        </>
      )}
      {coins && <CoinsPopup returned={returned} onClose={() => (setCoins(false), setReturned(null))} onHandbook={onHandbook} />}
    </div>
  );
}

/** A paid chat pack's card while it's off sale to be redrawn in our pixel art (Dec 3: no system emoji in chat). */
const RETIRED_PACK = "This pack is being redrawn.";

/** Your profile, at its Quick chat and emoji section (closing it comes back to the shop). */
const pickInProfile = () => openProfile({ you: true, name: account().profile?.user.name ?? "", section: "chat" });

/** After getting a chat pack: what went into your quick chat, and a way to pick the rest. */
function GotPackNote({ got }: { got: { pack: string; added: string[]; left: number } }) {
  const pack = chatPack(got.pack);
  if (!pack) return null;
  const kind = pack.kind === "emoji" ? "emoji" : "lines";
  const cap = chatPickCap(kind);
  const words = kind === "emoji" ? "emoji" : "lines";
  return (
    <div class="shop-note shop-got" role="status">
      <p>
        {got.added.length > 0 ? (
          <>
            Added to your quick chat: {chatSays(got.added).map((s) => (kind === "emoji" ? s.text : `“${s.text}”`)).join(kind === "emoji" ? " " : ", ")}.
            {got.left > 0 && ` Your ${words} are full now (${cap}/${cap}).`}
          </>
        ) : (
          `Your quick chat ${words} are full (${cap}/${cap}), so nothing changed in your games yet.`
        )}
      </p>
      {(got.left > 0 || got.added.length === 0) && (
        <button type="button" class="btn btn-small btn-primary" onClick={pickInProfile}>
          Pick these in your profile ›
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
const CARDS: readonly { id: Exclude<Offer, "bundle">; name: string; line: string; Art: () => JSX.Element }[] = [
  { id: "boss", name: "Boss Crate", line: "A random boss's crate. Opens without a key.", Art: () => <BossCrateArt /> },
  { id: "hunchess", name: "HunChess Crate", line: "A classic crate with a variety of rewards.", Art: HunchessCrateArt },
  { id: "gift", name: "Winter Crate", line: "A crate with special rewards.", Art: WinterCrateArt },
  { id: "beta", name: "Beta Crate", line: "A crate for early supporters.", Art: BetaCrateArt },
  { id: "key", name: "Crate Key", line: "Opens one crate.", Art: KeyArt },
];
const POP = {
  limited: "Limited: a rotating shop item. It leaves the shop when its time is up.",
  soon: "Buying opens soon.",
} as const;

/**
 * The Shop tab's page (Eric's mockup, Nov 9, in our own art): the special offer, then the crates and the key. Every price on sale buys
 * for coins in BuyPop (the key since Dec 3; the Boss, Winter and Beta crates and the bundle since Dec 13); a card with nothing to sell
 * yet (the HunChess Crate: core's offerOnSale) says "Buying opens soon" (the buttons are there, nothing hidden). With SHOP.discount on
 * (0 since Dec 3), every card and the bundle wear its red ribbon ("50% OFF") and their pills strike the full price through beside the
 * discounted one. `onCrates`: the Crates tab, where what you bought waits to be opened.
 */
function ShopPage({ onCrates }: { onCrates: () => void }) {
  const [pop, setPop] = useState<keyof typeof POP | Offer | null>(null);
  const ribbon = discountLabel();
  const tap = (id: Offer) => (offerOnSale(id) ? () => (play("menuSelect"), setPop(id)) : () => setPop("soon"));
  return (
    <>
      <p class="muted shop-line">
        {ribbon ? `Everything in the shop is ${ribbon.replace(" OFF", " off")} during beta.` : "You can buy crates and crate keys with coins."}
      </p>
      <section class="shop-offer" data-offer="bundle" aria-label="Special offer: Crate + Key Bundle">
        <span class="shop-offer-tab">
          <svg viewBox="0 0 20 14" aria-hidden="true">
            <path d="M2 12 L1 3 L6 7 L10 1 L14 7 L19 3 L18 12 Z" fill="currentColor" />
          </svg>
          SPECIAL OFFER
        </span>
        {ribbon && <span class="shop-ribbon">{ribbon}</span>}
        <span class="shop-offer-art">
          <BundleArt />
        </span>
        <div class="shop-offer-text">
          <h2>Crate + Key Bundle</h2>
          <strong>3 Keys + 3 Random Crates</strong>
          <em>
            Includes a chance at a{" "}
            <span class="shop-mythic-icon">
              <MythicCrateArt />
            </span>{" "}
            Mythic Crate.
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
              <button type="button" class="shop-clock" aria-label={`${name} is limited`} onClick={() => setPop("limited")}>
                <svg viewBox="0 0 20 20" aria-hidden="true">
                  <circle cx="10" cy="10" r="7.5" fill="#fffaf0" stroke="#1d1d1f" stroke-width="2" />
                  <path d="M10 5.5 V10 H13.5" fill="none" stroke="#1d1d1f" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" />
                </svg>
              </button>
            )}
            {ribbon && <span class="shop-ribbon">{ribbon}</span>}
            <span class="shop-card-art">
              <Art />
            </span>
            <strong>{name}</strong>
            <span class="shop-card-line">{line}</span>
            <Price id={id} onTap={tap(id)} />
          </div>
        ))}
      </div>
      </div>
      {pop === "soon" || pop === "limited" ? <ShopPop text={POP[pop]} onClose={() => setPop(null)} /> : pop && <BuyPop offer={pop} onClose={() => setPop(null)} onCrates={onCrates} />}
    </>
  );
}

/** A price pill (a button): the coin, the full price struck through while the discount is on, the price to pay. */
function Price({ id, onTap }: { id: Offer; onTap: () => void }) {
  const full = SHOP.prices[id];
  const now = shopPrice(full);
  return (
    <button type="button" class="shop-price" aria-label={now === full ? `${now} coins` : `${now} coins, was ${full}`} onClick={onTap}>
      <Coin />
      {now !== full && <s>{full}</s>}
      <b>{now}</b>
    </button>
  );
}

/**
 * The shop's small pop-up (the limited clock's words, "Buying opens soon", the key's buy): OK (or `children`, its own buttons), Escape
 * or a tap outside closes it.
 */
function ShopPop({ text, onClose, children, class: cls }: { text: string; onClose: () => void; children?: ComponentChildren; class?: string }) {
  // (The latest onClose, so the listener below stays the one added as it opened.)
  const close = useRef(onClose);
  close.current = onClose;
  // (A layout effect: an effect waits for a paint, and an Escape pressed as it opened was lost: shop.spec.ts, CI, Nov 11.)
  useLayoutEffect(() => {
    // (Its Escape is its own, heard first: nothing under it (the inventory layer, a screen) acts on it too.)
    const key = (e: KeyboardEvent) => e.key === "Escape" && (e.stopImmediatePropagation(), close.current());
    addEventListener("keydown", key, true);
    return () => removeEventListener("keydown", key, true);
  }, []);
  return (
    <div class="locker-dialog-back" onClick={() => close.current()}>
      <div class={`shop-pop${cls ? ` ${cls}` : ""}`} role="dialog" aria-modal="true" aria-label="Shop" onClick={(e) => e.stopPropagation()}>
        <p>{text}</p>
        {children ?? (
          <button type="button" class="btn btn-small btn-primary" autoFocus onClick={onClose}>
            OK
          </button>
        )}
      </div>
    </div>
  );
}

type BuyStep = { at: "ask" } | { at: "busy" } | { at: "done"; text: string } | { at: "refused"; text: string; short: boolean };

/** What a buy is called in its pop-up's question: "a Crate Key", "a Winter Crate", "the Crate + Key Bundle". */
const buyName = (offer: Offer): string => (offer === "bundle" ? "the Crate + Key Bundle" : `a ${CARDS.find((c) => c.id === offer)?.name ?? "crate"}`);

/** A crate's name with its article: "a Winter Crate", or a boss's crate as it's named ("Babur's Boss Crate"). */
const aCrate = (id: string): string => (id.startsWith("boss-") ? crateName(id) : `a ${crateName(id)}`);

/**
 * A crate buy's "bought" line (Dec 13), from what the server stored: "You bought a Winter Crate. It's in your Crates." The bundle's says
 * each crate it gave, a Mythic Crate first: "You got 3 crate keys, a Mythic Crate and 2 Winter Crates. They're in your Crates."
 */
function boughtLine(offer: Offer, b: CratesBought): string {
  if (offer !== "bundle") return `You bought ${b.crates[0] ? aCrate(b.crates[0]) : buyName(offer)}. It's in your Crates.`;
  const counts = new Map<string, number>();
  for (const id of [...b.crates].sort((x, y) => Number(y === MYTHIC_CRATE.id) - Number(x === MYTHIC_CRATE.id))) counts.set(id, (counts.get(id) ?? 0) + 1);
  const parts = [`${b.keys} crate ${b.keys === 1 ? "key" : "keys"}`, ...[...counts].map(([id, n]) => (n === 1 ? aCrate(id) : `${n} ${crateName(id)}s`))];
  return `You got ${parts.length > 1 ? `${parts.slice(0, -1).join(", ")} and ${parts.at(-1)}` : parts[0]}. They're in your Crates.`;
}

/**
 * A price's buy for coins, in the shop's pop-up (the Crate Key since Dec 3, docs/decisions/2026-12-03-keys-for-coins.md; the crate cards
 * and the bundle since Dec 13, docs/decisions/2026-12-13-crates-for-coins.md): "Buy a Crate Key for 100 coins?" with Buy and Cancel;
 * short of coins, "You need 100 coins. You have 40." with Buy grayed. A crate's or the bundle's pop-up says under it what you get and its
 * odds (core's offerLine), the same at every step. Buy sends one request (buyCrateKey, buyShopCrate: the server buys once per tap, a retry
 * included); while it's out both buttons are grayed, a second tap does nothing, and a close asked for (Escape, a tap outside) waits for
 * the answer. Bought: the coin count at the top drops, and the pop-up says how many keys you have, or what crates went into your Crates
 * (unopened), with Go to Crates and Done. Refused: the server's line and nothing moved. An answer that never came: "We couldn't reach the
 * server. Tap Buy to try again.", the coins read again, and Buy asks about the same buy (account.ts keeps each offer's request id until
 * the server answers, in this pop-up or a later one), so the server answers the first buy and never charges a second (PR #1218's reviews,
 * M1 and D1). The pop-up keeps its size: its words sit in a box of fixed lines and its two buttons change in place.
 */
function BuyPop({ offer, onClose, onCrates }: { offer: Offer; onClose: () => void; onCrates: () => void }) {
  const { profile } = useAccount();
  const coins = profile?.shop?.coins ?? 0;
  const price = offer === "key" ? keyPrice() : offerPrice(offer);
  const [step, setStep] = useState<BuyStep>({ at: "ask" });
  const sending = useRef(false);
  const closeAfter = useRef(false);
  const busy = step.at === "busy";
  // (Short as the pop-up asks: once Buy is out, the coins the answer brings back don't change its words before they say it's bought.)
  const short = step.at === "refused" ? step.short : step.at === "ask" && coins < price;
  const buy = async () => {
    if (sending.current || short) return;
    sending.current = true;
    setStep({ at: "busy" });
    try {
      let text: string;
      if (offer === "key") {
        await buyCrateKey();
        const keys = account().profile?.locker?.keys ?? 0;
        text = `You bought a Crate Key. You have ${keys} crate ${keys === 1 ? "key" : "keys"}.`;
      } else text = boughtLine(offer, await buyShopCrate(offer));
      play("sell");
      setStep({ at: "done", text });
    } catch (e) {
      setStep({ at: "refused", text: e instanceof Error ? e.message : "Something went wrong.", short: (e as { status?: number }).status === 402 });
    } finally {
      sending.current = false;
      if (closeAfter.current) onClose();
    }
  };
  // (A close asked for while the buy is out is kept, never dropped: it closes as the answer lands.)
  const close = () => (sending.current ? (closeAfter.current = true) : onClose());
  const text = step.at === "done" || step.at === "refused" ? step.text : short ? shortOfCoins(price, coins) : `Buy ${buyName(offer)} for ${price.toLocaleString("en-US")} coins?`;
  return (
    <ShopPop text={text} onClose={close} class={`shop-pop-key${offer === "key" ? "" : " shop-pop-crate"}`}>
      {offer !== "key" && <span class="shop-pop-note">{offerLine(offer as CrateOffer, !!profile?.admin)}</span>}
      <span class="shop-pop-buttons">
        {step.at === "done" ? (
          <>
            <button type="button" class="btn btn-small btn-primary" onClick={() => (play("menuSelect"), onCrates())}>
              Go to Crates
            </button>
            <button type="button" class="btn btn-small" autoFocus onClick={onClose}>
              Done
            </button>
          </>
        ) : (
          <>
            <button type="button" class="btn btn-small btn-primary" autoFocus={!short} disabled={busy || short} onClick={() => void buy()}>
              Buy
            </button>
            <button type="button" class="btn btn-small" autoFocus={short} disabled={busy} onClick={onClose}>
              Cancel
            </button>
          </>
        )}
      </span>
    </ShopPop>
  );
}
