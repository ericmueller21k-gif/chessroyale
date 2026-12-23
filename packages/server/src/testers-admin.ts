/**
 * The admins' Testers tab (/admin/testers, Dec 23; docs/decisions/2026-12-23-beta-testers.md): add a beta tester by email, and the list with
 * Remove. Server-rendered, admins only, as Events is. testers.ts has the rules. An address is never put in a URL, a log line or an error.
 */
import { TESTERS } from "@chessroyale/core";
import { cleanEmail, d1Sql, ensureSchema } from "./accounts.ts";
import { adminPage, adminSession, esc, staleAdmin, when, type AdminEnv } from "./admin.ts";
import { cond } from "./ledger.ts";
import { addTester, forgetTester } from "./testers.ts";

const notFound = () => new Response("Not found", { status: 404 });
const amount = (n: number) => n.toLocaleString("en-US");

/** /admin/testers (the form and the list), and its POSTs, /admin/testers/add and /admin/testers/remove; null for other paths. */
export async function handleTestersAdmin(request: Request, env: AdminEnv): Promise<Response | null> {
  const url = new URL(request.url);
  const path = url.pathname;
  if (path !== "/admin/testers" && !path.startsWith("/admin/testers/")) return null;
  if (!env.DB) return notFound();
  const sql = d1Sql(env.DB);
  await ensureSchema(sql, env.DB);
  const now = Date.now();
  const session = await adminSession(sql, env, request, now);
  if (!session) return notFound();
  if ("stale" in session) return staleAdmin(request);

  if (request.method === "POST" && (path === "/admin/testers/add" || path === "/admin/testers/remove")) {
    const form = await request.formData().catch(() => new FormData());
    const f = (k: string) => String(form.get(k) ?? "").trim();
    let said: string;
    if (path === "/admin/testers/remove") {
      await sql.batch(forgetTester(cond("hash = ?", f("tester"))));
      said = "Removed.";
    } else {
      const email = cleanEmail(f("email"));
      const coins = Number(f("coins").replaceAll(",", ""));
      if (!email) said = "That doesn't look like an email address.";
      else if (!Number.isInteger(coins) || coins < 1 || coins > TESTERS.coinsMax) said = `Coins must be a whole number from 1 to ${amount(TESTERS.coinsMax)}.`;
      else
        said = await addTester(sql, email, coins, f("note").slice(0, TESTERS.noteMax), now).then(
          () => "Saved.",
          (e: unknown) => {
            console.error(`beta tester not saved: ${String(e)}`);
            return "Something went wrong. Check the list, then add the same email again.";
          },
        );
    }
    return Response.redirect(`${url.origin}/admin/testers?${new URLSearchParams({ said })}`, 303);
  }
  if (path !== "/admin/testers" || request.method !== "GET") return notFound();

  const rows = await sql.all<{ hash: string; paid: number; email: string; note: string; coins: number | null; added_at: number; user_id: string | null; joined_at: number | null; name: string | null }>(
    "SELECT t.*, u.name FROM testers t LEFT JOIN users u ON u.id = t.user_id WHERE t.email IS NOT NULL ORDER BY t.added_at DESC, t.email",
  );
  const coinsLine = (r: (typeof rows)[number]) =>
    r.coins === null ? "Starting coins were already given to this address" : r.paid ? `${amount(r.coins)} coins given` : r.user_id ? `${amount(r.coins)} coins still to give. They get them at their next sign-in, or now if you add this email again with the same coins and note.` : `${amount(r.coins)} coins when they join`;
  const list = rows
    .map(
      (r) => `<div class="card"><b>${esc(r.email)}</b> <span class="pill${r.user_id ? " cleared" : ""}">${r.user_id ? "Joined" : "Waiting"}</span>${r.user_id ? ` <a href="/admin/payments/account/${esc(r.user_id)}">${esc(r.name)}</a>` : ""}
<p>${coinsLine(r)}</p>${r.note ? `<p>${esc(r.note)}</p>` : ""}
<form class="row" method="post" action="/admin/testers/remove" data-confirm="Remove ${esc(r.email)} from the testers?${r.coins === null ? "" : r.paid ? " They keep their coins." : " They won't get the coins."}"><input type="hidden" name="tester" value="${esc(r.hash)}"><button class="ban">Remove</button> <span class="muted">Added ${when(r.added_at)}${r.joined_at ? `, joined ${when(r.joined_at)}` : ""} (UTC)</span></form></div>`,
    )
    .join("");
  const said = url.searchParams.get("said");
  return adminPage(
    "Testers",
    `<h1>Testers</h1><p class="muted">Add a beta tester by email. Their account gets the coins once, now or when they first sign in with that email. Players never see who is a tester. Use the exact email they sign in with.</p>${said ? `<p class="card"><b>${esc(said)}</b></p>` : ""}
<form class="card row" method="post" action="/admin/testers/add"><input type="text" name="email" inputmode="email" autocomplete="off" autocapitalize="none" spellcheck="false" required maxlength="254" placeholder="Email" aria-label="Email"><input type="text" name="coins" inputmode="numeric" required value="${TESTERS.coins}" aria-label="Coins"><input type="text" name="note" maxlength="${TESTERS.noteMax}" placeholder="Private note" aria-label="Private note"><button class="clear">Add tester</button></form>
<h2>Beta testers (${rows.length})</h2>${list || '<p class="muted">No testers yet.</p>'}`,
    "testers",
  );
}
