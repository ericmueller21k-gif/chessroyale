/**
 * The Control Room's player tools as its guard runs them (Dec 31; control.ts has the locks, core control-types.ts each address's request
 * and answer): find a player, read their page and story, give, take, put back, undo, and what waits for a yes. What each does is in
 * control-acts.ts and control-read.ts. Claude's key has the same addresses: what it may not do alone waits for an admin's yes.
 */
import type { ControlSearch, ControlStory, ControlThings, ControlWaitingList } from "@chessroyale/core";
import { CONTROL_LINES, decideWaiting, doAct, playerOfAct, previewAct, waitingForYou, type Actor, type Done, type Preview } from "./control-acts.ts";
import { refuse, type ControlCall, type ControlDo, type ControlRoute, type Refused } from "./control-call.ts";
import { searchThings } from "./control-catalog.ts";
import { actsLately, findPlayers, playerPage } from "./control-read.ts";
import { accountStory } from "./control-story.ts";

const q = (c: ControlCall, name: string) => (c.url.searchParams.get(name) ?? "").slice(0, 320);
const before = (c: ControlCall) => q(c, "before") || null;
const actor = (c: ControlCall): Actor => ({ by: c.by, device: c.device, ...(c.who === "you" && c.body.over === true ? { past: true } : {}) });
const NO_PLAYER = "No account has that id. It may have been deleted.";

/** Whose act it is: the player named, or for an undo from the log, whoever it was done to. */
async function playerOf(c: ControlCall): Promise<string | Refused> {
  const asked = c.body.act as { do?: unknown; id?: unknown } | undefined;
  const named = typeof c.body.player === "string" && c.body.player ? c.body.player.slice(0, 64) : asked?.do === "undo" && typeof asked.id === "string" ? await playerOfAct(c.sql, asked.id) : null;
  return named && (await c.sql.first("SELECT 1 FROM users WHERE id = ?", named)) ? named : refuse(404, NO_PLAYER);
}
function answer(c: ControlCall, r: Preview | Done | { ok: true; no: true }): object {
  if (!r.ok) {
    const { ok: _, message, ...more } = r;
    return refuse(409, message, more);
  }
  const { ok: _, tell, ...rest } = r as { ok: true; tell?: string };
  if (tell) c.tell(tell);
  return rest;
}

const preview: ControlDo = async (c) => {
  const who = await playerOf(c);
  return typeof who === "string" ? answer(c, await previewAct(c.sql, actor(c), who, c.body.act, c.now)) : who;
};
const doIt: ControlDo = async (c) => {
  const who = await playerOf(c);
  return typeof who === "string" ? answer(c, await doAct(c.sql, actor(c), who, { request: c.body.request, act: c.body.act, why: c.body.why, look: c.body.look }, c.now)) : who;
};
const decide =
  (yes: boolean): ControlDo =>
  async (c) =>
    typeof c.body.id === "string" ? answer(c, await decideWaiting(c.sql, actor(c), c.body.id, { yes, look: c.body.look }, c.now)) : refuse(400, CONTROL_LINES.stale);

const both = (run: ControlDo) => ({ you: run, claude: run });
export const PLAYER_ROUTES: readonly ControlRoute[] = [
  { method: "GET", path: "/api/control/players", kind: "look", ...both((c): Promise<ControlSearch> => findPlayers(c.sql, q(c, "q"), c)) },
  { method: "GET", path: "/api/control/players/:id", kind: "look", ...both(async (c) => (await playerPage(c.sql, c.params.id!, c, c.now)) ?? refuse(404, NO_PLAYER)) },
  { method: "GET", path: "/api/control/players/:id/story", kind: "look", ...both(async (c): Promise<ControlStory | Refused> => (await accountStory(c.sql, c.params.id!, c, before(c), c.now)) ?? refuse(404, NO_PLAYER)) },
  { method: "GET", path: "/api/control/things", kind: "look", ...both((c): ControlThings => ({ things: searchThings(q(c, "q"), { group: q(c, "kind") }) })) },
  { method: "POST", path: "/api/control/preview", kind: "note", ...both(preview) },
  { method: "POST", path: "/api/control/do", kind: "change", ...both(doIt) },
  { method: "GET", path: "/api/control/acts", kind: "look", ...both((c) => actsLately(c.sql, c, before(c))) },
  { method: "GET", path: "/api/control/waiting", kind: "look", ...both(async (c): Promise<ControlWaitingList> => ({ waiting: await waitingForYou(c.sql, actor(c), c.now) })) },
  { method: "POST", path: "/api/control/waiting/yes", kind: "change", you: decide(true) },
  { method: "POST", path: "/api/control/waiting/no", kind: "note", you: decide(false) },
];
