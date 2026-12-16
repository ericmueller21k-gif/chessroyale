/**
 * The town shop's own cards (shops.ts `TOWN_SHOP.cards`; loaded with the room: shops/extras.ts): the board keeper's card is his list of
 * boards (BoardKeeper.tsx), its Close closing the card.
 */
import { BoardKeeper } from "./BoardKeeper.tsx";
import type { RoomCards } from "./shops/extras.ts";
import { ForgeCard } from "../forge-mock.tsx";

export const BOARD_SHOP_CARDS: RoomCards = {
  talk: (_h, close) => <BoardKeeper close={close} />,
  // (MOCKUP ONLY, claude/forge-mockup: the blacksmith walrus's card, the Forge's one buy: forge-mock.tsx.)
  aside: (_h, _room, close) => (
    <>
      <h2>Forge</h2>
      <ForgeCard onClose={close} />
    </>
  ),
};
