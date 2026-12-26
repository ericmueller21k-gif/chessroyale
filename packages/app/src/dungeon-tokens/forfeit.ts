/**
 * A minion's fight kept on the device and forfeited away from the maze (home's card, or another game's start: account.ts
 * `forfeitKeptSolo`), taken as the maze takes a loss (Dec 22; state.ts
 * `settle`): where you run, back on the tile before; by tokens, a life, and back where the move started with its token. Loaded only for that.
 */
import { dungeonWalk } from "../test-switches.ts";
import { HOLIDAY_MAZE } from "./maze.ts";
import { placeOf } from "./rules.ts";
import { dungeonSave, yours } from "./server-save.ts";
import { isWaiting, loadRun, settle } from "./state.ts";

/**
 * The loss, on this device before this returns (so closing the page can't dodge it), then sent to the account's saved run. Nothing when
 * the fight isn't the one waiting in `user`'s run here: the run it was played for is gone.
 */
export function loseFight(minion: string, user: string): void {
  const p = placeOf(HOLIDAY_MAZE, true, dungeonWalk() === "run");
  const run = yours(p, user) ? loadRun(p) : null;
  if (!run || !isWaiting(run, p, minion)) return;
  const save = dungeonSave(p, user);
  const { run: next } = settle(run, p, false);
  if (!save.changed(next)) return;
  // (Weighed as the maze weighs it as you come in. "take", a newer copy from another device: the maze takes it at its next opening.)
  void save.fetch().then((server) => void (save.arrive(server, true) === "keep" && save.leave(next, true)));
}
