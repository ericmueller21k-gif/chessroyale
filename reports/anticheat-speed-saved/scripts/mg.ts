import { legalMoves } from "/tmp/claude-0/s/621062872155/scratchpad/wt/packages/chess/src/index.ts";
import { moveGroups } from "/tmp/claude-0/s/621062872155/scratchpad/wt/packages/server/src/judges.ts";
const l = legalMoves("r1bqkbnr/pppp1ppp/2n5/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R w KQkq - 2 3");
const key = (p: string) => moveGroups(l, p).map((g) => [...g].sort().join(",")).sort().join("|");
console.log(l.length, "legal; different splits over every pick:", new Set(l.map(key)).size);
