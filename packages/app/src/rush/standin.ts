/**
 * Rush: a small stand-in for the rules, so the screen can be built and played before they land. Same shapes, same front door
 * (packages/chess/src/rush/types.ts). It goes when the real ones come (rules.ts names which is in use).
 */
import { FILES, RANKS, SQUARE, TICK_MS, type Battle, type CardDef, type CardId, type Command, type PieceId, type RushEvent, type Side, type SideState, type Unit, type UnitDef, type UnitKind } from "@chessroyale/chess/rush";

export const BAR_MAX = 10_000;
export const NOTCH_STEPS = 5;
export const IDLE_STEPS = 120;
export const TO_WIN = 21;
export const TIME_STEPS = (5 * 60_000) / TICK_MS;
const LEVEL_AT = [0, 60_000 / TICK_MS, 135_000 / TICK_MS];

const def = (kind: UnitKind, points: number, walk: UnitDef["walk"], speed: number, push: number, hp: number, hit: number, windPerNotch: number, notches: number, notchCost: number): UnitDef => ({ kind, points, walk, speed, push, hp, hit, radius: 380, windPerNotch, notches, notchCost });
const DEFS: Record<string, UnitDef> = Object.fromEntries(
  [
    def("pawn", 1, "straight", 40, 10, 100, 1, 42, 8, 250),
    def("passer", 1, "straight", 100, 3, 30, 1, 20, 6, 300),
    def("knight", 3, "hop", 70, 6, 60, 1, 30, 6, 500),
    def("bishop", 3, "diagonal", 50, 9, 90, 1, 36, 7, 500),
    def("rook", 5, "straight", 28, 30, 200, 2, 40, 8, 800),
    def("queen", 9, "straight", 26, 20, 200, 6, 45, 8, 1000),
    def("king", 4, "straight", 28, 12, 200, 1, 45, 8, 650),
    def("jester", 2, "wander", 45, 6, 80, 1, 40, 7, 400),
    def("clock", 2, "straight", 30, 8, 80, 1, 40, 7, 400),
    def("hand", 1, "straight", 60, 2, 40, 0, 30, 6, 300),
    def("fork", 2, "straight", 45, 8, 80, 3, 38, 7, 450),
    def("broker", 2, "straight", 24, 6, 90, 1, 50, 8, 500),
  ].map((d) => [d.kind, d]),
);
export const unitDef = (_b: Battle, _side: Side, kind: UnitKind): UnitDef => DEFS[kind] ?? DEFS.pawn!;

const card = (id: string, name: string, type: CardDef["type"], cost: number, text: string, aim: CardDef["aim"], tier: 1 | 2 | 3 = 1): CardDef => ({ id, family: id, name, type, rarity: "common", tier, cost, text, aim, effects: [] });
const CARDS = [
  card("frost", "Frost", "action", 1500, "Freezes their pieces on your arrow's file for 3 seconds.", "file"),
  card("gust", "Gust", "action", 1200, "Shoves their pieces on your arrow's file back 1 square.", "file"),
  card("oil", "Oil Can", "action", 1000, "Winds your pieces on your arrow's file by 2 notches.", "file"),
  card("turnabout", "Turnabout", "action", 2500, "Turns their pieces on your arrow's file around.", "file", 2),
];
export const cardDef = (id: CardId): CardDef => CARDS.find((c) => c.id === id) ?? CARDS[0]!;
export const deckFor = (_seed: number): CardId[] => Array.from({ length: 20 }, (_, i) => CARDS[i % CARDS.length]!.id);

const rand = (b: Battle): number => ((b.rng = (Math.imul(b.rng, 1664525) + 1013904223) >>> 0), b.rng / 2 ** 32);

export function newBattle(seed: number, decks: [CardId[], CardId[]]): Battle {
  const side = (deck: CardId[]): SideState => ({ aim: 3, bar: BAR_MAX / 2, winding: null, points: 0, hand: deck.slice(0, 3), deck: deck.slice(3), discard: [], passives: [], drawIn: 240 });
  return { tick: 0, seed, rng: seed >>> 0 || 1, level: 1, sides: [side(decks[0]), side(decks[1])], units: [], walls: [], nextId: 1, over: null };
}

export function step(b: Battle, commands: readonly Command[]): RushEvent[] {
  const out: RushEvent[] = [];
  if (b.over) return out;
  b.tick++;
  const level = b.tick >= LEVEL_AT[2]! ? 3 : b.tick >= LEVEL_AT[1]! ? 2 : 1;
  if (level !== b.level) out.push({ e: "level", level: (b.level = level) });
  for (const c of commands) {
    const s = b.sides[c.side];
    if (c.do === "aim") s.aim = Math.max(0, Math.min(FILES - 1, c.file));
    else if (c.do === "wind") {
      const d = unitDef(b, c.side, c.piece);
      if (s.bar < d.notchCost) out.push({ e: "refused", side: c.side, why: "bar" });
      else ((s.bar -= d.notchCost), (s.winding = { piece: c.piece, notches: 1, since: b.tick }));
    } else if (c.do === "drop") {
      if (s.winding) s.bar = Math.min(BAR_MAX, s.bar + s.winding.notches * unitDef(b, c.side, s.winding.piece).notchCost);
      s.winding = null;
    } else if (c.do === "send") {
      const w = s.winding;
      if (!w) continue;
      s.winding = null;
      const d = unitDef(b, c.side, w.piece);
      const u: Unit = { id: b.nextId++, side: c.side, kind: w.piece, x: s.aim * SQUARE + 500, y: c.side ? RANKS * SQUARE : 0, dir: c.side ? -1 : 1, dx: d.walk === "diagonal" ? (rand(b) < 0.5 ? -1 : 1) : 0, hp: d.hp, maxHp: d.hp, wind: w.notches * d.windPerNotch, maxWind: d.notches * d.windPerNotch, idle: 0, on: [] };
      b.units.push(u);
      out.push({ e: "sent", unit: u.id, side: c.side, kind: u.kind });
    } else {
      const d = cardDef(c.card);
      const at = s.hand.indexOf(c.card);
      if (at < 0) continue;
      if (s.bar < d.cost) out.push({ e: "refused", side: c.side, why: "bar" });
      else if (d.tier > b.level) out.push({ e: "refused", side: c.side, why: "level" });
      else {
        s.bar -= d.cost;
        s.hand.splice(at, 1);
        s.discard.push(c.card);
        out.push({ e: "card", side: c.side, card: c.card, file: s.aim });
        for (const u of b.units) {
          if (Math.floor(u.x / SQUARE) !== s.aim) continue;
          if (u.side === c.side) u.wind += c.card === "oil" ? 2 * unitDef(b, u.side, u.kind).windPerNotch : 0;
          else if (c.card === "frost") u.on.push({ effect: "frozen", left: 60 });
          else if (c.card === "gust") u.y -= u.dir * SQUARE;
          else if (c.card === "turnabout") ((u.dir = -u.dir as 1 | -1), out.push({ e: "turned", unit: u.id }));
        }
      }
    }
  }
  for (const side of [0, 1] as const) {
    const s = b.sides[side];
    s.bar = Math.min(BAR_MAX, s.bar + 38);
    if (s.winding && (b.tick - s.winding.since) % NOTCH_STEPS === 0 && b.tick > s.winding.since) {
      const d = unitDef(b, side, s.winding.piece);
      if (s.winding.notches < d.notches && s.bar >= d.notchCost) ((s.bar -= d.notchCost), s.winding.notches++);
    }
    if (--s.drawIn <= 0) {
      s.drawIn = 240;
      if (!s.deck.length) s.deck = s.discard.splice(0);
      const next = s.hand.length < 5 ? s.deck.shift() : undefined;
      if (next) (s.hand.push(next), out.push({ e: "drew", side, card: next }));
    }
  }
  const gone = new Set<number>();
  for (const u of b.units) {
    u.on = u.on.filter((o) => --o.left > 0);
    if (u.on.some((o) => o.effect === "frozen")) continue;
    const d = unitDef(b, u.side, u.kind);
    if (u.wind <= 0) {
      if (!u.idle++) out.push({ e: "stopped", unit: u.id });
      if (u.idle > IDLE_STEPS) (gone.add(u.id), out.push({ e: "gone", unit: u.id, kind: u.kind, side: u.side, x: u.x, y: u.y, why: "faded" }));
      continue;
    }
    u.idle = 0;
    u.wind--;
    const foe = b.units.find((v) => v.side !== u.side && !gone.has(v.id) && Math.abs(v.x - u.x) < 700 && (v.y - u.y) * u.dir > 0 && Math.abs(v.y - u.y) < 760);
    if (foe) {
      const fd = unitDef(b, foe.side, foe.kind);
      if (b.tick % 10 === 0) (out.push({ e: "bumped", a: u.id, b: foe.id, x: (u.x + foe.x) / 2, y: (u.y + foe.y) / 2 }), out.push({ e: "hurt", unit: foe.id, amount: d.hit * 10 }));
      foe.hp -= d.hit;
      if (d.push > fd.push) ((u.y += (u.dir * d.speed) >> 1), (foe.y += (u.dir * d.speed) >> 1));
      if (foe.hp <= 0) (gone.add(foe.id), out.push({ e: "gone", unit: foe.id, kind: foe.kind, side: foe.side, x: foe.x, y: foe.y, why: "beaten" }));
    } else u.y += u.dir * d.speed;
    if (d.walk === "wander" && b.tick % 24 === 0) u.dx = (Math.floor(rand(b) * 3) - 1) as -1 | 0 | 1;
    u.x += u.dx * d.speed;
    if (u.x < 400 || u.x > FILES * SQUARE - 400) ((u.x = Math.max(400, Math.min(FILES * SQUARE - 400, u.x))), (u.dx = -u.dx as -1 | 0 | 1));
  }
  for (const u of b.units) {
    if (gone.has(u.id) || (u.y > 0 && u.y < RANKS * SQUARE) || (u.y <= 0 ? u.dir > 0 && u.side === 0 && u.wind > 0 : u.dir < 0 && u.side === 1 && u.wind > 0)) continue;
    const to: Side = u.y <= 0 ? 1 : 0;
    const { points } = unitDef(b, u.side, u.kind);
    gone.add(u.id);
    b.sides[to].points += points;
    out.push({ e: "crossed", unit: u.id, side: to, kind: u.kind, points, x: u.x });
  }
  if (gone.size) b.units = b.units.filter((u) => !gone.has(u.id));
  const [p, q] = [b.sides[0].points, b.sides[1].points];
  if (p >= TO_WIN || q >= TO_WIN || (b.tick >= TIME_STEPS && p !== q)) {
    b.over = { winner: p > q ? 0 : 1, why: b.tick >= TIME_STEPS ? "time" : "points" };
    out.push({ e: "over", winner: b.over.winner });
  }
  return out;
}

export interface BotMemory {
  until: number;
  file: number;
  piece: PieceId | null;
}
export const newBotMemory = (): BotMemory => ({ until: 40, file: 3, piece: null });
export function botCommands(b: Battle, side: Side, skill: "easy" | "normal" | "hard", m: BotMemory): Command[] {
  const s = b.sides[side];
  const out: Command[] = [];
  if (b.tick % 4 === 0 && s.aim !== m.file) out.push({ side, do: "aim", file: s.aim + Math.sign(m.file - s.aim) });
  if (b.tick < m.until) return out;
  if (m.piece) {
    out.push({ side, do: "send" });
    m.piece = null;
    m.file = Math.floor(Math.random() * FILES);
    m.until = b.tick + { easy: 60, normal: 34, hard: 18 }[skill];
  } else if (s.aim === m.file) {
    const all = Object.keys(DEFS) as PieceId[];
    m.piece = all[Math.floor(Math.random() * all.length)]!;
    out.push({ side, do: "wind", piece: m.piece });
    m.until = b.tick + NOTCH_STEPS * (3 + Math.floor(Math.random() * 4));
  }
  return out;
}
