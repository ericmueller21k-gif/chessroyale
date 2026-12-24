import { useEffect, useLayoutEffect, useRef, useState } from "preact/hooks";
import { KING_ATTACK } from "@chessroyale/chess";
import type { GameView } from "../game.ts";
import { drawnBox } from "../screens/TowerBar.tsx";
import { bodyHeight } from "../characters/body.ts";
import { bossKitOf, liveKingAttack, placeFacing } from "../characters/kits.ts";
import { turned } from "../characters/sprite-kit.ts";
import { pawnLook } from "../looks.ts";
import { questsForYou } from "../quests.ts";
import { BossCharacter, bossStage, resultFigures } from "./BossCharacter.tsx";
import { YourPawn } from "./BossDock.tsx";
import { SpriteAnim } from "./BossEffect.tsx";

/**
 * A boss battle's result (Eric, Nov 9: "get rid of the king in the victory and defeat screen entirely … it always shows our pawn
 * piece and the boss. And then if we lost, it shows him … attack animation on us"; docs/decisions/2026-11-09-boss-result-v2.md):
 * one row, the boss on the left (his bow, his line in his bubble) and your pawn on the right, facing him. Victory, defeat or a draw,
 * alone or in a raid, after a Last Stand too; no God King. On the end screen (Nov 20) it's the middle of the rewards: the XP number
 * above it, the XP bar under it, and your pawn hops as a level is reached (`hopAt`).
 *
 * A loss: the boss plays his attack on a king (his kit's `kingAttack`, the one the board plays at his mate: KingAttack.tsx) where he
 * stands, from his landing to his laugh (KING_ATTACK.landAt to leaveAt: he's already here, so no drop-in and no leap off), his
 * usual figure hidden meanwhile; your pawn jolts back and flashes at each lash (the king's jolt and flash at a mate, in CSS). Then
 * his usual figure again (his victory). A win: his defeat as before. A draw: both stand.
 */

/** When the attack starts after the screen shows (ms): a beat to take in the screen first. */
const ATTACK_DELAY_MS = 250;
/** How long it plays here: from his landing to his laugh's end. */
export const RESULT_ATTACK_MS = KING_ATTACK.leaveAt - KING_ATTACK.landAt;

/** His body and the rows under his feet are never drawn less tall than this on a phone (px; Dec 6, a 640 px tall window's). */
const MIN_BODY_PX = 54;
/** Two quest rows' room is kept from the start, so nothing moves as the quests come (more are rare: Play again is then a scroll away). */
const QUEST_ROWS = 2;

/**
 * On a phone the pair gives up only the height still missing for Play again to be whole on the screen, after the gaps, the coin strip and
 * the quests card have (end-screen.css): his scale at most `--rd-kh`, from everything else's height down to that button (Dec 24).
 */
function usePairFit(rows: number, below: number, body: number) {
  const row = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const el = row.current!;
    const screen = el.closest<HTMLElement>(".screen");
    const head = screen?.querySelector(".es-head");
    if (!screen || !head) return;
    const px = (e: Element, name: string) => parseFloat(getComputedStyle(e).getPropertyValue(name)) || 0;
    const fit = () => {
      const play = screen.querySelector(".actions .btn-primary");
      if (innerWidth >= 900 || !play) return el.style.removeProperty("--rd-kh");
      const card = screen.querySelector(".es-quests");
      const two = card && questsForYou() !== false ? px(card, "padding-top") + px(card, "padding-bottom") + QUEST_ROWS * px(card, "grid-auto-rows") + (QUEST_ROWS - 1) * px(card, "row-gap") : 0;
      const wait = card ? Math.max(0, two - card.getBoundingClientRect().height) : 0;
      const top = screen.getBoundingClientRect().top + scrollY + px(screen, "padding-top");
      const rest = top + play.getBoundingClientRect().bottom - head.getBoundingClientRect().top - el.getBoundingClientRect().height + wait;
      const room = innerHeight - 4 - rest - px(el.querySelector(".boss-char")!, "margin-top");
      // (The row's foot keeps his frame's rows under his feet, less the gap under it: end-screen.css.)
      const k = Math.min(room / rows, (room + px(el, "--es-gap")) / (rows + below));
      el.style.setProperty("--rd-kh", String(Math.max(MIN_BODY_PX / (body + below), k)));
    };
    fit();
    const ro = new ResizeObserver(fit);
    for (const e of [head, el.closest(".es-rewards")!]) ro.observe(e);
    addEventListener("resize", fit);
    return () => {
      ro.disconnect();
      removeEventListener("resize", fit);
    };
  }, [rows, below, body]);
  return row;
}

export function ResultDuo({ match, result, hopAt = 0 }: { match: GameView; result: "crowd" | "boss" | "draw"; hopAt?: number }) {
  const boss = match.boss!;
  // (The kit of the form he's in: the Hidden Boss's child has no attack, so none on his loss screen.)
  const kit = bossKitOf(boss);
  // (Once per screen: decided as it first draws.)
  const [at] = useState(() => Date.now() + ATTACK_DELAY_MS);
  // (As his figure is drawn here: Armored Birdie's, Chandy's at his rifle's stage. Decided once per screen.)
  const [ka] = useState(() => (result === "boss" && kit ? liveKingAttack(kit, boss, at, bossStage(match.phase, boss)) : undefined));
  const [stage, setStage] = useState<"wait" | "on" | "done">(ka ? "wait" : "done");
  useEffect(() => {
    if (!ka) return;
    const on = setTimeout(() => setStage("on"), Math.max(0, at - Date.now()));
    const off = setTimeout(() => setStage("done"), Math.max(0, at + RESULT_ATTACK_MS - Date.now()));
    return () => {
      clearTimeout(on);
      clearTimeout(off);
    };
  }, []);
  // His attack faces our right unless drawn facing left (`facesLeft`): then mirrored about his feet, or turned if he has writing
  // on him (Big Boy's shirt), as on the board.
  const mirrored = !!ka?.facesLeft;
  const reads = mirrored && !!ka?.ch.reads?.length;
  const ch = ka ? (reads ? turned(ka.ch) : ka.ch) : undefined;
  const attacking = stage === "on" && !!ka && !!ch;
  // (The pawn's jolts, by CSS, from the first lash: its delay from its first drawing, decided once, so a redraw never moves it.)
  const [lashIn] = useState(() => at + (KING_ATTACK.lashAt - KING_ATTACK.landAt) - Date.now());
  // (How far right of his feet he's drawn in any figure this result shows him in, his frame's px: the row's gap keeps 16 px from it to
  // your pawn, end-screen.css. Mirrored where his place turns him, as BossCharacter draws him.)
  // (Only the figures this result shows him in, read from the end beat BossCharacter plays (`resultFigures`): its moment and its loop,
  // his idle too. Chandy's victory reaches far less right than his fall, so the row needn't keep room for a figure he never shows: Dec 5.
  // A hand-kept list here missed a draw's smug look, Wrangler's taunt, whose lasso came 12.5 px from your pawn: Dec 5.)
  const shows = kit ? [...new Set([kit.anims.idle ?? "idle", ...resultFigures(kit, result)])] : [];
  // (Keyed by the figure, not only the name: the Hidden Boss's child and the man are measured apart.)
  const fig = kit ? drawnBox(`${boss.name}|${kit.ch.id}`, kit.ch, shows) : null;
  const turn = !!kit && placeFacing(kit, kit.ch, "results").mirror;
  const reach = kit && fig ? (turn ? kit.ch.foot[0] - fig.left : fig.right - kit.ch.foot[0]) : 0;
  // (And how far left of them, his props included (Chandy's rifle, Wrangler's rope): the row stands his whole drawing in its half, end-screen.css.)
  const back = kit && fig ? (turn ? fig.right - kit.ch.foot[0] : kit.ch.foot[0] - fig.left) : 0;
  // (On a loss, his attack too: how far left of his feet its frames are drawn, mirrored as it's drawn here, so the row stands it inside the
  // 16 px gutter as it does his figure. Dec 6: Hollow's, Big Boy's, Grex's, Smudgy's, Timber's and Wrangler's painted up to the screen's edge.)
  const hit = ka && ch ? drawnBox(`${boss.name}|attack|${ch.w}x${ch.h}${reads ? "|turned" : ""}`, ch, ka.anim) : null;
  const hitBack = hit && ch ? (mirrored && !reads ? hit.right - ch.foot[0] : ch.foot[0] - hit.left) : 0;
  const below = kit ? kit.ch.h - kit.ch.foot[1] : 0;
  const top = kit ? drawnBox(`${boss.name}|${kit.ch.id}`, kit.ch, kit.anims.idle ?? "idle").top : 0;
  const body = kit ? bodyHeight(kit.ch, kit.anims.idle ?? "idle") : 70;
  // (The Hidden Boss's box keeps his frame's empty rows over his head and is at least 172 px at 1.25: end-screen.css, `.ch-recluse`.)
  const feet = kit?.ch.foot[1] ?? 70;
  const row = usePairFit(kit?.ch.id.startsWith("recluse") ? Math.max(172 / 1.25, feet) : feet - top, below, body);
  // (`--rd-bh`: his body's height from his head to his feet, his frame's px: your pawn is drawn at 3/4 of it, Eric, Dec 5.)
  // (The row's room: the XP bar's width, a container its places are worked out in. Eric, Dec 5: docs/decisions/2026-12-05-boss-room-every-size.md.)
  return (
    <div class="rd-room">
      <div
        ref={row}
        class={`results-duo rd-is-${result}${attacking ? " rd-attacking" : ""}`}
        data-attack={ka ? stage : undefined}
        style={{ "--rd-below": below, "--rd-reach": reach, "--rd-l": Math.max(back, hitBack), "--rd-bh": body }}
      >
        {/* (`--rd-below`: his frame's rows under his feet, which hang under his box; the end screen keeps room for them under the row.) */}
        {/* (`--rd-top`: the first drawn row of his idle in his frame: the end screen's box starts at his head, not at the frame's empty top,
            Nov 25. His frame stays anchored at his feet.) */}
        <div class="rd-boss" style={{ "--rd-top": top }}>
          <BossCharacter match={match} place="results" />
          {attacking && (
            <span
              class={`rd-attack${mirrored && !reads ? " flip" : ""}`}
              aria-hidden="true"
              style={{ "--ra-w": ch!.w, "--ra-h": ch!.h, "--ra-fx": ch!.foot[0], "--ra-fy": ch!.foot[1] }}
            >
              <SpriteAnim ch={ch!} anim={ka!.anim} since={at - KING_ATTACK.landAt} sounds={ka!.sounds ?? kit!.sounds} id={`result-${boss.id}`} />
            </span>
          )}
        </div>
        <div class="rd-you">
          <div class={`rd-pawn${ka && stage !== "done" ? " rd-hit" : ""}`} style={ka && stage !== "done" ? { animationDelay: `${Math.round(lashIn)}ms` } : undefined}>
            <YourPawn look={pawnLook({ id: "", isYou: true, isBot: false }).look} side={boss.crowdSide} hopAt={hopAt} />
          </div>
        </div>
      </div>
    </div>
  );
}
