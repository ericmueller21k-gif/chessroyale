import { CHEST_SLOTS, frameClass, itemChance, itemDef, type ChestSlot, type LockerCopy } from "@chessroyale/core";
import type { ComponentChildren } from "preact";
import { useEffect, useRef, useState } from "preact/hooks";
import { openWelcomeChest } from "../account.ts";
import { ItemArt } from "../components/Items.tsx";
import { PageLayer } from "../components/PageLayer.tsx";
import { OpenLayer } from "../crate-open/CrateOpenStage.tsx";
import { ColorsAndPurity, NotTradeable, ROOM_TINT, ReloadGo, Reveal, RoomStage, byTierThenName, openTap, pct, usePeek, type PeekItem } from "../screens/Crates.tsx";
import { t } from "../i18n/index.ts";
import { slotWord, wordsOf } from "../i18n/shop-parts.tsx";
import { useAccount } from "../screens/Profile.tsx";
import { warmCrateSounds } from "../sound.ts";
import { testParams } from "../test-switches.ts";
import { showChest } from "../tutorial/ChestButton.tsx";
import { openTutorial } from "../tutorial/open.ts";
import { WelcomeChestArt } from "./ChestArt.tsx";
import { keepGot } from "./got.ts";
import { chestOpened, chestRefused, chestReloads, chestWaits, setChestUnseen } from "./unseen.ts";

/**
 * The Welcome Chest's page and opening (Eric, Dec 23; docs/decisions/2026-12-23-welcome-chest.md), built of the crates' own parts: the crate
 * room, a row for each slot with every item's chance, then the Forge Crate's straight reveal, a card for each item. The locker walk
 * (tutorial/chest) starts after the last card.
 */
export function ChestPageLayer({ onClose }: { onClose: () => void }) {
  // (Back by its Reload button: straight to its cards.)
  const [opening, setOpening] = useState(chestReloads);
  const walk = () => {
    openTutorial("chest");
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
              keepGot(items);
              // (The back gesture on a card goes on to the walk too: every item is in the locker already.)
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
  const ready = scene || chestWaits() || testParams().get("chest") === "earned";
  useEffect(() => {
    warmCrateSounds();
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
        <h3 class="crate-inside-head">
          {t("crates.inside")} <span>{t("crates.insideTapRow")}</span>
        </h3>
        {CHEST_SLOTS.map((s) => (
          <SlotRow key={s.slot} slot={s} onPeek={openPeek} />
        ))}
      </section>
      <ColorsAndPurity crate={CHEST_SLOTS[0]!} admin={false} />
    </div>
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
                <span class="crate-tile-pct">{pct(itemChance(s, def))}</span>
              </button>
            );
          })}
        </div>
      )}
    </>
  );
}

/** The opening: the server's items, a reveal card each. `scene`: a scene's own items, with no server. */
export function ChestOpening({ onGot, onRefused, onDone, scene }: { onGot?: (items: LockerCopy[]) => void; onRefused?: () => void; onDone: () => void; scene?: LockerCopy[] }) {
  const [items, setItems] = useState<LockerCopy[] | null>(scene ?? null);
  const [at, setAt] = useState(0);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    if (scene) return;
    let live = true;
    setChestUnseen(true);
    openWelcomeChest(testParams().get("chest") === "earned" ? { earned: true } : {})
      .then((got) => {
        if (!live) return;
        // (An item newer than this page, an update while it's open: the chest waits for the page loaded again. Dec 24.)
        if (got.some((i) => !itemDef(i.def))) return setChestUnseen("reload"), setError(t("crates.reload"));
        setChestUnseen(false);
        // (Opened before, on another device, and every item since deleted: nothing to show.)
        if (!got.length) return onRefused?.();
        onGot?.(got);
        setItems(got);
      })
      .catch((e: unknown) => {
        if (chestRefused(e)) setChestUnseen(false);
        if (live) setError(wordsOf(e, "crates.cantOpenIt"));
      });
    return () => void (live = false);
  }, []);
  const it = items?.[at];
  const last = !!items && at === items.length - 1;
  return (
    <OpenLayer label={t("tutorials.chest")}>
      <div class="cox-head">
        <h2 class="ff-title">{t("tutorials.chest")}</h2>
        <p class={`cox-status${error ? " error" : ""}`} aria-live="polite">
          {error ?? (items ? t("crates.nth", { at: at + 1, n: items.length }) : t("crates.opening"))}
        </p>
      </div>
      <div class="cox-room" data-testid="chest-open">
        <div class="cox-stages">
          {it && <Reveal key={it.id} item={it} noTrade only={t(last ? "crates.toLocker" : "crates.next")} onAgain={onDone} onClose={() => (last ? onDone() : setAt(at + 1))} />}
          {error && (
            <div class="reveal-actions">
              {error === t("crates.reload") ? (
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
    </OpenLayer>
  );
}
