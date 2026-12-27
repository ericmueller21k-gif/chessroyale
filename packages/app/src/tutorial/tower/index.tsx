/**
 * Part 5, the Battle Tower (docs/areas/tutorial.md): the lobby, floor 6 against two bosses, its end, and the shop between floors, on the
 * game's own screens. Nothing is asked of the server, and a climb you have isn't touched.
 */
import type { TutorialPart } from "../types.ts";
import { loadWords } from "../../i18n/index.ts";
import { FloorDemo, FloorView, loadFloor } from "./Floor.tsx";
import { LobbyDemo, LobbyView, loadLobby } from "./Lobby.tsx";
import { k, steps, type TowerDemo } from "./steps.ts";

export const part: TutorialPart<TowerDemo> = {
  id: "tower",
  load: () => Promise.all([loadLobby(), loadFloor(), loadWords(["town", "tower"])]),
  opening: [k("welcome"), k("climb")],
  keepPawn: true,
  asInTown: true,
  open: (ctx) => ({ ctx, lobby: new LobbyDemo(ctx), floor: new FloorDemo(ctx), screen: "lobby" }),
  steps,
  View: ({ demo }) => (demo.screen === "floor" ? <FloorView demo={demo.floor} /> : <LobbyView demo={demo.lobby} name={demo.ctx.you.name} />),
};
