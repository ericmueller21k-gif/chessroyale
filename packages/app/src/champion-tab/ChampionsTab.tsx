/**
 * The shop's Champions tab (Eric, Dec 21: "they're kind of like on display"; docs/decisions/2026-12-21-champion-tab.md): one random
 * champion to buy across the top with its odds, and every champion standing over his name. Now and then one of them does a move. A tap
 * on one opens his preview: he stands large, with a button for each thing he does and one to swap his two colors.
 *
 * A chunk of its own, with the champions' drawings (Shop.tsx loads it as the tab opens). It shows at once, every champion standing; the
 * rest of the pictures the display uses are made a few each frame while they stand (Dec 22). Its figures and their one loop: figures.ts; what each move is: moves.ts.
 */
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "preact/hooks";
import { championOdds, ownsChampion, type ChampionColors, type ChampionWorn, type ChromaId } from "@chessroyale/core";
import { BackStep } from "../back-steps.ts";
import { CHAMPION_VOICES, isChampion, type ChampionId } from "../characters/champion-voices.ts";
import { CHAMPIONS } from "../characters/champions-all.ts";
import { GOD_KING } from "../characters/god-king.ts";
import type { Character } from "../characters/sprite.ts";
import { Coin } from "../components/Coin.tsx";
import { Go, ShopPop } from "../screens/Shop.tsx";
import { Fit } from "../components/Fit.tsx";
import { t } from "../i18n/index.ts";
import { colorWord, percent } from "../i18n/shop-parts.tsx";
import { play, warmChampion } from "../sound.ts";
import { drawEffect } from "./effects.tsx";
import { Figure, inSlices, lookOf, Loop, Pictures } from "./figures.ts";
import { framesOf, HEADROOM, MOVES, type MoveId } from "./moves.ts";
import { ON_SHOW } from "./odds.ts";
import { WelcomeCapsule } from "./WelcomeCapsule.tsx";
import { capsuleShown, championWorn, championsOwned, priceNow } from "../account.ts";
import { ChampionColorsPick, swapped } from "../champion-shop/ChampionWear.tsx";
import { ChampionBuyPop } from "../champion-shop/ChampionBuy.tsx";
import { ChampionGot } from "../champion-shop/ChampionGot.tsx";
import { championRoll, championsAllYours, championsOnSale, freeRoll, named, wear } from "../champion-shop/wear.ts";
import { useAccount } from "../screens/Profile.tsx";
import "./champions-tab.css";

/** The moves the display picks from (the rest are the preview's). */
const SHOWN_MOVES: readonly MoveId[] = ["strike", "play"];
/** How long the display stands still between two moves (ms), at least and at most. */
const REST_MS = [2200, 4800] as const;
/** The frame every champion is drawn on, and how far his widest move reaches from his feet to the left, in its pixels. */
const { w: W, h: H, foot: FOOT } = GOD_KING;
const REACH = 60;

const reducedMotion = () => typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
/** The largest size not over `want` that shows each of his pixels as a whole number of the screen's. */
const crisp = (want: number) => Math.max(1, Math.floor(want * devicePixelRatio + 0.01)) / devicePixelRatio;
/** The same, but the next size up where that would lose over a quarter (a plain computer screen, where the sizes are 1, 2, 3). */
const crispNear = (want: number) => (crisp(want) < want * 0.75 ? crisp(want + 1 / devicePixelRatio) : crisp(want));

export function ChampionsTab() {
  const pictures = useMemo(() => new Pictures(), []);
  // (One whose drawing fails is left out of the display: a champion never breaks a page.)
  const ids = useMemo(
    () =>
      ON_SHOW.filter((id) => {
        try {
          return !!pictures.of(CHAMPIONS[id].ch, CHAMPIONS[id].ch.anims.idle!.frames[0]!, undefined);
        } catch {
          return false;
        }
      }),
    [],
  );
  // (A move that comes before its pictures makes its own.)
  useEffect(() => inSlices(ids.flatMap((id) => framesOf(CHAMPIONS[id].ch, SHOWN_MOVES).map((f) => () => void pictures.of(CHAMPIONS[id].ch, f, undefined))), 4), []);
  return <Display ids={ids} pictures={pictures} />;
}

function Display({ ids, pictures }: { ids: readonly ChampionId[]; pictures: Pictures }) {
  const { profile } = useAccount();
  const [open, setOpen] = useState<ChampionId | "odds" | "free odds" | "buy" | null>(null);
  /** The one just bought, or the free one (`noTrade`: the capsule's, its card gone under the opening, so nothing moves in sight), while his opening plays. */
  const [got, setGot] = useState<{ champion: ChampionId; chroma: ChromaId; noTrade?: true } | null>(null);
  const all = championsAllYours();
  const why = all ? t("champions.all") : championsOnSale() ? null : t("champions.soon");
  const root = useRef<HTMLDivElement>(null);
  const loop = useRef<Loop | null>(null);
  useLayoutEffect(() => {
    const el = root.current!;
    const still = reducedMotion();
    const cells = [...el.querySelectorAll<HTMLElement>(".ct-champion")];
    const figures = cells.map((cell, i) => new Figure(cell.querySelector("canvas")!, pictures, ids[i]!, CHAMPIONS[ids[i]!].ch, i * 700, false, still));
    // (His size: whole screen pixels, as large as his cell takes, and never so large that a move of his crosses the page's left edge.)
    const size = () => {
      const cell = cells[0]?.getBoundingClientRect();
      if (cell) el.style.setProperty("--ct-s", String(crispNear(Math.min(Math.max(cell.width / 88, 1.6), (cell.left + cell.width / 2) / REACH, 3))));
    };
    size();
    const sized = new ResizeObserver(size);
    sized.observe(el);
    let next = performance.now() + REST_MS[0];
    let lastOne = -1;
    const l = new Loop((now) => {
      if (still) return Infinity;
      if (now >= next) {
        const free = figures.flatMap((f, i) => (f.shown && i !== lastOne ? [i] : []));
        const i = free[Math.floor(Math.random() * free.length)] ?? figures.findIndex((f) => f.shown);
        const { ms } = i >= 0 ? figures[(lastOne = i)]!.play(SHOWN_MOVES[Math.floor(Math.random() * SHOWN_MOVES.length)]!, now) : { ms: 0 };
        next = now + ms + REST_MS[0] + Math.random() * (REST_MS[1] - REST_MS[0]);
      }
      return figures.some((f) => f.shown) ? next - now : Infinity;
    });
    for (const f of figures) l.figures.add(f);
    const seen = new IntersectionObserver((entries) => {
      for (const e of entries) figures[cells.indexOf(e.target as HTMLElement)]!.shown = e.isIntersecting;
      if (!stopped.current) l.wake();
    });
    for (const c of cells) seen.observe(c);
    loop.current = l;
    l.wake();
    return () => {
      l.stop();
      seen.disconnect();
      sized.disconnect();
    };
  }, []);
  // (A window open over the display: it holds its pose until the window closes.)
  const stopped = useRef(false);
  useLayoutEffect(() => {
    stopped.current = !!open || !!got;
    if (stopped.current) loop.current?.stop();
    else loop.current?.wake();
  }, [open, got]);
  const show = (what: ChampionId | "odds" | "free odds" | "buy") => (play("menuSelect"), setOpen(what));
  const close = () => setOpen(null);
  return (
    <div class="champions-tab" ref={root}>
      {profile?.locker?.welcome?.capsule && !got?.noTrade && <WelcomeCapsule xp={profile.xp ?? 0} onOdds={() => show("free odds")} onGave={(g) => setGot({ ...g, noTrade: true })} />}
      <section class="ct-buy" aria-label={t("champions.one")}>
        <h2>{t("champions.one")}</h2>
        <p>{t("champions.inColor")}</p>
        <button type="button" class="shop-price" disabled={!!why} aria-label={`${t("shop.price", { n: priceNow("champion") })}${why ? `. ${why}` : ""}`} onClick={() => show("buy")}>
          <Coin />
          <b>{priceNow("champion")}</b>
        </button>
        <span class="ct-soon">{why ?? "\u00a0"}</span>
        <button type="button" class="ct-odds-open" onClick={() => show("odds")}>
          {t("champions.showOdds")}
        </button>
      </section>
      <div class="ct-row">
        {ids.map((id) => (
          <button type="button" key={id} class="ct-champion" data-id={id} aria-label={t("champions.preview", { name: named(id) })} onClick={() => show(id)}>
            <span class="ct-figure">
              <canvas width={W} height={H} aria-hidden="true" />
            </span>
            <strong>{CHAMPION_VOICES[id].title}</strong>
          </button>
        ))}
      </div>
      {open === "odds" || open === "free odds" ? (
        // (Yours now: a champion or color you have all of is at 0%. With nothing on sale, those of everyone on show.)
        <OddsPop roll={open === "free odds" ? freeRoll() : championsOnSale() ? championRoll() : ON_SHOW} onClose={close} />
      ) : open === "buy" ? (
        <ChampionBuyPop onClose={close} onGot={(g) => (setOpen(null), isChampion(g.champion) && setGot({ champion: g.champion, chroma: g.chroma }))} />
      ) : (
        open && <Preview id={open} pictures={pictures} onClose={close} />
      )}
      {got && <ChampionGot {...got} onDone={() => (got.noTrade && void capsuleShown(), setGot(null))} />}
    </div>
  );
}

function OddsPop({ roll, onClose }: { roll: readonly string[]; onClose: () => void }) {
  const odds = championOdds(championsOwned(), roll);
  const list = (title: string, rows: readonly { name: string; chance: number }[]) => (
    <section>
      <h3>{title}</h3>
      <dl>
        {rows.map((r) => (
          <div key={r.name}>
            <dt>{r.name}</dt>
            <dd>{percent(Number((100 * r.chance).toFixed(2)))}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
  return (
    <ShopPop label={t("champions.odds")} class="ct-odds" onClose={onClose}>
      <BackStep onClose={onClose} />
      <h2 class="ff-title shop-pop-title">{t("champions.odds")}</h2>
      <div class="ct-odds-lists">
        {list(t("champions.title"), odds.champions.map((c) => ({ name: isChampion(c.id) ? CHAMPION_VOICES[c.id].title : c.id, chance: c.chance })))}
        {list(t("champions.colors"), odds.chromas.map((c) => ({ name: colorWord(c.id), chance: c.chance })))}
      </div>
      <p>{t("champions.again")}</p>
      <div class="locker-dialog-actions">
        <button type="button" class="ff-button small" autoFocus onClick={onClose}>
          <Fit k="common.ok" />
        </button>
      </div>
    </ShopPop>
  );
}

/** Drops the pictures of every look but the display's, the worn champion's and the one shown (`ch` in `chroma`), in both colorings. */
function keepLooks(pictures: Pictures, ch?: Character, chroma: ChromaId | null = null) {
  const worn = championWorn();
  const looks = (c: ChromaId | null) => [lookOf(c, "primary"), lookOf(c, "secondary")];
  pictures.keep((who, look) => look === undefined || (who === ch && looks(chroma).includes(look)) || (!!worn && isChampion(worn.champion) && who === CHAMPIONS[worn.champion].ch && looks(worn.chroma).includes(look)));
}

function Preview({ id, pictures, onClose }: { id: ChampionId; pictures: Pictures; onClose: () => void }) {
  const { ch } = CHAMPIONS[id];
  const stage = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const fx = useRef<SVGSVGElement>(null);
  const him = useRef<{ figure: Figure; loop: Loop } | null>(null);
  // (His longer moves put together one at a time once his window is up, as he stands: his Last Stand's, made as it was tapped, was a 50 ms
  // frame. Never with the tab, which opened 0.65 s later. Dec 22.)
  useEffect(() => {
    const jobs = ["leap", "lastStand", "rise"];
    const timer = setInterval(() => (jobs.length ? void ch.anims[jobs.shift()!]?.frames : clearInterval(timer)), 60);
    return () => clearInterval(timer);
  }, [ch]);
  const [playing, setPlaying] = useState<MoveId | null>(null);
  // (He opens in the look you wear him in, else his original colors.)
  useAccount();
  const owned = championsOwned();
  const worn = championWorn();
  const [on, setOn] = useState<ChampionWorn>(() => (worn?.champion === id ? worn : { champion: id, chroma: null, colors: "primary" }));
  const inUse = worn?.champion === id && worn.chroma === on.chroma && worn.colors === on.colors;
  useLayoutEffect(() => {
    const el = stage.current!;
    // (His feet's floor is 22 px up, champions-tab.css; over his frame, room for the highest of their leaps.)
    const size = () => el.style.setProperty("--ct-s", String(crisp(Math.min(el.clientWidth / (2 * REACH), (el.clientHeight - 22) / (H - 4 + HEADROOM)))));
    size();
    const sized = new ResizeObserver(size);
    sized.observe(el);
    const still = reducedMotion();
    const figure = new Figure(canvas.current!, pictures, id, ch, 0, true, still, () => setPlaying(null), (look, clip, t) => drawEffect(fx.current!, CHAMPIONS[id], look, clip, t, !still));
    const loop = new Loop();
    figure.look = lookOf(on.chroma, on.colors);
    loop.figures.add(figure);
    him.current = { figure, loop };
    loop.wake();
    warmChampion(id);
    return () => {
      loop.stop();
      sized.disconnect();
    };
  }, []);
  // (The rest of his pictures in the chroma he shows, in both colorings, made a little each frame while he stands: a tap finds its own
  // ready, or makes them.)
  useEffect(() => {
    const all = framesOf(ch, MOVES.map((m) => m.id));
    // (Of the other colors tried, only the one you wear stays: a color's pictures are about 14 MB.)
    keepLooks(pictures, ch, on.chroma);
    return inSlices(([on.colors, swapped(on.colors)] as const).flatMap((c) => all.map((f) => () => void pictures.of(ch, f, lookOf(on.chroma, c)))), 4);
  }, [on.chroma]);
  useEffect(() => () => keepLooks(pictures), []);
  const tap = (move: MoveId) => {
    setPlaying(move);
    him.current!.figure.play(move, performance.now());
    him.current!.loop.wake();
  };
  const pick = (chroma: ChromaId | null, colors: ChampionColors) => {
    setOn({ champion: id, chroma, colors });
    him.current!.figure.look = lookOf(chroma, colors);
    him.current!.loop.wake();
  };
  const { title } = CHAMPION_VOICES[id];
  return (
    <ShopPop label={title} class="ct-preview" onClose={onClose}>
      <BackStep onClose={onClose} />
      <h2 class="ff-title shop-pop-title">{title}</h2>
      <div class="ct-stage" ref={stage}>
        <canvas ref={canvas} width={W} height={H} data-look={lookOf(on.chroma, on.colors) ?? ""} role="img" aria-label={title} />
        <svg ref={fx} class="ct-fx" aria-hidden="true" />
      </div>
      <div class="ct-moves" role="group" aria-label={t("champions.moves")}>
        {MOVES.map((m) => (
          <button type="button" key={m.id} class={`ff-button small${playing === m.id ? " on" : ""}`} aria-pressed={playing === m.id} onClick={() => tap(m.id)}>
            <Fit k={m.name} />
          </button>
        ))}
      </div>
      <ChampionColorsPick champion={id} owned={owned} chroma={on.chroma} colors={on.colors} onPick={pick} />
      <div class="ct-foot">
        <button type="button" class="ff-button small" disabled={inUse || !ownsChampion(owned, id, on.chroma)} onClick={() => (play("menuSelect"), void wear(on).catch(() => undefined))}>
          <Go />
          <Fit k={inUse ? "champions.inUse" : "champions.use"} />
        </button>
        <button type="button" class="ff-button small" autoFocus onClick={onClose}>
          <Go />
          <Fit k="common.close" />
        </button>
      </div>
    </ShopPop>
  );
}
