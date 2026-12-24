/**
 * A room's own extras (Dec 9, Eric: "all the idea behind a building should be coded the same ... a new room should be easy to build"):
 * what a room has beyond its art, named by its `ShopDef` (shops.ts `scene`, `cards`) and loaded with it by one function (`loadExtras`),
 * whichever way you come in (Town.tsx `enterRoom`). The town's screen knows no room by its id for them: it hands every room the same
 * `RoomHost` and shows what comes back. Types and the loader only: a room's scene and cards are chunks of their own, loaded as you go in.
 * docs/decisions/2026-12-09-rooms-one-path.md.
 */
import type { ComponentChildren } from "preact";
import type { RunKind } from "../../tower.ts";
import type { HiddenRoomClient } from "../hidden-net.ts";
import type { RoomPart } from "./room.ts";
import type { RoomScene } from "./room-kit.ts";
import type { LoadedRoom } from "./ShopRoom.tsx";
import type { ShopDef } from "./shops.ts";
import type { LivePawn, RecluseScene } from "./recluse-scene.ts";
import type { FloorScript } from "./tower-floor-scene.ts";
import type { ClerkSay } from "./tower-scene.ts";

/**
 * What the town's screen gives a room's extras: where you stand, the way through a door, and the state the screen keeps for the two
 * buildings with a game of their own (the Battle Tower's climb, the Hidden Boss's room). Read through functions, so a scene made as
 * the room loads reads what's true each frame.
 */
export interface RoomHost {
  /** Where you stand in the room now (its squares; mid-step, between two); null: no room is drawn yet. */
  youAt: () => { c: number; r: number } | null;
  /** A door card's button: through to the home's room `to`, after a run to its door when its card was opened from across the room. */
  pass: (to: RoomPart) => void;
  /** The Battle Tower's climb, as the town's screen keeps it. */
  tower: {
    /** The floor room's script (the room you're in, or the one loading), or null: not in it. */
    floor: () => FloorScript | null;
    /** Your best floor (solo) as last read: the lobby's board. */
    best: () => number | null;
    setBest: (best: number) => void;
    /** The clerk's Start or Continue: you walk into the elevator, and up. */
    go: (kind: RunKind) => void;
    /** His farewell is under way in the floor room: its ways out wait, greyed. */
    byeOn: () => boolean;
    /** Your party's floor waits for its others (their names; none known yet: empty); null: it isn't waiting. */
    waiting: () => readonly string[] | null;
    /** The clerk's lines as a climb ends (Dec 20), as you land in the lobby; null: none. */
    clerk: () => ClerkSay | null;
    /** His card opens: his words end, so it never lies over half of them (Dec 24). */
    clerkDone: () => void;
  };
  /** The Hidden Boss's room, as the town's screen keeps it. */
  hidden: {
    /** The room's client (made as it's first asked for). */
    client: () => HiddenRoomClient;
    /** The others in his room, as the server last said. */
    people: () => readonly LivePawn[];
    /** His room's scene, kept by the screen for the summoning. */
    keep: (scene: RecluseScene) => void;
  };
}

/** A room's own cards, each in place of the room's usual one (ShopRoom.tsx's props of the same names), and what it shows over the room. */
export interface RoomCards {
  /**
   * The keeper's card's own buttons in place of Talk (the Battle Tower's clerk: Start, or Continue and End run; the town shop's board
   * keeper: his list), given what closes the card.
   */
  talk?: (host: RoomHost, close: () => void) => ComponentChildren;
  /** The second keeper's own page in place of his card's Talk alone, given what closes it (the Battle Tower's seal's shop). */
  aside?: (host: RoomHost, room: LoadedRoom, close: () => void) => ComponentChildren;
  /** A door's card's own buttons, by the room it leads to, in place of its one button; null: as usual. */
  pass?: (host: RoomHost, to: RoomPart) => ComponentChildren | null;
  /** The boss's card's own challenge in place of Challenge alone (the Hidden Boss's room: its count, Challenge and Cancel). */
  challenge?: (host: RoomHost) => ComponentChildren;
  /** Shown over the room, in the town's box (the tower floor's lives, his room's count); null: nothing now. */
  over?: (host: RoomHost) => ComponentChildren | null;
}

/** A room's extras, loaded: its scene and its cards, each null when the room names none. */
export interface RoomExtras {
  fx: RoomScene | null;
  cards: RoomCards | null;
}

/** Loads what `def` names (its scene's and its cards' chunks), for the room about to show. Rejects if either doesn't load: the room doesn't open. */
export const loadExtras = async (def: ShopDef, host: RoomHost): Promise<RoomExtras> => {
  const [fx, cards] = await Promise.all([def.scene?.(host) ?? null, def.cards?.() ?? null]);
  return { fx, cards };
};
