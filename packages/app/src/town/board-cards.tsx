/**
 * The town shop's own cards (shops.ts `TOWN_SHOP.cards`; loaded with the room: shops/extras.ts): the board keeper's card is his list of
 * boards (BoardKeeper.tsx), its Close closing the card.
 */
import { BoardKeeper } from "./BoardKeeper.tsx";
import type { RoomCards } from "./shops/extras.ts";
import { t } from "../i18n/index.ts";
import { ForgeWindow } from "../scoresheets/Forge.tsx";

export const BOARD_SHOP_CARDS: RoomCards = {
  talk: (_h, close) => <BoardKeeper close={close} />,
  // (Dec 17: the blacksmith walrus's card, the Forge's window: scoresheets/Forge.tsx.)
  aside: (_h, _room, close) => (
    <>
      <h2>{t("town.forge")}</h2>
      <ForgeWindow onClose={close} />
    </>
  ),
};
