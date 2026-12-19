/**
 * Santa's naughty and nice pawns (the holiday dungeon's boss, Dec 18; the rule: chess bosses/santa.ts): the hat each one wears,
 * drawn with the piece itself as a board decor (board/types.ts PieceDecor), so it slides, fades and is read with its pawn and the
 * board stays as it is (Eric, Dec 17: "we always maintain that the chessboard doesn't really get manipulated too much"). The
 * naughty pawn: a black Santa cap and a mean little face. The nice pawn: a red Santa hat and a smile.
 *
 * For the frame rate: the decor's key is the two squares, so the board draws its pieces again only when a hat moves or comes off;
 * each hat is one small still drawing (no animation, no timer, nothing per frame).
 */
import type { PieceDecor } from "../../board/types.ts";
import type { SantaHats } from "@chessroyale/core";
import type { BossView } from "../../game.ts";
import "./santa-hats.css";

type Hat = "naughty" | "nice";

const CAP: Record<Hat, { cap: string; shade: string }> = {
  naughty: { cap: "#1c1c22", shade: "#45454f" },
  nice: { cap: "#d62b36", shade: "#a31d29" },
};

/** One hat and its pawn's face, in the piece's own 45 by 45 box (the pawn's knob at its top, its head under it). `dark`: on a black pawn (a light face). */
export function HatArt({ kind, dark }: { kind: Hat; dark: boolean }) {
  const { cap, shade } = CAP[kind];
  const ink = dark ? "#f4f4f4" : "#1c1c22";
  return (
    <svg class={`sn-hat sn-${kind}`} viewBox="0 0 45 45" aria-hidden="true">
      <path d="M16.4 13C16.6 7.6 20.2 3.5 25.2 3.3C29.6 3.1 33 5.9 34 10.2C32.4 8.4 30.3 7.8 28.7 8.5C29.2 10 29 11.6 28.6 13Z" fill={cap} stroke="#f4f4f4" stroke-width="0.5" stroke-linejoin="round" />
      <path d="M24.6 4.6C28.3 4.6 31.2 6.4 32.6 8.6C31.2 7.6 29.6 7.6 28.2 8.2C27.6 6.6 26.4 5.4 24.6 4.6Z" fill={shade} />
      <rect x="15.2" y="11.6" width="14.6" height="3.6" rx="1.8" fill="#ffffff" stroke="#2b1810" stroke-width="0.5" />
      <circle cx="34" cy="11" r="2.2" fill="#ffffff" stroke="#2b1810" stroke-width="0.5" />
      {kind === "naughty" ? (
        <>
          <path d="M18.6 18.3 21.4 19.5M26.4 18.3 23.6 19.5" fill="none" stroke={ink} stroke-width="0.9" stroke-linecap="round" />
          <circle cx="20.4" cy="20.6" r="0.95" fill={ink} />
          <circle cx="24.6" cy="20.6" r="0.95" fill={ink} />
          <path d="M20.3 23.6Q23 24.2 25 22.5" fill="none" stroke={ink} stroke-width="0.9" stroke-linecap="round" />
        </>
      ) : (
        <>
          <circle cx="20.3" cy="19.8" r="1.05" fill={ink} />
          <circle cx="24.7" cy="19.8" r="1.05" fill={ink} />
          <path d="M20.2 22.4Q22.5 24.7 24.8 22.4" fill="none" stroke={ink} stroke-width="0.9" stroke-linecap="round" />
        </>
      )}
    </svg>
  );
}

/**
 * The hats on his two pawns, as a board decor (components/BossPowers.tsx battleDecor), from the view's two squares. Only ever on
 * one of his own pawns: a screen that shows your capture before the rules count it draws your piece there, and no hat on it.
 * Undefined: he isn't the boss, or both hats are off. `shown`: the hats' squares to draw instead of the state's (while his Sleigh
 * Ride plays, a hatted pawn that rides keeps its hat where the board still shows it: SantaSleigh.tsx hatsShown; through his intro's
 * replay of the opening: santaIntroDecor).
 */
export function santaDecor(boss: Pick<BossView, "id" | "crowdSide" | "powers"> | null | undefined, shown?: SantaHats | null): PieceDecor | undefined {
  const hats = boss?.id === "santa" ? (shown ?? boss.powers?.santa) : null;
  if (!hats || (!hats.naughty && !hats.nice)) return undefined;
  const dark = boss!.crowdSide === "w";
  const pawn = `${dark ? "b" : "w"}p`;
  return {
    key: `hats:${hats.naughty ?? ""}:${hats.nice ?? ""}:${pawn}`,
    of: (square, code) => {
      if (code !== pawn) return null;
      const kind: Hat | null = square === hats.naughty ? "naughty" : square === hats.nice ? "nice" : null;
      return kind ? { cls: `sn-hatted sn-${kind}-pawn`, kids: <HatArt kind={kind} dark={dark} /> } : null;
    },
  };
}

/**
 * Where a hatted pawn stands with only the first `plies` of the opening played: its square now, walked back through the moves not
 * yet shown (a move onto its square was its own). His intro replays the opening, and each hat follows its pawn through it.
 */
export function hatSquareAt(square: string | null, history: readonly string[], plies: number): string | null {
  let at = square;
  for (let i = history.length - 1; at && i >= plies; i--) if (history[i]!.slice(2, 4) === at) at = history[i]!.slice(0, 2);
  return at;
}

/**
 * The hats through his intro (his card, the opening's replay, his missing piece's scene and START!), on the board as it's drawn at
 * `plies`. They were first drawn as play began, and popped onto two bare pawns (the director's browser check, Dec 19).
 */
export function santaIntroDecor(boss: Pick<BossView, "id" | "crowdSide" | "powers"> | null | undefined, history: readonly string[], plies: number): PieceDecor | undefined {
  const hats = boss?.id === "santa" ? boss.powers?.santa : null;
  if (!hats) return undefined;
  return santaDecor(boss, { naughty: hatSquareAt(hats.naughty, history, plies), nice: hatSquareAt(hats.nice, history, plies) });
}
