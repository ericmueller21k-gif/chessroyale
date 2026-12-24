/**
 * The Abominable Snowman's powers on screen (Dec 21; his rules: packages/chess/src/bosses/snowman.ts), each as your turn begins, built
 * from Ginger's ice so nothing new is drawn (the brief: reuse an existing freeze or throw effect first):
 * - **Snowball**: SNOWBALL! naming your piece, his throw (his kit's `power`), Ginger's ice bolt flying onto the piece, its frost, and
 *   the piece's ice (the characters' iceOverlay, as Ginger's freeze) through your turn.
 * - **Avalanche**: AVALANCHE!, his roar (his kit's `ultimate`), Ginger's Super Freeze block growing over the 3 x 3 and settling into each
 *   frozen piece's own ice, which lasts through your turn.
 * The ice goes as his turn starts (the rules show it only while you're to move).
 */
import { t as say } from "../../i18n/index.ts";
import { pieceWord, ultimate } from "../../boss-words.ts";
import { SNOWMAN_BEATS, pieceAt } from "@chessroyale/chess";
import { EFFECTS } from "../../characters/power-art.ts";
import { SpriteAnim } from "../../components/BossEffect.tsx";
import { Flight, onSquare, type BossUi, type MomentProps } from "../../components/PowerParts.tsx";
import { Timed } from "../../components/Timed.tsx";

const SB = SNOWMAN_BEATS.snowball;
const AV = SNOWMAN_BEATS.avalanche;

function snowballMoment({ boss, moment, t, orientation, banner }: MomentProps) {
  const piece = moment.square ? pieceAt(boss.board.fen, moment.square) : null;
  return (
    <div class="power-moment pm-freeze pm-snowball">
      {banner(say("boss.snowball"), piece ? say("boss.isFrozen", { piece: pieceWord(piece.type) }) : undefined, "cold", SB.throwAt)}
      {moment.square && t >= SB.throwAt && t < SB.iceAt && <Flight name="iceBolt" square={moment.square} orientation={orientation} since={moment.at + SB.throwAt} ms={SB.flyMs} aim />}
      {moment.square && t >= SB.iceAt - 60 && t < SB.iceAt + 900 && <Timed class="pw-frost" at={moment.at + SB.iceAt - 60} style={onSquare(moment.square, orientation)} />}
    </div>
  );
}

function avalancheMoment({ boss, moment, now, t, orientation, banner }: MomentProps) {
  const piece = moment.square ? pieceAt(boss.board.fen, moment.square) : null;
  const n = moment.squares?.length ?? 0;
  const sub = !piece ? say("boss.missed") : say(n > 1 ? "boss.frozenAround" : "boss.isFrozen", { piece: pieceWord(piece.type) });
  const growing = now < moment.at + AV.settleAt;
  return (
    <div class="power-moment pm-superfreeze pm-avalanche">
      {banner(say("boss.avalanche"), sub, "cold", AV.slideAt)}
      {moment.square && t >= AV.slideAt && t < AV.total && (
        <span class="pw-clip pw-superclip">
          <span class="pw-superice" style={onSquare(moment.square, orientation)} data-square={moment.square}>
            <SpriteAnim
              ch={EFFECTS.superIce.ch}
              anim={growing ? "grow" : "settle"}
              then={growing ? "hold" : undefined}
              since={growing ? moment.at + AV.slideAt : moment.at + AV.settleAt}
              sounds={EFFECTS.superIce.sounds}
              id={`avalanche-${moment.key}`}
            />
          </span>
        </span>
      )}
    </div>
  );
}

export const SNOWMAN_UI = {
  id: "abominable-snowman",
  ultimate: ultimate("boss.ultAvalanche"),
  moments: {
    // (Each piece's own ice from the moment the snowball lands, or the avalanche's block settles.)
    snowball: { order: 0, kit: "power", appearAt: (m, square) => (m.square === square ? m.at + SB.iceAt : undefined), view: snowballMoment },
    avalanche: { order: 2, kit: "ultimate", appearAt: (m, square) => (m.squares?.includes(square) ? m.at + AV.settleAt : undefined), view: avalancheMoment },
  },
  // Ice over the pieces his powers hold this turn (the characters' iceOverlay: it forms, then shimmers), as Ginger's freeze.
  board: ({ boss, p, board, orientation, now, appearAt }) => {
    const fx = EFFECTS.iceOverlay;
    const iced = p.iced.filter((sq) => pieceAt(board, sq)?.color === boss.crowdSide);
    return {
      over: iced.map((sq) => {
        const t = appearAt(sq);
        if (now < t) return null;
        return (
          <span key={`ice-${sq}`} class="pw-ice" style={onSquare(sq, orientation)} data-square={sq}>
            <SpriteAnim ch={fx.ch} anim={fx.start!} then={fx.loop} since={t} sounds={fx.sounds} id={sq} />
          </span>
        );
      }),
    };
  },
} satisfies BossUi;
