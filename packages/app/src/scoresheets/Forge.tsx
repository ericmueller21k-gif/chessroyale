/**
 * The blacksmith walrus's etchings (Dec 17; reworked Dec 30 as the drawings Eric said yes to; docs/areas/scoresheets.md). A player reads one
 * word, "etching", for the thing he sells and the counter it puts on an item; "forge" is this code's and the server's name for one bought
 * and not used yet. The town shop's second keeper's card (town/board-cards.tsx `aside`):
 *
 *   - **His window** (`ForgeWindow`): the walrus and what he does, with an example; the terms (which items, that it counts online games,
 *     that the item can't be traded for a while); the etchings you hold unused ("Gold etching", Use); the odds; and the button at the
 *     bottom with its price. Greyed in place with the reason under it (no account, not open to you yet, nothing you own can be etched,
 *     short of coins); otherwise that line shows your coins, so the card keeps its size. The server refuses where crates can't be bought
 *     (its line shows there), as the crate shop's does.
 *   - **The flow** (`ForgeFlow`), on the crate opening's layer: (1) your items (each copy its own tile; the ones that can't be etched greyed
 *     in place with why; none at all: why, and the Forge Crate to open if yours is still shut); on a full item the etching to replace, or
 *     what it replaces, named in a confirm; (2) the walrus hammers the item on his anvil, three strikes; (3) on the last one the tier and
 *     the etching show together. One just bought keeps its tier to itself until then, except on the replace step, where it says what goes.
 *     Closing before the hammering (Later, Escape) leaves it with him: his window lists it.
 */
import type { ComponentChildren, JSX } from "preact";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "preact/hooks";
import { OnTop } from "../back-steps.ts";
import {
  ETCH_TIERS,
  PAYMENTS,
  TRACKERS,
  etchingDef,
  frameClass,
  isAdminCopy,
  itemDef,
  itemName,
  planForge,
  slotsUsed,
  tierChance,
  tierEtchings,
  tierInfo,
  type EtchTier,
  type WornSlot,
  type ForgeBlock,
  type ForgePlan,
  type ItemInstance,
} from "@chessroyale/core";
import { account, buyForge, equipLockerItem, forgeItem, limitedGuest, onAccountChange, priceNow, type EtchingView, type ForgeView } from "../account.ts";
import { useRedrawOn } from "../hooks.ts";
import { BuyOddsRows } from "../components/BuyOdds.tsx";
import { forgeRows } from "../components/buy-odds.ts";
import { coinSalesAsked } from "../test-switches.ts";
import { Coin } from "../components/Coin.tsx";
import { Fit } from "../components/Fit.tsx";
import { ForgeCrateArt, ItemArt } from "../components/Items.tsx";
import { SpriteAnim, prewarmSprite } from "../components/BossEffect.tsx";
import { animLength, cueAt, type Frame } from "../characters/sprite.ts";
import { ETCH_ITEM, SIDEKICK_WALRUS } from "../characters/walrus.ts";
import { OpenLayer } from "../crate-open/CrateOpenStage.tsx";
import { ForgeCrateOpening } from "../screens/Crates.tsx";
import { sayWhy } from "../said.ts";
import { play, playCrateCues, warmForgeSounds } from "../sound.ts";
import { enRows, num, t } from "../i18n/index.ts";
import { listed, percent } from "../i18n/shop-parts.tsx";
import { EtchRow, TIER_COLOR, TierGem, etchingCounts, etchingWord, tierName } from "./etchings.tsx";
import { SwordArt } from "./sword-art.tsx";
import "./forge.css";

const reduced = () => typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;

// ---------------- Your copies, as the forge sees them ----------------

/** One of your copies in the picker: the copy, its etchings, and why it can't be etched (null: it can). */
export interface ForgeCopy {
  it: ItemInstance;
  on: EtchingView[];
  block: ForgeBlock | null;
}
/**
 * Your stored copies (never an admin's copies: they aren't real items), the ones that can be etched first, each group rarest first, then by
 * name. From your locker as it stands (its `scoresheets`: the etchings, and why each can't be etched).
 */
export function forgeCopies(): ForgeCopy[] {
  const l = account().profile?.locker;
  const s = l?.scoresheets;
  if (!l || !s) return [];
  const rank = (def: string) => -(["common", "uncommon", "rare", "epic", "legendary", "mythic"].indexOf(itemDef(def)?.tier ?? "common"));
  return l.items
    .filter((it) => !isAdminCopy(it.id) && itemDef(it.def))
    .map((it) => ({ it, on: s.etchings[it.id] ?? [], block: s.blocks[it.id] ?? null }))
    .sort((a, b) => Number(!!a.block) - Number(!!b.block) || rank(a.it.def) - rank(b.it.def) || itemName(a.it).localeCompare(itemName(b.it)));
}

/** Whether the blacksmith is open to you: TRACKERS.enabled, or an admin while it's off (the server says the same: its `scoresheets` come only then). */
const forgeOpen = () => !!account().profile?.locker?.scoresheets;

/** The Forge Crate you hold and haven't opened (the Item Forger's). */
const crateWaits = () => account().profile?.locker?.scoresheets?.crate?.status === "ready";

// ---------------- His window ----------------

/** An example of each tier's etchings, under its odds. */
const EXAMPLE: Record<EtchTier, string> = { silver: "knights", gold: "by-rook", platinum: "by-queen", transcendent: "queens-guard" };
const example = (tier: EtchTier) => etchingWord(etchingDef(EXAMPLE[tier])?.id ?? tierEtchings(tier)[0]!.id);
const pct = (x: number) => percent(Number((x * 100).toFixed(2)));
/** One you hold, by its tier ("Gold etching"). */
const forgeWord = (tier: EtchTier) => t(`scoresheets.forge.${tier}`);
const oddsLike = (tier: EtchTier) => (tier === "transcendent" ? t("scoresheets.oddsGrand", { etching: example(tier) }) : t("scoresheets.oddsLike", { n: tierEtchings(tier).length, etching: example(tier) }));

/** The odds, as every paid random reward shows them (the crates' panels): each tier's gem, name, chance, and how many etchings it holds. */
function Odds() {
  return (
    <ul class="fg-odds" aria-label={t("scoresheets.odds")}>
      {ETCH_TIERS.map((tier) => (
        <li key={tier} style={{ "--etch": TIER_COLOR[tier] }}>
          <TierGem tier={tier} />
          <span class="fg-odds-name">
            <span class={tier === "transcendent" ? "ss-prism-light" : ""}>{tierName(tier)}</span>
            <small data-en-rows={enRows(() => oddsLike(tier))}>
              <span>{oddsLike(tier)}</span>
            </small>
          </span>
          <b>{pct(tierChance(tier))}</b>
        </li>
      ))}
    </ul>
  );
}

/** Why the button is greyed (null: it isn't): no account, not open to you yet, nothing to etch, short of coins. */
function buyBlock(coins: number): string | null {
  if (!account().profile || limitedGuest()) return t("scoresheets.needsAccount");
  if (!forgeOpen()) return t("scoresheets.off");
  if (!forgeCopies().some((c) => !c.block)) return t("scoresheets.noForgeable");
  const price = priceNow("forge");
  if (coins < price) return t("scoresheets.needCoins", { n: price - coins, coins: num(price - coins) });
  return null;
}

/** What his work looks like on an item: a made-up etching's row. */
const SAMPLE = { etching: "by-knight", tier: "gold", slot: 1, count: 128, moves: 0, checks: 0 } as const;

/**
 * The walrus's window (his card in the room; its head, "Blacksmith", is the room's): what he does, the terms, your unused etchings, the
 * odds, and the button at the very bottom with the line under it (your coins, why it's greyed, or the server's refusal).
 */
export function ForgeWindow({ scene, onClose }: { /** Closes his card (the shop room's): the back gesture does, as it closes the flow over it first. */ onClose?: () => void; /** A scene's made-up window (scenes.ts `forge-window*`): its coins, items to etch, forges and greyed reason. */ scene?: { coins: number; items: number; forges: ForgeView[]; why: string | null } }) {
  useRedrawOn(onAccountChange);
  const [flow, setFlow] = useState<{ forge: ForgeView; fresh: boolean } | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const coins = scene?.coins ?? account().profile?.shop?.coins ?? 0;
  const forges = scene?.forges ?? account().profile?.locker?.scoresheets?.forges ?? [];
  const why = scene ? scene.why : buyBlock(coins);
  const buy = async () => {
    if (busy || why) return;
    setBusy(true);
    setMsg("");
    play("menuSelect");
    try {
      setFlow({ forge: await buyForge(), fresh: true });
    } catch (e) {
      setMsg((e as { lost?: boolean }).lost ? t("scoresheets.lost") : e instanceof Error ? e.message : t("scoresheets.failed"));
    } finally {
      setBusy(false);
    }
  };
  return (
    <div class="fg-card" data-testid="forge-card">
      {onClose && <OnTop close={() => !busy && onClose()} />}
      <div class="fg-card-top">
        <SpriteAnim ch={SIDEKICK_WALRUS} anim="idle" since={0} class="fg-card-walrus" still={reduced()} />
        <p class="fg-card-say">{t("scoresheets.what")}</p>
      </div>
      <div class="fg-card-example" role="img" aria-label={`${t("scoresheets.example")}: ${etchingWord(SAMPLE.etching)}, ${num(SAMPLE.count)}`}>
        <EtchRow e={SAMPLE} />
      </div>
      <ul class="fg-card-terms">
        {/* (Not open to you yet, the server doesn't say which of yours can be: the kinds, in place of a count.) */}
        <li>{scene || forgeOpen() ? t("scoresheets.canEtch", { n: scene ? scene.items : forgeCopies().filter((c) => !c.block).length }) : t("scoresheets.which")}</li>
        <li>{t("scoresheets.online")}</li>
        <li>{t("scoresheets.noTrade", { n: TRACKERS.forgedTradeDays })}</li>
      </ul>
      {forges.length > 0 && (
        <ul class="fg-mine" aria-label={t("scoresheets.yourForges")}>
          {forges.map((f) => (
            <li key={f.id}>
              <span class="fg-mine-sword">
                <SwordArt look={f.tier} />
              </span>
              <span class={`fg-mine-name${f.tier === "transcendent" ? " ss-prism-light" : ""}`}>{forgeWord(f.tier)}</span>
              <button type="button" class="town-btn fg-use" data-testid="forge-use" onClick={() => (play("menuSelect"), setFlow({ forge: f, fresh: false }))}>
                <Fit k="scoresheets.use" />
              </button>
            </li>
          ))}
        </ul>
      )}
      <Odds />
      <BuyOddsRows rows={forgeRows(priceNow("forge"), PAYMENTS.live || coinSalesAsked())} />
      <button type="button" class="town-btn primary fg-buy" disabled={!!why || busy} aria-describedby="fg-buy-why" data-testid="forge-buy" onClick={() => void buy()}>
        {t("scoresheets.forgeButton")} <Coin size={18} /> {num(priceNow("forge"))}
      </button>
      <p id="fg-buy-why" class={`fg-card-note${why || msg ? " fg-why" : ""}`} role="status">
        {msg || why || <Fit k="scoresheets.yourCoins" vars={{ coins: num(coins) }} />}
      </p>
      {flow && <ForgeFlow forge={flow.forge} fresh={flow.fresh} onClose={() => setFlow(null)} />}
    </div>
  );
}

// ---------------- (1) Pick the item; what it replaces ----------------

/** A greyed tile's short reason (the window says which items can be etched; a Welcome item and the Cup's prize say why they can't). */
const tileBlock = (b: ForgeBlock): string => t(b === "welcome" ? "scoresheets.noWelcome" : b === "cup" ? "scoresheets.noCup" : "scoresheets.no");

/** Nothing of yours can be etched: why, and where your first item is (the Forge Crate, while it's shut). */
function NoItem({ crate }: { crate: boolean }) {
  return (
    <div class="fg-none" data-testid="forge-none">
      {crate && (
        <span class="fg-none-crate">
          <ForgeCrateArt />
        </span>
      )}
      <strong>{t("scoresheets.noItem")}</strong>
      <span>{t(crate ? "scoresheets.crateHasOne" : "scoresheets.which")}</span>
    </div>
  );
}

function PickGrid({ copies, chosen, onPick }: { copies: readonly ForgeCopy[]; chosen: string | null; onPick: (c: ForgeCopy) => void }) {
  return (
    <div class="fg-pick-grid" style={{ "--copies": copies.length }}>
      {copies.map((c) => {
        const d = itemDef(c.it.def)!;
        return (
          <button
            type="button"
            key={c.it.id}
            class={`fg-copy${frameClass(d.tier)}${chosen === c.it.id ? " on" : ""}`}
            disabled={!!c.block}
            style={{ "--tier": tierInfo(d.tier).color }}
            aria-pressed={chosen === c.it.id}
            data-testid="forge-copy"
            data-item={c.it.id}
            onClick={() => (play("menuSelect"), onPick(c))}
          >
            <span class="fg-copy-art">
              <ItemArt def={c.it.def} finish={{ ...c.it, color2: c.it.color2 ?? undefined }} kept later />
            </span>
            <span class="fg-copy-name">{itemName(c.it)}</span>
            <span class="fg-copy-line">{c.block ? tileBlock(c.block) : t("scoresheets.etched", { n: slotsUsed(c.on), of: TRACKERS.slots })}</span>
          </button>
        );
      })}
    </div>
  );
}

/**
 * The step before etching a full item (core planForge): two singles of his, pick the one to replace (the crate's own can't be);
 * otherwise (a Transcendent over his others, a single over his Transcendent) what it replaces is marked, to confirm.
 */
function Replace({ on, plan, pick, onPick }: { on: readonly EtchingView[]; plan: ForgePlan; pick: string | null; onPick: (id: string) => void }) {
  const gone = (e: EtchingView) => (plan.kind === "pick" ? pick === e.id : plan.kind === "replace" && plan.replaces.includes(e.id));
  return (
    <div class="fg-replace">
      {on.map((e) => {
        const can = plan.kind === "pick" && plan.options.includes(e.id);
        return (
          <button type="button" key={e.id} class={`fg-replace-row${gone(e) ? " on" : ""}`} disabled={!can} aria-pressed={gone(e)} data-testid="forge-replace-row" onClick={() => onPick(e.id)}>
            <EtchRow e={e} />
            {e.slot === 0 && <span class="fg-replace-why">{t("scoresheets.stays")}</span>}
          </button>
        );
      })}
    </div>
  );
}

// ---------------- (2) The walrus at work ----------------

/** His three strikes on your item (walrus.ts `etch`): when the last one lands, which sets the etching, and how long until it's shown. */
const WORK = SIDEKICK_WALRUS.anims.etch!;
export const LAST_STRIKE = cueAt(WORK, "last")!;
export const FORGE_MS = LAST_STRIKE + 380;
const SAYS = ["scoresheets.say1", "scoresheets.say2", "scoresheets.say3"] as const;

/**
 * The walrus hammering your item on his own anvil, saying one of his lines: the item lies in the hot bar's place, behind the hammer, and
 * gives under each strike. `at`: a scene's fixed time. `live`: a scene that plays it over and over.
 */
function Forging({ it, at, live }: { it: ItemInstance; at?: number; live?: boolean }) {
  const item = useRef<HTMLSpanElement>(null);
  const since = useMemo(() => Date.now() - (at ?? 0), []);
  const say = useMemo(() => SAYS[at !== undefined || live ? 1 : Math.floor(Math.random() * SAYS.length)]!, []);
  const struck = (f: Frame) => {
    if (!f.cue || at !== undefined) return;
    item.current?.animate([{ transform: "scale(1.12, 0.72)", filter: "brightness(1.8)" }, { transform: "scale(0.96, 1.05)", filter: "brightness(1.25)", offset: 0.5 }, { transform: "none", filter: "none" }], { duration: 260, easing: "ease-out" });
  };
  const box = { left: `${(ETCH_ITEM.x / SIDEKICK_WALRUS.w) * 100}%`, top: `${(ETCH_ITEM.y / SIDEKICK_WALRUS.h) * 100}%`, width: `${(ETCH_ITEM.size / SIDEKICK_WALRUS.w) * 100}%` };
  return (
    <div class="fg-work" role="img" aria-label={t("scoresheets.forging")} data-testid="forge-anvil">
      <div class="fg-work-stage">
        <div class="fg-work-talk">
          <p class="fg-work-say">{t(say)}</p>
        </div>
        <span class="fg-work-item" ref={item} style={box}>
          <ItemArt def={it.def} finish={{ ...it, color2: it.color2 ?? undefined }} />
        </span>
        <SpriteAnim
          ch={SIDEKICK_WALRUS}
          anim="etch"
          since={since}
          class="fg-work-walrus"
          sounds={live || at !== undefined ? {} : { clang: "smithStrike", last: "smithLast" }}
          onFrame={struck}
          still={at !== undefined}
          pick={live ? (now) => ({ anim: "etch", since: now - ((now - since) % animLength(WORK)) }) : undefined}
        />
      </div>
    </div>
  );
}

// ---------------- (3) The etching ----------------

/**
 * The reveal (Eric, Dec 17): no card, everything in one centered column. The tier's name big, its light sweeping across it ("GOLD
 * ETCHING"), the etching as its row will look and what it counts, the item and its name, then Wear it (it counts only while worn, Dec 30;
 * greyed once it's on) and Done.
 */
function Reveal({ it, e, onDone }: { it: ItemInstance; e: EtchingView; onDone: () => void }) {
  const def = etchingDef(e.etching);
  const grand = def?.stat.kind === "grand";
  const slot = itemDef(it.def)!.slot as WornSlot;
  useRedrawOn(onAccountChange);
  const worn = account().profile?.locker?.equipped[slot] === it.id;
  const done = useRef<HTMLButtonElement>(null);
  const title = t("scoresheets.tierEtching", { tier: tierName(e.tier).toUpperCase() });
  const wear = () => {
    play("menuSelect");
    // (Shown at once; not saved, the button goes back to Wear it and the reason shows.)
    void equipLockerItem(slot, it.id).catch(sayWhy);
    done.current?.focus({ preventScroll: true });
  };
  return (
    <div class={`fg-reveal fg-reveal-${e.tier}`} style={{ "--tier": TIER_COLOR[e.tier], "--etch": TIER_COLOR[e.tier] }} data-testid="forge-reveal">
      <h2 class="fg-reveal-tier" style={{ "--letters": Math.max(...title.split(/\s+/).map((w) => w.length)) }}>
        {title}
      </h2>
      <div class="fg-reveal-etch" data-testid="forge-reveal-name">
        <EtchRow e={e} />
      </div>
      {/* What it counts, in one line under its row (Eric, Dec 17). */}
      {def && (
        <span class="fg-reveal-what" data-testid="forge-reveal-what">
          {etchingCounts(def.id)}
        </span>
      )}
      <span class="reveal-art fg-reveal-art">
        <ItemArt def={it.def} finish={{ ...it, color2: it.color2 ?? undefined }} />
      </span>
      <strong class="fg-reveal-item">{itemName(it)}</strong>
      <span class="fg-reveal-note">{t(grand ? "scoresheets.newGrand" : "scoresheets.new")}</span>
      <div class="fg-reveal-actions">
        <button type="button" class="ff-button" disabled={worn} autoFocus={!worn} data-testid="forge-wear" onClick={wear}>
          ▶ <Fit k={worn ? "scoresheets.wearing" : "scoresheets.wear"} />
        </button>
        <button type="button" class="ff-button" ref={done} autoFocus={worn} onClick={onDone}>
          ▶ {t("common.done")}
        </button>
      </div>
    </div>
  );
}

/** Each tier's sting, as its light comes. */
const STING: Record<EtchTier, string> = { silver: "sting-rare", gold: "sting-legendary", platinum: "sting-mythic", transcendent: "transcendent" };

export type FlowStep = "pick" | "replace" | "forging" | "reveal";

/** What a scene shows (scenes.ts `forge-*`): a fixed step, item and time, its etching made up; no server. */
export interface FlowStill {
  step: FlowStep;
  copies: ForgeCopy[];
  item?: string;
  at?: number;
  made?: EtchingView;
  /** Whether a Forge Crate waits (the empty picker's). */
  crate?: boolean;
}

/**
 * The flow for one you hold, on the crate opening's layer: your items, what it replaces on a full one, the walrus at work and the etching
 * named. The server picks the etching (forgeItem) as you confirm; he starts once its answer is in. Later (or Escape) before then closes, and
 * he keeps it. `fresh`: just bought, its tier not said yet.
 */
export function ForgeFlow({ forge, fresh, onClose, still }: { forge: ForgeView; fresh: boolean; onClose: () => void; still?: FlowStill }) {
  const tier = forge.tier;
  const [step, setStep] = useState<FlowStep>(still?.step ?? "pick");
  const [copies, setCopies] = useState(() => still?.copies ?? forgeCopies());
  const [crate, setCrate] = useState(false);
  const [chosen, setChosen] = useState<string | null>(still?.item ?? null);
  const [pick, setPick] = useState<string | null>(null);
  const [made, setMade] = useState<EtchingView | null>(still?.made ?? null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const c = copies.find((x) => x.it.id === chosen) ?? null;
  const plan: ForgePlan | null = c ? planForge(c.on, tier) : null;
  const replace = !plan || plan.kind === "free" ? [] : plan.kind === "replace" ? plan.replaces : pick ? [pick] : [];
  const none = !copies.some((x) => !x.block);
  const waits = still ? !!still.crate : crateWaits();
  useEffect(() => void (still || warmForgeSounds(STING[tier])), []);
  // (His frames drawn ahead while you pick, a slice a frame, so his first strike doesn't stall.)
  useEffect(() => prewarmSprite(SIDEKICK_WALRUS, WORK.frames), []);
  // (The tier's sting on his last strike, then the reveal. Never for a scene.)
  useEffect(() => {
    if (step !== "forging" || still) return;
    // (Less motion: the etching at once, its sting with it.)
    if (reduced()) return playCrateCues([{ at: 0, sound: STING[tier] }], 0), setStep("reveal");
    const stop = playCrateCues([{ at: LAST_STRIKE, sound: STING[tier] }], 0);
    const done = setTimeout(() => setStep("reveal"), FORGE_MS);
    return () => (clearTimeout(done), stop());
  }, [step]);
  // (Escape and the back gesture: Later, or Back from the replace step; never while an etch is under way or he hammers: the item is, or may
  // be, etched already. The Forge Crate's opening over it takes its own.)
  const back = () => {
    if (busy || step === "forging") return;
    if (step === "replace") setStep("pick"), setMsg("");
    else onClose();
  };
  useLayoutEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || crate) return;
      e.stopImmediatePropagation();
      back();
    };
    window.addEventListener("keydown", key, true);
    return () => window.removeEventListener("keydown", key, true);
  }, [step, crate, busy]);

  const forgeNow = async () => {
    if (!c || busy || (plan?.kind === "pick" && !pick)) return;
    setBusy(true);
    setMsg("");
    try {
      const r = await forgeItem(forge.id, c.it.id, replace);
      // (The one the server etched: asked again after an answer that never came, with another item picked, it's on the first one.)
      setChosen(r.item);
      setMade(r.made);
      setStep("forging");
    } catch (e) {
      setMsg(e instanceof Error ? e.message : t("scoresheets.failed"));
    } finally {
      setBusy(false);
    }
  };
  const toForge = () => {
    if (!plan) return;
    if (plan.kind === "free") void forgeNow();
    else {
      setPick(null);
      setStep("replace");
    }
  };
  const named = (ids: readonly string[]) =>
    listed(
      ids.map((id) => {
        const def = etchingDef(c?.on.find((e) => e.id === id)?.etching ?? "");
        return def ? etchingWord(def.id) : t("scoresheets.anEtching");
      }),
    );
  const say: Partial<Record<FlowStep, ComponentChildren>> = {
    pick: none ? null : (
      <>
        <strong>{t("scoresheets.whichItem")}</strong>
        <small>{t("scoresheets.kept")}</small>
      </>
    ),
    replace:
      plan?.kind === "pick" ? (
        <>
          <strong>{c ? t("scoresheets.full", { item: itemName(c.it) }) : t("scoresheets.fullItem")}</strong>
          <span>{t("scoresheets.goneOne")}</span>
        </>
      ) : (
        <>
          <strong>{t("scoresheets.replaces", { etchings: named(replace) })}</strong>
          <span>{t(replace.length > 1 ? "scoresheets.goneThey" : "scoresheets.goneIt")}</span>
        </>
      ),
  };
  const body: JSX.Element =
    step === "pick" && none ? (
      <NoItem crate={waits} />
    ) : step === "pick" ? (
      <PickGrid copies={copies} chosen={chosen} onPick={(x) => (setChosen(x.it.id), setMsg(""))} />
    ) : step === "replace" && c && plan ? (
      <Replace on={c.on} plan={plan} pick={pick} onPick={setPick} />
    ) : step === "forging" && c ? (
      <Forging it={c.it} at={still?.at} live={!!still && still.at === undefined} />
    ) : c && made ? (
      <Reveal it={c.it} e={made} onDone={onClose} />
    ) : (
      <span />
    );
  const actions =
    step === "pick" ? (
      <>
        {none && waits ? (
          <button type="button" class="ff-button small" data-testid="forge-open-crate" onClick={() => setCrate(true)}>
            ▶ <Fit k="scoresheets.openIt" />
          </button>
        ) : (
          <button type="button" class="ff-button small" disabled={!c || !!c.block || busy} data-testid="forge-go" onClick={toForge}>
            ▶ <Fit k="scoresheets.etchIt" />
          </button>
        )}
        <button type="button" class="ff-button small" disabled={busy} onClick={onClose}>
          ▶ <Fit k="scoresheets.later" />
        </button>
      </>
    ) : step === "replace" ? (
      <>
        <button type="button" class="ff-button small" disabled={busy || (plan?.kind === "pick" && !pick)} data-testid="forge-replace-go" onClick={() => void forgeNow()}>
          ▶ <Fit k="scoresheets.replaceForge" />
        </button>
        <button type="button" class="ff-button small" disabled={busy} onClick={back}>
          ▶ {t("common.back")}
        </button>
      </>
    ) : null;
  // (Just bought: "New etching" and the dull sword until he's done; the replace step says its tier, since something goes for it.)
  const known = !fresh || step === "replace";
  const title = known ? forgeWord(tier) : t("scoresheets.newEtching");
  return (
    <>
      <OpenLayer label={title} back={back}>
        <div class={`fg-layer fg-step-${step}`} style={{ "--etch": TIER_COLOR[tier], "--last": `${LAST_STRIKE}ms` }} data-testid="forge-layer" data-step={step}>
          <h2 class="ff-title fg-title">
            <span class="fg-title-sword">
              <SwordArt look={known ? tier : "dull"} />
            </span>
            {title}
          </h2>
          {/* (Its place is always there, two lines tall, so the body under it keeps its place from step to step.) */}
          <p class="fg-say" role="status">
            {msg ? <span>{msg}</span> : (say[step] ?? " ")}
          </p>
          {/* (While an etch is under way its item can't be changed.) */}
          <div class="fg-body" inert={busy}>
            {body}
          </div>
          <div class="fg-actions">{actions}</div>
          {/* (His last strike's light, in the tier's color: the reveal comes up out of it.) */}
          {(step === "forging" || step === "reveal") && !still && <span class="fg-flash" aria-hidden="true" />}
        </div>
      </OpenLayer>
      {crate && (
        <ForgeCrateOpening
          onClose={() => {
            setCrate(false);
            setCopies(forgeCopies());
          }}
        />
      )}
    </>
  );
}
