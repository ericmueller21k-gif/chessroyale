import { championWords } from "./champion-on.ts";
import { inEnglish, t, told, type Key, type Vars } from "./i18n/index.ts";

/** The dock's lines and their shorter forms, in the language shown (how they are fitted into its box: components/DockWords.tsx). */

/** The lines whose first sentence isn't a good short form of them ("{He}": the champion in play, he or she). */
const SHORTER: readonly (readonly [RegExp, string])[] = [
  [/^Watch his pieces: .*$/, "Watch his pieces."],
  [/^Out of time: a (safe|random) move was played for you$/, "Out of time: $1 move"],
  [/^Out of time: a (safe|random) move was played \((.*)\)$/, "Missed: a $1 pick ($2)"],
  [/^His blocks: nothing moves .*$/, "His blocks stop moves."],
  [/^(\w+) pieces are stunned\.$/, "$1 pieces stunned."],
  [/^Your pieces land on new squares\.$/, "Your pieces get moved."],
  [/^Lock-on Shot: your queen fell\.$/, "Your queen fell."],
  [/^Lock-on Shot: your (.+) took it\.$/, "Your $1 was hit."],
  [/^Lock-on Shot: the shot was stopped\.$/, "The shot was stopped."],
  [/^Land on his dough to squash it\.$/, "Land on it to squash it."],
  [/^The fire spared the piece there\.$/, "The piece was spared."],
  [/^Alfil spent his move on the fusion\.$/, "He fused two pieces."],
  [/^Chub & Chirp spent their turn planting carrots\.$/, "They planted carrots."],
  [/^\w+ spent his turn (water|repaint)ing\.$/, "He $1ed this turn."],
  [/^.+ took that move back\.$/, "{He} took that move back."],
  [/^That move isn't allowed this turn\.$/, "That move isn't allowed."],
  [/^No result: the Hidden Boss couldn't connect\.$/, "He couldn't connect."],
  // (Why a move was refused, refused.ts: at most about 21 letters, whole in the narrowest box, one board of two at 900 px: 134 px.)
  [/^The board saw blocks that move\.$/, "The saw blocks it."],
  [/^The saw cut blocks that move\.$/, "The saw cut blocks it."],
  [/^A burning hoop is in the way\.$/, "A hoop is in the way."],
  [/^The crease stops your pieces\.$/, "The crease stops you."],
  [/^Pawns can't take a gold piece\.$/, "Pawns can't take gold."],
  [/^Moonlight holds that piece\.$/, "Moonlight holds it."],
  [/^The beam blocks that move\.$/, "The beam blocks it."],
  [/^A shield guards that piece\.$/, "A shield guards it."],
  [/^Take the naughty pawn first\.$/, "Naughty pawn first."],
  [/^A painted piece stops that move\.$/, "Paint stops that move."],
  [/^Scatter shot blocks that square\.$/, "Scatter shot blocks it."],
  [/^His only move: (.+)$/, "Only $1"],
  [/^Vote where your king stands$/, "Vote: your king's spot"],
  [/^Remember where his pieces are\.$/, "Remember his pieces."],
  [/^He stole time off your clock$/, "He stole your time"],
  [/^Fire burns only your pieces\.$/, "Only your pieces burn."],
  [/^(.+ burnt), .+ charred$/, "$1!"],
  [/^Charred! One more burns (it|them)$/, "One more burns $1"],
  [/^.+ isn't done yet\.$/, "Not done yet."],
  [/^Your move on the (\w+) board\.$/, "Your move: $1 board."],
  [/^Tap the board \w+ (plays on|strikes)\.$/, "Tap a board."],
  [/^Both bosses are thinking…$/, "They're thinking…"],
  [/^(.+) is thinking…$/, "$1…"],
  [/^The boards are getting ready…$/, "Getting ready…"],
  [/^No quiet move for him: your move\..*$/, "Your move."],
];
/** A line's own short form in English, if it has one. */
const shortEnglish = (line: string): string | null => {
  for (const [full, short] of SHORTER) if (full.test(line)) return line.replace(full, short.replace("{He}", championWords().He));
  return null;
};
/** In another language: the short forms of the lines said so far (dockSay, dockTold). */
const theirShort = new Map<string, string>();
const keepShort = (line: string, english: string): string => {
  const short = line === english ? null : shortEnglish(english);
  if (short) theirShort.set(line, told("boss", short));
  return line;
};
/** `t` for a line of the dock's: in another language its short form is that language's too (the short forms' texts: boss.short in i18n/boss). */
export const dockSay = (key: Key, vars?: Vars): string => keepShort(t(key, vars), inEnglish(key, vars));
/** The same for a line kept in English in the code (refused.ts), found by it (`told`). */
export const dockTold = (line: string): string => keepShort(told("boss", line), line);

/** A line in fewer words: its own short form above, else its first sentence; null when it has neither. */
export function shorter(line: string): string | null {
  return theirShort.get(line) ?? shortEnglish(line) ?? line.match(/^[^.!?]+[.!?](?=\s)/)?.[0] ?? null;
}
