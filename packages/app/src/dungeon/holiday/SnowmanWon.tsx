/**
 * The Abominable Snowman comes out as your champion, over the maze, after the golden present's words (Eric, Dec 27; docs/areas/
 * snowman-quest.md): the champions' own opening, a chunk of its own, asked for as the maze learns you have him.
 */
import { useEffect, useState } from "preact/hooks";
import type { ChampionCopy } from "@chessroyale/core";
import { isChampion } from "../../characters/champion-voices.ts";
import { lazyGroup } from "../../lazy.tsx";

const shown = lazyGroup(() => import("../../champion-shop/ChampionGot.tsx"), ["champions", "locker", "shop"]);
const ChampionGot = shown.screen("ChampionGot", null);

/** `up`: he may come out now. `onUp`: whether he's on screen (nothing under him moves then). `onSeen`: watched to the end. */
export function SnowmanWon({ got, up, onUp, onSeen }: { got: ChampionCopy; up: boolean; onUp: (on: boolean) => void; onSeen: () => void }) {
  const [out, setOut] = useState(false);
  const [here, setHere] = useState(false);
  useEffect(() => {
    let alive = true;
    // (The opening's own file too. One that doesn't come: ChampionGot's plain window says who you got.)
    void shown.preload().then(async (m) => (await m?.loadOpening(), alive && !!m && setHere(true)));
    return () => void (alive = false);
  }, []);
  useEffect(() => {
    if (up && here && !out) setOut(true);
  }, [up, here]);
  useEffect(() => {
    if (!out) return;
    onUp(true);
    return () => onUp(false);
  }, [out]);
  return out && isChampion(got.champion) ? <ChampionGot champion={got.champion} chroma={got.chroma} roll={[got.champion]} noTrade won onDone={onSeen} /> : null;
}
