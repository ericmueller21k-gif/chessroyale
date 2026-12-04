// A small driver for a local `wrangler dev`: accounts as cookie jars, no browser.
export const A = process.env.BASE_A || "http://localhost:8791"; // TEST_SWITCHES:1, no sign-in set up
export const B = process.env.BASE_B || "http://localhost:8792"; // sign-in set up (RESEND_API_KEY), no test switches
const KEY = "reviewkey0123456789reviewkey0123456789";
export async function sql(base, q) {
  const r = await fetch(base + "/api/e2e/sql", { method: "POST", headers: { "content-type": "application/json", "x-e2e-sql": KEY }, body: JSON.stringify({ sql: q }) });
  if (!r.ok) throw new Error("sql " + r.status + " " + (await r.text()).slice(0, 300));
  return (await r.json()).rows;
}
export async function user(base, label = "rv", { signIn = true, name } = {}) {
  const r = await fetch(base + "/api/me");
  const jar = {};
  for (const c of r.headers.getSetCookie()) { const [kv] = c.split(";"); const i = kv.indexOf("="); jar[kv.slice(0, i)] = kv.slice(i + 1); }
  const id = (await r.json()).user.id;
  const u = {
    id, jar, base,
    cookie: () => Object.entries(u.jar).map(([k, v]) => `${k}=${v}`).join("; "),
    async req(method, path, body, headers = {}) {
      const res = await fetch(base + path, { method, headers: { cookie: u.cookie(), ...(body !== undefined ? { "content-type": "application/json" } : {}), ...headers }, body: body === undefined ? undefined : typeof body === "string" ? body : JSON.stringify(body) });
      const text = await res.text();
      let json = null; try { json = JSON.parse(text); } catch {}
      return { status: res.status, json, text };
    },
    get: (p) => u.req("GET", p),
    post: (p, b = {}) => u.req("POST", p, b),
  };
  if (signIn) {
    const email = `${label}-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}@e2e.test`;
    await sql(base, `UPDATE users SET email = '${email}'${name ? `, name = '${name}'` : ""} WHERE id = '${id}'`);
    u.email = email;
    await u.get("/api/me");
  }
  return u;
}
export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
export const room = (p = "r") => `${p}${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
