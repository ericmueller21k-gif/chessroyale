/**
 * The Control Room's requests: same origin only, an answer or a plain sentence saying what went wrong. Its own, not account.ts's `api`, which
 * brings the game's account, its ban screen and its words with it. Nothing is asked again by itself: a gift must never be sent twice by the page.
 */
export class Refused extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
  }
}

const SIGN_IN = "You need to sign in again.";
const OFFLINE = "The Control Room couldn't reach the server. Check your connection and try again.";
const BROKEN = "Something went wrong on the server. Nothing was shown or changed here, so check the page before you try again.";

export async function ask<T>(path: string, body?: unknown): Promise<T> {
  let res: Response;
  try {
    res = await fetch(path, {
      method: body === undefined ? "GET" : "POST",
      credentials: "same-origin",
      // (Our API never redirects: a redirect is Cloudflare Access asking for its sign-in.)
      redirect: "manual",
      headers: body === undefined ? {} : { "content-type": "application/json" },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
      signal: AbortSignal.timeout(20_000),
    });
  } catch {
    throw new Refused(OFFLINE, 0);
  }
  if (res.type === "opaqueredirect" || res.status === 401) throw new Refused(SIGN_IN, 401);
  const answer = (await res.json().catch(() => null)) as (T & { message?: unknown }) | null;
  if (res.ok && answer !== null) return answer;
  throw new Refused(!res.ok && typeof answer?.message === "string" ? answer.message : BROKEN, res.status);
}
