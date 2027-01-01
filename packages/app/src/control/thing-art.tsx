import { useLayoutEffect, useRef } from "preact/hooks";
import type { JSX } from "preact";
import { bossCrateDef, crateDef, isChroma, shopItem, type ControlGroup, type ControlThing, type CrateLook } from "@chessroyale/core";
import { CHAMPIONS } from "../characters/champions-all.ts";
import type { ChampionId } from "../characters/champion-voices.ts";
import { chromaLook } from "../characters/champion-chromas.ts";
import { renderFrame } from "../characters/sprite.ts";
import { Coin } from "../components/Coin.tsx";
import { BetaCrateArt, BossCrateArt, ClausCrateArt, HunchessCrateArt, KeyArt, MythicCrateArt, SpringCrateArt, WinterCrateArt } from "../components/Items.tsx";
import { TokenArt } from "../components/TokenArt.tsx";
import { Art } from "./parts.tsx";

/** Each thing's own picture, as the game draws it. */
const CRATES: Record<CrateLook, () => JSX.Element> = { winter: WinterCrateArt, beta: BetaCrateArt, spring: SpringCrateArt, hunchess: HunchessCrateArt, mythic: MythicCrateArt, claus: ClausCrateArt };

function Champion({ id, chroma }: { id: string; chroma?: string }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const ch = CHAMPIONS[id as ChampionId]?.ch;
  useLayoutEffect(() => {
    if (!ch) return;
    const r = renderFrame(ch, ch.anims.idle!.frames[0]!, { look: isChroma(chroma) ? chromaLook(chroma, "primary") : undefined });
    canvas.current!.getContext("2d")!.putImageData(new ImageData(new Uint8ClampedArray(r.data), r.w, r.h), 0, 0);
  }, [ch, chroma]);
  return <canvas ref={canvas} class="champ" width={ch?.w ?? 1} height={ch?.h ?? 1} aria-hidden="true" />;
}

/** A coin-shop board or look, by its own colors. */
const Board = ({ id }: { id: string }) => {
  const hexes = Object.values(shopItem(id)?.look ?? {}).filter((c) => /^#[0-9a-f]{6}$/i.test(c));
  return (
    <svg viewBox="0 0 4 4" class="bd" aria-hidden="true" shape-rendering="crispEdges">
      {Array.from({ length: 16 }, (_, i) => (
        <rect key={i} x={i % 4} y={i >> 2} width="1" height="1" fill={hexes[((i % 4) + (i >> 2)) % 2] ?? hexes[0] ?? "#999"} />
      ))}
    </svg>
  );
};

/** `color`, `color2`, `purity`: as picked, else the thing's own first color. */
export function ThingArt({ f, color, color2, purity = 82, seed }: { f: Pick<ControlThing, "kind" | "id" | "color" | "colors">; color?: string; color2?: string; purity?: number; seed?: number }) {
  const c = color ?? f.color ?? f.colors?.[0]?.id;
  switch (f.kind) {
    case "item":
      return <Art def={f.id} color={c} color2={color2 ?? "emerald"} blemish={100 - purity} seed={seed} />;
    case "champion":
      return <Champion id={f.id} chroma={c} />;
    case "crate": {
      const boss = bossCrateDef(f.id);
      const Crate = CRATES[crateDef(f.id)?.look ?? "winter"];
      return <span class="art">{boss ? <BossCrateArt boss={boss.boss} /> : <Crate />}</span>;
    }
    case "tokens":
      return (
        <span class="art">
          <TokenArt boss={f.id} />
        </span>
      );
    case "keys":
      return (
        <span class="art">
          <KeyArt />
        </span>
      );
    case "coins":
      return <Coin size={56} />;
    case "board":
      return <Board id={f.id} />;
    case "king":
      return <Art def="little-crown" color="yellow" />;
    case "chat":
      return <Art def="folio-crane" color="pearl" bare />;
  }
}

const TAB: Record<ControlThing["kind"], ControlGroup> = { item: "items", coins: "coins", crate: "crates", keys: "crates", tokens: "crates", champion: "champions", board: "boards", king: "boards", chat: "boards" };
/** A thing as Give's address has it. */
export const pickOf = (f: Pick<ControlThing, "kind" | "id">): { kind: ControlGroup; pick: string } => ({ kind: TAB[f.kind], pick: `${f.kind}.${f.id}` });
