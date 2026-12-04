// M3: can a script still hold a place in the Hidden Boss's room? Run from the repo: npx tsx <this file>
import { HiddenRooms, ROOM_LIMITS, DOOR_LOCKED, NOT_ENOUGH } from "/home/user/chessroyale/packages/server/src/hidden-room.ts";
const MIN = 60_000, S = 1000;
const beatAt = (k: number) => ({ c: k % 5, r: 1, hidden: false });

/**
 * Three real challengers (ann, bo, cy) and a holder (eve) who never stays in a request. `holder(rooms, t, k)` is eve's script each second.
 * The real players are people: each taps Challenge 3, 5 and 8 seconds after coming in or after OK on "Sorry, not enough players.".
 */
function run(name: string, holder: (h: HiddenRooms, t: number, k: number) => void, minutes = 60) {
  const h = new HiddenRooms();
  let t = 1_000_000;
  h.enter("eve", "Eve", "town", t, beatAt(0));
  const real = ["ann", "bo", "cy"];
  const tapAt: Record<string, number> = {};
  real.forEach((id, n) => { h.enter(id, id, "town", t, beatAt(0)); tapAt[id] = t + [3, 5, 8][n]! * S; });
  let fights = 0, notEnough = 0, k = 0;
  const seen = new Set<number>();
  for (; t < 1_000_000 + minutes * MIN; t += S, k++) {
    real.forEach((id, n) => {
      const v = h.look(id, "town", t, beatAt(k));
      if (v.outcome && !seen.has(v.outcome.n)) { seen.add(v.outcome.n); if (v.outcome.kind === "fight") fights++; else if (v.outcome.message === NOT_ENOUGH) { notEnough++; tapAt[id] = t + [3, 5, 8][n]! * S; } }
      if (!v.in) { h.enter(id, id, "town", t, beatAt(k)); tapAt[id] = t + [3, 5, 8][n]! * S; }
      else if (!v.yours && t >= tapAt[id]!) { const c = h.challenge(id, "town", t); if (c.start) fights++; }
    });
    holder(h, t, k);
    if (!h.has("eve", "town")) break;
  }
  console.log(`${name}: after ${Math.round((t - 1_000_000) / MIN)} min: eve ${h.has("eve", "town") ? "STILL IN THE ROOM" : "put out"}, fights ${fights}, "Sorry, not enough players." x${notEnough}`);
}

// 0. The PR's own case: eve only looks from a new square each second. Put out at 5 minutes (the fix works for this script).
run("0. look only (the PR's script)", (h, t, k) => { h.look("eve", "town", t, beatAt(k)); });

// 1. Leave and walk straight back in every 4 minutes (two requests, same millisecond). A voluntary leave isn't `shut`, the new
//    Member's freeSince is now, and the room's fullSince starts again.
run("1. leave + enter every 4 min", (h, t, k) => {
  h.look("eve", "town", t, beatAt(k));
  if (k > 0 && k % 240 === 0) { h.leave("eve", t); h.enter("eve", "Eve", "town", t, beatAt(k)); }
});

// 2. Challenge and cancel in the same millisecond, once as each request opens (one challenger in it, so eve is never the fourth).
//    challenge() sets freeSince = now, after the request's own start, so the request's cap always comes first.
run("2. challenge + cancel as each request opens", (h, t, k) => {
  const v = h.look("eve", "town", t, beatAt(k));
  if (v.count === 1 && !v.yours) { h.challenge("eve", "town", t); h.cancel("eve", t); }
});

// 3. A real player wrongly put out: four friends stand in a full room, none has challenged. Someone taps the stairs once and walks away.
{
  const h = new HiddenRooms();
  let t = 5_000_000;
  for (const id of ["ann", "bo", "cy", "di"]) h.enter(id, id, "town", t, beatAt(0));
  const knock = h.enter("eve", "Eve", "town", t + 1 * S, beatAt(0)); // one request; eve never comes back
  let k = 0;
  for (; t < 5_000_000 + 5 * MIN + 2 * S; t += S, k++) for (const id of ["ann", "bo", "cy", "di"]) h.look(id, "town", t, beatAt(k));
  const back = ["ann", "bo", "cy", "di"].map((id) => h.enter(id, id, "town", t, beatAt(k)));
  console.log(`3. one knock ("${knock.message}"), then nobody waits: after 5 min in the room: ${["ann", "bo", "cy", "di"].filter((id) => h.has(id, "town")).length} of 4 still in; walking back in: ${back.map((v) => v.message ?? "in").join(" | ")}`);
  // …and 15 minutes of that:
  t += 14 * MIN;
  console.log(`   14 minutes later: ${h.enter("ann", "ann", "town", t, beatAt(1)).message ?? "in"}`);
}

// 4. A real fourth who stands thinking while three wait: put out at the cap, and the three?
{
  const h = new HiddenRooms();
  let t = 9_000_000, k = 0;
  for (const id of ["ann", "bo", "cy", "di"]) h.enter(id, id, "town", t, beatAt(0));
  for (const id of ["ann", "bo", "cy"]) h.challenge(id, "town", t);
  let diOutAt = 0;
  for (; t < 9_000_000 + 6 * MIN; t += S, k++) {
    for (const id of ["ann", "bo", "cy", "di"]) h.look(id, "town", t, beatAt(k));
    if (!diOutAt && !h.has("di", "town")) diOutAt = t - 9_000_000;
  }
  const v = h.look("ann", "town", t);
  console.log(`4. a thinking fourth: put out at ${diOutAt / S} s; ann then has outcome ${JSON.stringify(v.outcome ?? null)}, room people ${v.people}`);
}

// 5. The idle clock: a lone player who stands on one square (typing in the town's chat, reading) is dropped by the room's own clock.
{
  const h = new HiddenRooms();
  let t = 20_000_000;
  h.enter("ann", "ann", "town", t, { c: 3, r: 3, hidden: false });
  let outAt = 0;
  for (; t < 20_000_000 + 30 * MIN && !outAt; t += 1500) { const v = h.look("ann", "town", t, { c: 3, r: 3, hidden: false }); if (!v.in) outAt = t - 20_000_000; }
  console.log(`5. a lone player on one square, looking every 1.5 s: ${outAt ? `out after ${outAt / S} s` : "kept 30 min"} (here limits: ${JSON.stringify(ROOM_LIMITS.here)})`);
}
