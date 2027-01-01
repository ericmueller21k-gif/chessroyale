import type { ComponentChildren } from "preact";
import type { ControlActs, ControlWaitingList } from "@chessroyale/core";
import { Coin } from "../../components/Coin.tsx";
import { Find } from "../find.tsx";
import type { Need, NeedsAnswer, Tile as TileId } from "../needs.ts";
import { Art, Card, Count, Icon, More, Pawn, PlayerLink, RowButton, Top, Who, dayOf, noOf, sinceOf } from "../parts.tsx";
import { ADMIN_LINKS, giveAt, pathOf, playerAt } from "../routes.ts";
import { useGet, usePages } from "../server.ts";
import { pickOf } from "../thing-art.tsx";

const ICONS: Record<Need["icon"] | "gift", (n?: Need) => ComponentChildren> = {
  player: (n) => <Pawn look={n?.look} />,
  message: () => <Art def="folio-crane" color="pearl" bare />,
  question: () => <Art def="smudgy-brush" bare />,
  gift: () => <Art def="present" color="red" color2="emerald" />,
};
const Row = ({ href, pic, title, about, due, tone, since }: { href: string; pic: ComponentChildren; title: string; about: string; due: string; tone: Need["tone"]; since: number }) => (
  <a class="row" href={href}>
    <span class="pic">{pic}</span>
    <span class="tx">
      <b>{title}</b>
      <small>{about}</small>
    </span>
    <span class={`due ${tone}`}>
      <b>{due}</b>
      <small>waiting {sinceOf(since)}</small>
    </span>
    <Icon is="go" size={18} />
  </a>
);

/** Late things first, then what Claude prepared, then the rest. */
function Needs({ needs, error }: { needs: NeedsAnswer | null; error: string | null }) {
  const gifts = useGet<ControlWaitingList>("/api/control/waiting");
  const late = needs?.needs.filter((n) => n.tone === "late") ?? [];
  const rest = needs?.needs.filter((n) => n.tone !== "late") ?? [];
  const waiting = gifts.data?.waiting ?? [];
  const n = late.length + rest.length + waiting.length;
  const row = (x: Need) => <Row key={x.id} {...x} pic={ICONS[x.icon](x)} />;
  return (
    <Card
      class="needs"
      testid="needs"
      title={
        <>
          Needs you <Count n={n} />
        </>
      }
    >
      {late.map(row)}
      {waiting.map((w) => (
        <Row
          key={w.id}
          href={pathOf({ page: "waiting", id: w.id })}
          pic={ICONS.gift()}
          title={`For ${w.player.name}`}
          about={"no" in w.preview ? w.preview.no : (w.preview.says[0] ?? "")}
          due="Your OK"
          tone="soon"
          since={w.at}
        />
      ))}
      {rest.map(row)}
      {gifts.error && <p class="none">What Claude prepared for you didn't load. {gifts.error}</p>}
      {error && <p class="none">Messages, payments and fair play aren't counted here. Open their own pages to see what's waiting.</p>}
      {!n && !error && !gifts.error && <p class="none">{needs && gifts.data ? "Nothing is waiting for you." : "Loading…"}</p>}
    </Card>
  );
}

function Lately() {
  const acts = usePages("/api/control/acts", (p: ControlActs) => p.acts);
  return (
    <Card title="Done lately" class="lately" testid="lately">
      <div class="list">
        {acts.rows.map((d) => (
          <div key={d.id} class="lrow">
            <span>
              <Who by={d.by} />
              <small>{dayOf(d.at)}</small>
              <p>
                {d.player && (
                  <>
                    <PlayerLink p={d.player} />:{" "}
                  </>
                )}
                {d.says}
              </p>
              {d.why && <small class="why">Why: {d.why}</small>}
              {noOf(d.button) && <small class="why">{noOf(d.button)}</small>}
            </span>
            <RowButton b={d.button} player={d.player?.id ?? null} />
          </div>
        ))}
        {!acts.rows.length && <p class="none">{acts.first.error ?? (acts.first.data ? "Nothing yet." : "Loading…")}</p>}
        <More {...acts} end="That's all of it" />
      </div>
    </Card>
  );
}

const Tile = ({ href, name, line, n = 0, children }: { href: string; name: string; line: string; n?: number; children: ComponentChildren }) => (
  <a class="tile" href={href}>
    <span class="pic">{children}</span>
    <b>{name}</b>
    <small>{line}</small>
    <Count n={n} />
  </a>
);

export function Home() {
  const { data: needs, error } = useGet<NeedsAnswer>("/api/control/needs");
  /** A tile's own line, and what it says until there is one. */
  const live = (id: TileId, line: string) => ({ line: needs?.tiles[id]?.line ?? line, n: needs?.tiles[id]?.n });
  return (
    <>
      <Top page="home" />
      <main class="home">
        <Needs needs={needs} error={error} />
        <Find placeholder="Find a player or an item" playerHref={(p) => playerAt(p.id)} thingHref={(f) => giveAt(pickOf(f))} />
        <div class="tiles">
          <Tile href={pathOf({ page: "players", find: "" })} name="Players" line="Find anyone">
            <Pawn look={{ head: { def: "flower-crown", color: "yellow", blemish: 20, seed: 5 }, weapon: { def: "tulip", color: "red", blemish: 20, seed: 5 } }} />
          </Tile>
          <Tile href={giveAt()} name="Give items" line="Coins, crates too">
            <Art def="present" color="emerald" color2="red" />
          </Tile>
          <Tile href={ADMIN_LINKS.fairplay} name="Fair play" {...live("fairplay", "Cases")}>
            <Art def="spyglass" color="yellow" />
          </Tile>
          <Tile href={ADMIN_LINKS.payments} name="Payments" {...live("payments", "Refunds, trades")}>
            <Coin size={40} />
          </Tile>
          <Tile href={pathOf({ page: "change" })} name="Change a page" line="Draw on it">
            <Art def="smudgy-brush" bare />
          </Tile>
          <Tile href={pathOf({ page: "requests" })} name="My requests" {...live("requests", "What you asked for")}>
            <Art def="folio-crane" color="pearl" bare />
          </Tile>
          <Tile href={ADMIN_LINKS.events} name="Events" {...live("events", "The Weekly Cup")}>
            <Art def="fire-ice-crown" color="cobalt" />
          </Tile>
          <Tile href={ADMIN_LINKS.testers} name="Testers" {...live("testers", "Who can play")}>
            <Art def="ski-goggles" color="cobalt" />
          </Tile>
          <Tile href={ADMIN_LINKS.site} name="Site" {...live("site", "How it's running")}>
            <Art def="rocket" bare />
          </Tile>
        </div>
        <Lately />
      </main>
    </>
  );
}
