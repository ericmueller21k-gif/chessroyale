import { RUSH } from "@chessroyale/core";
import { countUnits, fileX, homeY, LENGTH, putStatus, rewind, spawn, strike, turnHome, zap } from "./acts.ts";
import { draw } from "./sim.ts";
import { FILES, SQUARE, type Battle, type CardEffect, type RushEvent, type Side, type Unit } from "./types.ts";
import { baseDef, forward, isHero, unitDef, untouchable } from "./units.ts";

/** What each part of a card does (`CardEffect`). A hero's trick is made of the same parts. */

type Who = "theirs" | "yours" | "all";
type Where = "file" | "wide" | "board";

/** The pieces a part reaches: on the file, on it and the ones beside it, or everywhere. */
function reached(b: Battle, side: Side, file: number, who: Who, where: Where): Unit[] {
  const half = where === "board" ? Infinity : where === "wide" ? 1.5 * SQUARE : 0.5 * SQUARE;
  return b.units.filter((u) => (who === "all" || (who === "yours") === (u.side === side)) && Math.abs(u.x - fileX(file)) <= half && !untouchable(u));
}

const nearest = (us: Unit[], side: Side): Unit[] => us.sort((p, q) => (p.y - q.y) * forward(side) || p.id - q.id);

export function runEffects(b: Battle, ev: RushEvent[], side: Side, file: number, effects: readonly CardEffect[]): void {
  for (const e of effects) run(b, ev, side, file, e);
}

function run(b: Battle, ev: RushEvent[], side: Side, file: number, e: CardEffect): void {
  switch (e.do) {
    case "status":
      for (const u of reached(b, side, file, e.who, e.where)) putStatus(u, e.status, e.steps, e.power);
      return;
    case "damage":
      for (const u of reached(b, side, file, e.who, e.where)) strike(ev, u, e.amount);
      return;
    // With a count, the nearest your edge that can be turned.
    case "turn": {
      let left = e.count ?? Infinity;
      for (const u of nearest(reached(b, side, file, e.who, e.where), side)) if (left > 0 && turnHome(ev, u)) left--;
      return;
    }
    // Back toward its own edge at two squares a second's pace, and never over it.
    case "shove":
      for (const u of reached(b, side, file, e.who, e.where)) putStatus(u, "shoved", e.squares * 10);
      return;
    case "pull":
      b.pull = Math.max(b.pull, e.steps);
      return;
    case "wind":
      for (const u of reached(b, side, file, e.who, e.where)) rewind(b, ev, u, e.notches);
      return;
    case "unwind":
      for (const u of reached(b, side, file, e.who, e.where)) rewind(b, ev, u, -e.notches);
      return;
    case "send":
      for (let i = 0; i < e.count && countUnits(b, side) < RUSH.maxUnits; i++) {
        const gap = 2 * unitDef(b, side, e.kind).radius + 20;
        // One file: one in front of the other. Wide: the arrow's file, then either side of it. Spread: every file once, from the left.
        const at = e.where === "file" ? file : e.where === "wide" ? file + [0, -1, 1][i % 3]! : Math.floor(((i + 0.5) * FILES) / e.count) % FILES;
        const row = e.where === "file" ? i : e.where === "wide" ? Math.floor(i / 3) : 0;
        spawn(b, ev, side, e.kind, fileX(Math.max(0, Math.min(FILES - 1, at))), homeY(side) + forward(side) * row * gap, e.notches);
      }
      return;
    // Their pieces nearest your edge, or worth the most, change sides and walk your way. A hero never does.
    case "swap": {
      const near = nearest(reached(b, side, file, e.who, e.where).filter((u) => !isHero(u.kind)), side);
      if (e.best) near.sort((p, q) => baseDef(q.kind).points - baseDef(p.kind).points);
      for (const u of near.slice(0, e.count)) {
        if (countUnits(b, side) >= RUSH.maxUnits) return;
        u.side = side;
        u.dir = forward(side);
        ev.push({ e: "turned", unit: u.id });
      }
      return;
    }
    case "wall":
      for (let i = 0; i < e.ranks; i++) b.walls.push({ id: b.nextId++, side, y: side === 0 ? (2 + i) * SQUARE : LENGTH - (2 + i) * SQUARE, left: e.steps, hp: e.hp });
      return;
    // The kind of the piece nearest your edge on the file, or the kind there's most of on the board: every one of them.
    case "zapSame": {
      const theirs = reached(b, side, file, "theirs", e.where);
      const first = e.where === "file"
        ? [...theirs].sort((p, q) => (p.y - q.y) * forward(side))[0]
        : [...theirs].sort((p, q) => theirs.filter((u) => u.kind === q.kind).length - theirs.filter((u) => u.kind === p.kind).length)[0];
      if (first) zap(ev, side, null, first, reached(b, side, file, "theirs", "board").filter((u) => u.kind === first.kind), e.amount, 2 * LENGTH);
      return;
    }
    case "bar":
      b.sides[side].bar = Math.min(RUSH.bar.max, b.sides[side].bar + e.amount);
      return;
    case "draw":
      for (let i = 0; i < e.count; i++) {
        const card = draw(b, b.sides[side]);
        if (card !== null) ev.push({ e: "drew", side, card });
      }
      return;
    // A passive card's upgrades are read from the side's passives (units.ts).
    case "upgrade":
      return;
    case "hero":
      if (countUnits(b, side) < RUSH.maxUnits) spawn(b, ev, side, `hero:${e.hero}`, fileX(file), homeY(side), e.notches);
      return;
  }
}
