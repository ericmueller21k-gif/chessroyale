import { useState } from "preact/hooks";
import { ChampDeck } from "./ChampDeck.tsx";
import { READY, type Places } from "./deck.ts";

/** The page where you pick your ten (scenes.ts), two of them the same and two places empty. Nothing is kept. */
export function ChampsScene() {
  const [deck, setDeck] = useState<Places>(() => [...READY.slice(0, 7), "grex", null, null]);
  return <ChampDeck deck={deck} onDeck={setDeck} onBack={() => {}} />;
}
