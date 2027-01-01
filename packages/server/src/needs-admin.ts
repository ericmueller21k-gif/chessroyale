/**
 * The admins' "Needs you" tab (/admin/needs; docs/decisions/2026-12-31-contact-form.md): the list (needs.ts), and a message from /contact
 * opened, with its answer (contact.ts). Server-rendered, admins only, as Testers is. An address is never put in a URL, a log line or an error.
 */
import { CONTACT_FORM } from "@chessroyale/core";
import { d1Sql, ensureSchema, getUser, type Sql } from "./accounts.ts";
import { adminPage, adminSession, esc, staleAdmin, type AdminEnv } from "./admin.ts";
import { central } from "./alerts.ts";
import { OLD_TRY, answerDraft, contactById, contactDue, earlierTry, markSpam, sendAnswer, topicOf, type AnswerEnv, type ContactMessage } from "./contact.ts";
import { caseOf } from "./fairplay.ts";
import { howMany, needsYou, type NeedItem } from "./needs.ts";

const HOUR = 3_600_000;
const DAY = 24 * HOUR;
const LANGS: Record<string, string> = { es: "Spanish", "pt-BR": "Portuguese", fr: "French", de: "German", ru: "Russian" };

const notFound = () => new Response("Not found", { status: 404 });
const plural = (n: number, one: string) => `${n} ${one}${n === 1 ? "" : "s"}`;
/** A length of time in its biggest unit: "4 days", "2 hours", "5 minutes". */
const long = (ms: number) => (ms >= DAY ? plural(Math.floor(ms / DAY), "day") : ms >= HOUR ? plural(Math.floor(ms / HOUR), "hour") : plural(Math.max(1, Math.floor(ms / 60_000)), "minute"));
const at = (t: number) => `${central(t, { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })} Central`;
const late = (due: number | null, now: number) => due !== null && due < now;
const dueLine = (due: number, now: number) => (late(due, now) ? `<b class="banned">${long(now - due)} late</b>` : `due in ${long(due - now)}`);

/** The list as the page shows it (the Control Room's home can too). */
export function needsTable(items: readonly NeedItem[], now: number): string {
  if (!items.length) return '<p class="card">Nothing needs you right now.</p>';
  const rows = items.map((i) => {
    const due = late(i.due, now) ? dueLine(i.due!, now) : `<span class="muted">${i.first ? "answer first" : i.due === null ? "no hurry" : dueLine(i.due, now)}</span>`;
    return `<tr><td class="wrap"><a href="${esc(i.href)}">${esc(i.title)}</a>${i.who ? `<br><span class="muted">${esc(i.who)}</span>` : ""}</td><td>${long(now - i.at)}<br>${due}</td></tr>`;
  });
  return `<div class="card scroll"><table><tr><th>What</th><th>Waiting</th></tr>${rows.join("")}</table></div>`;
}

/** /admin/needs (the list), /admin/needs/answered (the last ones done) and /admin/needs/message/ID (one, and its POST); null for other paths. */
export async function handleNeedsAdmin(request: Request, env: AdminEnv & AnswerEnv, fetcher: typeof fetch = fetch): Promise<Response | null> {
  const url = new URL(request.url);
  const path = url.pathname;
  if (path !== "/admin/needs" && !path.startsWith("/admin/needs/")) return null;
  if (!env.DB) return notFound();
  const sql = d1Sql(env.DB);
  await ensureSchema(sql, env.DB);
  const now = Date.now();
  const session = await adminSession(sql, env, request, now);
  if (!session) return notFound();
  if ("stale" in session) return staleAdmin(request);

  const id = Number(path.match(/^\/admin\/needs\/message\/(\d{1,12})$/)?.[1] ?? 0);
  if (request.method === "POST" && id) {
    const form = await request.formData().catch(() => new FormData());
    const by = `admin:${session.user.email!.toLowerCase()}`;
    const action = String(form.get("action") ?? "");
    const said =
      action === "send" || action === "again"
        ? (await sendAnswer(sql, env, id, form.get("answer"), by, now, fetcher, action === "again")).said
        : action === "spam" || action === "reopen"
          ? (await markSpam(sql, id, action === "spam", by, now))
            ? action === "spam" ? "Closed as spam." : "Open again."
            : "It's already answered, closed or being sent."
          : "Nothing was changed.";
    return Response.redirect(`${url.origin}/admin/needs/message/${id}?${new URLSearchParams({ said })}`, 303);
  }
  if (request.method !== "GET") return notFound();
  if (id) {
    const m = await contactById(sql, id);
    return m ? adminPage(`Message ${id}`, await messagePage(sql, m, url.searchParams.get("said"), now), "needs") : notFound();
  }
  if (path === "/admin/needs/answered") {
    const rows = await sql.all<ContactMessage & { name: string | null }>("SELECT m.*, u.name FROM contact_messages m LEFT JOIN users u ON u.id = m.user_id WHERE m.status != 'open' ORDER BY m.done_at DESC LIMIT 100");
    const list = rows.map((m) => `<tr><td class="wrap"><a href="/admin/needs/message/${m.id}">Message ${m.id}: ${esc(topicOf(m.topic)?.label ?? m.topic)}</a><br><span class="muted">${esc(m.user_id ? m.name : "not signed in")}</span></td><td>${m.status === "spam" ? "spam" : "answered"}<br><span class="muted">${esc(at(m.done_at!))}</span></td></tr>`);
    return adminPage("Answered messages", `<p><a href="/admin/needs">← Needs you</a></p><h1>Answered messages</h1>${list.length ? `<div class="card scroll"><table><tr><th>What</th><th>Done</th></tr>${list.join("")}</table></div>` : '<p class="card">None yet.</p>'}`, "needs");
  }
  if (path !== "/admin/needs") return notFound();
  const { items, unread, cut } = await needsYou(sql, now);
  return adminPage(
    "Needs you",
    `<h1>Needs you (${howMany(items.length, cut)})</h1>${unread.length ? `<p class="card"><b class="banned">Couldn't read: ${esc(unread.join(", "))}.</b> Reload the page. Anything of that kind is missing from the list.</p>` : ""}${needsTable(items, now)}${cut.length ? `<p class="muted">${esc(`Only the oldest are shown of: ${cut.join(", ")}. More come up as you finish them.`)}</p>` : ""}
<p><a href="/admin/needs/answered">Answered messages</a></p>`,
    "needs",
  );
}

/** One message: who sent it, their words, the answer and its log. */
async function messagePage(sql: Sql, m: ContactMessage, said: string | null, now: number): Promise<string> {
  const user = m.user_id ? await getUser(sql, m.user_id) : null;
  const to = user?.email ?? m.email;
  const c = user ? await caseOf(sql, user.id) : null;
  const locked = user ? !!(await sql.first("SELECT 1 AS n FROM anticheat_pool WHERE user_id = ? AND locked_at IS NOT NULL", user.id)) : false;
  const topic = topicOf(m.topic);
  const uid = user ? encodeURIComponent(user.id) : "";
  const caseLine = !c || c.status === "closed" || c.status === "cleared" ? "no open case" : `case: <b class="${esc(c.status)}">${esc(c.status)}</b>${locked ? ", locked" : ""}`;
  const who = user
    ? `<b>${esc(user.name)}</b> · <a href="/admin/fairplay/case/${uid}">case page</a> · <a href="/admin/payments/account/${uid}">purchases</a><br><span class="muted">Sent while signed in${user.email ? "" : ", from an account with no confirmed email"} · ${caseLine}</span>`
    : `<b>Not signed in</b><br><span class="muted">Anyone can type an address, so check who this is before you share or change anything on an account.</span>`;
  const open = m.status === "open";
  const sending = open && m.sending_at !== null && m.sending_at > now - CONTACT_FORM.sendingMs;
  const mine = m.answer ?? answerDraft(m, user?.name ?? null);
  const earlier = earlierTry(m, now);
  // (Just tried: the line atop the page says it already.)
  const tried = said || sending || !earlier ? "" : earlier === "old" ? OLD_TRY : "We don't know if the last try went out. Send the same words again and it won't go out twice.";
  const answer = open
    ? `<div class="card"><p class="muted">${m.answer ? "Your last words are kept here." : m.topic === "fairplay" ? "Draft: the standard fair play answer. Read it and change what doesn't fit." : "Write your answer between the greeting and our name."} ${to ? `It goes to ${esc(to)}, and a reply comes to support@.` : "There's no address to answer."}</p>${tried ? `<p><b>${esc(tried)}</b></p>` : ""}
<form method="post"><textarea name="answer" rows="10" maxlength="${CONTACT_FORM.maxAnswer}" aria-label="Answer">${"\n"}${esc(mine)}</textarea>
<div class="btns"><button class="clear" name="action" value="${earlier === "old" ? "again" : "send"}" data-confirm="${earlier === "old" ? "They may already have an answer. Send this one too?" : "Send this answer by email?"}"${to && !sending ? "" : " disabled"}>${earlier === "old" ? "Send again" : "Send to their email"}</button><button name="action" value="spam" data-confirm="Close it as spam? They get no answer."${sending ? " disabled" : ""}>Close as spam</button></div></form></div>`
    : m.status === "answered"
      ? `<div class="card said">${esc(m.answer)}</div>`
      : `<div class="card"><p class="muted">Closed as spam.${m.key_at === null ? " Nothing was sent." : " An earlier try to answer may have reached them."}</p><form method="post"><button name="action" value="reopen">Open it again</button></form></div>`;
  const log: [number, string, string][] = [[m.at, "sent from /contact", "player"]];
  if (m.checks) log.push([m.at, `${plural(m.checks, "game")} sent to the deep check`, "auto"]);
  if (!open && m.done_at) log.push([m.done_at, m.status === "spam" ? "closed as spam" : "answered by email", m.done_by ?? ""]);
  return `<p><a href="/admin/needs">← Needs you</a></p><h1>Message ${m.id}: ${esc(topic?.label ?? m.topic)}</h1>
<p class="muted">Sent ${esc(at(m.at))} · ${long(now - m.at)} ago${open ? ` · ${dueLine(contactDue(m), now)}` : ""}${m.lang && LANGS[m.lang] ? ` · they use the game in ${LANGS[m.lang]}` : ""}</p>
${said ? `<p class="card"><b>${esc(said)}</b></p>` : ""}<div class="card">${who}</div>
<h2>Their message</h2><div class="card said">${esc(m.message)}</div>
<h2>Answer</h2>${answer}
<h2>Log</h2><div class="card scroll"><table><tr><th>When</th><th>What</th><th>By</th></tr>${log.map(([t, what, by]) => `<tr><td>${esc(at(t))}</td><td>${esc(what)}</td><td>${esc(by)}</td></tr>`).join("")}</table></div>`;
}
