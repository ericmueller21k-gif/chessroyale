// (Scratch: the marked players whose results stand out, game by game. Not committed.)
import { duelFastGame, duelLevel } from "@chessroyale/core";
import { duelMove, gameInput, loadPlayers } from "./analyze.ts";
const ps = loadPlayers().filter((p) => p.group !== "clean" && p.games.length >= 10);
for (const p of ps) {
  const games = p.games.map((g) => ({ side: g.side, moves: g.judged.map((j) => duelMove(g.side, j)).filter((m): m is NonNullable<typeof m> => !!m) }));
  const inputs = games.map((g) => gameInput(g.side, g.moves));
  const score = p.games.reduce((t, g) => t + g.side.score, 0) / p.games.length;
  const rise = p.games[p.games.length - 1]!.side.rating - p.games[0]!.side.rating;
  if (!(score >= 0.75 || rise >= 300)) continue;
  const v = duelLevel(inputs, inputs[inputs.length - 1]!.rating, inputs[inputs.length - 1]!.at + 1000);
  console.log(`${p.group} score ${score.toFixed(2)} rise ${rise} level now ${v.level}; per game [rating/level above counted evidence]:`);
  console.log("  " + inputs.map((g) => { const f = duelFastGame(g); return `${g.rating}/${g.level}${f.above ? "^" : ""} ${f.allCounted} ${f.all.toFixed(1)}`; }).join(" | "));
}
