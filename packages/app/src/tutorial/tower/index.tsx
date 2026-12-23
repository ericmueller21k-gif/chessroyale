/**
 * Part 5, the Battle Tower (docs/areas/tutorial.md; its script: the steps below, in order). The lobby, floor 6 against two bosses, its end,
 * and the shop between floors, on the game's own screens. Nothing is asked of the server, and a climb you have isn't touched.
 */
import { BATTLE_TOWER, TOWER_PARTY, TOWER_SHOP } from "@chessroyale/core";
import type { Step, TutorialContext, TutorialPart } from "../types.ts";
import { climb } from "./facts.ts";
import { LobbyDemo, LobbyView, loadLobby } from "./Lobby.tsx";

export interface TowerDemo {
  ctx: TutorialContext;
  lobby: LobbyDemo;
}

/** A tap on a real button of the screen (the kit takes the player's own tap, on its glow). */
const press = (name: string) => document.querySelector<HTMLButtonElement>(`.tut-stage [data-tut~="${name}"]`)?.click();
const k = (name: string) => `tutorial.tower.${name}`;

const lobby: Step<TowerDemo>[] = [
  {
    id: "arrive",
    before: async (d) => {
      await d.lobby.ready();
      await d.ctx.pawn.flyTo("tower-you");
      d.lobby.here = true;
    },
  },
  { id: "clerk", say: k("clerk"), only: "tower-clerk", after: (d) => d.lobby.callOn("talk") },
  { id: "ways", say: [k("ways"), k("party")], vars: () => ({ friends: TOWER_PARTY.max - 1 }), light: "tower-ways" },
  { id: "open", say: k("open"), light: "tower-open" },
  { id: "lives", say: k("lives"), vars: () => ({ lives: BATTLE_TOWER.lives }), light: "tower-lives" },
  { id: "start", say: k("start"), only: "tower-go", after: (d) => d.lobby.goUp() },
];

const between: Step<TowerDemo>[] = [
  { id: "seal", say: k("seal"), only: "tower-seal", before: (d) => void (d.lobby.run = climb()), after: (d) => d.lobby.callOn("aside") },
  { id: "purse", say: k("purse"), vars: () => ({ gift: TOWER_SHOP.startTickets }), light: "shop-purse" },
  { id: "shelf", say: k("shelf"), vars: () => ({ show: TOWER_SHOP.show, carry: TOWER_SHOP.carry }), light: "shop-shelf" },
  { id: "buy", say: k("buy"), only: "shop-buy", after: async (d) => (press("shop-buy"), await d.ctx.wait(700)) },
  { id: "leave", say: k("leave"), light: "shop-mine", after: (d) => d.lobby.close() },
  { id: "stop", before: (d) => d.lobby.callOn("talk"), say: k("stop"), light: "tower-go" },
  { id: "lose", say: k("lose"), light: "tower-lives" },
  { id: "over", say: k("over") },
  { id: "tenth", before: (d) => d.lobby.close(), say: k("tenth"), vars: () => ({ every: Math.min(...Object.keys(BATTLE_TOWER.bossFloors).map(Number)) }) },
  { id: "end", say: k("end") },
];

export const part: TutorialPart<TowerDemo> = {
  id: "tower",
  load: loadLobby,
  opening: [k("welcome"), k("climb")],
  keepPawn: true,
  open: (ctx) => ({ ctx, lobby: new LobbyDemo(ctx) }),
  steps: [...lobby, ...between],
  View: ({ demo }) => <LobbyView demo={demo.lobby} name={demo.ctx.you.name} />,
};
