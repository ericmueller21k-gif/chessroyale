import { useEffect, useRef, useState } from "preact/hooks";
import { openPacks, PACK, type CardId } from "@chessroyale/chess/rush";
import { tierInfo } from "@chessroyale/core";
import { useInnerStep } from "../back-steps.ts";
import { BackButton } from "../components/FrontDoor.tsx";
import { useMedia } from "../hooks.ts";
import { playOnTap } from "../sound.ts";
import { CardFace } from "./CardFace.tsx";
import { seedNow } from "./battle-place.tsx";
import { cardOf } from "./cards.ts";

const PACKS = PACK.count;
const PACK_SIZE = PACK.common + PACK.uncommon + PACK.rare;

/** Five tall cards side by side fit from the width the front door's frame comes at; under it they're five rows. */
const TALL = "(min-width: 1024px)";

/**
 * Ten packs: a tap turns a pack's five cards over, the next tap brings the next pack's. "Open all" goes straight to the end, where the ten
 * best cards show, one a pack. The cards are kept with the first tap (`onOpened`), so leaving half way loses none. `packs` and `at`: a
 * scene's packs, and the one it's at.
 */
export function PacksView({ onBack, onOpened, onDeck, packs: given, at = 0 }: { onBack: () => void; onOpened: (cards: CardId[]) => void; onDeck: () => void; packs?: CardId[][]; at?: number }) {
  useInnerStep(onBack);
  const [packs] = useState(() => given ?? openPacks(seedNow()));
  /** How many packs are open: the last of them is on the table (0: the first, still face down). Past the last, the best ten. */
  const [opened, setOpened] = useState(at);
  const told = useRef(at > 0);
  const tall = useMedia(TALL);
  const done = opened > PACKS;
  const go = (to: number) => {
    if (!told.current) onOpened(packs.flat());
    told.current = true;
    playOnTap("select");
    setOpened(to);
  };
  // (The keyboard's: the button that's the page's next step has the focus.)
  const next = useRef<HTMLButtonElement>(null);
  useEffect(() => next.current?.focus({ preventScroll: true }), []);
  const best = packs.map((p) => p.at(-1)!);
  const shown = packs[Math.max(opened, 1) - 1];
  const turn = () => (done ? onDeck() : go(opened + 1));
  return (
    <div class="fd-page rk-page rk-packs">
      <header class="fd-page-head">
        <BackButton onClick={onBack} />
        <h1>{done ? "Your 10 best cards" : `Pack ${Math.max(opened, 1)} of ${PACKS}`}</h1>
        <span class="fd-head-spacer" />
      </header>
      <ol class="rk-pips" aria-hidden="true">
        {best.map((id, i) => (
          <li key={i} class={i < opened ? "on" : ""} style={{ "--rar": tierInfo(cardOf(id)!.rarity).color }} />
        ))}
      </ol>
      {done ? (
        <div class="rk-table rk-best">
          {best.map((id, i) => (
            <CardFace key={i} card={cardOf(id)!} shape="mini" />
          ))}
        </div>
      ) : (
        // (The whole table is the tap, for a mouse or a thumb; the button under it says the same.)
        <div class={`rk-table ${tall ? "rk-five" : "rk-rows"}`} onClick={turn}>
          {Array.from({ length: PACK_SIZE }, (_, i) => (
            <span key={`${opened}-${i}`} class={`rk-flip${opened ? " turned" : ""}`} style={{ "--i": i }}>
              {opened ? <CardFace card={cardOf(shown![i]!)!} shape={tall ? "tall" : "row"} /> : <span class="rc rc-back" />}
            </span>
          ))}
        </div>
      )}
      <div class="rk-two rk-foot">
        <button type="button" class="btn btn-secondary" disabled={done} onClick={() => go(PACKS + 1)}>
          Open all
        </button>
        <button type="button" class="btn btn-primary" ref={next} onClick={turn}>
          {done ? "My deck" : !opened ? "Open pack" : opened < PACKS ? "Next pack" : "See the best"}
        </button>
      </div>
    </div>
  );
}
