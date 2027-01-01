import { writeFileSync } from "node:fs";
const R = "/home/user/chessroyale/packages/server/";
const { memoryDb } = await import(R + "test/memory-db.ts");
const { createGuest, createSession, ensureSchema, signInWithIdentity } = await import(R + "src/accounts.ts");
const { setCase, caseOf } = await import(R + "src/fairplay.ts");
const { handleAdmin, adminPage } = await import(R + "src/admin.ts");
const { sql, d1 } = memoryDb();
await ensureSchema(sql, d1);
const now = Date.now();
const mk = async (name: string, email: string) => { const g = await createGuest(sql, name, "♟", now - 9e8); return signInWithIdentity ? g : g; };
const admin: any = await mk("Director", "");
await sql.run("UPDATE users SET email = ? WHERE id = ?", "admin@example.com", admin.id ?? admin.user?.id);
const ids: string[] = [];
for (const n of ["QuietRook", "MapleKnight", "BlueBishop"]) { const u: any = await mk(n, ""); const id = u.id ?? u.user?.id; ids.push(id); await sql.run("UPDATE users SET email = ? WHERE id = ?", n.toLowerCase() + "@example.com", id); }
await setCase(sql, ids[0]!, "review", "detection", "the newest matches average past the review bar", now - 7e7);
await setCase(sql, ids[1]!, "watch", "detection", "one match past the watch bar", now - 9e7);
const cookie = `hc_session=${await createSession(sql, admin.id ?? admin.user?.id, now)}`;
const res = await handleAdmin(new Request("https://hunchess.test/admin/fairplay", { headers: { cookie } }), { DB: d1, ADMIN_EMAILS: "admin@example.com" } as any);
let list = await res!.text();
if (!list.includes("<h2>Cases</h2>")) throw new Error("not the real list page: " + list.slice(0, 300));
const row = (what: string, who: string, wait: string, due: string, late = false) =>
  `<tr><td class="wrap"><a href="#">${what}</a><br><span class="muted">${who}</span></td><td>${wait}${late ? `<br><b class="banned">${due}</b>` : `<br><span class="muted">${due}</span>`}</td></tr>`;
const needs = `<h2>Needs you (4)</h2><div class="card scroll"><table><tr><th>What</th><th>Waiting</th></tr>
${row("Request 142: a purchase or refund", "MapleKnight", "4 days", "1 day late", true)}
${row("Request 147: a parent or guardian", "not signed in", "2 hours", "answer first")}
${row("Request 145: fair play", "QuietRook", "2 days", "due in 5 days")}
${row("Weekly Cup: sign off the prizes", "ended Sunday", "1 day", "prizes wait")}
</table></div>`;
const at = '<form class="row" method="get" action="/admin/fairplay/find">';
if (list.split(at).length !== 2) throw new Error("anchor");
list = list.replace(at, needs + at);
writeFileSync(process.argv[2] + "/list.html", list);
const req = await adminPage("Request 145", `<p><a href="#">← Fair play</a></p><h1>Request 145: fair play</h1>
<p class="muted">Sent Dec 29, 4:12 PM Central · 2 days ago · due in 5 days</p>
<div class="card"><b>QuietRook</b> · <a href="#">case page</a> · <a href="#">purchases</a><br>
<span class="muted">Signed in, with an email · no open case · limits on trades, gifts and parties: off</span></div>
<h2>Their message</h2>
<div class="card" style="white-space:pre-wrap">Is there a limit on my account? I play fair, and I want to know how you check games.</div>
<h2>Answer</h2>
<div class="card"><p class="muted" style="margin-top:0">Draft: the standard fair play answer. Read it and change what doesn't fit.</p>
<form method="post"><textarea rows="8" style="width:100%;box-sizing:border-box">Hi QuietRook,

Thanks for writing. We've sent your newest games for a fresh check. As our terms say, we can limit an account in matchmaking, rankings, trades and parties when we suspect it of cheating. If a check gets it wrong, we lift the limit.

HunChess</textarea>
<div class="row" style="display:flex;flex-wrap:wrap;gap:8px;margin-top:8px"><button class="clear">Send to their email</button><button>Close as spam</button></div></form></div>
<h2>Log</h2><div class="card scroll"><table><tr><th>When</th><th>What</th><th>By</th></tr><tr><td>Dec 29, 4:12 PM</td><td>sent from /contact</td><td>player</td></tr><tr><td>Dec 29, 4:12 PM</td><td>newest games sent to the deep check</td><td>auto</td></tr></table></div>`, "fairplay").text();
writeFileSync(process.argv[2] + "/request.html", req);
console.log("ok");
