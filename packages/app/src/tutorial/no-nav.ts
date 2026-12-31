import type { FrontNav } from "../components/FrontMenu.tsx";

const noop = () => undefined;
/** The side menu's taps in a tutorial or a scene: seen, and they go nowhere. */
export const NO_NAV: FrontNav = { home: noop, chessTown: noop, soloBoss: noop, friends: noop, quests: noop, shop: noop, inventory: noop, profile: noop, settings: noop, friendsList: noop, ladder: noop, handbook: noop, events: noop };
