// Probe: every JSON route with bodies of the wrong shape, as a signed-in account and as a guest; lists any answer of 500.
// Local `npx wrangler dev` only:  node probes/shape-fuzz.mjs http://localhost:8799 "<hc_session cookie>"
const [base, cookie] = process.argv.slice(2);
const routes = [
  "/api/me?settle=1", "/api/me/points-back", "/api/me/delete", "/api/auth/age", "/api/auth/email/verify", "/api/auth/logout/nowhere",
  "/api/shop/claw", "/api/shop/boss-crate", "/api/shop/key", "/api/shop/buy", "/api/shop/equip", "/api/shop/chat",
  "/api/buy/band", "/api/buy/tap", "/api/buy/refund", "/api/buy/refund/comment", "/api/buy/return", "/api/buy/notice", "/api/buy/heads-up", "/api/buy/fake",
  "/api/locker/open", "/api/locker/boost", "/api/locker/pick", "/api/locker/welcome/seen", "/api/locker/equip", "/api/locker/grant", "/api/locker/delete",
  "/api/report", "/api/chat/notice", "/api/chat", "/api/town/chat", "/api/town/chat/remove", "/api/town/here", "/api/town/hidden",
  "/api/boss/solo/start", "/api/boss/solo/finish", "/api/xp/solo/start", "/api/xp/solo/real", "/api/xp/solo/forfeit", "/api/xp/test",
  "/api/quests/reroll", "/api/quests/test", "/api/tower/run", "/api/tower/floor/start", "/api/tower/floor/finish", "/api/tower/stop",
  "/api/results", "/api/problems", "/api/engine/score", "/api/engine/ping", "/api/1v1/judge", "/api/1v1/cancel?ticket=abcdefgh12",
  "/api/friends/request", "/api/friends/answer", "/api/friends/cancel", "/api/friends/remove", "/api/friends/block", "/api/friends/unblock", "/api/friends/dismiss", "/api/friends/invite", "/api/friends/settings",
  "/api/events/chest/open", "/api/events/prizes/seen", "/api/events/wc-2026-12-05/register", "/api/events/wc-2026-12-05/checkin", "/api/events/wc-2026-12-05/withdraw",
  "/api/play?mode=crowd&from=ABCDE", "/api/admin/fairplay/cases/x/decision", "/api/admin/test-accounts", "/api/admin/residents", "/api/admin/payments/refund",
];
const deep = (n) => "[".repeat(n) + "]".repeat(n);
const odd = { a: 1.5, b: -1, c: 1e308, d: "x".repeat(5000), e: [], f: {}, g: null, h: true, i: "\u0000‮\ud800" };
const fields = ["name", "icon", "pawn", "chatOn", "emails", "upTo", "confirm", "oldEnough", "email", "code", "boss", "request", "seed", "crate", "way", "item", "items", "lines", "emoji", "band", "order", "comment", "slot", "fischer", "shiny", "bonus", "keys", "tokens", "crates", "target", "reason", "match", "line", "townroom", "chatroom", "text", "say", "since", "n", "c", "r", "idleMs", "shop", "seat", "leave", "room", "action", "battle", "town", "outcome", "moves", "log", "xpgame", "unsent", "mode", "game", "real", "players", "team", "bossId", "bossElo", "quest", "quests", "xp", "placement", "won", "resigned", "left", "test", "tower", "resent", "bossLevel", "kind", "note", "errors", "diag", "device", "where", "trail", "recent", "fen", "boards", "reports", "version", "id", "accept", "check", "invites", "showOnline", "dnd", "decision", "notice", "floor", "run", "pack", "limits", "beat", "party", "level", "teamWon", "rating", "lobby", "bestMove", "stage", "evalBar", "formsBeaten", "playMs", "xp_rewards", "coins"];
const bodies = [
  "null", "[]", '"x"', "123", "true", "{}", "{", "", deep(2000), '{"__proto__":{"admin":true},"constructor":{"prototype":{"admin":true}}}',
  ...Object.values(odd).map((v) => JSON.stringify(Object.fromEntries(fields.map((f) => [f, v])))),
  JSON.stringify(Object.fromEntries(fields.map((f) => [f, { toString: 1, length: -1, 0: "x" }]))),
  JSON.stringify(Object.fromEntries(fields.map((f) => [f, [[["x"]], { a: [1] }, null, 1e9]]))),
  JSON.stringify({ placement: 1, players: 1, mode: "boss", bossId: "ginger", game: "x", log: { boards: [{ fen: 1, moves: [null, {}, "e2e4"] }], turns: "x" }, moves: 1e9 }),
  JSON.stringify({ placement: 1, players: 1, mode: "crowd", log: [[[]]], teamWon: "yes", bossLevel: {} }),
  JSON.stringify({ kind: "errors", errors: [null, 1, "x", { kind: {}, message: [], stack: 5, where: "x", trail: {} }], device: "x", version: [] }),
  JSON.stringify({ game: "x", reports: { w: [1], 0: { 0: "x" } }, version: { app: {}, engine: [] } }),
];
const who = { "signed in": cookie, guest: /hc_session=[^;]+/.exec((await fetch(base + "/api/me")).headers.get("set-cookie"))[0] };
let sent = 0;
const bad = {};
for (const [label, c] of Object.entries(who)) {
  for (const route of routes) {
    for (const method of ["POST", "PATCH"]) {
      if (method === "PATCH" && !route.startsWith("/api/me")) continue;
      const rs = await Promise.all(bodies.map((body) => fetch(base + route, { method, headers: { cookie: c, "content-type": "application/json" }, body }).then(async (r) => [r.status, body, (await r.text()).slice(0, 80)]).catch((e) => ["failed", body, String(e)])));
      sent += rs.length;
      for (const [status, body, text] of rs) if (status === 500 || status === "failed") (bad[`${method} ${route} (${label})`] ??= []).push(`${body.slice(0, 90)} -> ${status} ${text}`);
    }
  }
}
console.log(`${sent} requests; routes that answered 500:`, Object.keys(bad).length);
for (const [k, v] of Object.entries(bad)) console.log(`\n${k}: ${v.length} bodies, e.g.\n  ${v.slice(0, 3).join("\n  ")}`);
