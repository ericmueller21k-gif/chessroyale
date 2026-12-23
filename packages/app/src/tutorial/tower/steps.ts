import { BATTLE_TOWER, BOSS_CLOCK, TOWER_PARTY, TOWER_SHOP } from "@chessroyale/core";
import { deviceNow } from "../../device-time.ts";
import { TheChampion } from "../../champion-on.ts";
import type { Step, TutorialContext } from "../types.ts";
import { FLOOR, HELD, MATE_PLY, PAID, SETTINGS, YOURS, climb } from "./facts.ts";
import type { FloorDemo } from "./Floor.tsx";
import type { LobbyDemo } from "./Lobby.tsx";

export interface TowerDemo {
  ctx: TutorialContext;
  lobby: LobbyDemo;
  floor: FloorDemo;
  screen: "lobby" | "floor";
}

export const k = (name: string) => `tutorial.tower.${name}`;

/** Where things stand as a step ends, so `&at=` a later one starts there. */
type Scene = (d: TowerDemo) => void | Promise<void>;
type TowerStep = Step<TowerDemo> & { end: Scene };

function show(d: TowerDemo, screen: TowerDemo["screen"]): void {
  d.screen = screen;
  d.ctx.redraw();
}
/** The lobby, before the climb or between floors, with a keeper's card up or none. */
const lobby =
  (between: boolean, card?: "talk" | "aside"): Scene =>
  async (d) => {
    d.ctx.pawn.off();
    d.lobby.here = true;
    d.lobby.run = between ? climb() : null;
    show(d, "lobby");
    await d.lobby.ready();
    if (card) await d.lobby.callOn(card);
  };
/** A real button of the screen pressed (the kit takes your own tap, on its glow). */
const press = (name: string) => document.querySelector<HTMLElement>(`.tut-stage [data-tut~="${name}"]`)?.click();

/** The folded card opened. */
const openOther: Scene = async (d) => {
  press("floor-boss-moo");
  await d.ctx.wait(400);
};
/** The floor on your turn, with the second boss's card open, the dice rolled or your champion's menu up. */
const floor =
  (ply: number, more: { other?: boolean; rolled?: boolean; menu?: boolean } = {}): Scene =>
  async (d) => {
    d.ctx.pawn.off();
    show(d, "floor");
    await d.floor.show(ply, more.rolled);
    if (more.other) await openOther(d);
    if (more.menu) await d.floor.openMenu();
  };
const result: Scene = async (d) => {
  await floor(MATE_PLY)(d);
  await d.floor.win();
};

/** A move: the piece glows with the line, then its square, and `after` once it's played. */
const move = (id: string, [from, to]: readonly [string, string], before: Scene, end: Scene, more: Partial<TowerStep> = {}, after: Scene = (d) => d.floor.move()): TowerStep[] => [
  { id, say: k(id), only: `square:${from}`, end: before, ...more },
  { id: `${id}-to`, only: `square:${to}`, light: [`square:${from}`, `square:${to}`], after, end },
];

const OTHER = floor(0, { other: true });
const ROLLED = floor(2, { rolled: true });

const buy: Scene = async (d) => {
  press("shop-buy");
  await d.ctx.wait(700);
};
const BOUGHT: Scene = async (d) => {
  await lobby(true, "aside")(d);
  await d.ctx.wait(400);
  await buy(d);
};

const LIST: readonly TowerStep[] = [
  {
    id: "arrive",
    before: async (d) => {
      await d.lobby.ready();
      await d.ctx.pawn.flyTo("tower-you");
      d.lobby.here = true;
    },
    end: lobby(false),
  },
  { id: "clerk", say: k("clerk"), only: "tower-clerk", after: (d) => d.lobby.callOn("talk"), end: lobby(false, "talk") },
  { id: "ways", say: [k("ways"), k("party")], vars: () => ({ friends: TOWER_PARTY.max - 1 }), light: "tower-ways", end: lobby(false, "talk") },
  { id: "open", say: k("open"), light: "tower-open", end: lobby(false, "talk") },
  { id: "lives", say: k("lives"), vars: () => ({ lives: BATTLE_TOWER.lives }), light: "tower-lives", end: lobby(false, "talk") },
  { id: "start", say: k("start"), only: "tower-go", after: (d) => d.lobby.goUp(), end: lobby(false) },
  { id: "up", say: k("up"), vars: () => ({ floor: FLOOR }), end: lobby(false) },

  { id: "floor", skipAhead: true, before: (d) => (d.floor.begin(), show(d, "floor")), end: floor(0) },
  { id: "two", before: (d) => d.floor.ready(), say: k("two"), light: "floor-bosses", end: floor(0) },
  { id: "cards", say: k("cards"), light: "floor-bosses", end: floor(0) },
  { id: "other", say: k("other"), only: "floor-boss-moo", after: openOther, end: OTHER },
  { id: "meter", say: k("meter"), light: "floor-rage-moo", end: OTHER },
  { id: "moves", say: k("moves"), vars: () => ({ moves: SETTINGS.bossMaxMoves }), light: "moves-left-moo", end: OTHER },
  { id: "clock", say: k("clock"), vars: () => ({ minutes: BOSS_CLOCK.bankSeconds / 60, seconds: BOSS_CLOCK.incrementSeconds }), light: "clock", end: OTHER },
  ...move("pawn", YOURS.pawn, OTHER, floor(2)),
  { id: "turns", say: k("turns"), light: "floor-bosses", end: floor(2) },
  { id: "froze", say: k("froze"), light: `square:${HELD.queen}`, end: floor(2) },
  { id: "powers", say: k("powers"), light: "floor-bosses", end: floor(2) },
  { id: "item", say: k("item"), light: "floor-item", end: floor(2) },
  { id: "king", say: k("king"), vars: () => ({ champion: TheChampion() }), only: "champion-whole", after: (d) => d.floor.openMenu(), end: floor(2, { menu: true }) },
  { id: "roll", say: k("roll"), only: "cmd-dice", after: (d) => d.floor.roll(), end: ROLLED },
  { id: "rolled", say: k("rolled"), vars: (d) => ({ move: d.floor.rolled }), light: `square:${HELD.his}`, end: ROLLED },
  { id: "extra", say: k("extra"), light: "floor-item", end: ROLLED },
  { id: "save", say: k("save"), light: "champion-whole", end: ROLLED },
  ...move("knight", YOURS.knight, ROLLED, ROLLED),

  ...move("mate", YOURS.mate, floor(MATE_PLY), result, { skipAhead: true, before: (d) => (show(d, "floor"), d.floor.toMate()) }, (d) => d.floor.win()),
  { id: "won", say: k("won"), vars: () => ({ tickets: PAID.earned }), light: "tickets", end: result },
  { id: "back", say: k("back"), only: "tower-back", after: lobby(true), end: lobby(true) },

  { id: "seal", say: k("seal"), only: "tower-seal", after: (d) => d.lobby.callOn("aside"), end: lobby(true, "aside") },
  { id: "purse", say: k("purse"), vars: () => ({ gift: TOWER_SHOP.startTickets }), light: "shop-purse", end: lobby(true, "aside") },
  { id: "shelf", say: k("shelf"), vars: () => ({ show: TOWER_SHOP.show, carry: TOWER_SHOP.carry }), light: "shop-shelf", end: lobby(true, "aside") },
  { id: "buy", say: k("buy"), only: "shop-buy", after: buy, end: BOUGHT },
  { id: "kept", say: k("kept"), light: "shop-mine", end: BOUGHT },
  { id: "leave", say: k("leave"), only: "shop-back", after: (d) => d.lobby.close(), end: lobby(true) },
  { id: "stop", before: (d) => d.lobby.callOn("talk"), say: k("stop"), light: "tower-go", end: lobby(true, "talk") },
  { id: "lose", say: k("lose"), light: "tower-lives", end: lobby(true, "talk") },
  { id: "over", say: k("over"), clearWide: ["tower-ways", "tower-lives", "tower-go"], end: lobby(true, "talk") },
  { id: "tenth", before: (d) => d.lobby.close(), say: k("tenth"), vars: () => ({ every: Math.min(...Object.keys(BATTLE_TOWER.bossFloors).map(Number)) }), end: lobby(true) },
  { id: "end", say: k("end"), end: lobby(true) },
];

/** `ctx.wait` is over at once while the runner goes ahead to `&at=`, and only then. */
async function goingAhead(d: TowerDemo): Promise<boolean> {
  const t = deviceNow();
  await d.ctx.wait(40);
  return deviceNow() - t < 20;
}

/** Going ahead to `&at=` plays nothing: the scene is set once, as the step before the one asked for leaves it. */
let ahead: Scene | null = null;
export const steps: readonly Step<TowerDemo>[] = LIST.map(({ end, ...s }) => ({
  ...s,
  before: async (d) => {
    if (await goingAhead(d)) return void (ahead = end);
    const from = ahead;
    ahead = null;
    if (from && !s.skipAhead) await from(d);
    else if (from) d.ctx.pawn.off();
    await s.before?.(d);
  },
  after: async (d) => {
    if (!ahead) await s.after?.(d);
  },
}));
