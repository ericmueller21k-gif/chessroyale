/**
 * The Hidden Boss's room's own cards (shops.ts names them, `ShopDef.cards`; loaded with the room: shops/extras.ts): his card's own
 * challenge (the count, Challenge and Cancel: HiddenRoom.tsx) and the room's count over it ("Challengers 2 of 4"), for everyone in it
 * from the start.
 */
import { HiddenCard, HiddenCount } from "./HiddenRoom.tsx";
import type { RoomCards } from "./shops/extras.ts";

export const HIDDEN_ROOM_CARDS: RoomCards = {
  challenge: (h) => <HiddenCard client={h.hidden.client()} />,
  over: (h) => <HiddenCount client={h.hidden.client()} />,
};
