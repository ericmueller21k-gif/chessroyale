import { useEffect, useRef, useState } from "preact/hooks";
import { KING_ATTACK, kingAttackHits } from "@chessroyale/chess";
import { FINISHER } from "@chessroyale/core";
import type { GameView } from "../game.ts";
import { drawnBox } from "../screens/TowerBar.tsx";
import { bodyHeight, soleRows } from "../characters/body.ts";
import { bossKitOf, liveKingAttack, placeFacing } from "../characters/kits.ts";
import { turned } from "../characters/sprite-kit.ts";
import { championPicked, isChampionIn } from "../champion-on.ts";
import { reducedMotion } from "../crate-open/CrateOpenStage.tsx";
import { laidDown, takeFinisher } from "../finisher.ts";
import { pawnLook } from "../looks.ts";
import { BossCharacter, beatSeen, bossStage, restsIn, resultFigures } from "./BossCharacter.tsx";
import { YourPawn } from "./BossDock.tsx";
import { SpriteAnim } from "./BossEffect.tsx";
import { Finisher } from "./Finisher.tsx";
import { pxOf, usePhoneRoom } from "./phone-room.ts";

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
 *
 * Boss alone, your champion comes too (`finisher`; Finisher.tsx, Eric, Dec 28), on a layer of his own: a win holds the boss standing until
 * his third hit; a loss leaves your pawn knocked over until he helps it up. Without him (his file or his pictures late), both are as above.
 */

/** When the attack starts after the screen shows (ms): a beat to take in the screen first. */
const ATTACK_DELAY_MS = 250;
/** How long it plays here: from his landing to his laugh's end. */
export const RESULT_ATTACK_MS = KING_ATTACK.leaveAt - KING_ATTACK.landAt;

/** When his last lash's jolt is over (the pawn's, styles.css `rd-knock`: 170 ms each). */
const LASHED_MS = kingAttackHits().at(-1)! + 170 - KING_ATTACK.landAt;

/** The page's side kept free of your pawn as it lies (px). */
const LAID_EDGE_PX = 8;
/** Your pawn's own drawing in its art box (a pawn on a square: end-screen.css), as shares of the box. */
const PAWN_IN_BOX = { left: 0.228, right: 0.772, top: 0.183, bottom: 0.894 };
/** Where your pawn goes as it's knocked over (`fin-down`, finisher.css), from what it wears now. */
function layDown(el: HTMLElement) {
  // (Its jolts are over, and the last one's end would hold its place.)
  el.style.animation = "none";
  const box = el.getBoundingClientRect();
  const art = el.querySelector(".you-pawn-hop")!.getBoundingClientRect();
  const z = box.width / el.offsetWidth || 1;
  // (Its items by their outlines: the shine rolling across one is drawn past its edges.)
  const parts = [...el.querySelectorAll(".avatar svg [stroke]")].filter((g) => !g.closest("defs, clipPath, .item-shine")).map((g) => g.getBoundingClientRect()).filter((r) => r.width);
  const [px, py] = [box.left + box.width / 2, box.bottom];
  const drawn = {
    left: (Math.min(art.left + art.width * PAWN_IN_BOX.left, ...parts.map((r) => r.left)) - px) / z,
    right: (Math.max(art.left + art.width * PAWN_IN_BOX.right, ...parts.map((r) => r.right)) - px) / z,
    top: (Math.min(art.top + art.height * PAWN_IN_BOX.top, ...parts.map((r) => r.top)) - py) / z,
    bottom: (art.top + art.height * PAWN_IN_BOX.bottom - py) / z,
  };
  el.style.transformOrigin = `calc(50% + ${drawn.right.toFixed(1)}px) calc(100% + ${drawn.bottom.toFixed(1)}px)`;
  if (parts.length) el.style.setProperty("--fin-pace", "linear");
  el.style.setProperty("--fin-slide", `${laidDown(drawn, (document.documentElement.clientWidth - LAID_EDGE_PX - px) / z).toFixed(1)}px`);
}

/** His body and the rows under his feet are never drawn less tall than this on a phone (px; Dec 6, a 640 px tall window's). */
const MIN_BODY_PX = 54;

export function ResultDuo({ match, result, hopAt = 0, finisher = false }: { match: GameView; result: "crowd" | "boss" | "draw"; hopAt?: number; /** This page may have your champion's finisher. */ finisher?: boolean }) {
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
  // (Your champion's finisher, decided as the page first draws: `fallen`, the boss fell on the board already, so he isn't stood up again.)
  const [fin, setFin] = useState(() =>
    finisher && kit && result !== "draw" && takeFinisher(match) && isChampionIn(championPicked()) ? { kind: result === "boss" ? ("loss" as const) : beatSeen("over:crowd") ? ("fallen" as const) : ("win" as const), still: reducedMotion() } : null,
  );
  const [stands, setStands] = useState(fin?.kind === "win");
  const [jolt, setJolt] = useState("");
  const [down, setDown] = useState(false);
  const pawn = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!ka || fin?.kind !== "loss" || fin.still) return;
    const t = setTimeout(() => (layDown(pawn.current!), setDown(true)), Math.max(0, at + LASHED_MS - Date.now()));
    return () => clearTimeout(t);
  }, [fin]);
  const finished = () => {
    setFin(null);
    setStands(false);
    setDown(false);
    setJolt("");
  };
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
  // (Where his soles are as he ends up, so your pawn stands on their line: end-screen.css.)
  const sole = kit ? soleRows(kit.ch, restsIn(kit, result)) : 0;
  const top = kit ? drawnBox(`${boss.name}|${kit.ch.id}`, kit.ch, kit.anims.idle ?? "idle").top : 0;
  const body = kit ? bodyHeight(kit.ch, kit.anims.idle ?? "idle") : 70;
  // (The Hidden Boss's box keeps his frame's empty rows over his head and is at least 172 px at 1.25: end-screen.css, `.ch-recluse`.)
  const feet = kit?.ch.foot[1] ?? 70;
  const rows = kit?.ch.id.startsWith("recluse") ? Math.max(172 / 1.25, feet) : feet - top;
  // (On a phone, his scale at most what the room for the row allows: `--rd-kh`, end-screen.css.)
  const row = usePhoneRoom(
    ".actions .btn-primary",
    (el, room) => {
      if (room === null) return void el.style.removeProperty("--rd-kh");
      const his = room - pxOf(el.querySelector(".boss-char")!, "margin-top");
      // (The row's foot keeps his frame's rows under his feet, less the gap under it: end-screen.css.)
      const k = Math.min(his / rows, (his + pxOf(el, "--es-gap")) / (rows + below));
      el.style.setProperty("--rd-kh", String(Math.max(MIN_BODY_PX / (body + below), k)));
    },
    [rows, below, body],
  );
  // (`--rd-bh`: his body's height from his head to his feet, his frame's px: your pawn is drawn at 3/4 of it, Eric, Dec 5.)
  // (The row's room: the XP bar's width, a container its places are worked out in. Eric, Dec 5: docs/decisions/2026-12-05-boss-room-every-size.md.)
  return (
    <div class="rd-room">
      <div
        ref={row}
        class={`results-duo rd-is-${result}${attacking ? " rd-attacking" : ""}`}
        data-attack={ka ? stage : undefined}
        data-jolt={jolt || undefined}
        style={{ "--rd-below": below, "--rd-reach": reach, "--rd-l": Math.max(back, hitBack), "--rd-bh": body, "--rd-sole": sole }}
      >
        {/* (`--rd-below`: his frame's rows under his feet, which hang under his box; the end screen keeps room for them under the row.) */}
        {/* (`--rd-top`: the first drawn row of his idle in his frame: the end screen's box starts at his head, not at the frame's empty top,
            Nov 25. His frame stays anchored at his feet.) */}
        <div class="rd-boss" style={{ "--rd-top": top }}>
          <BossCharacter match={match} place="results" stands={stands} />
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
          <div ref={pawn} class={`rd-pawn${ka && stage !== "done" ? " rd-hit" : ""}${down ? " fin-down" : ""}`} style={ka && stage !== "done" ? { animationDelay: `${Math.round(lashIn)}ms` } : undefined}>
            <YourPawn look={pawnLook({ id: "", isYou: true, isBot: false }).look} side={boss.crowdSide} hopAt={hopAt} />
          </div>
        </div>
      </div>
      {fin && (
        <Finisher
          kind={fin.kind}
          still={fin.still}
          side={boss.crowdSide}
          startAt={ka ? at + RESULT_ATTACK_MS + FINISHER.lossAt : at - ATTACK_DELAY_MS + FINISHER.winAt}
          body={body}
          onLand={() => setJolt("land")}
          onHit={(i, last) => {
            setJolt(`hit${i}`);
            if (last) setStands(false);
          }}
          onUp={() => setDown(false)}
          onDone={finished}
        />
      )}
    </div>
  );
}
