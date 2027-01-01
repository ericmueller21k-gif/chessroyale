import type { ComponentChildren } from "preact";
import { Coin } from "../../components/Coin.tsx";
import { Find } from "../find.tsx";
import { Art, Card, Count, Icon, Pawn, PlayerLink, Top, Undo, Waiting, Who, dayOf } from "../parts.tsx";
import { ADMIN_LINKS, giveAt, pathOf, playerAt } from "../routes.ts";
import { useGet } from "../server.ts";
import type { HomeAnswer, Need } from "../shapes.ts";
import { pickOf } from "../thing-art.tsx";

const ICONS: Record<Need["icon"], (n: Need) => ComponentChildren> = {
  player: (n) => <Pawn look={n.look} />,
  message: () => <Art def="folio-crane" color="pearl" bare />,
  gift: () => <Art def="present" color="red" color2="emerald" />,
  question: () => <Art def="smudgy-brush" bare />,
};

function Needs({ needs }: { needs: Need[] }) {
  return (
    <Card
      class="needs"
      testid="needs"
      title={
        <>
          Needs you <Count n={needs.length} />
        </>
      }
    >
      {needs.map((n) => (
        <a key={n.id} class="row" href={n.href}>
          <span class="pic">{ICONS[n.icon](n)}</span>
          <span class="tx">
            <b>{n.title}</b>
            <small>{n.about}</small>
          </span>
          <span class={`due ${n.tone}`}>
            <b>{n.due}</b>
            <small>waiting {n.waiting}</small>
          </span>
          <Icon is="go" size={18} />
        </a>
      ))}
      {!needs.length && <p class="none">Nothing is waiting for you.</p>}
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
  const { data, error, again } = useGet<HomeAnswer>("/api/control/home");
  return (
    <>
      <Top page="home" />
      {!data ? (
        <main>
          <Waiting error={error} again={again} />
        </main>
      ) : (
        <main class="home">
          <Needs needs={data.needs} />
          <Find placeholder="Find a player or an item" playerHref={(p) => playerAt(p.id)} thingHref={(f) => giveAt(pickOf(f))} />
          <div class="tiles">
            <Tile href={pathOf({ page: "players", find: "" })} name="Players" line="Find anyone">
              <Pawn look={{ head: { def: "flower-crown", color: "yellow", blemish: 20, seed: 5 }, weapon: { def: "tulip", color: "red", blemish: 20, seed: 5 } }} />
            </Tile>
            <Tile href={giveAt()} name="Give items" line="Coins, crates too">
              <Art def="present" color="emerald" color2="red" />
            </Tile>
            <Tile href={ADMIN_LINKS.fairplay} name="Fair play" line={data.tiles.fairplay}>
              <Art def="spyglass" color="yellow" />
            </Tile>
            <Tile href={ADMIN_LINKS.payments} name="Payments" line={data.tiles.payments}>
              <Coin size={40} />
            </Tile>
            <Tile href={pathOf({ page: "change" })} name="Change a page" line="Draw on it">
              <Art def="smudgy-brush" bare />
            </Tile>
            <Tile href={pathOf({ page: "requests" })} name="My requests" line={data.tiles.requests} n={data.requests}>
              <Art def="folio-crane" color="pearl" bare />
            </Tile>
            <Tile href={ADMIN_LINKS.events} name="Events" line={data.tiles.events}>
              <Art def="fire-ice-crown" color="cobalt" />
            </Tile>
            <Tile href={ADMIN_LINKS.testers} name="Testers" line={data.tiles.testers}>
              <Art def="ski-goggles" color="cobalt" />
            </Tile>
            <Tile href={ADMIN_LINKS.site} name="Site" line={data.tiles.site}>
              <Art def="rocket" bare />
            </Tile>
          </div>
          <Card title="Done lately" class="lately" testid="lately">
            {data.lately.map((d) => (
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
                  {d.undo && <small class="why">{d.undo}</small>}
                </span>
                <Undo to={d.player?.id ?? null} id={d.id} no={d.undo} />
              </div>
            ))}
            {!data.lately.length && <p class="none">Nothing yet.</p>}
          </Card>
        </main>
      )}
    </>
  );
}
