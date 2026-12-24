/**
 * The walrus's Forge (Dec 17; Eric's design of Dec 16 and 17, notes/briefs/item-trackers.md "THE DESIGN NOW" and after; the approved
 * mockup, branch claude/forge-mockup; docs/areas/scoresheets.md). The town shop's second keeper's card (town/board-cards.tsx `aside`):
 *
 *   - **His window** (`ForgeWindow`): his line, the quiet italic line on which items can be forged, the forges you hold unused ("Gold
 *     Forge", ▶ Use), the four tiers' odds, and the Forge button at the bottom with its price. Greyed in place with the reason under it
 *     (no account, the forge not open to you yet, nothing you own can be forged, short of coins); otherwise that line shows your coins, so
 *     the card keeps its size. The server refuses where crates can't be bought (its line shows there), as the crate shop's does.
 *   - **The forge's flow** (`ForgeFlow`), in Eric's order: (1) a bought forge's sword (the rank-up's window and light, RankUp.tsx and
 *     end-screen.css `ru-*`): the dull sword, the light building on it, the burst, the sword in its tier's color and the tier named; (2) your
 *     items (each copy its own tile; the ones that can't be forged greyed in place with why), and on a full item the one to replace, or what
 *     it replaces, named in a confirm; (3) the anvil: the sword comes down on the item (a clang, sparks) and the etching is named. Closing
 *     before the forging (Later, Escape) leaves the forge in your inventory.
 */
import type { ComponentChildren, JSX } from "preact";
import { createPortal } from "preact/compat";
import { useEffect, useLayoutEffect, useRef, useState } from "preact/hooks";
import {
  ETCH_TIERS,
  PAYMENTS,
  FORGE_LINES,
  TRACKERS,
  etchingDef,
  etchingWhat,
  forgeName,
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
  type ForgeBlock,
  type ForgePlan,
  type ItemInstance,
} from "@chessroyale/core";
import { account, buyForge, forgeItem, limitedGuest, onAccountChange, priceNow, type EtchingView, type ForgeView } from "../account.ts";
import { BuyOddsRows } from "../components/BuyOdds.tsx";
import { forgeRows } from "../components/buy-odds.ts";
import { coinSalesAsked } from "../test-switches.ts";
import { Coin } from "../components/Coin.tsx";
import { ItemArt } from "../components/Items.tsx";
import { OpenLayer } from "../crate-open/CrateOpenStage.tsx";
import { holdOpening } from "../crate-open/cover.ts";
import { maskVars } from "../crate-open/masks.ts";
import { play, playCrateCues } from "../sound.ts";
import { EtchRow, TIER_COLOR, TierGem, tierName } from "./etchings.tsx";
import { SWORD_H, SWORD_W, swordSilhouette, type SwordLook } from "./forge-swords.ts";
import { SwordArt } from "./sword-art.tsx";
import "./forge.css";

const fmt = (n: number) => n.toLocaleString("en-US");
const reduced = () => typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;

/** The walrus's line at the top of his window (in character). */
const SAY = "Buy a forge and I'll etch a scoresheet onto one of your items. The fire decides how good it is.";

// ---------------- Your copies, as the forge sees them ----------------

/** One of your copies in the forge's picker: the copy, its etchings, and why it can't be forged (null: it can). */
export interface ForgeCopy {
  it: ItemInstance;
  on: EtchingView[];
  block: ForgeBlock | null;
}
/**
 * Your stored copies (never an admin's copies: they aren't real items), the ones that can be forged first, each group rarest first, then by
 * name. From your locker as it stands (its `scoresheets`: the etchings, and why each can't be forged).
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

/** Whether the Forge is open to you: TRACKERS.enabled, or an admin while it's off (the server says the same: its `scoresheets` come only then). */
const forgeOpen = () => !!account().profile?.locker?.scoresheets;

// ---------------- The sword ----------------

/** The sword (sword-art.tsx: its own small module, so home draws it without this one). */
export { SwordArt };
/** The sword's shape as a mask (the light lies on it alone, as the rank-up's on its emblem). Made once. */
let maskStyle: JSX.CSSProperties | null = null;
function swordMask(): JSX.CSSProperties {
  if (maskStyle) return maskStyle;
  const svg = `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 ${SWORD_W} ${SWORD_H}' shape-rendering='crispEdges'><path d='${swordSilhouette()}' fill='black'/></svg>`;
  const u = `url("data:image/svg+xml;utf8,${encodeURIComponent(svg)}")`;
  return (maskStyle = { maskImage: u, WebkitMaskImage: u, maskSize: "100% 100%", WebkitMaskSize: "100% 100%" } as JSX.CSSProperties);
}

// ---------------- His window ----------------

/** An example of each tier's etchings, under its odds (the mockup's). */
const EXAMPLE: Record<EtchTier, string> = { silver: "knights-by-bishop", gold: "rooks-by-knight", platinum: "queens-by-pawn", transcendent: "queens-guard" };
const example = (t: EtchTier) => etchingDef(EXAMPLE[t])?.name ?? tierEtchings(t)[0]?.name ?? "";
const pct = (x: number) => `${Number((x * 100).toFixed(2))}%`;

/** The odds, as every paid random reward shows them (the crates' panels): each tier's gem, name, chance, and how many etchings it holds. */
function Odds() {
  return (
    <ul class="fg-odds" aria-label="Odds">
      {ETCH_TIERS.map((t) => (
        <li key={t} style={{ "--etch": TIER_COLOR[t] }}>
          <TierGem tier={t} />
          <span class="fg-odds-name">
            <span class={t === "transcendent" ? "ss-prism-light" : ""}>{tierName(t)}</span>
            <small>
              {tierEtchings(t).length} etchings, like {example(t)}
            </small>
          </span>
          <b>{pct(tierChance(t))}</b>
        </li>
      ))}
    </ul>
  );
}

/** Why the Forge button is greyed (null: it isn't): no account, not open to you yet, nothing to forge, short of coins. */
function buyBlock(coins: number): string | null {
  if (!account().profile || limitedGuest()) return "Make a free account to forge.";
  if (!forgeOpen()) return FORGE_LINES.off;
  if (!forgeCopies().some((c) => !c.block)) return FORGE_LINES.noForgeable;
  const price = priceNow("forge");
  if (coins < price) return `You need ${fmt(price - coins)} more coins.`;
  return null;
}

/**
 * The walrus's window (his card in the room; its head, "Forge", is the room's): his line, which items can be forged, your unused forges,
 * the odds, and the Forge button at the very bottom with the line under it (your coins, why it's greyed, or the server's refusal).
 */
export function ForgeWindow({ scene }: { /** A scene's made-up window (scenes.ts `forge-window*`): its coins, forges and greyed reason. */ scene?: { coins: number; forges: ForgeView[]; why: string | null } }) {
  const [, changed] = useState(0);
  useEffect(() => onAccountChange(() => changed((n) => n + 1)), []);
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
      setMsg(e instanceof Error ? e.message : "That didn't go through. Try again.");
    } finally {
      setBusy(false);
    }
  };
  return (
    <div class="fg-card" data-testid="forge-card">
      <p class="fg-card-say">{SAY}</p>
      <p class="fg-card-which">{FORGE_LINES.block.tier}</p>
      {forges.length > 0 && (
        <ul class="fg-mine" aria-label="Your forges">
          {forges.map((f) => (
            <li key={f.id}>
              <span class="fg-mine-sword">
                <SwordArt look={f.tier} />
              </span>
              <span class={`fg-mine-name${f.tier === "transcendent" ? " ss-prism-light" : ""}`}>{forgeName(f.tier)}</span>
              <button type="button" class="town-btn fg-use" data-testid="forge-use" onClick={() => (play("menuSelect"), setFlow({ forge: f, fresh: false }))}>
                Use
              </button>
            </li>
          ))}
        </ul>
      )}
      <Odds />
      <BuyOddsRows rows={forgeRows(priceNow("forge"), PAYMENTS.live || coinSalesAsked())} />
      <button type="button" class="town-btn primary fg-buy" disabled={!!why || busy} aria-describedby="fg-buy-why" data-testid="forge-buy" onClick={() => void buy()}>
        Forge <Coin size={18} /> {fmt(priceNow("forge"))}
      </button>
      <p id="fg-buy-why" class={`fg-card-note${why || msg ? " fg-why" : ""}`} role="status">
        {msg || why || `Your coins: ${fmt(coins)}`}
      </p>
      {flow && <ForgeFlow forge={flow.forge} fresh={flow.fresh} onClose={() => setFlow(null)} />}
    </div>
  );
}

// ---------------- (1) The sword ----------------

/**
 * The sword's moment (the rank-up's window and light, in the forge's tier color): the dull sword in the middle, the light shining onto it
 * and building until it's all light, the burst, and the sword in its tier's color with its name ("GOLD FORGE"). A tap before the end jumps
 * there; then "Pick an item". `still`: a scene's fixed time (every animation held there).
 */
export function SwordMoment({ tier, onNext, still }: { tier: EtchTier; onNext: () => void; still?: number }) {
  const root = useRef<HTMLDivElement>(null);
  const next = useRef<HTMLButtonElement>(null);
  const [shown, setShown] = useState(false);
  // (The page under it draws no frames while it's up, as under a crate opening or the rank-up: cover.ts.)
  useEffect(() => holdOpening(), []);
  useLayoutEffect(() => {
    root.current?.focus({ preventScroll: true });
    if (still === undefined) return;
    for (const a of root.current?.getAnimations({ subtree: true }) ?? []) {
      a.pause();
      a.currentTime = still;
    }
    if (still >= 3900) setShown(true);
  }, []);
  useEffect(() => {
    if (shown) next.current?.focus({ preventScroll: true });
  }, [shown]);
  const end = () =>
    root.current
      ?.getAnimations({ subtree: true })
      .filter((a) => a.effect?.getTiming().iterations !== Infinity)
      .forEach((a) => a.finish());
  const tap = () => (shown ? onNext() : end());
  const name = forgeName(tier);
  const mask = swordMask();
  return createPortal(
    <div
      ref={root}
      class={`ru-layer fg-sword-layer`}
      role="dialog"
      aria-modal="true"
      aria-label={`Your forge: ${name}`}
      tabIndex={-1}
      data-testid="forge-sword"
      data-shown={shown ? "" : undefined}
      style={{ ...maskVars(), "--ru-c": TIER_COLOR[tier] }}
      onClick={tap}
      onKeyDown={(e) => {
        if (e.key === "Escape" || e.key === "Enter") tap();
      }}
      onAnimationStart={(e) => {
        if (e.animationName === "ru-flash" && still === undefined) play("acLevel");
      }}
      onAnimationEnd={(e) => {
        if (e.animationName === "ru-name-in") setShown(true);
      }}
    >
      <div class="ff-window ru-window">
        <h2 class="ff-title ru-title">FORGE</h2>
        <div class="ru-stage" aria-hidden="true">
          <div class="ru-light ru-rays">
            {Array.from({ length: 16 }, (_, i) => (
              <i key={i} style={{ "--a": `${(i / 16) * 360 + ((i * 37) % 11) - 5}deg`, "--len": String(0.55 + 0.45 * (((i * 53) % 10) / 10)) }} />
            ))}
          </div>
          <div class="ru-light ru-glow" />
          <div class="ru-light ru-in">
            {Array.from({ length: 14 }, (_, i) => (
              <i key={i} style={{ "--a": `${(i / 14) * 360 + ((i * 29) % 13)}deg`, animationDelay: `${400 + ((i * 233) % 700)}ms` }} />
            ))}
          </div>
          <div class="ru-emblems">
            <span class="ru-emblem ru-old fg-sword-box">
              <SwordArt look="dull" />
              <span class="ru-lit" style={mask} />
            </span>
            <span class="ru-emblem ru-new fg-sword-box">
              <SwordArt look={tier} />
              <span class="ru-lit" style={mask} />
            </span>
          </div>
          <div class="ru-light ru-flash" />
        </div>
        <p class="ru-names">
          <span class="ru-name ru-name-old fg-sword-name" aria-hidden="true">
            FORGE
          </span>
          <span class={`ru-name ru-name-new fg-sword-name${tier === "transcendent" ? " fg-prism-name" : ""}`} data-testid="forge-sword-name">
            {name.toUpperCase()}
          </span>
        </p>
        {/* (Its place is always there, so nothing moves as it comes.) */}
        <p class="fg-sword-note">{shown ? `If you close this, it waits in your inventory as a ${name}.` : " "}</p>
        <button type="button" ref={next} class="ff-button small ru-done" aria-disabled={shown ? undefined : "true"} data-testid="forge-sword-next">
          ▶ Pick an item
        </button>
      </div>
    </div>,
    document.body,
  );
}

// ---------------- (2) Pick the item; what it replaces ----------------

/** A greyed tile's short reason (the window says which items can be forged; a Welcome item and the Cup's prize say why they can't). */
const TILE_BLOCK: Record<ForgeBlock, string> = { tier: "Can't be forged", admin: "Can't be forged", resident: "Can't be forged", welcome: FORGE_LINES.block.welcome, cup: FORGE_LINES.block.cup, board: "Can't be forged" };

function PickGrid({ copies, chosen, onPick }: { copies: readonly ForgeCopy[]; chosen: string | null; onPick: (c: ForgeCopy) => void }) {
  return (
    <div class="fg-pick-grid">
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
            <span class="fg-copy-line">{c.block ? TILE_BLOCK[c.block] : `${slotsUsed(c.on)}/${TRACKERS.slots} etched`}</span>
          </button>
        );
      })}
    </div>
  );
}

/**
 * The step before forging onto a full item (core planForge): two forged singles, pick the one to replace (the crate's own can't be);
 * otherwise (a Transcendent over forged ones, a single over a forged Transcendent) what it replaces is marked, to confirm.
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
            {e.slot === 0 && <span class="fg-replace-why">This one came with the item from its crate, so it stays.</span>}
          </button>
        );
      })}
    </div>
  );
}

// ---------------- (3) The anvil ----------------

/** The forging (FORGE_MS): the item on the anvil, the sword raised over it and down onto it (a clang, sparks, a flash in its color). */
function Forging({ it, tier }: { it: ItemInstance; tier: EtchTier }) {
  return (
    <div class={`fg-forge fg-forge-${tier}`} style={{ "--etch": TIER_COLOR[tier] }} aria-label="Forging" data-testid="forge-anvil">
      <div class="fg-glow" />
      <div class="fg-rays">
        {Array.from({ length: 12 }, (_, i) => (
          <i key={i} style={{ "--a": `${i * 30}deg` }} />
        ))}
      </div>
      <div class="fg-anvil-wrap">
        <span class="fg-item">
          <ItemArt def={it.def} finish={{ ...it, color2: it.color2 ?? undefined }} />
        </span>
        <AnvilArt />
        <span class="fg-down">
          <SwordArt look={tier} />
        </span>
        <span class="fg-sparks">
          {Array.from({ length: 22 }, (_, i) => (
            <i key={i} style={{ "--a": `${-178 + i * 8.3}deg`, "--r": `${70 + ((i * 37) % 70)}px` }} />
          ))}
        </span>
        <span class="fg-flash" />
      </div>
    </div>
  );
}
function AnvilArt() {
  return (
    <svg class="fg-anvil" viewBox="0 0 120 64" aria-hidden="true">
      <path d="M6 8 H92 Q112 9 118 16 Q100 20 88 22 L80 30 H40 L30 22 Q14 20 6 14 Z" fill="#5f6873" stroke="#14161b" stroke-width="3" stroke-linejoin="round" />
      <path d="M9 9 H90" stroke="#a6b0bb" stroke-width="3" stroke-linecap="round" />
      <path d="M42 30 H78 L84 54 H36 Z" fill="#3f464f" stroke="#14161b" stroke-width="3" stroke-linejoin="round" />
      <path d="M26 54 H94 V62 H26 Z" fill="#2b3036" stroke="#14161b" stroke-width="3" stroke-linejoin="round" />
    </svg>
  );
}

/**
 * The reveal (Eric, Dec 17): no card, everything in one centered column. The tier's name big, its light sweeping across it ("GOLD
 * ETCHING"), the etching as its row will look, the item, its name and what it is, and Done.
 */
function Reveal({ it, e, onDone }: { it: ItemInstance; e: EtchingView; onDone: () => void }) {
  const def = etchingDef(e.etching);
  const grand = def?.stat.kind === "grand";
  return (
    <div class={`fg-reveal fg-reveal-${e.tier}`} style={{ "--tier": TIER_COLOR[e.tier], "--etch": TIER_COLOR[e.tier] }} data-testid="forge-reveal">
      <h2 class="fg-reveal-tier">{tierName(e.tier).toUpperCase()} ETCHING</h2>
      <div class="fg-reveal-etch" data-testid="forge-reveal-name">
        <EtchRow e={e} />
      </div>
      {/* What it counts, in one line under its row (Eric, Dec 17). */}
      {def && (
        <span class="fg-reveal-what" data-testid="forge-reveal-what">
          {etchingWhat(def.stat)}
        </span>
      )}
      <span class="reveal-art fg-reveal-art">
        <ItemArt def={it.def} finish={{ ...it, color2: it.color2 ?? undefined }} />
      </span>
      <strong class="fg-reveal-item">{itemName(it)}</strong>
      <span class="fg-reveal-desc">{itemDef(it.def)?.description}</span>
      <span class="fg-reveal-note">{grand ? "It takes all three slots, and its counts start at 0 in your next online game." : "Its count starts at 0 in your next online game."}</span>
      <button type="button" class="ff-button fg-reveal-done" autoFocus onClick={onDone}>
        ▶ Done
      </button>
    </div>
  );
}

/** The forging's length, and the sword's strike in it (the clang); the tier's sting as its light comes. */
export const FORGE_MS = 2300;
const STRIKE_AT = 650;
const STING_AT = 1050;
const STING: Record<EtchTier, string> = { silver: "sting-rare", gold: "sting-legendary", platinum: "sting-mythic", transcendent: "transcendent" };

export type FlowStep = "sword" | "pick" | "replace" | "forging" | "reveal";

/** What a scene shows (scenes.ts `forge-*`): a fixed step, item and time, its etching made up; no server. */
export interface FlowStill {
  step: FlowStep;
  copies: ForgeCopy[];
  item?: string;
  at?: number;
  made?: EtchingView;
}

/**
 * The forge's flow for one forge you hold: its sword's moment when it's just bought (`fresh`), then the crate opening's layer: your items,
 * what it replaces on a full item, the forging and the etching named. The server picks the etching (forgeItem) as you confirm; the anvil
 * plays once its answer is in. Later (or Escape) before then closes, the forge kept.
 */
export function ForgeFlow({ forge, fresh, onClose, still }: { forge: ForgeView; fresh: boolean; onClose: () => void; still?: FlowStill }) {
  const tier = forge.tier;
  const [step, setStep] = useState<FlowStep>(still?.step ?? (fresh && !reduced() ? "sword" : "pick"));
  const [copies] = useState(() => still?.copies ?? forgeCopies());
  const [chosen, setChosen] = useState<string | null>(still?.item ?? null);
  const [pick, setPick] = useState<string | null>(null);
  const [made, setMade] = useState<EtchingView | null>(still?.made ?? null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const c = copies.find((x) => x.it.id === chosen) ?? null;
  const plan: ForgePlan | null = c ? planForge(c.on, tier) : null;
  const replace = !plan || plan.kind === "free" ? [] : plan.kind === "replace" ? plan.replaces : pick ? [pick] : [];
  // (The anvil: its clang and the tier's sting, then the reveal. Never for a scene.)
  useEffect(() => {
    // (A scene's anvil plays on its loop, `fg-live`: never on to the reveal.)
    if (step !== "forging" || still) return;
    const strike = setTimeout(() => play("strangerClang"), STRIKE_AT);
    const stop = playCrateCues([{ at: STING_AT, sound: STING[tier] }], 0);
    const done = setTimeout(() => setStep("reveal"), reduced() ? 0 : FORGE_MS);
    return () => (clearTimeout(strike), clearTimeout(done), stop());
  }, [step]);
  // (Escape: Later, or Back from the replace step; never during the forging, whose forge is already used.)
  useLayoutEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || step === "sword") return;
      e.stopImmediatePropagation();
      if (step === "replace") setStep("pick");
      else if (step !== "forging") onClose();
    };
    window.addEventListener("keydown", key, true);
    return () => window.removeEventListener("keydown", key, true);
  }, [step]);
  if (step === "sword") return <SwordMoment tier={tier} onNext={() => setStep("pick")} still={still?.at} />;

  const forgeNow = async () => {
    if (!c || busy || (plan?.kind === "pick" && !pick)) return;
    setBusy(true);
    setMsg("");
    try {
      setMade(await forgeItem(forge.id, c.it.id, replace));
      setStep("forging");
    } catch (e) {
      setMsg(e instanceof Error ? e.message : "That didn't go through. Try again.");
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
  const named = (ids: readonly string[]) => ids.map((id) => etchingDef(c?.on.find((e) => e.id === id)?.etching ?? "")?.name ?? "an etching").join(" and ");
  const say: Partial<Record<FlowStep, ComponentChildren>> = {
    pick: <strong>Your {forgeName(tier)} is ready. Which item should it go on?</strong>,
    replace:
      plan?.kind === "pick" ? (
        <>
          <strong>Your {c ? itemName(c.it) : "item"} is full. Pick one to replace.</strong>
          <span>The one you replace and its count are gone for good.</span>
        </>
      ) : (
        <>
          <strong>This replaces {named(replace)}.</strong>
          <span>{replace.length > 1 ? "They and their counts are gone for good." : "It and its count are gone for good."}</span>
        </>
      ),
  };
  const body: JSX.Element =
    step === "pick" ? (
      <PickGrid copies={copies} chosen={chosen} onPick={(x) => (setChosen(x.it.id), setMsg(""))} />
    ) : step === "replace" && c && plan ? (
      <Replace on={c.on} plan={plan} pick={pick} onPick={setPick} />
    ) : step === "forging" && c ? (
      <Forging it={c.it} tier={tier} />
    ) : c && made ? (
      <Reveal it={c.it} e={made} onDone={onClose} />
    ) : (
      <span />
    );
  const actions =
    step === "pick" ? (
      <>
        <button type="button" class="ff-button small" disabled={!c || !!c.block || busy} data-testid="forge-go" onClick={toForge}>
          ▶ Forge
        </button>
        <button type="button" class="ff-button small" onClick={onClose}>
          ▶ Later
        </button>
      </>
    ) : step === "replace" ? (
      <>
        <button type="button" class="ff-button small" disabled={busy || (plan?.kind === "pick" && !pick)} data-testid="forge-replace-go" onClick={() => void forgeNow()}>
          ▶ Replace and forge
        </button>
        <button type="button" class="ff-button small" onClick={() => (setStep("pick"), setMsg(""))}>
          ▶ Back
        </button>
      </>
    ) : null;
  const frozen = still?.at !== undefined && step === "forging" ? { "--fz": `-${still.at}ms` } : undefined;
  return (
    <OpenLayer label={forgeName(tier)}>
      <div class={`fg-layer fg-step-${step}${frozen ? " fg-frozen" : ""}`} style={frozen} data-testid="forge-layer" data-step={step}>
        <h2 class="ff-title fg-title">
          <span class="fg-title-sword">
            <SwordArt look={tier} />
          </span>
          {forgeName(tier)}
        </h2>
        {/* (Its place is always there, two lines tall, so the body under it keeps its place from step to step.) */}
        <p class="fg-say" role="status">
          {msg ? <span>{msg}</span> : (say[step] ?? " ")}
        </p>
        <div class="fg-body">{body}</div>
        <div class="fg-actions">{actions}</div>
      </div>
    </OpenLayer>
  );
}
