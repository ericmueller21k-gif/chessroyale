/** The champion's opening as scenes (scenes.ts `champion-open*`, scene-views.tsx) and by its address, `?champion-open=ninja:opal`. */
import { useState } from "preact/hooks";
import { isChroma, type ChromaId } from "@chessroyale/core";
import { DEFAULT_CHAMPION, isChampion, type ChampionId } from "../characters/champion-voices.ts";
import { unlockAudio } from "../sound.ts";
import { ChampionOpen } from "./ChampionOpen.tsx";
import { OPEN } from "./timeline.ts";

/** The champion and color the address names; one it doesn't know, or the God King (he's never opened), is the Ninja in Opal. */
export function openAsked(search: string): { champion: ChampionId; chroma: ChromaId } {
  const [champion, chroma] = (new URLSearchParams(search).get("champion-open") ?? "").split(":");
  return { champion: isChampion(champion) && champion !== DEFAULT_CHAMPION ? champion : "ninja", chroma: isChroma(chroma) ? chroma : "opal" };
}

export const OPEN_STILLS = { pawn: OPEN.stir2At + 250, lift: OPEN.looseAt + 330, end: OPEN.endAt } as const;

/** Playing: after Done, a button plays it again (with sound: a browser plays none before a first tap). */
export function ChampionOpenScene({ still }: { still?: number }) {
  const [run, setRun] = useState(1);
  const [up, setUp] = useState(true);
  const asked = openAsked(location.search);
  if (up) return <ChampionOpen key={run} {...asked} still={still} onDone={() => setUp(false)} />;
  return (
    <div class="screen" style={{ display: "grid", placeItems: "center", minHeight: "100dvh" }}>
      <button
        type="button"
        class="ff-button"
        data-testid="champion-open-again"
        onClick={() => {
          unlockAudio();
          setRun((n) => n + 1);
          setUp(true);
        }}
      >
        ▶ Play again
      </button>
    </div>
  );
}
