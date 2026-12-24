import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "preact/hooks";
import { artOf, bossKit, liveKit, placeFacing } from "../characters/kits.ts";
import { SIDE_FEEL } from "../characters/side-size.ts";
import { media } from "../media";
import type { Stage } from "../characters/boss-beats.ts";
import { SpriteAnim, frameImage } from "../components/BossEffect.tsx";
import type { Character } from "../characters/sprite.ts";
import { BossBarExtra, RageMeter } from "../components/BossPowers.tsx";
import { BossFace, BossSide, SIDES, WIDE_SIDES, bossStage, fitSides, inPlaceRun, sidesOn, watchSides } from "../components/BossCharacter.tsx";
import { useMedia } from "../components/QuickChat.tsx";
import { VoiceBubble, bossVoice } from "../speech.tsx";
import { BarName, BossLevel, BossNext } from "./Boss.tsx";
import { BossPortrait } from "../components/BossPortrait.tsx";
import { portraitName } from "../characters/portraits.ts";
import { livesOf, towerBoss } from "../tower.ts";
import { TowerHearts } from "../components/TowerHearts.tsx";
import { TowerItemChip } from "../components/TowerItemChip.tsx";
import { account } from "../account.ts";
import type { BossView, GameView } from "../game.ts";
import { sideOf } from "../boss-side.ts";
import { useTowerBanter } from "../tower-banter.ts";
import { Fit } from "../components/Fit.tsx";
import { t } from "../i18n/index.ts";
import "../tower.css";

/**
 * A Battle Tower floor's battle (PR 10, the approved mockups 1 to 6 on stills/battle-tower): the run's strip in place of the title
 * line, the boss bar split in equal parts for 2 or 3 bosses (each figure whole, one scale for all; the boss to move outlined with a TO
 * MOVE tag, the others drawn as he is: never dimmed, never hidden: Eric, Nov 21), and on a computer the figures stacked beside the board in turn order, the one to move
 * stepped forward. One boss: today's bar and figure. Every part keeps its size and place for the whole floor.
 */

// (Each boss on a floor of several, from his own part of the view: boss-side.ts.)
export { moverOf, sideOf } from "../boss-side.ts";

/** Portraits of the bosses beaten, the last `max` (the rest counted: "+3"), never cut off. (Moved here from the tower's screen, PR 11b.) */
export function Beaten({ ids, max }: { ids: readonly string[]; max: number }) {
  const shown = ids.slice(-max);
  const more = ids.length - shown.length;
  return (
    <span class="tw-beaten">
      {more > 0 && <span class="tw-more">+{more}</span>}
      {shown.map((id, i) => {
        const b = towerBoss(id);
        return (
          <span class="tw-face" key={`${i}-${id}`} title={b.name}>
            {b.known && portraitName(b) ? <BossPortrait boss={b} /> : <span class="tw-unknown" aria-label={b.name}>?</span>}
          </span>
        );
      })}
    </span>
  );
}

/**
 * Who says the line keyed `key` on a floor of several: the boss whose id starts it (a moment's line is keyed by the boss who cast it,
 * BossPowers.tsx useMomentSpeech), else the boss to move. His bubble shows it, by his own part of the bar (audit 2, finding 1).
 */
export function speakerOf(side: { bosses: readonly { id?: string }[]; toMove: number }, key: string): number {
  const i = side.bosses.findIndex((b) => !!b.id && key.startsWith(`${b.id}:`));
  return i < 0 ? side.toMove : i;
}

/**
 * The run's strip (Eric, Nov 20; Nov 21: the hearts moved out of it): "Battle Tower · Floor 4", centered. No floor count (nobody is to know
 * how many floors there are), no next floor and no moves left (the boss card says those). The beaten bosses stay on the tower's own card.
 */
export function TowerStrip({ match, item = false }: { match: GameView; item?: boolean }) {
  // (A solo floor's run, or a party floor's: Nov 20.)
  const play = match.tower ?? match.towerParty;
  if (!play) return null;
  // (A phone's top line (`item`): the item you carry into the floor under the title, Dec 5 (TowerItem.tsx); a computer's is in the
  // tools' row, TowerItemSlot. Carried or not is the floor's from its first frame, so the line never comes or goes in a floor.)
  const chip = item && match.boss?.towerItems?.some((i) => i.holder === itemHolder(match)) ? <TowerItemChip boss={match.boss} holder={itemHolder(match)} phase={match.phase} /> : null;
  return (
    <span class={`tw-strip${chip ? " tw-strip-item" : ""}`} data-tower-floor={play.floor}>
      <span class="tw-strip-top">
        {t("tower.title")}
        <span>{t("tower.stripFloor", { floor: play.floor })}</span>
      </span>
      {chip}
    </span>
  );
}

/** Whose item is yours on this floor: solo's "you", or your account on a party floor (each member's item is their own). */
export const itemHolder = (match: GameView): string | null => (match.towerParty ? (account().profile?.user.id ?? null) : "you");

/** A computer's place for the item you carry (Dec 5): the tools' row of the column beside the board, left of the tools (tower.css). */
export function TowerItemSlot({ match }: { match: GameView }) {
  if (!match.boss || !(match.tower || match.towerParty)) return null;
  return <TowerItemChip boss={match.boss} holder={itemHolder(match)} phase={match.phase} />;
}

/** The run's lives (Eric, Nov 21: two pixel hearts, a spent one hollow, no word): the strip's right end on a phone (TowerStripLives). */
export function TowerStripLives({ match }: { match: GameView }) {
  const play = match.tower ?? match.towerParty;
  if (!play) return null;
  return <TowerHearts lives={livesOf(play.lives)} class="tw-match-lives tw-strip-lives" />;
}

/**
 * A computer's column title (Eric, Dec 7: "Battle Tower" larger, "Floor 13" under it, the two hearts under that): the top of the column
 * right of the board, where the run's one line was. The hearts left the board's H1 corner for it, so your pawn and the God King stand
 * nearer the board. A phone's strip keeps its one line and its hearts (TowerStrip, TowerStripLives).
 */
export function TowerColTitle({ match }: { match: GameView }) {
  const play = match.tower ?? match.towerParty;
  if (!play) return null;
  return (
    <div class="tw-col-title" data-tower-floor={play.floor}>
      <span class="tw-col-name">
        <Fit k="tower.title" />
      </span>
      <span class="tw-col-floor">
        <Fit k="tower.floor" vars={{ floor: play.floor }} />
      </span>
      <TowerHearts lives={livesOf(play.lives)} class="tw-match-lives tw-col-lives" />
    </div>
  );
}

/**
 * A figure's drawn part (sprite px): the union of every frame of the animations it plays in its box (its idle: a bob, a wing's flap),
 * so no frame is ever cut off by the box (Eric, Nov 21: Folio's wing tips "getting cut off a bit at the top ... these boxes weren't built
 * properly to factor in for the slight movements"). Its canvas has room around it for his moves and props, left out. Worked out once a
 * boss and cached: the box keeps one size for the whole battle.
 */
const drawn = new Map<string, { top: number; bottom: number; left: number; right: number }>();
export function drawnBox(name: string, art: Character, anims: string | readonly string[]): { top: number; bottom: number; left: number; right: number } {
  const list = typeof anims === "string" ? [anims] : anims;
  const key = `${name}|${list.join(",")}`;
  let b = drawn.get(key);
  if (b) return b;
  b = { top: 0, bottom: art.h, left: 0, right: art.w };
  if (typeof ImageData !== "undefined") {
    let top = art.h, bottom = -1, left = art.w, right = -1;
    for (const a of list)
      for (const frame of art.anims[a]?.frames ?? []) {
        const d = frameImage(art, frame).data;
        for (let y = 0; y < art.h; y++)
          for (let x = 0; x < art.w; x++)
            if (d[(y * art.w + x) * 4 + 3]) {
              if (y < top) top = y;
              if (y > bottom) bottom = y;
              if (x < left) left = x;
              if (x > right) right = x;
            }
      }
    if (bottom >= 0) b = { top, bottom: bottom + 1, left, right: right + 1 };
  }
  drawn.set(key, b);
  return b;
}

/** One scale for every figure: the largest at which each one's drawn part fits its box (`w` × `h` px) whole. */
function sharedScale(names: readonly string[], w: number, h: number): number {
  let s = 3;
  for (const n of names) {
    const kit = bossKit(n);
    if (!kit) continue;
    const b = drawnBox(n, artOf(kit), kit.anims.idle ?? "idle");
    s = Math.min(s, w / (b.right - b.left), h / (b.bottom - b.top));
  }
  return Math.max(0.25, s);
}

/**
 * A boss's figure in his idle, at `scale` screen px a sprite px, cut to his drawn part (his canvas's room around him left out); a still
 * portrait for a boss with no figure (or an id this app doesn't know). Drawn from his own part's state as the lone bar's figure is
 * (BossCharacter): the idle of his kit as it is now (`liveKit`, read as each frame is drawn: Moo & Moon's powered idle, gold and glowing,
 * from his Full Moon's `swap` to his daze's `calm`, Eric, Nov 22) and his recolor (`lookOf`). The box is his plain idle's, one size all battle.
 */
function Figure({ boss, stage, scale, since, still, side = false }: { boss: BossView; stage: Stage; scale: number; since: number; still: boolean; /** Beside the board: turned to face it, as a lone boss is (placeFacing). */ side?: boolean }) {
  const kit = bossKit(boss.name);
  if (!kit) return <BossFace boss={boss} class="tw-part-portrait" label="" live />;
  const art = artOf(kit);
  const idle = kit.anims.idle ?? "idle";
  const b = drawnBox(boss.name, art, idle);
  // (His idle loop in the kit as it draws at `now`: a powered or staged twin where he has one, on his own art (a phone bar's own drawing).)
  const live = (now: number) => {
    const k = liveKit(kit, boss, now, stage);
    const a = k === kit ? idle : (k.loops?.idle ?? k.anims.idle ?? idle);
    return art.anims[a] ? a : idle;
  };
  const mirror = side && placeFacing(kit, kit.ch, "side").mirror;
  // (His run in place, as a lone boss's figure plays it (BossCharacter.tsx): his cast on a computer, Timber's scrap, the hippo's toss, with
  // its cues' sounds; else his idle.)
  const pick = (now: number) => {
    const run = inPlaceRun(art, boss.name, now);
    return run ? { ...run, sounds: kit.sounds } : live(now);
  };
  return (
    <span class="tw-fig-box" style={{ width: `${(b.right - b.left) * scale}px`, height: `${(b.bottom - b.top) * scale}px` }}>
      <SpriteAnim ch={art} anim={live(Date.now())} pick={still ? undefined : pick} look={kit.lookOf?.(boss)} since={since} still={still} class="tw-fig" style={{ width: `${art.w * scale}px`, height: `${art.h * scale}px`, left: `${-(mirror ? art.w - b.right : b.left) * scale}px`, top: `${-b.top * scale}px`, ...(mirror ? { transform: "scaleX(-1)" } : {}) }} />
    </span>
  );
}

/** A phone card's figure box (px, tower.css .tw-card-face): the card's 89 px less its padding, about the lone bar's 58 wide. */
const CARD_FIGURE_W = 60;
const CARD_FIGURE_H = 78;
/** The share of the bar's width the open part takes (Eric, Nov 21: "maybe it's like 75% for the one that's active"); the folded share the rest. */
export const OPEN_SHARE = 0.75;

/**
 * The split bar as an accordion (Eric, Nov 21): one part a boss, in turn order (left to right). The open part, the boss to move unless
 * another was tapped open, takes OPEN_SHARE of the bar's width; the folded ones share the rest. Each part is a window (overflow hidden)
 * onto his card, a lone boss bar laid out once at the open part's width: folded, the window shows the card's left side (his figure,
 * maybe cut off); opening it reveals more of the same card, never a relayout. The windows slide on a turn change (tower.css, 300 ms;
 * instant with reduced motion). A tapped part stays open until the turn changes or it's tapped again. The bar's height never changes.
 * A folded boss's words are drawn over the bar beside his window (tw-say), never cut by it. Eric's named exception to "nothing shifts"
 * (docs/rules/eric.md): this bar's parts slide; the bar and everything around it keep their size and place.
 */
export function TowerBar({ boss, match, caster = null }: { boss: BossView; match: GameView; caster?: string | null }) {
  const side = sideOf(boss)!;
  // (The bosses' small talk, in the bubbles below and at their figures' heads: tower-banter.ts.)
  useTowerBanter(match);
  const computer = useMedia("(min-width: 900px) and (pointer: fine)");
  const still = useMedia("(prefers-reduced-motion: reduce)");
  const [since] = useState(() => Date.now());
  const n = side.bosses.length;
  const scale = useMemo(() => sharedScale(side.bosses.map((b) => b.name), CARD_FIGURE_W, CARD_FIGURE_H), [side.bosses.map((b) => b.name).join(",")]);
  const until = match.phase.kind === "boss" && !match.phase.lights && !match.phase.thinking && !match.phase.intro ? match.phase.until : 0;
  // (A tapped-open part, until the turn changes: the boss to move's again.)
  const [tapped, setTapped] = useState<{ i: number; toMove: number } | null>(null);
  // (Forgotten on every turn change, so a full round of turns back to the same boss doesn't bring it back (quick review, Nov 21);
  // the toMove check below covers the render before this runs. A floor of a different size forgets it too.)
  useEffect(() => setTapped(null), [side.toMove, n]);
  const open = tapped && tapped.toMove === side.toMove && tapped.i < n ? tapped.i : side.toMove;
  // (A folded part tapped opens; the open one tapped again, or the boss to move, folds it back to the boss to move.)
  const tap = (i: number, back: boolean) => setTapped(back ? null : { i, toMove: side.toMove });
  // (A folded part's flex-grow 1, the open one's 3(n - 1): it takes OPEN_SHARE of the room the gaps and outlines leave.)
  const grow = (OPEN_SHARE / (1 - OPEN_SHARE)) * (n - 1);
  return (
    <div data-tut="floor-bosses" class={`boss-bar tw-bar tw-bar-${n}`} style={{ "--tw-n": n, "--tw-open": OPEN_SHARE }} role="status" aria-label={t("tower.barLabel", { bosses: side.bosses.map((b) => b.name).join(", "), boss: side.bosses[side.toMove]?.name ?? "" })}>
      {side.bosses.map((b, i) => {
        const on = i === side.toMove;
        const isOpen = i === open;
        return (
          <span
            class={`tw-part${on ? " tw-to-move" : ""}${isOpen ? " tw-part-open" : ""}${b.id === caster ? " tw-casting" : ""}`}
            key={`${i}-${b.id}`}
            data-boss={b.id}
            data-tut={`floor-boss-${b.id}`}
            style={{ flexGrow: isOpen ? grow : 1 }}
            role="button"
            tabIndex={0}
            aria-expanded={isOpen}
            aria-label={on ? t("tower.bossToMove", { boss: b.name }) : b.name}
            onClick={() => tap(i, isOpen || on)}
            onKeyDown={(e) => {
              if (e.key !== "Enter" && e.key !== " ") return;
              e.preventDefault();
              tap(i, isOpen || on);
            }}
          >
            {on && <span class="tw-tag">{t("tower.toMove")}</span>}
            {/* (A folded boss's words, a phone's (Eric, Nov 21): over the bar beside his window, never inside it (the window would cut
                them), toward the open part; his part doesn't open for the line. The room is a card wide, so the bubble fits as a lone bar's.) */}
            {!computer && !isOpen && (
              <span class={`tw-say ${i < open ? "tw-say-right" : "tw-say-left"}`}>
                <VoiceBubble voice={bossVoice} class="bc-bubble bc-bar-bubble" balanced mine={(k) => speakerOf(side, k) === i} />
              </span>
            )}
            <span class="tw-window">
              {/* (His card: the lone bar's own markup and styles (Boss.tsx BossBar), at the open part's width, always.) */}
              <span class="boss-bar has-char tw-bcard" aria-hidden={!isOpen}>
                {computer ? (
                  <span class="boss-icon" aria-hidden="true">
                    <BossFace boss={b} live />
                  </span>
                ) : (
                  <span class="tw-card-face" aria-hidden="true">
                    <Figure boss={b} stage={bossStage(match.phase, b)} scale={scale} since={since} still={still} />
                  </span>
                )}
                <span class="boss-main">
                  <span class="boss-name">
                    <BarName name={b.name} />
                    <BossLevel boss={b} />
                    <span class="boss-ult" data-tut={`floor-rage-${b.id}`}>
                      <RageMeter boss={b} floor />
                      <BossBarExtra boss={b} until={until} part="ult" />
                    </span>
                    <span class="boss-passive">
                      <BossBarExtra boss={b} until={until} />
                    </span>
                  </span>
                  <BossNext boss={b} match={match} />
                  {/* (His prop where a lone bar has it. A computer's Babur pump stands beside his figure by the board: TowerSide; one pump on the page.) */}
                  <span class="boss-prop">
                    <BossBarExtra boss={b} until={until} part={computer ? "cardProp" : "prop"} crowdMoved={match.phase.kind === "scoring"} />
                  </span>
                  {/* (His words, a phone's, where a lone bar has them while his part is open: the boss who says them, the one who cast a
                      moment, else the boss to move. Folded, they're drawn beside his window: tw-say, above.) */}
                  {!computer && isOpen && <VoiceBubble voice={bossVoice} class="bc-bubble bc-bar-bubble" balanced mine={(k) => speakerOf(side, k) === i} />}
                </span>
              </span>
            </span>
          </span>
        );
      })}
    </div>
  );
}

/** How big a boss stands at the back of the turntable, against the front (Eric, Dec 8: "the two in the background are going to be a bit smaller"). */
export const TT_BACK = 0.62;
/** The turntable's turn, one boss's place to the next (ms; Eric, Dec 8: "it would rotate"), and the angle between places on its rim. */
export const TT_TURN_MS = 600;
const TT_STEP = 120;
/** The ring's depth against its width: a flat ring seen from a little above (no disc drawn: Eric, Dec 8, "They just should be standing on nothing"). */
const TT_FLAT = 0.4;

/** Where a boss stands on the turntable at ring angle `deg` (90: front and center): his feet's offset (px) from the front place, his size and light. */
export function ttPlace(deg: number, rf: number, ry: number): { x: number; up: number; depth: number; scale: number; light: number } {
  const t = (deg * Math.PI) / 180;
  const depth = (1 + Math.sin(t)) / 2;
  return { x: Math.round(rf * Math.cos(t)), up: Math.round(ry * (1 - Math.sin(t))), depth, scale: TT_BACK + (1 - TT_BACK) * depth, light: 0.82 + 0.18 * depth };
}
/** Two bosses: how high the back place stands at least, a share of the tallest boss's drawn height (the room is narrow: TowerSide). */
const TT_PAIR_UP = 0.5;
/** Two bosses: how far the one coming forward bows out to the right, and the one going back to the left, so they pass each other (a share of the places' gap). */
const TT_BOW = 0.25;

/**
 * Two bosses (Eric, Dec 10: "the rotation with 2 bosses should keep the back left front right … a back and forth rotation with 2 bosses
 * not like a circle like with 3"): where one stands `p` of the way from the front place (0: front, on the right, by the board) to the back
 * place (1: behind, on the left, `dx` px left of it and `up` px higher): his feet's offset from the front place, his size and light.
 * `back`: he is on his way back, bowing out to the left; else on his way forward, bowing out to the right but never past the front place.
 */
export function ttPairPlace(p: number, back: boolean, dx: number, up: number): { x: number; up: number; depth: number; scale: number; light: number } {
  const behind = (1 - Math.cos(Math.PI * p)) / 2;
  const bow = (back ? -1 : 1) * TT_BOW * dx * Math.sin(Math.PI * p);
  return { x: Math.min(0, Math.round(-dx * behind + bow)), up: Math.round(up * behind), depth: 1 - behind, scale: 1 - (1 - TT_BACK) * behind, light: 1 - 0.18 * behind };
}

/** The ring's angle that brings boss `i` to the front (each boss TT_STEP further round), and the shortest way there from `from`. */
export function ttAngle(i: number, from?: number): number {
  const to = 90 - i * TT_STEP;
  if (from === undefined) return to;
  const d = ((((to - from) % 360) + 540) % 360) - 180;
  return from + d;
}

/** The turntable's room: the front place (`cx`, from the box's left; `floor`, its height), the ring's width and depth (`rf`, `ry`; with
 * two bosses, the back place's offset left and up), the figures' size. */
type TtGeo = { cx: number; floor: number; rf: number; ry: number; s: number };

/**
 * A floor of several beside the board (a computer's and a tablet held across): the turntable (Eric, Dec 8: "they should actually be standing
 * in a little 3D circle sort of thing. And whosever turn it is, they get rotated to the front"; Dec 8: no disc drawn, "They just should
 * be standing on nothing"). An unseen ring in the space left of the board, the bosses on it, TT_STEP apart; the boss to move front and center at the one size a lone boss has on this window (fitSides: the same
 * whoever stands there), the others behind, smaller by depth and a little dimmer, drawn behind him so they never cover his face. On a turn
 * the ring turns the shortest way (TT_TURN_MS, eased). Two bosses stand on no ring (Eric, Dec 10): the one to move front and on the right,
 * where a lone boss stands, the other behind him on the left; on a turn they trade places (ttPairPlace) and trade back on the next.
 * Reduced motion: a short fade. Transforms on
 * the figures already drawn (TowerBar's Figure). Each boss's words stand at his own head (speech-place.ts).
 */
export function TowerSide({ boss, match, caster = null }: { boss: BossView; match: GameView; caster?: string | null }) {
  const side = sideOf(boss)!;
  const computer = useMedia("(min-width: 900px) and (pointer: fine)");
  const until = match.phase.kind === "boss" && !match.phase.lights && !match.phase.thinking && !match.phase.intro ? match.phase.until : 0;
  const still = useMedia("(prefers-reduced-motion: reduce)");
  const [since] = useState(() => Date.now());
  const n = side.bosses.length;
  const names = side.bosses.map((b) => b.name).join(",");
  const front = side.bosses[side.toMove]?.name ?? side.bosses[0]!.name;
  const el = useRef<HTMLDivElement>(null);
  const slots = useRef<(HTMLElement | null)[]>([]);
  const [geo, setGeo] = useState<TtGeo | null>(null);
  const geoRef = useRef<TtGeo | null>(null);
  geoRef.current = geo;
  // (The ring's angle; with two bosses, how far the first stands from the front place, 0 to 1: they trade places and back.)
  const pair = n === 2;
  const phi = useRef(pair ? side.toMove : ttAngle(side.toMove));
  const backward = useRef(false);
  // (Every figure's place, size and light at ring angle `a`: written straight on the figures, so a turn draws nothing else again.)
  const draw = (a: number) => {
    const g = geoRef.current;
    if (!g) return;
    side.bosses.forEach((_, i) => {
      const e = slots.current[i];
      if (!e) return;
      // (Two: the first `a` of the way back, the second as far forward; the one going back bows left, the other right, and he is drawn
      // over at the crossing.)
      const back = i === 0 ? backward.current : !backward.current;
      const p = pair ? ttPairPlace(i === 0 ? a : 1 - a, back, g.rf, g.ry) : ttPlace(a + i * TT_STEP, g.rf, g.ry);
      // (By left and bottom, and the order on his body (tower.css): a slot moved by `translate` or ordered itself is a layer of its own, his
      // words in it, and a boss in front was drawn over the words of one behind, Dec 22.)
      e.style.left = `${g.cx + p.x}px`;
      e.style.bottom = `${g.floor + p.up}px`;
      e.style.setProperty("--tt-z", String(pair ? 1 + Math.round(p.depth * 20) + (back ? 0 : 1) : 1 + Math.round(p.depth * 10)));
      e.style.setProperty("--tt-scale", p.scale.toFixed(3));
      e.style.setProperty("--tt-light", p.light.toFixed(3));
    });
  };
  // The room: the space left of the board, from the side menu's edge (or the boss's column's) to the board, the floor its foot; the size
  // the lone boss would have here (fitSides, which sizes your pawn and the God King too, so they keep their size on every floor).
  useLayoutEffect(() => {
    const fit = () => {
      const box = el.current;
      const screen = box?.closest<HTMLElement>(".screen");
      const wrap = screen?.querySelector(".board-row .board-wrap")?.getBoundingClientRect();
      if (!box || !screen || !wrap?.width) return;
      fitSides(box, front, true);
      const wide = sidesOn();
      const arena = (screen.closest<HTMLElement>(".arena") ?? screen).style;
      const s = wide ? parseFloat(arena.getPropertyValue("--side-s")) || 2 : 1;
      const r = box.getBoundingClientRect();
      const space = document.querySelector(".tower-space")?.getBoundingClientRect();
      const menu = document.querySelector(".gm-frame > .fd-side")?.getBoundingClientRect();
      // (Boss alone's and a floor's column left of the board (`.tower-space`), else the screen's edge; never under the side menu.)
      const lo = Math.max(space?.width ? space.left : screen.getBoundingClientRect().left, menu && menu.width && menu.right < innerWidth / 2 ? menu.right : 0) + SIDE_FEEL.margin;
      const hi = wrap.left + (wide ? wrap.width * SIDE_FEEL.over : 0);
      const half = Math.max(0, (hi - lo) / 2);
      const widest = Math.max(...side.bosses.map((b) => figureWidth(b.name) / 2)) * s;
      // (The back places reach as far as the widest boss behind still stands inside the room.)
      const backHalf = widest * TT_BACK;
      if (pair) {
        // Two (Eric, Dec 10): the front place where a lone boss stands, his drawing a gap off the board (`SIDE_FEEL.gap`; the eval bar's
        // edge where it shows), over it only where the room is short, and never further than a lone boss's `over`; the back place left of
        // him, behind his shoulder, inside the room. Fixed for the floor, whoever stands where (the widest boss's half), so a turn moves
        // nobody but the two trading places.
        const edge = screen.querySelector(".board-row > .eval-bar")?.getBoundingClientRect().left || wrap.left;
        const near = Math.min(Math.max(edge - SIDE_FEEL.gap - widest, lo + widest), edge + (wide ? wrap.width * SIDE_FEEL.over : 0) - widest);
        const far = Math.min(near, Math.max(lo + backHalf, near - 0.85 * (widest + backHalf)));
        const dx = near - far;
        // (The room beside the board is narrow at every window (the side menu takes the rest), so the back place is raised by a share of
        // the tallest boss's height as well, as the ring's back places are: the one behind stands above the front one's shoulder.)
        const up = Math.max(dx * TT_FLAT, TT_PAIR_UP * Math.max(...side.bosses.map((b) => figureHeight(b.name))) * s);
        const next = { cx: Math.round(near - r.left), floor: Math.round(r.bottom - wrap.bottom), rf: Math.round(dx), ry: Math.round(up), s };
        const g = geoRef.current;
        if (!g || Object.entries(next).some(([k, v]) => Math.abs(v - g[k as keyof TtGeo]) > 0.5)) setGeo(next);
        return;
      }
      // (The back places as far out as the widest boss behind stays in the room (a little over its edges at most: his drawing's sides
      // are its widest frame's), so the back bosses use the room's width, behind the front one's shoulders.)
      const rf = Math.max(0, Math.min((half - backHalf * 0.85) / Math.sin((TT_STEP * Math.PI) / 180), half * 0.85));
      const next = { cx: Math.round(lo + half - r.left), floor: Math.round(r.bottom - wrap.bottom), rf, ry: Math.round(rf * TT_FLAT), s };
      const g = geoRef.current;
      if (!g || Object.entries(next).some(([k, v]) => Math.abs(v - g[k as keyof TtGeo]) > 0.5)) setGeo(next);
    };
    return watchSides(el.current, fit);
  }, [names, front]);
  useLayoutEffect(() => draw(phi.current), [geo]);
  // A turn: the ring turns the boss to move to the front.
  useEffect(() => {
    const from = phi.current;
    const to = pair ? side.toMove : ttAngle(side.toMove, from);
    if (to === from) return;
    phi.current = to;
    backward.current = to > from;
    if (still) {
      draw(to);
      el.current?.classList.remove("tw-tt-fade");
      void el.current?.offsetWidth;
      el.current?.classList.add("tw-tt-fade");
      return;
    }
    const t0 = performance.now();
    let raf = 0;
    const step = () => {
      const u = Math.min(1, (performance.now() - t0) / TT_TURN_MS);
      const e = u < 0.5 ? 2 * u * u : 1 - (-2 * u + 2) ** 2 / 2;
      draw(from + (to - from) * e);
      if (u < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => (cancelAnimationFrame(raf), draw(to));
  }, [side.toMove]);
  return (
    <div ref={el} class="boss-side tw-side tw-tt" data-front={side.bosses[side.toMove]?.id}>
      {side.bosses.map((b, i) => (
        <span
          ref={(e) => void (slots.current[i] = e)}
          class={`tw-side-fig tw-tt-slot${i === side.toMove ? " tw-to-move" : ""}${b.id === caster ? " tw-casting" : ""}`}
          key={`${i}-${b.id}`}
          data-boss={b.id}
          style={geo ? { left: `${geo.cx}px`, bottom: `${geo.floor}px` } : { visibility: "hidden" }}
        >
          {/* (His words at his own head (speech-place.ts), outside his scaled body, so they keep their size behind too.) */}
          <VoiceBubble voice={bossVoice} class="bc-bubble tw-side-bubble" speaker=".tw-fig" mine={(k) => speakerOf(side, k) === i} />
          <span class="tw-side-body">
            <Figure boss={b} stage={bossStage(match.phase, b)} scale={geo?.s ?? 2} since={since} still={still} side />
            {/* (His prop beside him, a computer's: Babur's pump by his feet, toward the window's edge, as by a lone boss's figure.) */}
            {computer && <BossBarExtra boss={b} until={until} part="towerProp" crowdMoved={match.phase.kind === "scoring"} />}
          </span>
        </span>
      ))}
    </div>
  );
}

/** A boss's drawn width in his idle (sprite px; drawnBox), for the room his back place needs. */
function figureWidth(name: string): number {
  const kit = bossKit(name);
  if (!kit) return 40;
  const b = drawnBox(name, artOf(kit), kit.anims.idle ?? "idle");
  return b.right - b.left;
}
/** A boss's drawn height in his idle (sprite px; drawnBox), for how high the back place of two stands. */
function figureHeight(name: string): number {
  const kit = bossKit(name);
  if (!kit) return 40;
  const b = drawnBox(name, artOf(kit), kit.anims.idle ?? "idle");
  return b.bottom - b.top;
}

/**
 * The figures beside the board (a computer's): the floor's several stacked (TowerSide), else the boss's own (BossSide), with his prop at
 * his feet from 1100 px where his UI puts it there (BossUi.sideProp: Don Dough's oven timers; the bar's room left empty: Boss.tsx BossBar).
 */
export function SideFigures({ match, caster = null }: { match: GameView; caster?: string | null }) {
  const wide = sidesOn(useMedia(WIDE_SIDES), useMedia(SIDES));
  if (match.boss && sideOf(match.boss)) return <TowerSide boss={match.boss} match={match} caster={caster} />;
  const b = match.boss;
  const until = match.phase.kind === "boss" && !match.phase.lights && !match.phase.thinking && !match.phase.intro ? match.phase.until : 0;
  return (
    <BossSide match={match}>
      {wide && b && match.bossNote == null && <BossBarExtra boss={b} until={until} part="side" crowdMoved={match.phase.kind === "scoring"} />}
    </BossSide>
  );
}
