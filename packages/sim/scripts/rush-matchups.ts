/**
 * Who stops whom in Rush, for the Pieces page (packages/app/src/rush/matchups.ts). Run it again whenever a piece's numbers change:
 *   npx tsx packages/sim/scripts/rush-matchups.ts
 * A piece walks up alone and is answered up to 3 s later with one, two or three of another. A bishop is answered on the best file for it, as a person does
 * who has seen where it will be. It counts as stopped when it's kept from crossing at least 5 times in 6. What stops it is shown for up to half as much
 * again as it cost, or else (marked "pricey" in what it prints) the two cheapest that do for no
 * more than a full meter, or the one that comes nearest.
 */
import { writeFileSync } from "node:fs";
import { RUSH } from "@chessroyale/core";
import { newBattle, PIECES, step, type Command, type PieceId } from "@chessroyale/chess/rush";

const cost = (p: PieceId): number => RUSH.pieces[p].cost;
const SHOWN = 4;
const LATE = [12, 24, 40, 60];
const SEEDS = 6;

function crosses(piece: PieceId, answer: PieceId, many: number, file: number, late: number, seed: number): boolean {
  const b = newBattle(seed, [[], []]);
  for (let t = 1; t < 700; t++) {
    const said: Command[] = [];
    const send = (side: 0 | 1, p: PieceId, at: number): void => {
      b.sides[side].bar = RUSH.bar.max;
      said.push({ side, do: "aim", file: at }, { side, do: "send", piece: p });
    };
    if (t === 1) send(0, piece, 3);
    for (let i = 0; i < many; i++) if (t === 1 + late + i * 6) send(1, answer, file);
    step(b, said);
    if (b.sides[0].points > 0) return true;
  }
  return false;
}
/** How often it's kept from crossing, 0 to 1. */
function stopped(piece: PieceId, answer: PieceId, many: number): number {
  const files = piece === "bishop" ? [0, 1, 2, 3, 4, 5, 6, 7] : [3];
  return Math.max(...files.map((file) => {
    let held = 0;
    for (const late of LATE) for (let s = 1; s <= SEEDS; s++) if (!crosses(piece, answer, many, file, late, s)) held++;
    return held / (LATE.length * SEEDS);
  }));
}

type Answer = [PieceId, number];
const ENOUGH = 5 / 6;
/** Less than this doesn't count as an answer at all. */
const HALF = 1 / 2;
const alone = Object.fromEntries(PIECES.map((p) => [p, Object.fromEntries(PIECES.map((q) => [q, stopped(p, q, 1)]))])) as Record<PieceId, Record<PieceId, number>>;
const pricey = new Set<PieceId>();
const by = Object.fromEntries(
  PIECES.map((piece) => {
    const all = PIECES.flatMap((a) => [1, 2, 3].map((n) => ({ a, n, price: cost(a) * n, held: n === 1 ? alone[piece][a] : stopped(piece, a, n) })));
    // (As few of each as do it.)
    const least = (some: typeof all): Answer[] => some.filter((x) => !some.some((y) => y.a === x.a && y.n < x.n)).map((x) => [x.a, x.n]);
    let found = least(all.filter((x) => x.held >= ENOUGH && x.price <= cost(piece) * 1.5));
    if (!found.length) {
      pricey.add(piece);
      const paid = all.filter((x) => x.price <= RUSH.bar.max);
      found = least(paid.filter((x) => x.held >= ENOUGH));
      if (!found.length) found = least(paid.filter((x) => x.held >= HALF).sort((x, y) => y.held - x.held || x.price - y.price).slice(0, 1));
      found = found.sort((x, y) => cost(x[0]) * x[1] - cost(y[0]) * y[1]).slice(0, 2);
    }
    return [piece, found.sort((a, b) => cost(a[0]) * a[1] - cost(b[0]) * b[1])];
  }),
) as Record<PieceId, Answer[]>;
// (What it's good against: those it stops alone, the priciest first.)
const good = (p: PieceId): PieceId[] => PIECES.filter((q) => q !== p && alone[q][p] >= ENOUGH).sort((a, b) => cost(b) - cost(a));

const row = (p: PieceId): string => `  ${p}: { good: ${JSON.stringify(good(p).slice(0, SHOWN))}, stops: ${JSON.stringify(by[p].slice(0, SHOWN))} },`;
writeFileSync(
  new URL("../../app/src/rush/matchups.ts", import.meta.url),
  `import type { PieceId } from "@chessroyale/chess/rush";

/**
 * Who stops whom, for the Pieces page: what a piece stops by itself, and what stops it (or comes nearest) with how many of them, the cheapest first. Measured on the rules by
 * packages/sim/scripts/rush-matchups.ts, which writes this file: run it again when a piece's numbers change.
 */
export const MATCHUPS: Record<PieceId, { good: PieceId[]; stops: [PieceId, number][] }> = {
${PIECES.map(row).join("\n").replaceAll(",", ", ").replaceAll(",  ", ", ").replaceAll(", \n", ",\n").replace(/, $/, ",")}
};
`,
);
for (const p of PIECES)
  console.log(p.padEnd(7), "good:", good(p).join(" ") || "-", "| stopped by:", by[p].map(([a, n]) => `${n > 1 ? `${n} ` : ""}${a}${pricey.has(p) ? ` (${Math.round((n === 1 ? alone[p][a] : stopped(p, a, n)) * 100)}%)` : ""}`).join(", "), pricey.has(p) ? "PRICEY" : "");
