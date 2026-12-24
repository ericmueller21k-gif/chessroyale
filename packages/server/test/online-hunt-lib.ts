/**
 * The crash hunt online (Dec 23, notes/briefs/crash-hunt.md, part 3): whole raids and Battle Tower party floors through the lobby's own
 * rules, each made from its number `n` alone. Two or three people, each on a connection of their own that lags, drops at the worst moment
 * (his turn asked, a moment on, the scoring) and comes back, or leaves for good; the host among them. They pick, change their pick, call
 * the God King, use items, try the dark, miss turns, and send anything at any time; the host answers late, never, or with junk. The room
 * is stored and read back between any two events, as the Durable Object is. From `ROOMS` on: Santa's and the Abominable Snowman's matches
 * the server referees (one person; his moves, the scoring and the ride from the engine server), and the Hidden Boss's room (his forms, his
 * phase 2 on four boards).
 */
import { HIDDEN_ROOM, hiddenRoomSettings, santaMatchSettings, snowmanMatchSettings, BATTLE_TOWER, BOSS_POWERS, BOSS_DIFFICULTY, DEFAULT_SETTINGS, KING_ITEMS, PIECE_ITEMS, RAID_SETTINGS, START_ITEMS, bossPartySettings, floorSettings, mulberry32, stackRun, towerPartySettings, type Settings } from "@chessroyale/core";
import { applyMove, gameEnd, legalMoves, stackStandInRun, type MatchRunner, type ServerMessage } from "@chessroyale/chess";
import { KIT_EXTRA_TESTS, KIT_OPENING, KIT_STRESS, fakeEngine, hash, kitBosses, towerBosses } from "../../chess/test/boss-kit-lib.ts";
import { partyLobby } from "../src/boss-party.ts";
import { LobbyCore, newLobbyRecord, type PartyLobby } from "../src/lobby.ts";
import { refereedParty, santaParty } from "../src/santa-match.ts";
import { SNOWMAN } from "../src/snowman-quest.ts";
import { hostBoss, hostScore } from "./boss-kit-parity-lib.ts";

type Msg = ServerMessage;
type Sent = Parameters<LobbyCore["message"]>[1];

export interface OnlineRun {
  n: number;
  what: string;
  result: string | null;
  moves: number;
  minutes: number;
  did: Record<string, number>;
  failures: string[];
  log?: string[];
}

interface Person {
  seat: number;
  id: string | null;
  token?: string;
  on: boolean;
  /** Which connection: what an older one still carries is lost. */
  line: number;
  /** What this connection's page has been shown: a page back in a turn must be given its board. */
  shown: string;
  lag: number;
  gone: boolean;
  /** The last key of anything they were shown, and the turn's own. */
  key: string;
  turn: string;
  results: boolean;
}

const apart = (ids: readonly string[]) => BATTLE_TOWER.apart.some(([a, b]) => ids.includes(a) && ids.includes(b));

/** The matches from here on are the refereed ones and the Hidden Boss's room, in turn. */
export const ROOMS = 100_000;

export async function onlineHunt(n: number): Promise<OnlineRun> {
  const g = mulberry32(Math.floor(hash(`online-hunt:${n}`) * 2 ** 32));
  const chance = (p: number) => g() < p;
  const of = <T>(xs: readonly T[]): T => xs[Math.floor(g() * xs.length)]!;
  const int = (a: number, b: number) => a + Math.floor(g() * (b - a + 1));

  // ---- The match ----
  const plain = of(["raid", "party", "floor", "floor", "floor"] as const);
  const kind = n >= ROOMS ? (["santa", "snowman", "room"] as const)[n % 3]! : plain;
  const refereed = kind === "santa" || kind === "snowman";
  const people = refereed ? 1 : kind === "room" ? int(1, 4) : int(2, 3);
  let ids: string[];
  do ids = Array.from({ length: kind === "floor" ? int(1, 3) : 1 }, () => of(towerBosses()));
  while (new Set(ids).size < ids.length || apart(ids));
  if (n >= ROOMS) ids = [kind === "santa" ? "santa" : kind === "snowman" ? SNOWMAN.boss : "recluse"];
  const def = kitBosses().find((d) => d.id === ids[0]);
  const test = chance(0.4) ? "" : of([def?.powers?.passive ?? "", def?.powers?.ultimate ?? "", ...(KIT_EXTRA_TESTS[ids[0]!] ?? [])]);
  const all = ["dice-block", ...KING_ITEMS, ...START_ITEMS, ...Object.keys(PIECE_ITEMS)];
  const items = kind === "floor" && chance(0.8) ? Array.from({ length: int(1, 5) }, () => ({ item: of(all), holder: `u${int(0, people - 1)}`, seed: int(1, 1e6) })) : [];
  const floor = int(1, 99);
  const overrides = JSON.parse(
    JSON.stringify({
      ...(kind === "santa"
        ? santaMatchSettings()
        : kind === "snowman"
        ? snowmanMatchSettings(of([undefined, undefined, undefined, 60]))
        : kind === "room"
        ? { ...hiddenRoomSettings(), ...(chance(0.5) ? {} : { recluseChild: false }) }
        : kind === "floor"
        ? towerPartySettings({ ...floorSettings({ floors: [...Array.from({ length: floor - 1 }, () => ids), ids] }), ...(items.length ? { towerItems: items } : {}) } as Partial<Settings>)
        : kind === "party"
          ? { ...bossPartySettings(of(BOSS_DIFFICULTY).id), bossId: ids[0], bossPicked: ids[0] }
          : { ...RAID_SETTINGS, bossId: ids[0], roundsPerStage: 1, firstStageRounds: 1 }),
      ...(n >= ROOMS ? {} : { bossPowerTest: test, bossMaxMoves: of([15, 30, 60]) }),
      boardIntroSeconds: 0,
      ...(chance(0.3) ? { lastStandFromMove: 0 } : {}),
    }),
  ) as NonNullable<Parameters<typeof newLobbyRecord>[2]>;
  const settings = { ...DEFAULT_SETTINGS, ...overrides } as Settings;
  const drops = of([0, 0.01, 0.04, 0.12]);
  const leaves = n >= ROOMS ? of([0, 0, 0, 0.001]) : of([0, 0, 0.004, 0.02]);
  const stores = of([0.05, 1]);
  const slow = of([0, 0, 0.1, 0.4]);
  // (Alone on a clock, a missed turn is the whole battle lost on time: seldom, so most go on to their powers.)
  const quiet = n >= ROOMS ? of([0, 0, 0, 0.01]) : of([0, 0, 0.02, 0.3]);
  const junk = of([0, 0, 0.05, 0.3]);
  const mash = of([0, 0.05, 0.3]);
  const kings = of([0.03, 0.2]);
  const seeded = chance(0.6);
  const server = n >= ROOMS ? of([0.9, 0.99, 1, 1]) : of([0, 0.2, 1]);
  const run: OnlineRun = {
    n,
    what: `online ${n}: ${kind} ${ids.join(" + ")}${kind === "floor" ? ` floor ${floor}, items ${items.map((x) => `${x.item} (${x.holder})`).join(", ") || "none"}` : ""}, ${people} people, ?power=${test || "none"}, drops ${drops}, leaves ${leaves}, slow ${slow}, junk ${junk}, mash ${mash}`,
    result: null,
    moves: 0,
    minutes: 0,
    did: {},
    failures: [],
  };
  const did = (what: string) => void (run.did[what] = (run.did[what] ?? 0) + 1);
  const log: string[] = [];
  const T0 = 1_000_000;
  let now = T0;
  const note = (s: string) => void (log.push(`${now - T0} ${s}`), log.length > 40 && !process.env.HUNT_LOG && log.shift());
  const fail = (what: string) => run.failures.length < 3 && void run.failures.push(`${run.what}\n  at ${now - T0} ms: ${what}\n  last: ${log.slice(-14).join(" | ")}`);

  // ---- Time: what's due, in order ----
  const due: { at: number; seq: number; go: () => void | Promise<void> }[] = [];
  let seq = 0;
  const later = (ms: number, go: () => void | Promise<void>) => void due.push({ at: now + Math.max(0, Math.round(ms)), seq: seq++, go });

  const ps: Person[] = Array.from({ length: people }, (_, seat) => ({ seat, id: null, on: false, line: 0, shown: "", lag: int(10, 120), gone: false, key: "", turn: "", results: false }));
  const who = (id: string) => ps.find((p) => p.id === id);
  const io = {
    now: () => now,
    judgeRng: mulberry32(n * 17 + 3),
    // (The engine server, in two matches of three: it answers, refuses, or is never back.)
    ...(server
      ? {
          phase2Search: (req: { id: string; fen: string }) => {
            did("server search");
            const how = chance(server) ? "answers" : of(["refuses", "silent"]);
            did(`server ${how}`);
            // (In a refereed match these are your moves' scores too: mostly close, or every move is a blunder and the battle ends at once.)
            const wild = chance(0.03);
            if (how !== "silent") later(kind === "snowman" ? int(200, 1_500) : int(200, 14_000), () => core.phase2Searched(req.id, how === "answers" ? legalMoves(req.fen).map((move) => ({ move, expected: n < ROOMS || wild ? g() : 0.45 + 0.1 * g() })) : null));
          },
        }
      : {}),
    icon: () => undefined,
    send: (id: string, msg: unknown) => {
      const p = who(id);
      if (!p?.on) return;
      const line = p.line;
      const m = JSON.parse(JSON.stringify(msg)) as Msg;
      later(p.lag, async () => void (p.on && p.line === line && (await hear(p, m))));
    },
    close: (id: string) => {
      const p = who(id);
      if (p) p.on = false;
    },
  };
  const library = [of([KIT_OPENING, KIT_STRESS])];
  const rng = mulberry32(n * 31 + 5);
  const start = { id: 1, members: ps.map((p) => ({ id: `m${p.seat}`, seat: p.seat, pass: `pass${p.seat}`, userId: `u${p.seat}` })), bots: 0, leaderSeat: 0, boss: kind === "floor" ? "" : ids[0]!, difficulty: "normal" as const };
  const room = (): PartyLobby =>
    kind === "santa"
      ? santaParty("u0", "pass0", now)
      : kind === "snowman"
        ? refereedParty(SNOWMAN, "u0", "pass0", now)
        : { admits: Object.fromEntries(ps.map((p) => [`pass${p.seat}`, { seat: p.seat, member: `u${p.seat}`, userId: `u${p.seat}` }])), size: people, bots: 4 - people, leaderSeat: 0, startBy: now + HIDDEN_ROOM.joinWaitSec * 1000, seats: {}, partyCode: "", startId: 1, room: true };
  const record = n >= ROOMS ? newLobbyRecord("HUNTA", now, overrides, room()) : kind === "raid" ? newLobbyRecord("HUNTA", now, overrides) : newLobbyRecord("HUNTA", now, overrides, partyLobby(start, "PARTY", now, kind === "floor" ? { fight: "f1" } : undefined));
  let core = new LobbyCore(record, io, library, rng, settings);
  const runner = () => (core as unknown as { runner: MatchRunner | null }).runner;
  const engine = fakeEngine();
  const ends: { uid: string; outcome: string }[] = [];

  // ---- A person's connection ----
  const say = (p: Person, m: Sent, ms = 0) => {
    const line = p.line;
    later(ms, () => {
      if (!p.on || p.line !== line) return;
      later(p.lag, () => {
        if (p.on && p.line === line && p.id) core.message(p.id, JSON.parse(JSON.stringify(m)) as Sent);
      });
    });
  };
  const join = (p: Person) => {
    if (p.gone || p.on || core.record.phase === "results") return;
    p.on = true;
    p.line++;
    p.shown = "";
    // (The answer comes inside connect, before its id is known here: a seat taken anew is told once it is.)
    const got = core.connect(p.token, `P${p.seat}`, p.seat ? "phone" : "computer", false, 1500, undefined, `u${p.seat}`, null, null, false, kind === "raid" ? {} : { pass: `pass${p.seat}`, seat: p.seat }, seeded, false, true) as { ok: boolean; id?: string; playerId?: string; token?: string; message?: string };
    if (!got.ok) {
      p.on = false;
      const left = core.record.left?.some((l) => l.id === p.id);
      if (!left) fail(`seat ${p.seat} can't come back: ${got.message}`);
      p.gone = true;
      return;
    }
    const h = core.record.humans.find((x) => core.record.accounts?.[x.id] === `u${p.seat}`)!;
    const fresh = p.id === null;
    p.id = h.id;
    p.token = h.token;
    if (fresh) core.resendTo(h.id);
    if (seeded) say(p, { t: "speed", nps: 800_000 }), say(p, { t: "maiaReady" });
    did(fresh ? "joined" : "came back");
  };
  const drop = (p: Person, why: string) => {
    if (!p.on || p.gone || !p.id) return;
    p.on = false;
    p.line++;
    did(`dropped ${why}`);
    note(`seat ${p.seat} drops (${why})`);
    core.disconnect(p.id);
    later(of([200, 1_500, 8_000, 40_000, 100_000, 200_000]), () => join(p));
  };
  const leave = (p: Person, why: string) => {
    if (!p.on || p.gone || !p.id || !runner()) return;
    p.gone = true;
    did(`left ${why}`);
    note(`seat ${p.seat} leaves (${why})`);
    core.message(p.id, { t: "resign" });
    p.on = false;
    p.line++;
  };

  // ---- What they do with what they're shown ----
  const anything = (p: Person) => {
    const r = runner();
    const fen = r?.boards.get(r.state.boards[0]!)?.fen;
    const moves = fen ? legalMoves(fen) : [];
    const key = chance(0.8) ? p.turn : p.key;
    did("mashed");
    const m = of<() => Sent>([
      () => ({ t: "pick", key, move: of(moves) ?? "e2e4" }),
      () => ({ t: "king", key }),
      () => ({ t: "king", key, strike: true }),
      () => ({ t: "darkTry", key, move: of(moves) ?? "a1a5" }),
      () => ({ t: "dice", key }),
      () => ({ t: "item", key, item: of(all) }),
      () => ({ t: "powerUp", key }),
      () => ({ t: "bossMove", key: p.key, move: of(moves) ?? "" }),
      () => ({ t: "lightsTap", key: p.key, round: int(0, 3), square: `${of([..."abcdefgh"])}${int(1, 8)}` }),
      () => ({ t: "rushPlace", key: p.key, places: { [`${of([..."abcdefgh"])}${int(1, 8)}`]: of(["p", "q", "n"]) } }),
      () => ({ t: "dodgeVote", key: p.key, round: int(0, 3), square: `${of([..."abcdefgh"])}${int(1, 8)}` }),
      () => ({ t: "stackRun", key: p.key, taps: [300, 900, 1500] }),
      () => ({ t: "phase2Move", key: p.key, board: int(0, 3), move: of(moves) ?? "e7e5", ply: int(0, 9) }),
    ])();
    say(p, m);
  };
  const turn = (p: Person, m: Extract<Msg, { t: "round" }>) => {
    if (!m.board || !m.boss) return;
    let allowed = (m.boss as { powers?: { allowed?: string[] | null } }).powers?.allowed ?? legalMoves(m.board.fen);
    if (!allowed.length) return fail(`seat ${p.seat} is asked for a move with none allowed: ${m.board.fen}`);
    if (chance(quiet)) return did("missed a turn");
    const think = (kind === "snowman" ? of([200, 500, 1_000, 3_000]) : kind === "santa" ? of([300, 2_000, 9_000]) : of([300, 2_000, 9_000, 25_000, 70_000])) * (0.5 + g());
    // (Seldom into a mate in one: a battle of random moves is over before his powers come.)
    if (n >= ROOMS && chance(0.95)) {
      const mated = (x: string) => legalMoves(applyMove(m.board!.fen, x)).some((y) => gameEnd(applyMove(applyMove(m.board!.fen, x), y), []) === "checkmate");
      for (let tries = 0; tries < 6; tries++) {
        const x = of(allowed);
        if (!mated(x)) {
          allowed = [x];
          break;
        }
      }
    }
    const key = m.key;
    const mine = items.filter((x) => x.holder === `u${p.seat}`);
    if (mine.length && chance(0.3)) {
      const it = of(mine).item;
      did(`item ${it}`);
      say(p, it === "dice-block" ? { t: "dice", key } : { t: "item", key, item: it }, think * 0.6);
    }
    if (chance(kings)) did("strike"), say(p, { t: "king", key, strike: true }, think * 0.5);
    if (chance(0.15)) did("dark try"), say(p, { t: "darkTry", key, move: `${of([..."abcdefgh"])}${int(1, 8)}${of([..."abcdefgh"])}${int(1, 8)}` }, think * 0.7);
    // (A call can be refused, no charge left: a pick after it, as a person would.)
    if (chance(kings)) return did("king"), say(p, { t: "king", key }, think), say(p, { t: "pick", key, move: of(allowed) }, think + 5_000);
    say(p, { t: "pick", key, move: of(allowed) }, think);
    if (chance(0.15)) did("changed a pick"), say(p, { t: "pick", key, move: of(allowed) }, think + 700);
  };
  const work = async (p: Person, m: Extract<Msg, { t: "scoreRequest" | "bossRequest" }>) => {
    const r = runner();
    if (!r) return;
    const wait = chance(slow) ? of([4_000, 15_000, 45_000]) : int(50, 1_200);
    if (chance(slow / 4)) return did(`never answered ${m.t}`);
    const answer: Sent = m.t === "scoreRequest" ? { t: "scores", key: m.key, boards: await Promise.all(m.jobs.map((j) => hostScore(engine, r.settings, j))) } : await hostBoss(engine, r.settings, m, g);
    if (answer.t === "bossMove" && chance(junk)) did("junk answer"), (answer.move = of(["", "e2e4", "zz", "a1a1", "h8h1 h8h2"]));
    say(p, answer, wait);
    if (chance(0.05)) did("answered twice"), say(p, answer, wait + 300);
  };
  const seen = new Map<string, string>();
  const hear = async (p: Person, m: Msg) => {
    const x = m as unknown as { key?: string; t: string; boss?: { id?: string }; [k: string]: unknown };
    for (const s of ["rush", "dodge", "stack", "lights"]) if ((x[s] as { key?: string } | undefined)?.key) p.key = (x[s] as { key: string }).key;
    if (typeof x.key === "string") p.key = x.key;
    // (Which of his powers came, once a turn, as the first person here sees them.)
    if (m.t === "round" && p === ps.find((q) => q.on)) for (const e of m.boss?.powers?.events ?? []) did(`power ${e.kind}`);
    if (["round", "boss", "reveal", "results", "opening", "lights", "phase2"].includes(m.t)) p.shown = m.t;
    if (["strike", "crystal", "tally", "locked"].includes(m.t) && !p.shown) fail(`seat ${p.seat}'s page is back with "${m.t}" and no board`);
    // The worst moments: as his turn is asked, a moment of his is on, or the turn is locked.
    if (["boss", "bossRequest", "scoreRequest", "locked", "round", "lights", "strike"].includes(m.t)) {
      if (chance(drops)) return drop(p, `at ${m.t}`);
      if (chance(leaves)) return leave(p, `at ${m.t}`);
      if (chance(0.03)) p.lag = of([10, 80, 400, 3_000, 12_000]);
    }
    if (chance(mash)) anything(p);
    if (m.t === "round") {
      if (!m.board) return;
      const was = seen.get(m.key);
      if (was && was !== m.board.fen) fail(`turn ${m.key} shown on two boards: ${was} and ${m.board.fen}`);
      seen.set(m.key, m.board.fen);
      p.turn = m.key;
      note(`seat ${p.seat} round ${m.key}`);
      return turn(p, m);
    }
    if (m.t === "scoreRequest" || m.t === "bossRequest") return work(p, m);
    if (m.t === "phase2Ask") {
      if (chance(quiet)) return did("never answered phase2Ask");
      return say(p, { t: "phase2Answer", id: m.id, move: chance(junk) ? "zz" : of(legalMoves(m.fen)) }, chance(slow) ? 20_000 : int(50, 1_500));
    }
    if (m.t === "phase2") {
      did("phase 2 shown");
      for (const b of m.p2.boards) {
        const turnKey = `${m.p2.key} ${b.id} ${b.history.length}`;
        if (b.player !== p.id || b.turnAt === null || b.result || p.turn === turnKey) continue;
        p.turn = turnKey;
        const moves = legalMoves(b.fen);
        if (!moves.length) return fail(`seat ${p.seat}'s board of phase 2 is asked for a move with none allowed: ${b.fen}`);
        if (!chance(quiet)) say(p, { t: "phase2Move", key: m.p2.key, board: b.id, move: of(moves), ply: b.history.length }, Math.max(0, m.p2.clocksAt - now) + of([200, 1_500, 6_000, 20_000]));
      }
      return;
    }
    if (m.t === "results") {
      p.results = true;
      return;
    }
    if (m.t === "boss" || m.t === "lights") {
      const boss = runner()?.boss;
      const y = m as unknown as { lights?: { key: string }; dodge?: { key: string; round: number }; stack?: { key: string; at: number }; rush?: { key: string } };
      const sq = () => `${of([..."abcdefgh"])}${int(1, 8)}`;
      if (y.lights?.key && chance(0.7)) for (let i = 0; i < 4; i++) say(p, { t: "lightsTap", key: y.lights.key, round: int(0, 2), square: sq() }, int(1_000, 15_000));
      if (y.dodge?.key && chance(0.7)) say(p, { t: "dodgeVote", key: y.dodge.key, round: y.dodge.round, square: sq() }, int(500, 6_000));
      if (y.rush?.key && chance(0.7)) say(p, { t: "rushPlace", key: y.rush.key, places: { [sq()]: "p" } }, int(500, 9_000));
      if (y.stack?.key && boss?.powers?.stack && p.id && chance(0.7)) {
        const taps = stackStandInRun(boss.powers.seed, boss.powers.stack.turn, p.id);
        say(p, { t: "stackRun", key: y.stack.key, taps }, y.stack.at + BOSS_POWERS.boingoStack.introMs + stackRun(taps).ms - now + int(0, 4_000));
      }
    }
  };

  // ---- Played ----
  for (const p of ps) later(p.seat === 0 ? 0 : int(100, 9_000), () => join(p));
  if (kind === "raid") later(10_000, () => void (ps[0]!.id && core.message(core.record.hostId!, { t: "start" })));
  let moved = { ply: "", at: now };
  let checked = "";
  try {
    for (let i = 0; i < 60_000; i++) {
      due.sort((a, b) => a.at - b.at || a.seq - b.seq);
      const alarm = core.nextAlarm;
      const next = due[0];
      const phase = core.record.phase;
      if (phase === "results" && !next) break;
      if (alarm === null && !next) {
        fail(`nothing left to wake the match in ${phase} (${core.record.humans.filter((h) => h.connected).length} here)`);
        break;
      }
      if (alarm !== null && phase !== "results" && (!next || alarm <= next.at)) {
        now = Math.max(now, alarm);
        core.alarm();
      } else {
        due.shift();
        now = Math.max(now, next!.at);
        await next!.go();
      }
      if (kind === "floor") ends.push(...core.takeTowerEnds());
      const r = runner();
      const board = r?.boards.get(r.state.boards[0]!);
      if (r?.boss && board) {
        const state = `${core.record.phase} ${board.fen}`;
        if (state !== checked) {
          checked = state;
          note(`${core.record.phase} ${r.boss.crowdMoves}`);
          if (!/K/.test(board.fen) || !/k/.test(board.fen)) fail(`a king is missing: ${board.fen}`);
          if (core.record.phase === "play" && (board.fen.split(" ")[1] as string) !== r.boss.crowdSide) fail(`your turn on his move: ${board.fen}`);
          if (core.record.phase === "play" && !legalMoves(board.fen).length) fail(`your turn with no legal move: ${board.fen}`);
        }
        // (The Hidden Boss's form won now and then by the admin's trigger: random play seldom reaches his next form or his phase 2.)
        if (kind === "room" && core.record.phase === "play" && chance(0.002) && ps[0]!.id && core.winFormTrigger(ps[0]!.id, true)) did("form won");
        const ply = `${board.history.length} ${core.record.recluse2 ? JSON.stringify(core.record.recluse2).length : ""}`;
        if (ply !== moved.ply) moved = { ply, at: now };
        else if (core.record.phase !== "results" && now - moved.at > 20 * 60_000) {
          fail(`no move for 20 minutes in ${core.record.phase}`);
          break;
        }
      } else if (now - T0 > 20 * 60_000 && core.record.phase !== "results") {
        // (Nobody here to begin it: fine; someone here: stuck.)
        if (core.record.humans.some((h) => h.connected)) fail(`never began: ${core.record.phase}`);
        break;
      }
      if (chance(stores)) {
        did("stored");
        const kept = JSON.stringify(core.save());
        core = new LobbyCore(JSON.parse(kept), io, library, rng, settings);
      }
      if (i === 59_999) fail("60,000 events and no end");
    }
  } catch (e) {
    fail(`threw: ${(e as Error).stack?.split("\n").slice(0, 7).join(" < ")}`);
  }
  // ---- The end ----
  const r = runner();
  run.result = r?.boss?.result ?? null;
  run.moves = r?.boss?.crowdMoves ?? 0;
  run.minutes = Math.round((now - T0) / 60_000);
  if (core.record.phase === "results" && r?.boss) {
    did(`end: ${run.result ?? "everyone left"}`);
    const board = r.boards.get(r.state.boards[0]!)!;
    if (kind !== "room" && gameEnd(board.fen, []) === "checkmate") {
      const loser = board.fen.split(" ")[1];
      const won = loser === r.boss.crowdSide ? "boss" : "crowd";
      if (run.result !== won) fail(`checkmate by the ${won}, recorded as ${run.result}: ${board.fen}`);
    }
    for (const p of ps) if (p.on && !p.gone && !p.results) fail(`seat ${p.seat} is here and was never shown the results`);
    if (kind === "floor") {
      for (const p of ps) {
        const mine = ends.filter((e) => e.uid === `u${p.seat}`);
        if (mine.length !== 1) fail(`u${p.seat}'s copy of the floor was ended ${mine.length} times`);
        else if (p.gone && p.id && run.did[`joined`] && mine[0]!.outcome !== "left" && core.record.left?.some((l) => l.id === p.id)) fail(`u${p.seat} left and is written as ${mine[0]!.outcome}`);
      }
    }
  }
  if (process.env.HUNT_LOG) run.log = log;
  return run;
}
