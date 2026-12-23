/**
 * The Battle Tower tutorial's climb (docs/areas/battle-tower.md): the floor it shows and what you'd hold there, worked out from the
 * settings so a changed price or prize changes the tutorial too. Nothing here is asked of the server or kept.
 */
import { BATTLE_TOWER, DEFAULT_SETTINGS, RAID_SETTINGS, TOWER_SHOP, floorTickets, shopItems, towerItem, type Settings, type TowerItemId } from "@chessroyale/core";
import type { Answer, TicketsPaid, TowerRun, TowerShop, TowerState } from "../../tower.ts";
import type { OpenParty } from "../../tower-party.ts";

/** The floor it plays: two bosses (BATTLE_TOWER.pattern), the first after the Dice Block unlocks. */
export const FLOOR = 6;
/** Its bosses, the one who answers first first. */
export const BOSSES = ["gingerbread", "moo"] as const;
/** The item brought up to it, and the one bought after it. */
export const BROUGHT: TowerItemId = "dice-block";
export const BOUGHT: TowerItemId = "extra-pawn";
/** The seal's three items after it, cheapest first as his are, the one to buy first (it's chosen as the page opens); and the one dealt into its spot. */
export const SHELF: readonly TowerItemId[] = [BOUGHT, "lullaby", "reinforcement-bishop"];
export const DEALT: TowerItemId = "extra-strike";

/**
 * The floor's battle, both sides' moves. Its powers come from the seed: Ginger freezes your queen after your first move, and the Dice Block
 * freezes the queen of theirs, which leaves the next moves legal (`HELD`). test/tutorial-tower.test.ts plays it: if a settings change moves
 * any of that, try other seeds until it passes.
 */
const SEED = 23;
export const SCRIPT = { seed: SEED, moves: "e4 e5 Nf3 Nc6 Bc4 Bc5 Nc3 Nge7 Ng5 O-O Qh5 d6 Qxh7#".split(" ") };
/** Half moves played as your checkmate is there. */
export const MATE_PLY = SCRIPT.moves.length - 1;
/** What SEED holds: your queen, by Ginger after your first move; and the piece of theirs your roll freezes. */
export const HELD = { queen: "d1", his: "d8" } as const;
/** Your moves in the lesson: the piece, then its square. */
export const YOURS = { pawn: ["e2", "e4"], knight: ["g1", "f3"], mate: ["h5", "h7"] } as const;

export const SETTINGS = {
  ...DEFAULT_SETTINGS,
  ...RAID_SETTINGS,
  bossId: BOSSES[0],
  bossIds: [...BOSSES],
  bossFixedElo: 1600,
  towerFloor: FLOOR,
  towerItems: [{ item: BROUGHT, holder: "you", seed: SEED * 7919 }],
} as Settings;

/** The floor's result: its tickets, and your purse after it (the climb's gift, each floor won, less the item brought up). */
export const PAID: TicketsPaid = {
  earned: floorTickets(FLOOR),
  total: TOWER_SHOP.startTickets + Array.from({ length: FLOOR }, (_, i) => floorTickets(i + 1)).reduce((a, b) => a + b, 0) - towerItem(BROUGHT).price,
};

/** The climb between floors: `FLOOR` won, no floor lost. */
export const climb = (): TowerRun => ({
  id: "tutorial",
  kind: "solo",
  floor: FLOOR + 1,
  bosses: [],
  beaten: Array.from({ length: FLOOR }, () => []),
  fight: null,
  startedAt: 0,
  lives: BATTLE_TOWER.lives,
  lost: [],
});
export const deskState = (run: TowerRun | null): TowerState => ({ runs: { solo: run, party: null }, best: { solo: run ? FLOOR : 0, party: 0 }, notice: false });
/** The parties on the clerk's list. */
export const PARTIES: readonly OpenParty[] = [
  { code: "TUTOR1", leader: "Knightowl", members: 2, max: 4 },
  { code: "TUTOR2", leader: "PawnStorm", members: 3, max: 4 },
];

/** The seal's shop answered here: `PAID.total` tickets, the shelf above; a buy takes its price, puts the item in your inventory and deals `DEALT` into its spot. */
export function shopStandIn() {
  let shelf = SHELF;
  const held: Partial<Record<TowerItemId, number>> = {};
  let tickets = PAID.total;
  const card = (): TowerShop => {
    const heldN = Object.values(held).reduce((a, n) => a + (n ?? 0), 0);
    return { tickets, held: { ...held }, roll: 0, draw: 0, refresh: "free", items: shopItems(shelf, { tickets, best: FLOOR, held: heldN, heldOf: held }), busy: false, more: true, climbing: true };
  };
  const no = async (): Promise<Answer<never>> => ({ ok: false, status: 409, body: {} });
  return {
    visit: async () => ({ ok: true as const, body: card() }),
    buy: async (item: string) => {
      const id = item as TowerItemId;
      tickets -= towerItem(id).price;
      held[id] = (held[id] ?? 0) + 1;
      shelf = shelf.map((s) => (s === id ? DEALT : s));
      return { ok: true as const, body: { bought: item, shop: card() } };
    },
    refresh: no,
    sell: no,
  };
}
