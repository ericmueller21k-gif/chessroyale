/**
 * The Control Room's pages by their address. A page is a path of its own, so a link (a message's player, a request) opens it straight away
 * and Back works as in any site. Today's admin pages (Fair play, Payments, Events, Testers, Ops) are the server's own, linked by `ADMIN_LINKS`.
 */
export type Route =
  | { page: "home" }
  | { page: "players"; find: string }
  | { page: "player"; id: string }
  /** `to`: the player it's for, once picked. */
  | { page: "give"; to: string | null }
  | { page: "change" }
  | { page: "requests" }
  | { page: "request"; n: number }
  | { page: "missing" };

export const ADMIN_LINKS = { fairplay: "/admin/fairplay", payments: "/admin/payments", events: "/admin/events", testers: "/admin/testers", site: "/admin/ops" } as const;

/** A part of an address as it was typed, or null where it isn't one ("%" alone). */
function plain(part: string): string | null {
  try {
    return decodeURIComponent(part);
  } catch {
    return null;
  }
}

export function routeOf(path: string, search = ""): Route {
  const parts = path.split("/").filter(Boolean).map(plain);
  const q = new URLSearchParams(search);
  const [page, id, more] = parts;
  if (more !== undefined || parts.includes(null)) return { page: "missing" };
  if (!page) return { page: "home" };
  if (page === "players") return id ? { page: "player", id } : { page: "players", find: q.get("find") ?? "" };
  if (page === "requests") return !id ? { page: "requests" } : /^[1-9]\d{0,8}$/.test(id) ? { page: "request", n: Number(id) } : { page: "missing" };
  if (id) return { page: "missing" };
  if (page === "give") return { page: "give", to: q.get("to") || null };
  return page === "change" ? { page: "change" } : { page: "missing" };
}

export function pathOf(r: Route): string {
  switch (r.page) {
    case "players":
      return r.find ? `/players?find=${encodeURIComponent(r.find)}` : "/players";
    case "player":
      return `/players/${encodeURIComponent(r.id)}`;
    case "give":
      return r.to ? `/give?to=${encodeURIComponent(r.to)}` : "/give";
    case "change":
      return "/change";
    case "requests":
      return "/requests";
    case "request":
      return `/requests/${r.n}`;
    default:
      return "/";
  }
}
