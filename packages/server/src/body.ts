/**
 * A request's body, read within a cap (the town audit, S4, Dec 4). `request.text()` and `request.json()` take the whole body into
 * memory before any check of its size can run, and a chunked body has no content-length to refuse it by: these read it in pieces and
 * stop at the cap, so a huge body is never held whole. The town's routes, both chats and every body read in api.ts go through here.
 * POST /api/engine/score and /api/1v1/judge too (Dec 4, the outside audit's pass 2a, finding 6). The rest of index.ts, friends, the tower,
 * residents and the admin pages still read a body whole: a follow-up (the review of #1231, N-4).
 */

/** The body as text, or null past `max` bytes (read in pieces, so a huge body is never held whole). */
export async function readCapped(request: Request, max: number): Promise<string | null> {
  if (Number(request.headers.get("content-length") ?? 0) > max) return null;
  if (!request.body) return "";
  const reader = request.body.getReader();
  const parts: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > max) {
      void reader.cancel().catch(() => undefined);
      return null;
    }
    parts.push(value);
  }
  const all = new Uint8Array(size);
  let at = 0;
  for (const p of parts) {
    all.set(p, at);
    at += p.byteLength;
  }
  return new TextDecoder().decode(all);
}

/**
 * The most a JSON body may be (bytes) where a route names no smaller cap: above the biggest one a route really takes (a solo game's
 * record at SOLO_CHECK's limits is about 130 KB), far under what would strain a Worker.
 */
export const JSON_BODY_MAX = 262_144;

/**
 * A JSON body's object, read within `max` bytes: null past the cap (the route answers 413), and `{}` when it isn't JSON or isn't an
 * object, which each route already refuses or reads as nothing asked.
 */
export async function readJson(request: Request, max: number = JSON_BODY_MAX): Promise<Record<string, unknown> | null> {
  const raw = await readCapped(request, max).catch(() => "");
  if (raw === null) return null;
  try {
    const b: unknown = JSON.parse(raw);
    return b && typeof b === "object" && !Array.isArray(b) ? (b as Record<string, unknown>) : {};
  } catch {
    return {};
  }
}

/** The same for a route with no 413 of its own: a body past the cap reads as `{}` too (never held, never parsed). */
export const jsonBody = async (request: Request, max: number = JSON_BODY_MAX): Promise<Record<string, unknown>> => (await readJson(request, max)) ?? {};
