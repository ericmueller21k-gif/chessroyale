import { bossInText } from "@chessroyale/core";
import { lang, num, t, type Key } from "./i18n/index.ts";

/** Small words the boss battle's texts share, in the language shown (their texts: i18n/boss). */

const PIECES: Readonly<Record<string, Key>> = { p: "boss.piece.p", n: "boss.piece.n", b: "boss.piece.b", r: "boss.piece.r", q: "boss.piece.q", k: "boss.piece.k" };
const COUNTED: Readonly<Record<string, Key>> = { p: "boss.pieces.p", n: "boss.pieces.n", b: "boss.pieces.b", r: "boss.pieces.r", q: "boss.pieces.q", k: "boss.pieces.k" };
/** A piece's name inside a sentence ("knight"); one not known, "piece". (A sprite's class is its English name: PowerParts' PIECE_WORD.) */
export const pieceWord = (type: string | null | undefined): string => t(PIECES[type ?? ""] ?? "boss.piece.any");
/** Several of a piece, their count as `countWord` has it ("two pawns"). */
export const piecesWord = (type: string, n: number): string => t(COUNTED[type]!, { n, count: countWord(n) });

const COUNT = ["no", "one", "two", "three", "four", "five", "six", "seven", "eight"];
/** A small count: a word in English ("two"), a number in any other language, where the word would change with what is counted. */
export const countWord = (n: number): string => (lang() === "en" ? (COUNT[n] ?? String(n)) : num(n));
/** As a sentence begins ("Two"). */
export const capital = (text: string): string => text.charAt(0).toUpperCase() + text.slice(1);

/** A boss inside a sentence ("the Hidden Boss"), or as one begins. (The "the" is English's: another language takes the name alone.) */
export const bossIn = (name: string, start = false): string => (lang() === "en" ? bossInText(name, start) : name);

/** An ultimate as its warning names it, and when it says it comes: read as it's shown, since a boss's file loads before the words do. */
export const ultimate = (name: Key, when?: Key): { readonly name: string; readonly when?: string } =>
  when
    ? {
        get name() {
          return t(name);
        },
        get when() {
          return t(when);
        },
      }
    : {
        get name() {
          return t(name);
        },
      };

const ENDINGS: Readonly<Record<string, Key>> = { st: "boss.nth.st", nd: "boss.nth.nd", rd: "boss.nth.rd", th: "boss.nth.th" };
/** A place as the language shown writes it ("3rd"). Four keys for English's `ending`s: another language gives all four the same. 1st has its own (French "1er", but "21e"). */
export const placeWord = (n: number | null | undefined, ending: string): string => (n === 1 ? t("boss.nth.first") : t(ENDINGS[ending]!, { n: n ?? "" }));
