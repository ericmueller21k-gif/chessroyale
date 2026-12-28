/**
 * Wearing a champion you own (Eric, Dec 21; docs/areas/shop.md, "Champions"): the colors to pick from, used by the Shop's preview and the
 * locker, and the locker's Champions tab. What's worn is on your account (wear.ts); in a boss battle only you see it, and a 1 v 1's opponent does as you win.
 */
import { useLayoutEffect, useRef } from "preact/hooks";
import { CHROMAS, championTradeable, ownsChampion, type ChampionColors, type ChampionCopy, type ChampionWorn, type ChromaId } from "@chessroyale/core";
import { championWorn, championsOwned } from "../account.ts";
import { chromaLook } from "../characters/champion-chromas.ts";
import { CHAMPION_VOICES, DEFAULT_CHAMPION, isChampion, type ChampionId } from "../characters/champion-voices.ts";
import { CHAMPIONS } from "../characters/champions-all.ts";
import { GOD_KING } from "../characters/god-king.ts";
import { renderFrame } from "../characters/sprite.ts";
import { GodKingSprite } from "../components/GodKing.tsx";
import { play } from "../sound.ts";
import { NotTradeable } from "../screens/Crates.tsx";
import { useAccount } from "../screens/Profile.tsx";
import { championsOnSale, wear } from "./wear.ts";
import { Fit } from "../components/Fit.tsx";
import { t } from "../i18n/index.ts";
import { colorWord } from "../i18n/shop-parts.tsx";
import "./champion-wear.css";

/** A champion you own and can wear: null for one this app doesn't know yet (it loaded before he was added). */
const known = (on: ChampionWorn | null): (ChampionWorn & { champion: ChampionId }) | null => (on && isChampion(on.champion) && on.champion !== DEFAULT_CHAMPION ? { ...on, champion: on.champion } : null);

export const swapped = (c: ChampionColors): ChampionColors => (c === "primary" ? "secondary" : "primary");

/**
 * His original colors and every chroma as dots, the picked one's name over them; one you don't have is greyed. Beside the name, "Swap colors" turns the picked one to its
 * other coloring. `champion` null (the God King): all greyed, he has only his own. `tryAll` (the Shop's preview, Eric, Dec 28): one you
 * don't have can be picked too, to look at; it's only dimmer than yours.
 */
export function ChampionColorsPick({ champion, owned, chroma, colors, tryAll = false, onPick }: { champion: ChampionId | null; owned: readonly ChampionCopy[]; chroma: ChromaId | null; colors: ChampionColors; tryAll?: boolean; onPick: (chroma: ChromaId | null, colors: ChampionColors) => void }) {
  const tap = (c: ChromaId | null, to: ChampionColors) => (play("menuSelect"), onPick(c, to));
  return (
    <div class="champ-colors">
      <div class="champ-colors-head">
        <span class="champ-colors-name">
          <strong>{t("champions.colors")}</strong>
          <span>{!champion ? "" : chroma ? colorWord(chroma) : t("champions.original")}</span>
        </span>
        <button type="button" class="ff-button small" disabled={!champion} onClick={() => tap(chroma, swapped(colors))}>
          <Fit k="champions.swap" />
        </button>
      </div>
      <div class="champ-colors-list" role="radiogroup" aria-label={t("champions.colors")}>
        {[null, ...CHROMAS].map((c) => {
          const on = !!champion && chroma === (c?.id ?? null);
          const mine = !c || (!!champion && ownsChampion(owned, champion, c.id));
          const name = c ? colorWord(c.id) : t("champions.original");
          return (
            <button
              type="button"
              role="radio"
              key={c?.id ?? "original"}
              data-chroma={c?.id ?? "original"}
              aria-label={tryAll && !mine ? `${name}, ${t("champions.unowned")}` : name}
              title={name}
              aria-checked={on}
              class={`champ-color${on ? " on" : ""}${mine ? "" : " unowned"}`}
              disabled={!champion || (!mine && !tryAll)}
              onClick={() => tap(c?.id ?? null, colors)}
            >
              <i class={c ? "" : "original"} style={c ? { background: c.hex2 ? `linear-gradient(135deg, ${c.hex} 30%, ${c.hex2} 70%)` : c.hex } : undefined} />
            </button>
          );
        })}
      </div>
    </div>
  );
}

/** A champion standing still, in the colors asked for. One whose drawing fails leaves his place empty: he never breaks the page. */
function ChampionStill({ id, chroma, colors }: { id: ChampionId; chroma: ChromaId | null; colors: ChampionColors }) {
  const cv = useRef<HTMLCanvasElement>(null);
  useLayoutEffect(() => {
    const { ch } = CHAMPIONS[id];
    const g = cv.current?.getContext("2d");
    try {
      const r = renderFrame(ch, ch.anims.idle!.frames[0]!, { look: chroma ? chromaLook(chroma, colors) : colors === "secondary" ? "black" : undefined });
      g?.putImageData(new ImageData(new Uint8ClampedArray(r.data), r.w, r.h), 0, 0);
    } catch {
      g?.clearRect(0, 0, GOD_KING.w, GOD_KING.h);
    }
  }, [id, chroma, colors]);
  return <canvas ref={cv} class="champ-still" width={GOD_KING.w} height={GOD_KING.h} aria-hidden="true" />;
}

/** The locker's window on its Champions tab: the one you wear, standing. (Its key: a new pick shows at once, not at his next frame.) */
export function LockerChampion() {
  useAccount();
  const on = championWorn();
  return (
    <span class="locker-champion">
      <GodKingSprite key={on ? `${on.champion}:${on.chroma}:${on.colors}` : DEFAULT_CHAMPION} side="w" />
    </span>
  );
}

/**
 * The locker's Champions tab: the God King and the champions you own. A tap wears one from your next boss battle on, as a tap on a board
 * does. The worn one's colors come first, by his window, so you see him as you pick on a phone. (A pick that isn't saved puts back what the account has: wear.ts.)
 */
export function LockerChampions({ onShop }: { onShop?: () => void }) {
  useAccount();
  const owned = championsOwned();
  const worn = championWorn();
  const on = known(worn);
  const pick = (next: ChampionWorn | null) => void wear(next).catch(() => undefined);
  const mine = (Object.keys(CHAMPION_VOICES) as ChampionId[]).filter((id) => id === DEFAULT_CHAMPION || ownsChampion(owned, id, null));
  return (
    <div class="locker-champions">
      <p class="muted small">
        {t("champions.pick")} {championsOnSale() ? "" : `${t("champions.notOnSale")} `}
        {onShop && (
          <button type="button" class="link-button" disabled={!championsOnSale()} onClick={onShop}>
            {t("champions.get")}
          </button>
        )}
      </p>
      <ChampionColorsPick champion={on?.champion ?? null} owned={owned} chroma={on?.chroma ?? null} colors={on?.colors ?? "primary"} onPick={(chroma, colors) => on && pick({ champion: on.champion, chroma, colors })} />
      <div class="champ-list" role="radiogroup" aria-label={t("champions.title")} style={`--letters:${Math.max(...mine.map((id) => CHAMPION_VOICES[id].title.length))}`}>
        {mine.map((id) => {
          const here = (on?.champion ?? DEFAULT_CHAMPION) === id;
          return (
            <button
              type="button"
              role="radio"
              key={id}
              data-champion-pick={id}
              aria-checked={here}
              class={`bcol-opt${here ? " on" : ""}`}
              onClick={() => {
                play("menuSelect");
                if (!here) pick(id === DEFAULT_CHAMPION ? null : { champion: id, chroma: null, colors: "primary" });
              }}
            >
              <span class="champ-tile">
                <ChampionStill id={id} chroma={here ? (on?.chroma ?? null) : null} colors={here ? (on?.colors ?? "primary") : "primary"} />
              </span>
              <strong>{CHAMPION_VOICES[id].title}</strong>
              {/* (True of every copy of his you have, as a stack's. Its place is always there, so every tile is the same height.) */}
              <span class="bcol-trade">{id !== DEFAULT_CHAMPION && owned.every((o) => o.champion !== id || !championTradeable(o)) ? <NotTradeable /> : null}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
