#!/usr/bin/env node
// A stand-in for Stockfish, for engine/server.mjs's test (engine-server.test.ts): it answers "uci" and "isready" at once and each "go"
// after FAKE_SF_MS, every searched move scored even (wdl 500 0 500). Each "go" is written to FAKE_SF_LOG with the lines asked for. Commands run in order.
import { appendFileSync } from "node:fs";
import { createInterface } from "node:readline";

const ms = Number(process.env.FAKE_SF_MS ?? 0);
const log = process.env.FAKE_SF_LOG;
const out = (line) => process.stdout.write(line + "\n");
let chain = Promise.resolve();
let lines = 1;
createInterface({ input: process.stdin }).on("line", (line) => {
  chain = chain.then(() => handle(line.trim()));
});

async function handle(line) {
  if (line === "uci") return out("uciok");
  if (line === "isready") return out("readyok");
  if (line === "quit") return process.exit(0);
  const own = line.match(/name MultiPV value (\d+)/);
  if (own) lines = Number(own[1]);
  if (!line.startsWith("go ")) return;
  if (log) appendFileSync(log, `multipv ${lines} ${line}\n`);
  await new Promise((r) => setTimeout(r, ms));
  const moves = (line.split(" searchmoves ")[1] ?? "").split(" ").filter(Boolean);
  moves.forEach((m, i) => out(`info depth 1 multipv ${i + 1} score cp 0 wdl 500 0 500 nodes 1 pv ${m}`));
  out(`bestmove ${moves[0] ?? "0000"}`);
}
