import { CHEST_SLOTS, TUTORIAL, chestChampions, chestChance, chestSure, championPool, frameClass, isChroma, itemDef, type ChampionCopy, type ChestSlot, type LockerCopy } from "@chessroyale/core";
import type { ComponentChildren } from "preact";
import { useEffect, useRef, useState } from "preact/hooks";
import { championsOwned, openWelcomeChest } from "../account.ts";
import { ChampionGot, drawAhead, loadOpening } from "../champion-shop/ChampionGot.tsx";
import { OddsPop } from "../champion-tab/OddsPop.tsx";
import { isChampion } from "../characters/champion-voices.ts";
import { Fit } from "../components/Fit.tsx";
import { ItemArt } from "../components/Items.tsx";
import { loadRide } from "../components/rides/load.ts";
import { PageLayer } from "../components/PageLayer.tsx";
import { BonusStage, OpenLayer } from "../crate-open/CrateOpenStage.tsx";
import { BonusFace, ColorsAndPurity, NotTradeable, ROOM_TINT, ReloadGo, Reveal, RoomStage, byTierThenName, openTap, pct, usePeek, type PeekItem } from "../screens/Crates.tsx";
import { t } from "../i18n/index.ts";
import { slotWord, wordsOf } from "../i18n/shop-parts.tsx";
import { useAccount } from "../screens/Profile.tsx";
import { warmCrateSounds } from "../sound.ts";
import { championRollAsked, testParams } from "../test-switches.ts";
import { masksDrawn } from "../crate-open/masks.ts";
import { showChest } from "../tutorial/ChestButton.tsx";
import { WelcomeChestArt } from "./ChestArt.tsx";
import { walkWith } from "./got.ts";
import { chestOpened, chestRefused, chestReloads, chestWaits, setChestUnseen } from "./unseen.ts";

/**
 * The Welcome Chest's page and opening (Eric, Dec 23; docs/decisions/2026-12-23-welcome-chest.md), built of the crates' own parts: the crate
 * room, a row for each slot with every item's chance and one for the champion, then the chest on the free crate's short beam once all it
 * holds can be drawn (Dec 30), the Forge Crate's straight reveal, a card for each item, and the champion's own opening (Dec 26). Your
 * locker opens after the last of them.
 */
/** The champions it can give (`?championRoll=`: the e2e's own, which only a test server rolls from). */
const roll = () => (chestChampions().length ? (championRollAsked() ?? chestChampions()) : []);
/** Drawn ahead, while the last of the five tutorials plays its last step or the chest's page is up: the champion's opening, the light and the sounds. */
export function warmChest(): void {
  warmCrateSounds();
  void masksDrawn();
  if (roll().length) void loadOpening();
}

/** `straight`: at its opening, from the last end card. Its page comes only if that one can't open. */
export function ChestPageLayer({ straight = false, onClose, onLocker }: { straight?: boolean; onClose: () => void; onLocker: () => void }) {
  // (Back by its Reload button: straight to its opening too.)
  const [began] = useState(() => straight || chestReloads());
  const [opening, setOpening] = useState(began);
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
        {!(began && opening) && <ChestPage onBack={onClose} onOpen={() => (openTap(), setOpening(true))} />}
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
  useEffect(warmChest, []);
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

/** What a chest held. */
export type ChestGot = { items: LockerCopy[]; champion?: ChampionCopy };
/** Its items' own drawings and the champion's opening, asked for before the chest shows, so nothing waits for them later. (If his won't load, a plain window says who he is.) */
const drawable = (got: ChestGot) => Promise.all([got.champion && loadOpening(), ...got.items.map((i) => loadRide(i.def))]);

/**
 * The opening: "Opening…" until the server has answered and all of it can be drawn, the chest on its beam (`BonusStage`: the same wait as the
 * tutorials' free crate, 10 s at most), a reveal card for each item, then the champion. `scene`: a scene's own, with no server; `still`: held on its first card.
 */
export function ChestOpening({ onGot, onRefused, onDone, scene, still = false }: { onGot?: (items: LockerCopy[]) => void; onRefused?: () => void; onDone: () => void; scene?: ChestGot; still?: boolean }) {
  const [got, setGot] = useState<(ChestGot & { wait: Promise<unknown> }) | null>(() => (scene ? { ...scene, wait: drawable(scene) } : null));
  /** Which card is up; -1: the chest itself. */
  const [at, setAt] = useState(still ? 0 : -1);
  const [up, setUp] = useState(false);
  const [error, setError] = useState<string | null>(null);
  /** His opening, drawn while the items are up, and whether the last item's button is waiting for it. */
  const his = useRef<Promise<unknown>>();
  const [calling, setCalling] = useState(false);
  useEffect(() => {
    warmCrateSounds();
    if (scene) return;
    let live = true;
    setChestUnseen(true);
    const test = championRollAsked();
    openWelcomeChest({ ...(testParams().get("chest") === "earned" ? { earned: true } : {}), ...(test ? { roll: test } : {}) })
      .then((got) => {
        if (!live) return;
        // (An item or a champion newer than this page, an update while it's open: the chest waits for the page loaded again. Dec 24.)
        const old = got.items.some((i) => !itemDef(i.def)) ? "crates.reload" : got.champion && !(isChampion(got.champion.champion) && isChroma(got.champion.chroma)) ? "champions.reload" : null;
        if (old) return setChestUnseen("reload"), setError(t(old));
        // (Opened before, on another device, and every item since deleted: nothing to show.)
        if (!got.items.length) return setChestUnseen(false), onRefused?.();
        setGot({ ...got, wait: drawable(got) });
      })
      .catch((e: unknown) => {
        if (chestRefused(e)) setChestUnseen(false);
        if (live) setError(wordsOf(e, "crates.cantOpenIt"));
      });
    return () => void (live = false);
  }, []);
  // (Left before its first card, the chest still waits for you: the same items then.)
  const first = () => {
    if (!scene) setChestUnseen(false);
    onGot?.(got!.items);
    setAt(0);
  };
  const it = got?.items[at];
  const champion = got?.champion;
  const all = (got?.items.length ?? 0) + (champion ? 1 : 0);
  const last = at === all - 1;
  const opened = at >= 0;
  useEffect(() => {
    if (opened && champion && isChampion(champion.champion) && isChroma(champion.chroma)) his.current = drawAhead(champion.champion, champion.chroma);
  }, [opened]);
  // (The last item stays up until he can be drawn, so nothing empty comes between them.)
  const next = () => {
    if (last) return onDone();
    if (at + 1 < got!.items.length) return setAt(at + 1);
    setCalling(true);
    void Promise.resolve(his.current).then(() => (setCalling(false), setAt(at + 1)));
  };
  return (
    <OpenLayer label={t("tutorials.chest")}>
      <div class="cox-head over">
        <h2 class="ff-title">{t("tutorials.chest")}</h2>
        <p class={`cox-status${error ? " error" : calling || (!opened && !up) ? " soon" : ""}`} aria-live="polite">
          {error ?? (opened && !calling ? t("crates.nth", { at: at + 1, n: all }) : up && !calling ? "" : t("crates.opening"))}
        </p>
      </div>
      <div class="cox-room" data-testid="chest-open">
        <div class="cox-stages">
          {got && at < 0 && (
            <BonusStage clear wait={got.wait} onUp={() => setUp(true)} onGone={first}>
              <BonusFace says={t("tutorials.chest")} under={<span class="reveal-desc">{t("crates.chestBlurb")}</span>}>
                <WelcomeChestArt />
              </BonusFace>
            </BonusStage>
          )}
          {it && <Reveal key={it.id} item={it} noTrade only={t(last ? "crates.toLocker" : "crates.next")} onAgain={onDone} onClose={next} />}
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
      {got && at >= got.items.length && champion && isChampion(champion.champion) && <ChampionGot champion={champion.champion} chroma={champion.chroma} roll={roll()} noTrade onDone={onDone} />}
    </OpenLayer>
  );
}
