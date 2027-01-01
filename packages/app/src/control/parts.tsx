import type { ComponentChildren as Kids } from "preact";
import type { ControlButton, ControlPart, ItemLook } from "@chessroyale/core";
import { Avatar, ItemArt } from "../components/Items.tsx";
import { ADMIN_LINKS, ROOT, giveAt, pathOf, playerAt, type Route } from "./routes.ts";

const PATHS = {
  back: "M15 5l-7 7 7 7",
  go: "M9 5l7 7-7 7",
  down: "M6 9l6 6 6-6",
  find: "M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM16.5 16.5L21 21",
  lock: "M6 11h12v9H6zM8.5 11V8a3.5 3.5 0 0 1 7 0v3",
  check: "M5 12.5l4.5 4.5L19 7.5",
  x: "M6 6l12 12M18 6L6 18",
  face: "M4 8V5a1 1 0 0 1 1-1h3M16 4h3a1 1 0 0 1 1 1v3M20 16v3a1 1 0 0 1-1 1h-3M8 20H5a1 1 0 0 1-1-1v-3M9 9v1.5M15 9v1.5M12 9v4h-1M9 15.5c1.8 1.4 4.2 1.4 6 0",
} as const;
export const Icon = ({ is, size = 20 }: { is: keyof typeof PATHS; size?: number }) => (
  <svg class="ic" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
    <path d={PATHS[is]} />
  </svg>
);

/** An item's own picture, in a color; `bare`: a ride with no pawn on it. */
export const Art = ({ def, color = "red", color2, blemish = 18, seed = 5, bare }: { def: string; color?: string; color2?: string | null; blemish?: number; seed?: number; bare?: boolean }) => (
  <span class="art">
    <ItemArt def={def} finish={{ color, color2: color2 ?? undefined, blemish, seed }} bare={bare} />
  </span>
);
export const Pawn = ({ look, ride }: { look?: ItemLook; ride?: boolean }) => (
  <span class="art">
    <Avatar look={look} outlined="dark" ride={ride} />
  </span>
);

const NAV: readonly [string, string, readonly Route["page"][]][] = [
  ["Home", ROOT, ["home", "waiting"]],
  ["Players", pathOf({ page: "players", find: "" }), ["players", "player", "take", "undo", "back"]],
  ["Give items", giveAt(), ["give"]],
  ["Fair play", ADMIN_LINKS.fairplay, []],
  ["Payments", ADMIN_LINKS.payments, []],
  ["Events", ADMIN_LINKS.events, []],
  ["Testers", ADMIN_LINKS.testers, []],
  ["Change a page", pathOf({ page: "change" }), ["change"]],
  ["My requests", pathOf({ page: "requests" }), ["requests", "request"]],
  ["Site", ADMIN_LINKS.site, []],
];

/** The top of every page: the way to each part on a wide screen, and on a phone the page's name and the way `up`. */
export function Top({ page, title, up = ROOT, right }: { page: Route["page"]; title?: string; up?: string; right?: Kids }) {
  return (
    <header class={`top${title ? "" : " main"}`}>
      <a class="brand" href={ROOT}>
        <span class="fd-logo">
          Hun<span class="fd-logo-chess">Chess</span>
          <sup class="fd-tm">™</sup>
        </span>
        <span>Control Room</span>
      </a>
      {title && (
        <div class="here">
          <a class="sq" href={up} aria-label="Back">
            <Icon is="back" size={22} />
          </a>
          <b>{title}</b>
        </div>
      )}
      <nav aria-label="The Control Room">
        {NAV.map(([name, href, on]) => (
          <a key={name} href={href} class={on.includes(page) ? "on" : ""} aria-current={on.includes(page) ? "page" : undefined}>
            {name}
          </a>
        ))}
      </nav>
      <div class="right">
        {right ?? (
          <a class="lock" href={`${ROOT}/devices`}>
            <Icon is="lock" size={15} />
            Devices
          </a>
        )}
      </div>
    </header>
  );
}

export const Card = ({ title, more, class: cls = "", children, testid }: { title?: Kids; more?: Kids; class?: string; children: Kids; testid?: string }) => (
  <section class={`card ${cls}`} data-testid={testid}>
    {title && (
      <h2>
        {title}
        {more}
      </h2>
    )}
    {children}
  </section>
);

/** A page that's still loading, or couldn't. */
export const Waiting = ({ error, again }: { error: string | null; again(): void }) => (
  <Card class="waiting">
    <p role="status">{error ?? "Loading…"}</p>
    <button type="button" class="btn" disabled={!error} onClick={again}>
      Try again
    </button>
  </Card>
);

export const Count = ({ n }: { n: number }) => (n > 0 ? <b class="n">{n}</b> : null);

/** Who did it: "You", "Claude, for you". */
export const Who = ({ by }: { by: string }) => <b class={by.startsWith("Claude") ? "cl" : ""}>{by}</b>;
export const PlayerLink = ({ p }: { p: { id: string; name: string } }) => <a href={playerAt(p.id)}>{p.name}</a>;
/** A sentence: an item's name in bold, another player's as a link. */
export const Say = ({ says }: { says: readonly ControlPart[] }) => <>{says.map((p) => (p.player ? <a href={playerAt(p.player)}>{p.text}</a> : p.copy ? <b>{p.text}</b> : p.text))}</>;

/** A row's one button: to the act's own page (what would happen, why, then the passkey), to a page, or greyed (its reason is in the row). */
export function RowButton({ b, player }: { b: ControlButton | null; player: string | null }) {
  if (!b) return null;
  const act = "act" in b ? b.act : null;
  const href = "href" in b ? b.href : act && player && (act.do === "undo" ? pathOf({ page: "undo", to: player, id: act.id }) : act.do === "putBack" ? pathOf({ page: "back", to: player, op: act.op }) : null);
  return href ? (
    <a class={`btn sm${act?.do === "putBack" ? " gold" : ""}`} href={href}>
      {b.label}
    </a>
  ) : (
    <button type="button" class="btn sm" disabled>
      {b.label}
    </button>
  );
}
export const noOf = (b: ControlButton | null): string | null => (b && "no" in b ? b.no : null);

/** The end of a list in pages: more of it, or that there is none. */
export const More = ({ more, busy, error, next, end }: { more: boolean; busy: boolean; error: string | null; next(): void; end: string }) => (
  <>
    {error && <p class="none">{error}</p>}
    <button type="button" class="btn more" disabled={!more || busy} onClick={next}>
      {busy ? "Loading…" : more ? "Show more" : end}
    </button>
  </>
);

const dayKey = (t: number) => new Date(t).toDateString();
/** "Today", "Yesterday", "Dec 28", or with its year once it's long ago. */
export function dayOf(t: number, now = Date.now()): string {
  if (dayKey(t) === dayKey(now)) return "Today";
  const before = new Date(now);
  before.setDate(before.getDate() - 1);
  if (dayKey(t) === before.toDateString()) return "Yesterday";
  const year = now - t < 300 * 86_400_000 ? {} : { year: "numeric" as const };
  return new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", ...year }).format(t);
}
export const timeOf = (t: number): string => new Intl.DateTimeFormat("en-US", { hour: "numeric", minute: "2-digit" }).format(t);
/** A day inside a sentence: "Last here yesterday". */
export const dayIn = (t: number) => dayOf(t).replace(/^[TY](?=oday|esterday)/, (c) => c.toLowerCase());

/** "4 days", "2 hours": how long since. */
export function sinceOf(t: number, now = Date.now()): string {
  const min = Math.max(1, Math.round((now - t) / 60_000));
  const [n, one] = min < 60 ? [min, "minute"] : min < 48 * 60 ? [Math.round(min / 60), "hour"] : [Math.round(min / 1440), "day"];
  return `${n} ${one}${n === 1 ? "" : "s"}`;
}
