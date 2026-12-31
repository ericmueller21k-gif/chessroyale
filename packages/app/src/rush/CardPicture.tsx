import { useEffect, useLayoutEffect, useRef, useState } from "preact/hooks";
import { BOSS_ROSTER } from "@chessroyale/core";
import type { CardDef } from "@chessroyale/chess/rush";
import { championHere } from "../characters/champions.ts";
import { CHAMPION_VOICES, type ChampionId } from "../characters/champion-voices.ts";
import { portraitName, portraitOf, portraitPixels } from "../characters/portraits.ts";
import { renderFrame } from "../characters/sprite.ts";
import { BossPortrait } from "../components/BossPortrait.tsx";
import { ART, drawFigure, isDrawn } from "./figures/index.ts";

/**
 * A card's picture, from the drawings the game has: a boss's face for his power and all of him for his hero card, a champion whole, and an
 * upgrade's piece in steel or gold.
 */
export function CardPicture({ card }: { card: CardDef }) {
  const boss = BOSS_ROSTER.find((b) => b.id === card.from);
  if (boss) return card.type === "hero" ? <Whole of={() => bossPixels(boss)} /> : <BossPortrait boss={boss} label="" />;
  if (card.from && card.from in CHAMPION_VOICES) return <ChampionPicture id={card.from as ChampionId} />;
  return <PiecePicture card={card} />;
}

interface Pixels {
  w: number;
  h: number;
  data: Uint8ClampedArray;
}

function bossPixels(boss: { name: string }): Pixels | null {
  const name = portraitName(boss);
  const p = portraitOf(name);
  const data = name && portraitPixels(name);
  return p && data ? { w: p.w, h: p.h, data } : null;
}

/** A drawing without the empty room round it, so a small figure in a big frame fills the card as the others do. */
function Whole({ of }: { of: () => Pixels | null }) {
  const cv = useRef<HTMLCanvasElement>(null);
  useLayoutEffect(() => {
    const p = of();
    const c = cv.current;
    if (!p || !c) return;
    let [x0, y0, x1, y1] = [p.w, p.h, 0, 0];
    for (let y = 0; y < p.h; y++)
      for (let x = 0; x < p.w; x++)
        if (p.data[(y * p.w + x) * 4 + 3]) [x0, y0, x1, y1] = [Math.min(x0, x), Math.min(y0, y), Math.max(x1, x + 1), Math.max(y1, y + 1)];
    if (x1 <= x0) return;
    [c.width, c.height] = [x1 - x0, y1 - y0];
    c.getContext("2d")?.putImageData(new ImageData(new Uint8ClampedArray(p.data), p.w, p.h), -x0, -y0);
  }, []);
  return <canvas ref={cv} width={1} height={1} />;
}

/** The champions' files, each loaded the first time a card shows him. */
const FILES = import.meta.glob("../characters/champion-{storm-wizard,ninja,reina,god-queen,goose,bunny,baboon,turtle,sumo,t-rex,octopus,stargazer}.ts");

/** (His place stays empty until his file is here, and if it won't come.) */
function ChampionPicture({ id }: { id: ChampionId }) {
  const [here, setHere] = useState(() => !!championHere(id));
  useEffect(() => {
    if (here) return;
    let live = true;
    void FILES[`../characters/champion-${id}.ts`]?.().then(() => live && setHere(!!championHere(id)), () => undefined);
    return () => void (live = false);
  }, []);
  const ch = championHere(id)?.ch;
  return ch ? <Whole of={() => renderFrame(ch, ch.anims.idle!.frames[0]!) as Pixels} /> : null;
}

/** (Drawn on a canvas with room to spare, two of the screen's pixels to one of its own, then cropped as the others are.) */
function PiecePicture({ card }: { card: CardDef }) {
  const up = card.effects.find((e) => e.do === "upgrade");
  const kind = up && up.kinds !== "all" ? up.kinds[0]! : "pawn";
  const look = up?.stat === "points" || up?.stat === "cost" ? "gold" : "steel";
  return (
    <Whole
      of={() => {
        const c = document.createElement("canvas");
        c.width = c.height = ART * 4;
        const g = c.getContext("2d");
        if (!g || !isDrawn(kind)) return null;
        drawFigure(g, { kind, side: 0, state: "walk", t: 0, px: ART * 2, x: ART * 2, y: ART * 3, up: false, wind: 0, look });
        return { w: c.width, h: c.height, data: g.getImageData(0, 0, c.width, c.height).data };
      }}
    />
  );
}
