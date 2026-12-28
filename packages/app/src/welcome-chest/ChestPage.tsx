import { CHEST_SLOTS, TUTORIAL, chestChampions, chestChance, chestSure, championPool, frameClass, isChroma, itemDef, type ChampionCopy, type ChestSlot, type LockerCopy } from "@chessroyale/core";
import type { ComponentChildren } from "preact";
import { useEffect, useRef, useState } from "preact/hooks";
import { championsOwned, openWelcomeChest } from "../account.ts";
import { ChampionGot, loadOpening } from "../champion-shop/ChampionGot.tsx";
import { OddsPop } from "../champion-tab/OddsPop.tsx";
import { isChampion } from "../characters/champion-voices.ts";
import { Fit } from "../components/Fit.tsx";
import { ItemArt } from "../components/Items.tsx";
import { PageLayer } from "../components/PageLayer.tsx";
import { OpenLayer } from "../crate-open/CrateOpenStage.tsx";
import { ColorsAndPurity, NotTradeable, ROOM_TINT, ReloadGo, Reveal, RoomStage, byTierThenName, openTap, pct, usePeek, type PeekItem } from "../screens/Crates.tsx";
import { t } from "../i18n/index.ts";
import { slotWord, wordsOf } from "../i18n/shop-parts.tsx";
import { useAccount } from "../screens/Profile.tsx";
import { warmCrateSounds } from "../sound.ts";
import { championRollAsked, testParams } from "../test-switches.ts";
import { showChest } from "../tutorial/ChestButton.tsx";
import { WelcomeChestArt } from "./ChestArt.tsx";
import { walkWith } from "./got.ts";
import { chestOpened, chestRefused, chestReloads, chestWaits, setChestUnseen } from "./unseen.ts";

/**
 * The Welcome Chest's page and opening (Eric, Dec 23; docs/decisions/2026-12-23-welcome-chest.md), built of the crates' own parts: the crate
 * room, a row for each slot with every item's chance and one for the champion, then the Forge Crate's straight reveal, a card for each
 * item, and the champion's own opening (Dec 26). Your locker opens after the last of them.
 */
/** The champions it can give (`?championRoll=`: the e2e's own, which only a test server rolls from). */
const roll = () => (chestChampions().length ? (championRollAsked() ?? chestChampions()) : []);
export function ChestPageLayer({ onClose, onLocker }: { onClose: () => void; onLocker: () => void }) {
  // (Back by its Reload button: straight to its cards.)
  const [opening, setOpening] = useState(chestReloads);
  // (The parts' free crates off: its last button starts the walk through the locker. On, that walk came after the first of them, and it goes to
  // your locker for real.)
  const got = useRef<LockerCopy[]>([]);
  const walk = () => {
    if (TUTORIAL.crates) onLocker();
    else walkWith(got.current);
    showChest(false);
  };
  const close = useRef(onClose);
  return (
    <PageLayer label={t("tutorials.chest")} testid="chest-layer" onClose={() => close.current()}>
      <ChestFrame>
        <ChestPage onBack={onClose} onOpen={() => (openTap(), setOpening(true))} />
        {opening && (
          <ChestOpening
            onGot={(items) => {
              got.current = items;
              // (The back gesture on a card goes on there too: every item is in the locker already.)
              close.current = walk;
            }}
            onRefused={() => setOpening(false)}
            onDone={walk}
          />
        )}
      </ChestFrame>
    </PageLayer>
  );
}

/** The shop page's frame with no side columns: nothing is beside the chest, so its page is in the window's middle and its opening fills the window. */
export function ChestFrame({ children }: { children: ComponentChildren }) {
  return (
    <div class="fd-root framed fd-on-shop" style={{ "--fd-menu": "0px", "--fd-rail": "0px" }}>
      <main class="fd-center" style={{ gridColumn: 2 }}>
        <div class="screen shop">{children}</div>
      </main>
    </div>
  );
}

export function ChestPage({ onBack, onOpen, scene = false }: { onBack: () => void; onOpen: () => void; /** A scene's: ready to open. */ scene?: boolean }) {
  useAccount();
  const [peek, openPeek] = usePeek();
  const [odds, setOdds] = useState(false);
  const ready = scene || chestWaits() || testParams().get("chest") === "earned";
  useEffect(() => {
    warmCrateSounds();
    if (roll().length) void loadOpening();
  }, []);
  return (
    <div class="crate-page crate-room" style={{ "--room": ROOM_TINT.hunchess }} data-testid="chest-page">
      {peek}
      <div class="welcome-crate-hero">
        <RoomStage art={<WelcomeChestArt />} onBack={onBack} back="crates.backGo" onArt={ready ? onOpen : undefined} />
        <h2 class="crate-title">{t("tutorials.chest")}</h2>
        <span class="small">{t("crates.chestBlurb")}</span>
        <NotTradeable />
      </div>
      <button type="button" class="ff-button crate-open-btn" disabled={!ready} onClick={onOpen}>
        {t("crates.openGo")}
        {!ready && <span class="crate-open-why">{chestOpened() ? t("tutorials.chestOpened") : t("crates.chestLocked")}</span>}
      </button>
      <section class="crate-inside" aria-label={t("crates.inside")}>
        <h3 class="crate-inside-head">{t("crates.inside")}</h3>
        {chestSure() && <p class="small">{t("crates.chestSure")}</p>}
        {CHEST_SLOTS.map((s) => (
          <SlotRow key={s.slot} slot={s} onPeek={openPeek} />
        ))}
        {roll().length > 0 && <ChampionRow onOdds={() => setOdds(true)} />}
      </section>
      <ColorsAndPurity crate={CHEST_SLOTS[0]!} admin={false} />
      {odds && <OddsPop roll={roll()} onClose={() => setOdds(false)} />}
    </div>
  );
}

/** The champion's row: it opens the odds window the capsule has. */
function ChampionRow({ onOdds }: { onOdds: () => void }) {
  const all = !championPool(championsOwned(), roll()).length;
  return (
    <button type="button" class="tier-row" style={{ "--tier": "#f2c14e" }} data-testid="chest-champion" onClick={onOdds}>
      <span class="tier-gem" aria-hidden="true" />
      <span class="tier-text">
        <strong>{t("champions.random")}</strong>
        <span class="tier-line">{t(all ? "champions.all" : "champions.inColor")}</span>
      </span>
      <span class="tier-line">
        <Fit k="champions.showOdds" hold />
      </span>
      <span class="tier-chev" aria-hidden="true">
        ›
      </span>
    </button>
  );
}

/** One slot: closed, its name and how many items it draws from; open, each item with its chance. */
function SlotRow({ slot: s, onPeek }: { slot: ChestSlot; onPeek: (it: PeekItem) => void }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" class={`tier-row${open ? " open" : ""}`} style={{ "--tier": "#f2c14e" }} data-slot={s.slot} aria-expanded={open} onClick={() => setOpen(!open)}>
        <span class="tier-gem" aria-hidden="true" />
        <span class="tier-text">
          <strong>{slotWord(s.slot)}</strong>
          <span class="tier-line">{t("crates.oneOf", { n: s.items.length })}</span>
        </span>
        <span />
        <span class="tier-chev" aria-hidden="true">
          ›
        </span>
      </button>
      {open && (
        <div class="tier-items">
          {[...s.items].sort(byTierThenName).map((def) => {
            const d = itemDef(def)!;
            const finish = { def, color: "red", color2: "emerald", blemish: 12, seed: 1 };
            return (
              <button type="button" key={def} class={`crate-tile${frameClass(d.tier)}`} aria-label={t("locker.preview", { item: d.name })} onClick={() => onPeek(finish)}>
                <span class="crate-tile-art">
                  <ItemArt def={def} finish={finish} />
                </span>
                <span class="crate-tile-name">{d.name}</span>
                <span class="crate-tile-pct">{pct(chestChance(s, def))}</span>
              </button>
            );
          })}
        </div>
      )}
    </>
  );
}

/** The opening: the server's items, a reveal card each, then the champion. `scene`: a scene's own items, with no server. */
export function ChestOpening({ onGot, onRefused, onDone, scene }: { onGot?: (items: LockerCopy[]) => void; onRefused?: () => void; onDone: () => void; scene?: LockerCopy[] }) {
  const [items, setItems] = useState<LockerCopy[] | null>(scene ?? null);
  const [champion, setChampion] = useState<ChampionCopy>();
  const [at, setAt] = useState(0);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    if (scene) return;
    let live = true;
    setChestUnseen(true);
    const test = championRollAsked();
    // (The champion's opening is here before the first card, so nothing waits for it later. If it won't load, a plain window says who he is.)
    Promise.all([openWelcomeChest({ ...(testParams().get("chest") === "earned" ? { earned: true } : {}), ...(test ? { roll: test } : {}) }), roll().length > 0 && loadOpening()])
      .then(([got]) => {
        if (!live) return;
        // (An item or a champion newer than this page, an update while it's open: the chest waits for the page loaded again. Dec 24.)
        const old = got.items.some((i) => !itemDef(i.def)) ? "crates.reload" : got.champion && !(isChampion(got.champion.champion) && isChroma(got.champion.chroma)) ? "champions.reload" : null;
        if (old) return setChestUnseen("reload"), setError(t(old));
        setChestUnseen(false);
        // (Opened before, on another device, and every item since deleted: nothing to show.)
        if (!got.items.length) return onRefused?.();
        onGot?.(got.items);
        setChampion(got.champion);
        setItems(got.items);
      })
      .catch((e: unknown) => {
        if (chestRefused(e)) setChestUnseen(false);
        if (live) setError(wordsOf(e, "crates.cantOpenIt"));
      });
    return () => void (live = false);
  }, []);
  const it = items?.[at];
  const all = (items?.length ?? 0) + (champion ? 1 : 0);
  const last = at === all - 1;
  return (
    <OpenLayer label={t("tutorials.chest")}>
      <div class="cox-head">
        <h2 class="ff-title">{t("tutorials.chest")}</h2>
        <p class={`cox-status${error ? " error" : ""}`} aria-live="polite">
          {error ?? (items ? t("crates.nth", { at: at + 1, n: all }) : t("crates.opening"))}
        </p>
      </div>
      <div class="cox-room" data-testid="chest-open">
        <div class="cox-stages">
          {it && <Reveal key={it.id} item={it} noTrade only={t(last ? "crates.toLocker" : "crates.next")} onAgain={onDone} onClose={() => (last ? onDone() : setAt(at + 1))} />}
          {error && (
            <div class="reveal-actions">
              {error === t("crates.reload") || error === t("champions.reload") ? (
                <ReloadGo cls="small" />
              ) : (
                <button type="button" class="ff-button small" onClick={onRefused}>
                  {t("crates.okGo")}
                </button>
              )}
            </div>
          )}
        </div>
      </div>
      {items && !it && champion && isChampion(champion.champion) && <ChampionGot champion={champion.champion} chroma={champion.chroma} roll={roll()} noTrade onDone={onDone} />}
    </OpenLayer>
  );
}
