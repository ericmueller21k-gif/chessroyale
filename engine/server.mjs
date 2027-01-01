// HunChess engine server: native Stockfish behind a tiny HTTP API, run in a Cloudflare Container.
// POST /score {fen, moves[], nodes} -> {moves: [{move, expected}]}: one search restricted to those moves,
// the same numbers the game's own engine gives (expected score from Stockfish's win/draw/loss, mover's side).
// `top` (1 to 8) instead of `moves`: one search over every legal move, its own best that many, best first (fair play's deep re-check).
// One search at a time (Stockfish is single-threaded here); requests queue. A request may say how long its caller waits (`within`, ms):
// one still queued past that is answered 503 without a search, since nobody is left to read it and every request behind it would wait
// out its search too (the outside audit of Dec 4, finding 3).
// Chess960 positions (castling rooks named by file, Shredder-FEN: packages/chess/src/chess960.ts) are searched with
// UCI_Chess960 on, castling written as the king taking its own rook (e1h1); normal positions exactly as before.
import { spawn } from "node:child_process";
import { createServer } from "node:http";

const BIN = process.env.STOCKFISH ?? "/opt/stockfish";
const MAX_NODES = 5_000_000;
const sf = spawn(BIN, [], { stdio: ["pipe", "pipe", "inherit"] });
let buffer = "";
let listener = null;
sf.stdout.on("data", (chunk) => {
  buffer += chunk.toString();
  let i;
  while ((i = buffer.indexOf("\n")) >= 0) {
    const line = buffer.slice(0, i).trim();
    buffer = buffer.slice(i + 1);
    listener?.(line);
  }
});
sf.on("exit", (code, signal) => {
  console.error(`stockfish exited (${signal ?? code})`);
  process.exit(1);
});
const send = (cmd) => sf.stdin.write(cmd + "\n");
const until = (test) =>
  new Promise((resolve) => {
    const lines = [];
    listener = (l) => {
      lines.push(l);
      if (test(l)) {
        listener = null;
        resolve(lines);
      }
    };
  });

const expectedFromWdl = (w, d, l) => (w + d / 2) / (w + d + l || 1000);
function parseInfo(line) {
  if (!line.startsWith("info ") || !line.includes(" wdl ") || !line.includes(" pv ")) return null;
  if (line.includes(" lowerbound") || line.includes(" upperbound")) return null;
  const wdl = line.match(/ wdl (\d+) (\d+) (\d+)/);
  const pv = line.match(/ pv (\S+)/);
  const mpv = line.match(/ multipv (\d+)/);
  if (!wdl || !pv) return null;
  return { multipv: mpv ? Number(mpv[1]) : 1, move: pv[1], expected: expectedFromWdl(Number(wdl[1]), Number(wdl[2]), Number(wdl[3])) };
}
// Each line's move and score, as searchLines in packages/chess/src/uci.ts (keep the two the same): each slot's last
// exact line, as always, unless that lists a move twice; then each move once, with its own latest exact line's score.
function searchLines(lines) {
  const exactSlots = new Map();
  const lastSlots = new Map();
  const exact = new Map();
  const bound = new Map();
  for (const l of lines) {
    const info = parseInfo(l);
    const any = info ?? parseInfo(l.replace(/ (?:lower|upper)bound/, ""));
    if (!any) continue;
    lastSlots.set(any.multipv, any.move);
    if (info) {
      exactSlots.set(info.multipv, info);
      exact.set(info.move, info);
    } else bound.set(any.move, any);
  }
  const bySlot = (slots) => [...slots].sort((a, b) => a[0] - b[0]).map(([, v]) => v);
  const plain = bySlot(exactSlots);
  const pick = (m) => ({ move: m.move, expected: m.expected });
  if (new Set(plain.map((m) => m.move)).size === plain.length) return plain.map(pick);
  const listed = new Set(lastSlots.values());
  return [...new Set([...plain.map((m) => m.move), ...bySlot(lastSlots)])]
    .filter((m) => listed.has(m))
    .map((m) => pick(exact.get(m) ?? bound.get(m)));
}

let queue = Promise.resolve();
const serial = (fn) => {
  const run = queue.then(fn, fn);
  queue = run.catch(() => undefined);
  return run;
};

async function ready() {
  const done = until((l) => l === "readyok");
  send("isready");
  await done;
}

// Whether UCI_Chess960 is on now, and whether a FEN is a Chess960 one (the same test as isChess960Fen).
let chess960 = false;
const isChess960Fen = (fen) => /[A-Ha-h]/.test(fen.split(" ")[2] ?? "");

const EXPIRED = "expired";

function score(fen, moves, nodes, deadline, top = 0) {
  return serial(async () => {
    if (deadline !== null && Date.now() >= deadline) throw new Error(EXPIRED);
    send("ucinewgame");
    send(`setoption name MultiPV value ${top || moves.length}`);
    await ready();
    if (isChess960Fen(fen) !== chess960) {
      chess960 = !chess960;
      send(`setoption name UCI_Chess960 value ${chess960}`);
    }
    send(`position fen ${fen}`);
    const done = until((l) => l.startsWith("bestmove"));
    send(top ? `go nodes ${nodes}` : `go nodes ${nodes} searchmoves ${moves.join(" ")}`);
    return searchLines(await done);
  });
}

const FEN = /^[1-8pnbrqkPNBRQK/]+ [wb] (-|[KQkq]+|[A-Ha-h]+) (-|[a-h][36]) \d+ \d+$/;
const UCI = /^[a-h][1-8][a-h][1-8][qrbn]?$/;

createServer((req, res) => {
  const reply = (status, body) => {
    res.writeHead(status, { "content-type": "application/json" });
    res.end(JSON.stringify(body));
  };
  if (req.method === "GET" && req.url === "/ping") return reply(200, { ok: true });
  if (req.method !== "POST" || req.url !== "/score") return reply(404, { error: "not found" });
  let raw = "";
  req.on("data", (c) => {
    raw += c;
    if (raw.length > 4096) req.destroy();
  });
  const arrived = Date.now();
  req.on("end", async () => {
    try {
      const { fen, moves, nodes, within, top } = JSON.parse(raw);
      const own = Number.isInteger(top) && top >= 1 && top <= 8 ? top : 0;
      const unique = own ? [] : [...new Set(moves)];
      if (typeof fen !== "string" || !FEN.test(fen) || (!own && !unique.length) || unique.length > 8 || !unique.every((m) => typeof m === "string" && UCI.test(m))) {
        return reply(400, { error: "bad request" });
      }
      const n = Math.max(10_000, Math.min(MAX_NODES, Number(nodes) || 2_000_000));
      const t = Date.now();
      const deadline = typeof within === "number" && within > 0 ? arrived + Math.min(within, 120_000) : null;
      const out = await score(fen, unique, n, deadline, own);
      reply(200, { moves: out, ms: Date.now() - t });
    } catch (e) {
      if (e instanceof Error && e.message === EXPIRED) return reply(503, { error: EXPIRED });
      reply(500, { error: String(e) });
    }
  });
}).listen(Number(process.env.ENGINE_PORT ?? 8080), async () => {
  send("uci");
  send("setoption name Threads value 1");
  send("setoption name Hash value 128");
  send("setoption name UCI_ShowWDL value true");
  await ready();
  console.log(`engine server ready on ${process.env.ENGINE_PORT ?? 8080}`);
});
