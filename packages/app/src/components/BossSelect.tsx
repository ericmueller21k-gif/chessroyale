import { t } from "../i18n/index.ts";
import { Fit } from "./Fit.tsx";
import { useEffect, useLayoutEffect, useRef, useState } from "preact/hooks";
import { BackStep } from "../back-steps.ts";
import { newVisit } from "../characters/said.ts";
import { BOSS_DIFFICULTY, SOLO_PARTY, botLook, guestMayMeet, hiddenBosses, menuBosses, unlockBosses, type BossDef, type BossDifficultyId, type ItemLook } from "@chessroyale/core";
import { limitedGuest } from "../account.ts";
import { adminTools } from "../admin-tools.ts";
import { DressedPawn } from "./FrontDoor.tsx";
import { rowSizes, SAY_AT, SAY_AT_DEFAULT, SELECT_SOUND, SELECT_TINT, selectLine, STAGE_MIN_SW, STAGE_RISE, STAGE_SHORT_H, STAGE_TILE_MIN, STAGE_TILE_SHORT, TILE_GAP, TILE_RATIO, TILES_PER_ROW } from "../characters/boss-select.ts";
import { isPaused, useServerStatus } from "../status.ts";
import { playOnTap, warmSounds } from "../sound.ts";
import { NORMAL, Voice, VoiceBubble } from "../speech.tsx";
import { BossArt, BossPortrait } from "./BossPortrait.tsx";
import { game } from "../lazy-game.ts";
import { portraitName } from "../characters/portraits.ts";
import { useMedia } from "./QuickChat.tsx";
import { markLabel, ribbonAt, unlockLine, unlockTest, useUnlocks } from "../unlocks.ts";
import { BossRibbon } from "./BossRibbon.tsx";
import { PARTY_COLORS } from "../board/logic.ts";
import type { SoloSeat } from "../solo-party.ts";

/**
 * The Boss raid screen's character select (Eric, Oct 16: "old school Street Fighter 2 style… slanted squares… the current
 * boss that's selected… shows their full sprite… standing there doing its idle animation"): a grid of slanted tiles, one
 * per boss you can meet (a resting one is left out, as the boss menu leaves it out), the Hidden Boss's dark and locked,
 * and "?" for a random boss; under them a stage, the 1 v 1 versus stage's platform (`dv-st-`), the picked boss on it in
 * its idle animation, and its name, with its difficulty named under it unless it's Normal. No number or skulls on the
 * stage (Eric, Oct 25; Boss alone's menu keeps its number).
 * A boss you've beaten at the picked difficulty has a small green ribbon across his platform (Eric, Dec 4; BossRibbon.tsx).
 *
 * The tiles are a fighting game's select grid (Eric, Oct 21 to 23; the last look from Street Fighter 6's): tall slanted tiles,
 * all the same size, a small gap between them, six to a row on a phone and a computer alike (a short row centered), each
 * with the boss's whole figure framed from the neck up and cut off by the tile's corners, on a color from its own palette.
 * No names on the tiles. docs/decisions/2026-10-23-boss-select-sf.md.
 *
 * A tap drops the boss onto the stage (the 1 v 1 opponent's drop, `dv-st-drop`), plays its sound once (SELECT_SOUND,
 * through the mute switch) and says one of its lines in its speech bubble (SELECT_LINES, its own voice here). The Hidden
 * Boss stands there as a silhouette, unnamed. One sprite animates at a time (the stage's; the tiles are still
 * portraits), on the shared animation loop, so it rests while the app is hidden; under reduced motion it's a still and
 * nothing drops. docs/decisions/2026-10-16-boss-character-select.md.
 */

/** The picked boss on the stage, in his idle (BossStage.tsx, in the match's chunk); nothing until it's here (the spot keeps its size). */
const StageFigure = game.screen("BossStageFigure", null);
const hasPortrait = (name: string) => !!portraitName({ name });

/** The select's own voice (the battle's is `bossVoice`): one line at a time, each tap's replacing the last. */
const selectVoice = new Voice();
/** The last line said by each boss here (no line twice running; the Hidden Boss's two in turn). */
const lastLine = new Map<string, string>();

/**
 * What the select shows: the bosses you can meet (resting ones left out), then the hidden ones (dark, locked). An admin also
 * meets the bosses in the game for admins first (BOSS_ADMIN_FIRST: Timber, until Eric says go), each a tile like any other;
 * nobody else sees them.
 */
export function selectBosses(admin = adminTools()): { bosses: BossDef[]; hidden: BossDef[]; unlock: BossDef[] } {
  const on = (b: BossDef) => !isPaused(`boss:${b.id}`);
  // (And the bosses unlocked by a win, the Stranger (Eric, Nov 27): a card each after the others, darkened and locked until won.)
  return { bosses: menuBosses({ admin, raid: true }).filter(on), hidden: hiddenBosses().filter(on), unlock: unlockBosses(undefined, unlockTest(), admin).filter(on) };
}

/** The "?" tile's value, and the stage's when a random boss is picked. */
export const RANDOM = "";

/**
 * A seat's circle with nobody in it (Eric, Oct 29's invite circle; Dec 17: solo's party is bots only): a crisp dashed ring, a very light
 * fill and a bot's head with a plus. A tap brings a bot.
 */
const BotCircle = () => (
  <span class="bs-inv" aria-hidden="true">
    <svg class="bs-inv-ring" viewBox="0 0 40 40" aria-hidden="true" focusable="false">
      <circle cx="20" cy="20" r="19.2" />
    </svg>
    <svg class="bs-inv-icon" viewBox="0 0 28 22" fill="currentColor" aria-hidden="true" focusable="false">
      <path d="M8 2.2v2.6" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" fill="none" />
      <circle cx="8" cy="1.8" r="1.6" />
      <path d="M2.6 6.4h10.8a2 2 0 0 1 2 2v8.2a2 2 0 0 1-2 2H2.6a2 2 0 0 1-2-2V8.4a2 2 0 0 1 2-2zM5 10.2a1.4 1.4 0 1 0 0 2.8 1.4 1.4 0 0 0 0-2.8zm6 0a1.4 1.4 0 1 0 0 2.8 1.4 1.4 0 0 0 0-2.8zM4.6 15.2h6.8v1.4H4.6z" fill-rule="evenodd" />
      <path d="M22 4.200v8M18 8.200h8" stroke="currentColor" stroke-width="2.600" stroke-linecap="round" fill="none" />
    </svg>
  </span>
);
const Arrow = ({ left }: { left?: boolean }) => (
  <svg viewBox="0 0 10 14" width="10" height="14" aria-hidden="true" focusable="false">
    <path d={left ? "M8 1.5 2 7l6 5.5z" : "M2 1.5 8 7l-6 5.5z"} fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round" />
  </svg>
);

export function BossSelect({
  value,
  difficulty,
  name,
  look,
  onPick,
  onDifficulty,
  seats,
  onSeat,
  seatsOff = false,
  fit = false,
}: {
  value: string;
  difficulty: BossDifficultyId;
  name: string;
  look?: ItemLook;
  onPick: (id: string) => void;
  onDifficulty: (id: BossDifficultyId) => void;
  /**
   * Solo's party (SOLO_PARTY; Eric, Dec 17): the seats behind you, each its bot or nobody and its slider's rating. Missing: the stage
   * shows the seats' circles greyed and no sliders' row (the full Boss raid screen).
   */
  seats?: readonly SoloSeat[];
  /** A seat changed: a bot brought (`bot: ""`, the screen names it) or sent away (`bot: null`), or its slider moved (`rating`). */
  onSeat?: (i: number, seat: SoloSeat) => void;
  /** The Hidden Boss picked (Home's partyMayMeet): no party, so the seats, their bots and their sliders show greyed, kept for later. */
  seatsOff?: boolean;
  /** The START form (a window's height, never a scroll): the stage's platforms sized to the room the grid leaves (`--bs-fit`). */
  fit?: boolean;
}) {
  useServerStatus();
  // A bot's menu open (by seat): above its head; a tap elsewhere or Escape closes it.
  const [menu, setMenu] = useState<number | null>(null);
  const menuFor = menu !== null && !seatsOff && seats?.[menu]?.bot ? { seat: menu, name: seats[menu]!.bot! } : null;
  // (A layout effect: Escape closes it from its first frame; an effect waits for a paint, and an Escape meanwhile was lost.)
  useLayoutEffect(() => {
    if (!menuFor) return;
    const key = (e: KeyboardEvent) => e.key === "Escape" && setMenu(null);
    addEventListener("keydown", key);
    return () => removeEventListener("keydown", key);
  }, [!!menuFor]);
  const { bosses, hidden, unlock } = selectBosses();
  const unlocked = useUnlocks();
  const lockedIds = new Set(unlock.filter((b) => !unlocked.includes(b.id)).map((b) => b.id));
  const still = useMedia("(prefers-reduced-motion: reduce)");
  // (The speech band rises over a boss on a window 740 px tall or more, guests only: the admins' fourth row takes that room.)
  const roomy = useMedia("(min-height: 740px)");
  // (A computer's two rows (styles.css, the rd-page container's content of 660 px or more: a window 1236 px wide and up) have no fourth
  // row: there everyone gets the band, and the admins' bosses stay clear of their bubbles at the bigger stage.)
  const twoRows = useMedia("(min-width: 1236px)");
  // Each tap (re)starts the drop and the idle under it.
  const [drop, setDrop] = useState({ n: 0, at: Date.now() });
  const hiddenIds = new Set(hidden.map((b) => b.id));
  const dark = hiddenIds.has(value);
  const def = [...bosses, ...unlock, ...hidden].find((b) => b.id === value) ?? null;
  // Their sounds made ahead (in the sound worker), so a tap never waits on one.
  useEffect(() => {
    warmSounds(Object.values(SELECT_SOUND));
    // (The select shows: a new visit, nothing said yet. characters/said.ts.)
    newVisit();
    return () => selectVoice.reset();
  }, []);
  const tap = (id: string) => {
    warmSounds(Object.values(SELECT_SOUND));
    onPick(id);
    setDrop((d) => ({ n: d.n + 1, at: Date.now() }));
    selectVoice.reset();
    const sound = SELECT_SOUND[id];
    if (sound) playOnTap(sound);
    const line = selectLine(id, lastLine.get(id) ?? null);
    if (line) {
      lastLine.set(id, line);
      selectVoice.say(line, `select:${id}:${Date.now()}`, NORMAL);
    }
  };
  const at = Math.max(0, BOSS_DIFFICULTY.findIndex((d) => d.id === difficulty));
  const step = (by: number) => {
    const next = BOSS_DIFFICULTY[at + by];
    if (next) onDifficulty(next.id);
  };
  const rise = roomy && (twoRows || rowSizes(bosses.length + unlock.length + hidden.length + 1, TILES_PER_ROW).length <= 3);
  // The stage's platforms sized to the room the grid leaves above START (Dec 4, Eric's 890 px window: START over the difficulty row). The
  // room is measured, never guessed from the window's height (before, 100dvh less 547 px on a phone and 625 px on a computer: right for
  // the grid's height they were measured at, wrong where the tiles are bigger, four rows of 90 px in a 900 px window, so the stage ran
  // under START). The stage's height is its platform's (124:96) and the bubble's band (STAGE_RISE of it) on top of what doesn't grow with
  // it (the names, the level, its dots, the band's base): solved for the platform's width and written as `--bs-fit` (styles.css caps
  // `--bs-sw` by it). Where that leaves a platform under STAGE_MIN_SW and the tiles are bigger than a phone's (STAGE_TILE_MIN), the tiles
  // give up just the height it needs, shared by their rows (`--bs-cap`), never below that. Measured from the tiles' own size (the cap
  // off), so it settles at once. Depends only on the window and the tiles, never on the boss picked: nothing moves as you pick.
  const selRef = useRef<HTMLDivElement | null>(null);
  useLayoutEffect(() => {
    const sel = selRef.current;
    if (!sel || !fit) return;
    const set = (el: HTMLElement, k: string, v: string | null) => {
      if ((el.style.getPropertyValue(k) || null) !== v) v === null ? el.style.removeProperty(k) : el.style.setProperty(k, v);
    };
    const place = () => {
      const tiles = sel.querySelector<HTMLElement>(".bs-tiles");
      const stage = sel.querySelector<HTMLElement>(".bs-stage");
      const spot = stage?.querySelector<HTMLElement>(".bs-spot:not(.bs-mine)");
      if (!tiles || !stage || !spot || !spot.offsetWidth) return;
      // (The tiles at their own size: the cap off for the measure, set again below in the same task, so no frame shows it off.)
      const cap = tiles.style.getPropertyValue("--bs-cap");
      tiles.style.removeProperty("--bs-cap");
      const riseCqi = rise ? STAGE_RISE : 0;
      const per = 96 / 124 + riseCqi / 100;
      const sw = spot.offsetWidth;
      const still = stage.offsetHeight - spot.offsetHeight - (riseCqi * sw) / 100;
      const gap = parseFloat(getComputedStyle(sel).rowGap) || 0;
      const room = sel.getBoundingClientRect().bottom - tiles.getBoundingClientRect().bottom - gap - still;
      const tile = tiles.querySelector<HTMLElement>(".bs-tile:not(.bs-random)");
      const rowsNow = new Set([...tiles.querySelectorAll<HTMLElement>(".bs-tile")].map((t) => Math.round(t.getBoundingClientRect().top))).size;
      const w = tile?.offsetWidth ?? 0;
      const short = STAGE_MIN_SW * per - room;
      // (A short phone with the browser's bars showing: at STAGE_TILE_MIN there'd be no room for a figure at all, so the tiles are
      // STAGE_TILE_SHORT there, whoever is picked, and nothing moves from one boss to the next. Jan 1.)
      const low = innerHeight < STAGE_SHORT_H && w < 2 * STAGE_TILE_MIN;
      const least = low ? STAGE_TILE_SHORT : STAGE_TILE_MIN;
      if (cap) tiles.style.setProperty("--bs-cap", cap);
      if ((short > 0 || low) && w > least && rowsNow) {
        // (Each row gives up its share; a tile's height is its width (TILE_RATIO 1).)
        const capped = low ? least : Math.max(least, Math.floor(w - short / rowsNow / TILE_RATIO));
        set(tiles, "--bs-cap", `${capped}px`);
        set(sel, "--bs-fit", `${Math.floor((room + (w - capped) * TILE_RATIO * rowsNow) / per)}px`);
      } else {
        set(tiles, "--bs-cap", null);
        set(sel, "--bs-fit", `${Math.max(0, Math.floor(room / per))}px`);
      }
    };
    place();
    const ro = new ResizeObserver(place);
    ro.observe(sel);
    return () => ro.disconnect();
  }, [fit, rise]);
  // The bubble's tail: moved along its bottom edge to the picked boss's mouth (SAY_AT), angled when the mouth is past its edge.
  // Only its custom properties change, so nothing moves; re-measured when the boss drops in, the line changes or the stage resizes.
  const sayStage = useRef<HTMLElement | null>(null);
  useLayoutEffect(() => {
    const stage = sayStage.current;
    if (!stage) return;
    const place = () => {
      const say = stage.querySelector<HTMLElement>(".bs-say");
      const bub = stage.querySelector<HTMLElement>(".bs-say .bs-bubble");
      const spr = stage.querySelector<HTMLElement>(".bs-spot:not(.bs-mine) .bs-sprite");
      if (!say || !bub || !spr || !spr.getClientRects().length) return;
      const at = SAY_AT[value] ?? SAY_AT_DEFAULT;
      const r = spr.getBoundingClientRect();
      const mouthX = r.left + at.x * r.width;
      // (The bubble is pinned to the band's right edge, so the mouth's distance from that edge is all the tail needs.)
      const from0 = say.getBoundingClientRect().right - mouthX;
      const w = bub.offsetWidth;
      const pad = 20;
      // (A narrow bubble and a mouth past its left edge: the bubble nudges left, only as far as the tail needs, never past the stage's edge.)
      const nudge = Math.max(0, Math.min(from0 - (w - pad), say.clientWidth - w));
      const from = from0 - nudge;
      const inside = Math.min(Math.max(from, pad), Math.max(pad, w - pad));
      const over = from - inside;
      // (Past the edge: the tail stays at the edge and leans toward the mouth, up to 35 degrees.)
      const tilt = over ? Math.max(-35, Math.min(35, (Math.atan2(over, 40) * 180) / Math.PI)) : 0;
      say.style.setProperty("--say-nudge", `${nudge.toFixed(1)}px`);
      say.style.setProperty("--say-tail", `${inside}px`);
      say.style.setProperty("--say-tilt", `${tilt.toFixed(1)}deg`);
    };
    place();
    const obs = [new ResizeObserver(place), new MutationObserver(place)];
    obs[0]!.observe(stage);
    const bub = stage.querySelector(".bs-say .bs-bubble");
    if (bub) obs[0]!.observe(bub);
    obs[1]!.observe(stage, { childList: true, subtree: true });
    return () => obs.forEach((o) => o.disconnect());
  }, [value, drop.n]);
  // (Each boss's tile says whether you've beaten him in its title, Dec 3; its round mark is gone, Dec 4: his platform's ribbon shows it. Not "?".)
  // (A locked card says nothing of a win, Dec 21: Santa's dungeon win can be held, voided or played on the device without unlocking him.)
  const tile = (id: string, label: string, body: preact.ComponentChildren, cls = "", tint?: string) => (
    <button type="button" role="radio" key={id || "random"} aria-checked={value === id} aria-label={label} title={id && !lockedIds.has(id) ? markLabel(id) : undefined} class={`bs-tile${cls}${value === id ? " on" : ""}`} data-boss={hiddenIds.has(id) ? "hidden" : id || "random"} onClick={() => tap(id)}>
      <span class={`bs-tile-in${tint ? " bs-tinted" : ""}`} style={tint ? { "--bs-tint": tint } : undefined}>
        {body}
      </span>
    </button>
  );
  // (A guest where sign-in is set up, Dec 2: the bosses beyond a guest's greyed in place; a tap shows him, START greyed, and the prompt.)
  const guest = limitedGuest();
  const tiles = [
    ...bosses.map((b) => (guest && !guestMayMeet(b.id) ? tile(b.id, t("home.lockedBossWhy", { name: b.name, why: t("signin.guestBoss") }), <BossArt boss={b} />, " guest-locked", SELECT_TINT[b.id]) : tile(b.id, b.name, <BossArt boss={b} />, "", SELECT_TINT[b.id]))),
    // (Locked until won (Eric, Nov 27: "You can click on him and it'll show him"): a tap shows him on the stage, START greyed, and how.)
    ...unlock.map((b) => (lockedIds.has(b.id) ? tile(b.id, t("home.lockedBossWhy", { name: b.name, why: unlockLine(b.id) }), <BossArt boss={b} class="bs-shadow" />, " bs-locked bs-unlock") : tile(b.id, b.name, <BossArt boss={b} />, "", SELECT_TINT[b.id]))),
    ...hidden.map((b) => tile(b.id, t("home.lockedBoss"), <BossArt boss={b} class="bs-shadow" />, " bs-locked")),
    tile(RANDOM, t("home.randomBoss"), <span class="bs-q" aria-hidden="true">?</span>, " bs-random"),
  ];
  // (On a computer's wide middle column the same tiles go in two rows, `--bs-two` to a row, the first the longer: styles.css.)
  const two = Math.ceil(tiles.length / 2);
  const rows = rowSizes(tiles.length, TILES_PER_ROW).map((n) => tiles.splice(0, n));
  return (
    <div class="bs-select" ref={selRef}>
      {/* (Rows are layout only: the radios stay one group, in order.) */}
      <div class="bs-tiles" role="radiogroup" aria-label={t("home.bosses")} style={{ "--bs-per": TILES_PER_ROW, "--bs-two": two, "--bs-gap": `${TILE_GAP}px`, "--bs-ratio": TILE_RATIO }}>
        {rows.map((row, i) => (
          <div class="bs-row" role="presentation" key={i}>
            {row}
          </div>
        ))}
      </div>
      <section ref={sayStage} class={`bs-stage${dark || lockedIds.has(value) ? " bs-dark" : ""}`} aria-label={t("home.yourStage")} style={{ "--bs-rise-cqi": rise ? STAGE_RISE : 0 }}>
        <div class="bs-say">
          <VoiceBubble voice={selectVoice} class="bc-bubble bs-bubble" />
        </div>
        <div class="bs-row-stage">
          <div class="bs-side">
            {/* Your pawn in front, two smaller platforms behind you: a bot on each, or a circle that brings one (Eric, Oct 29 and Dec 17). */}
            <div class="bs-spot bs-mine">
              {(["l", "r"] as const).map((k, i) => {
                const bot = seats?.[i]?.bot ?? null;
                return (
                  <span class={`bs-back bs-${k}${bot && menuFor?.seat === i ? " bs-menu-on" : ""}${seatsOff ? " off" : ""}`} key={k} style={{ "--pt-c": PARTY_COLORS[i + 1] }}>
                    {bot ? (
                      <button type="button" class="bs-mate" aria-label={t("home.botInParty", { name: bot })} aria-haspopup="menu" aria-expanded={menuFor?.seat === i} disabled={seatsOff} onClick={() => setMenu((x) => (x === i ? null : i))}>
                        <DressedPawn look={botLook(bot).look} size="stage" />
                      </button>
                    ) : (
                      <button type="button" class="bs-inv-btn" aria-label={t("home.addBot")} onClick={() => onSeat?.(i, { bot: "", rating: seats?.[i]?.rating ?? SOLO_PARTY.start })} disabled={!onSeat || seatsOff}>
                        <BotCircle />
                      </button>
                    )}
                    <span class="dv-st-plat" aria-hidden="true" />
                  </span>
                );
              })}
              <span class="dv-st-plat" aria-hidden="true" />
              <span class="bs-me" aria-hidden="true">
                <DressedPawn look={look} size="stage" own />
              </span>
              {menuFor && (
                <>
                  <BackStep onClose={() => setMenu(null)} />
                  <div class="bs-menu-scrim" onClick={() => setMenu(null)} />
                  <div class={`bs-menu bs-menu-${menuFor.seat === 0 ? "l" : "r"}`} role="menu" aria-label={menuFor.name}>
                    <div class="bs-menu-title">{menuFor.name}</div>
                    <button type="button" role="menuitem" class="bs-danger" onClick={() => (setMenu(null), onSeat?.(menuFor.seat, { bot: null, rating: seats![menuFor.seat]!.rating }))}>
                      {t("home.removeFromParty")}
                    </button>
                  </div>
                </>
              )}
            </div>
            <strong class="bs-you-name">{name}</strong>
            {/* Each bot's skill (Eric, Dec 17: "little sliders for their skill level"): under its side of the stage, in its seat's color,
                greyed until a bot sits there (nothing hidden); its rating over it. */}
            {seats && (
              <div class="bs-bots" role="group" aria-label={t("home.botSkills")}>
                {seats.slice(0, 2).map((seat, i) => (
                  <label class={`bs-bot-skill${seat.bot && !seatsOff ? "" : " off"}`} key={i} style={{ "--pt-c": PARTY_COLORS[i + 1] }}>
                    <span class="bs-bot-rating" aria-hidden="true">
                      {seat.rating}
                    </span>
                    <input
                      type="range"
                      min={SOLO_PARTY.min}
                      max={SOLO_PARTY.max}
                      step={SOLO_PARTY.step}
                      value={seat.rating}
                      disabled={!seat.bot || seatsOff}
                      aria-label={seat.bot ? t("home.botSkill", { name: seat.bot }) : t("home.seatSkill", { n: i + 1 })}
                      onInput={(e) => onSeat?.(i, { ...seat, rating: Number((e.currentTarget as HTMLInputElement).value) })}
                    />
                  </label>
                ))}
              </div>
            )}
          </div>
          <span class="bs-vs">{t("home.vs")}</span>
          <div class="bs-side" aria-label={t("home.yourBoss")} role="group">
            <div class="bs-spot">
              <span class="dv-st-plat" aria-hidden="true" />
              {/* (His ribbon once you've beaten him at this difficulty, Dec 4: in the platform's own box, so nothing moves.) */}
              {!lockedIds.has(value) && ribbonAt(value, difficulty) && <BossRibbon />}
              {/* (Its own key each tap: the drop plays again, from the top.) */}
              <span class="dv-st-pawn bs-fig" key={drop.n}>
                {def && hasPortrait(def.name) ? (
                  // (His figure's code comes with the match's (BossStage.tsx), loaded as the raid screen opens: the spot keeps its size meanwhile.)
                  <StageFigure name={def.name} since={drop.at} still={still} rise={rise} />
                ) : (
                  <span class="bs-q bs-q-big" aria-hidden="true">
                    ?
                  </span>
                )}
              </span>
            </div>
            <strong class="bs-name" aria-live="polite">
              {dark ? "???" : (def?.name ?? t("home.randomBoss"))}
            </strong>
            {/* The difficulty: arrows step through the five levels and stop at the ends (greyed there); the dots show where you are. */}
            <div class="bs-diff" role="group" aria-label={t("home.difficulty")}>
              <button type="button" class="bs-arrow" aria-label={t("home.easier")} aria-disabled={at === 0 || undefined} onClick={() => step(-1)}>
                <Arrow left />
              </button>
              <span class="bs-level" data-level={difficulty} aria-live="polite">
                <Fit k={`common.difficulty.${BOSS_DIFFICULTY[at]!.id}`} />
              </span>
              <button type="button" class="bs-arrow" aria-label={t("home.harder")} aria-disabled={at === BOSS_DIFFICULTY.length - 1 || undefined} onClick={() => step(1)}>
                <Arrow />
              </button>
            </div>
            <div class="bs-dots" aria-hidden="true">
              {BOSS_DIFFICULTY.map((d, i) => (
                <span class={`bs-dot${i === at ? " on" : ""}`} data-level={d.id} key={d.id} />
              ))}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}

/**
 * Home's Boss raid card's portrait (Eric, Oct 16): a still of one boss you can meet, moving on to the next every
 * `FRONT_DOOR.bossCardMs` with a fade (`bossCardFadeMs`); never the Hidden Boss, never a resting one. The new one fades
 * in over the last, in the same box, so the card never changes size. It waits while the app is hidden (the timer starts
 * again when it's back), and under reduced motion the new one simply replaces the last.
 */
export function BossCardFace({ everyMs, fadeMs }: { everyMs: number; fadeMs: number }) {
  useServerStatus();
  const { bosses } = selectBosses();
  const [n, setN] = useState(0);
  const prev = useRef<{ n: number; at: number } | null>(null);
  useEffect(() => {
    let t = 0;
    const arm = () => {
      clearTimeout(t);
      if (document.visibilityState === "visible") t = window.setTimeout(next, everyMs);
    };
    const next = () => {
      setN((k) => {
        prev.current = { n: k, at: Date.now() };
        return k + 1;
      });
      arm();
    };
    arm();
    document.addEventListener("visibilitychange", arm);
    return () => {
      clearTimeout(t);
      document.removeEventListener("visibilitychange", arm);
    };
  }, [everyMs]);
  // (The last one, under the new one while it fades in; gone after.)
  const [, bump] = useState(0);
  const fading = prev.current && Date.now() - prev.current.at < fadeMs ? prev.current : null;
  useLayoutEffect(() => {
    if (!fading) return;
    const t = setTimeout(() => bump((x) => x + 1), fadeMs);
    return () => clearTimeout(t);
  }, [fading?.at]);
  if (!bosses.length) return null;
  const at = (k: number) => bosses[k % bosses.length]!;
  const cur = at(n);
  return (
    <span class="rd-face-stack" data-boss={cur.id} style={{ "--rd-fade": `${fadeMs}ms` }}>
      {fading && at(fading.n).id !== cur.id && (
        <span class="rd-face-one" key={`${fading.n}`}>
          <BossPortrait boss={at(fading.n)} />
        </span>
      )}
      <span class={`rd-face-one${fading ? " rd-face-in" : ""}`} key={`${n}`}>
        <BossPortrait boss={cur} />
      </span>
    </span>
  );
}
