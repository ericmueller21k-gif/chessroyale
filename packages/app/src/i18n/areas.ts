/**
 * The words' areas, one folder each (`i18n/<area>/<code>.json`, every key `<area>.<name>`): this file only gives `t()` its keys' types, so
 * a wrong key fails the typecheck. A new area: its folder with an `en.json`, and its line here.
 */
interface Files {
  common: typeof import("./common/en.json");
  menu: typeof import("./menu/en.json");
  home: typeof import("./home/en.json");
  queue: typeof import("./queue/en.json");
  settings: typeof import("./settings/en.json");
  handbook: typeof import("./handbook/en.json");
  tutorials: typeof import("./tutorials/en.json");
  party: typeof import("./party/en.json");
  signin: typeof import("./signin/en.json");
  friends: typeof import("./friends/en.json");
  profile: typeof import("./profile/en.json");
  ladder: typeof import("./ladder/en.json");
  notices: typeof import("./notices/en.json");
  chat: typeof import("./chat/en.json");
  quests: typeof import("./quests/en.json");
  events: typeof import("./events/en.json");
  landing: typeof import("./landing/en.json");
  match: typeof import("./match/en.json");
  crowd: typeof import("./crowd/en.json");
  squads: typeof import("./squads/en.json");
  duel: typeof import("./duel/en.json");
  autochess: typeof import("./autochess/en.json");
  vote: typeof import("./vote/en.json");
  results: typeof import("./results/en.json");
  shop: typeof import("./shop/en.json");
  locker: typeof import("./locker/en.json");
  crates: typeof import("./crates/en.json");
  champions: typeof import("./champions/en.json");
  coins: typeof import("./coins/en.json");
  trades: typeof import("./trades/en.json");
  scoresheets: typeof import("./scoresheets/en.json");
  boss: typeof import("./boss/en.json");
  tower: typeof import("./tower/en.json");
  town: typeof import("./town/en.json");
  dungeon: typeof import("./dungeon/en.json");
  colosseum: typeof import("./colosseum/en.json");
  claw: typeof import("./claw/en.json");
  soundtrack: typeof import("./soundtrack/en.json");
  server: typeof import("./server/en.json");
}
export type Area = keyof Files;
export type Key = { [A in Area]: Exclude<keyof Files[A], "default"> }[Area];
