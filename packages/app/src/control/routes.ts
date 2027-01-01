import type { ControlGroup } from "@chessroyale/core";

/**
 * The Control Room's pages by their address, all under /control (control-routes.ts has a row for each). A page is a path of its own, so a
 * link opens it straight away and Back works as in any site, through the steps of a gift too. Today's admin pages are the server's own.
 */
export type Route =
  | { page: "home" }
  | { page: "players"; find: string }
  | { page: "player"; id: string }
  /** `to`: who it's for; `pick`: what's picked, "item.santa-hat"; `sure`: a phone's last step. */
  | { page: "give"; to: string | null; kind: ControlGroup; pick: string | null; sure: boolean }
  | { page: "take"; to: string; pick: string | null }
  /** An act of the log undone, by its id, or a row of a player's story put back. */
  | { page: "undo"; to: string; id: string }
  | { page: "back"; to: string; op: string }
  /** Something Claude prepared, for a yes or a no. */
  | { page: "waiting"; id: string }
  | { page: "change" }
  | { page: "requests" }
  | { page: "request"; n: number }
  | { page: "missing" };

export const ROOT = "/control";
export const ADMIN_LINKS = { fairplay: "/admin/fairplay", payments: "/admin/payments", events: "/admin/events", testers: "/admin/testers", site: "/admin/ops" } as const;
export const KINDS: readonly { id: ControlGroup; name: string }[] = [
  { id: "items", name: "Items" },
  { id: "coins", name: "Coins" },
  { id: "crates", name: "Crates" },
  { id: "champions", name: "Champions" },
  { id: "boards", name: "Boards" },
];

const ID = /^[A-Za-z0-9_-]{1,64}$/;
const PICK = /^[a-z]+\.[A-Za-z0-9_.-]{1,80}$/;

export function routeOf(path: string, search = ""): Route {
  const missing: Route = { page: "missing" };
  const [root, page, id, more] = path.split("/").filter(Boolean);
  if (`/${root ?? ""}` !== ROOT || more !== undefined || (id !== undefined && !ID.test(id))) return missing;
  if (!page) return { page: "home" };
  const q = new URLSearchParams(search);
  if (page === "players") return id ? { page: "player", id } : { page: "players", find: q.get("find") ?? "" };
  if (page === "requests") return !id ? { page: "requests" } : /^[1-9]\d{0,8}$/.test(id) ? { page: "request", n: Number(id) } : missing;
  if (page === "waiting" && id) return { page, id };
  if (id) return missing;
  const like = (k: string, re: RegExp) => (re.test(q.get(k) ?? "") ? q.get(k) : null);
  const to = like("to", ID);
  const pick = like("pick", PICK);
  switch (page) {
    case "change":
      return { page };
    case "give":
      return { page, to, kind: KINDS.find((k) => k.id === q.get("kind"))?.id ?? "items", pick, sure: q.has("sure") };
    case "take":
      return to ? { page, to, pick } : missing;
    case "undo":
      return to && q.get("id") ? { page, to, id: q.get("id")! } : missing;
    case "back":
      return to && q.get("op") ? { page, to, op: q.get("op")! } : missing;
    default:
      return missing;
  }
}

const query = (q: Record<string, string | null | false>) => {
  const s = new URLSearchParams(Object.entries(q).flatMap(([k, v]) => (v ? [[k, v]] : []))).toString();
  return s ? `?${s}` : "";
};

export function pathOf(r: Route): string {
  switch (r.page) {
    case "players":
      return `${ROOT}/players${query({ find: r.find })}`;
    case "player":
      return `${ROOT}/players/${r.id}`;
    case "give":
      return `${ROOT}/give${query({ to: r.to, kind: r.kind !== "items" && r.kind, pick: r.pick, sure: r.sure && "1" })}`;
    case "take":
      return `${ROOT}/take${query({ to: r.to, pick: r.pick })}`;
    case "undo":
      return `${ROOT}/undo${query({ to: r.to, id: r.id })}`;
    case "back":
      return `${ROOT}/back${query({ to: r.to, op: r.op })}`;
    case "waiting":
      return `${ROOT}/waiting/${r.id}`;
    case "change":
    case "requests":
      return `${ROOT}/${r.page}`;
    case "request":
      return `${ROOT}/requests/${r.n}`;
    default:
      return ROOT;
  }
}

/** A gift's address from any part of it. */
export const giveAt = (r: Partial<Omit<Extract<Route, { page: "give" }>, "page">> = {}): string => pathOf({ page: "give", to: null, kind: "items", pick: null, sure: false, ...r });
export const playerAt = (id: string): string => pathOf({ page: "player", id });
