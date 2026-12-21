/**
 * The Abominable Snowman's clock run out (Eric, Dec 21: "after 3 min he freezes all your pieces left at once in a blizzard and says an
 * epic line about frozen forever or something, then they all crack and shatter and you lose"; docs/decisions/2026-12-21-snowman-clock.md):
 * the board held after the battle is lost on time, before the results (the `boss` phase's `timeUp`, BossRules.timeUpMs: the server's
 * online, the device's alone), beat by beat (SNOWMAN_BEATS.timeUp). Nothing new is drawn: Ginger's blizzard sweeps the board, every
 * piece of yours left ices over at once (the characters' iceOverlay, as his own freezes), he says one of his lines, the ice cracks (its
 * own crack) and shatters (the Stranger's ice shattering), and the pieces go with it.
 */
import { SNOWMAN_BEATS, pieceAt } from "@chessroyale/chess";
import { EFFECTS } from "../../characters/power-art.ts";
import { hash } from "../../characters/boss-beats.ts";
import { BossEffect, SpriteAnim } from "../../components/BossEffect.tsx";
import { onSquare } from "../../components/PowerParts.tsx";
import { bossVoice, CRITICAL } from "../../speech.tsx";
import { ABOMINABLE_SNOWMAN_TIMEUP_LINES } from "./abominable-snowman-lines.ts";

const T = SNOWMAN_BEATS.timeUp;
const FILES = "abcdefgh";

/** Your pieces on the board (`side`'s), by square. */
export function piecesOf(fen: string, side: "w" | "b"): string[] {
  const out: string[] = [];
  for (let r = 1; r <= 8; r++)
    for (const f of FILES) {
      const sq = `${f}${r}`;
      if (pieceAt(fen, sq)?.color === side) out.push(sq);
    }
  return out;
}

/** The board as the scene shows it at `t` (ms into it): your pieces gone once they've shattered (`goneAt`). */
export function timeUpFen(fen: string, side: "w" | "b", t: number): string {
  if (t < T.goneAt) return fen;
  const [board, ...rest] = fen.split(" ");
  const rows = board!.split("/").map((row) => {
    let out = "";
    let empty = 0;
    for (const ch of row) {
      const n = Number(ch);
      const mine = !n && (side === "w" ? ch === ch.toUpperCase() : ch === ch.toLowerCase());
      if (n) empty += n;
      else if (mine) empty++;
      else {
        out += (empty ? String(empty) : "") + ch;
        empty = 0;
      }
    }
    return out + (empty ? String(empty) : "");
  });
  return [rows.join("/"), ...rest].join(" ");
}

/** His line for this scene: one of his time-out lines, by the battle's last position, the same on every screen. */
export const timeUpLine = (fen: string): string => ABOMINABLE_SNOWMAN_TIMEUP_LINES[hash(`timeUp|${fen}`) % ABOMINABLE_SNOWMAN_TIMEUP_LINES.length]!;

/** Which of its parts shows at `t` (ms into it), in order: the scene's order, one place for the screen and its test. */
export function timeUpParts(t: number): { blizzard: boolean; ice: "none" | "freeze" | "crack"; line: boolean; shatter: boolean; gone: boolean } {
  const sweepMs = animLengthOf("blizzardSweep");
  return {
    blizzard: t >= 0 && t < sweepMs,
    ice: t < T.freezeAt || t >= T.shatterAt ? "none" : t < T.crackAt ? "freeze" : "crack",
    line: t >= T.lineAt,
    shatter: t >= T.shatterAt && t < T.shatterAt + animLengthOf("strangerSquare", "shatter"),
    gone: t >= T.goneAt,
  };
}
const animLengthOf = (name: "blizzardSweep" | "strangerSquare", anim = "sweep") => EFFECTS[name].ch.anims[anim]!.frames.reduce((s, f) => s + f.ms, 0);

/**
 * The scene over the board (inside Board, as a power's moment): from `at` (when the battle was lost on time, the hold's start), your
 * pieces on `fen` (the battle's last position, `side`'s). His line is said once, at its beat, over whatever he was saying. He stays in his
 * place, roaring (`pm-stay`: he casts nothing on the board, so his figure isn't hidden for a cast).
 */
export function SnowmanTimeUp({ fen, side, at, now, orientation }: { fen: string; side: "w" | "b"; at: number; now: number; orientation: "white" | "black" }) {
  const t = now - at;
  const parts = timeUpParts(t);
  const yours = piecesOf(fen, side);
  if (parts.line) bossVoice.say(timeUpLine(fen), `snowman:timeUp:${at}`, CRITICAL, at + T.lineAt);
  const ice = EFFECTS.iceOverlay;
  const shatter = EFFECTS.strangerSquare;
  return (
    <div class="power-moment pm-timeup pm-stay" data-timeup={parts.shatter ? "shatter" : parts.gone ? "gone" : parts.ice !== "none" ? parts.ice : parts.blizzard ? "blizzard" : "line"}>
      {parts.blizzard && (
        <span class="pw-clip">
          <span class="pw-sweep">
            <BossEffect name="blizzardSweep" since={at} />
          </span>
        </span>
      )}
      {parts.ice !== "none" &&
        yours.map((sq, i) => (
          <span key={`ice-${sq}`} class="pw-ice" style={onSquare(sq, orientation)} data-square={sq}>
            {/* (All at once: the sweep's wind is their sound as they freeze, and the first piece's crack is everyone's.) */}
            {parts.ice === "freeze" ? (
              <SpriteAnim ch={ice.ch} anim={ice.start!} then={ice.loop} since={at + T.freezeAt} sounds={{}} id={`timeup-${sq}`} />
            ) : (
              <SpriteAnim ch={ice.ch} anim="crack" then="thinning" since={at + T.crackAt} sounds={i === 0 ? ice.sounds : {}} id={`timeup-${sq}`} />
            )}
          </span>
        ))}
      {parts.shatter &&
        yours.map((sq, i) => (
          <span key={`shatter-${sq}`} class="pw-ice" style={onSquare(sq, orientation)} data-square={sq}>
            <SpriteAnim ch={shatter.ch} anim="shatter" since={at + T.shatterAt} sounds={i === 0 ? shatter.sounds : {}} id={`timeup-shatter-${sq}`} />
          </span>
        ))}
    </div>
  );
}
