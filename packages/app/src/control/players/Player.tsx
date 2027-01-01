import { itemColorName, itemDef, tierInfo } from "@chessroyale/core";
import { Coin } from "../../components/Coin.tsx";
import { KeyArt, WinterCrateArt } from "../../components/Items.tsx";
import { RankEmblem } from "../../components/RankEmblem.tsx";
import type { PageProps } from "../pages.tsx";
import { Art, Card, Count, Icon, Pawn, PlayerLink, Top, Undo, Waiting, Who, dayOf, timeOf } from "../parts.tsx";
import { giveAt, pathOf } from "../routes.ts";
import { usePlayer } from "../server.ts";
import type { PlayerAnswer, StoryRow } from "../shapes.ts";

function Act({ p, row }: { p: PlayerAnswer; row: StoryRow }) {
  const a = row.act;
  if (!a) return null;
  if (a.kind === "undo") return <Undo to={p.id} id={a.id} no={a.no} />;
  return a.kind === "back" ? (
    <a class="btn sm gold" href={pathOf({ page: "back", to: p.id, op: a.op, leg: a.leg })}>
      Put back
    </a>
  ) : (
    <a class="btn sm" href={a.href}>
      {a.label}
    </a>
  );
}

const Story = ({ p }: { p: PlayerAnswer }) => (
  <Card title="What changed on the account" class="story" testid="story">
    {p.story.map((r, i) => {
      const day = dayOf(r.at);
      const no = r.act?.kind === "undo" ? r.act.no : null;
      return (
        <div key={r.id} class="srow">
          <span class="when">
            <b>{i > 0 && dayOf(p.story[i - 1]!.at) === day ? "" : day}</b>
            <small>{timeOf(r.at)}</small>
          </span>
          <p>
            {r.by && (
              <>
                <Who by={r.by} />:{" "}
              </>
            )}
            {r.says}
            {r.player && (
              <>
                {" "}
                With <PlayerLink p={r.player} />.
              </>
            )}
            {r.why && <small>Why: {r.why}</small>}
            {no && <small>{no}</small>}
          </p>
          <Act p={p} row={r} />
        </div>
      );
    })}
    {!p.story.length && <p class="none">Nothing has changed yet.</p>}
  </Card>
);

export function Player({ route }: PageProps) {
  const { data: p, error, again } = usePlayer<PlayerAnswer>(route.page === "player" ? route.id : null);
  const up = pathOf({ page: "players", find: "" });
  if (!p)
    return (
      <>
        <Top page="player" title="Player" up={up} />
        <main>
          <Waiting error={error} again={again} />
        </main>
      </>
    );
  return (
    <>
      <Top page="player" title="Player" up={up} />
      <main class="player">
        <div class="col">
          <Card class="who">
            <span class="figure">
              <Pawn look={p.look} ride />
            </span>
            <div>
              <h1>{p.name}</h1>
              <span class={`pill ${p.standing.ok ? "ok" : "bad"}`}>
                {p.standing.ok && <Icon is="check" size={13} />}
                {p.standing.line}
              </span>
              <p>
                Level {p.level}, joined {dayOf(p.joined)}
                <br />
                {p.email ?? "No email"}
                <br />
                <a href={p.profile} target="_blank" rel="noopener noreferrer">
                  Their public profile
                </a>
              </p>
            </div>
            <div class="nums">
              <span>
                <Coin size={26} />
                <b data-testid="coins">{p.coins.toLocaleString("en-US")}</b>
                <small>coins, {p.bought.toLocaleString("en-US")} bought</small>
              </span>
              <span>
                <i>
                  <WinterCrateArt />
                </i>
                <b>{p.crates.toLocaleString("en-US")}</b>
                <small>{p.crates === 1 ? "crate" : "crates"}</small>
              </span>
              <span>
                <i>
                  <KeyArt />
                </i>
                <b>{p.keys.toLocaleString("en-US")}</b>
                <small>{p.keys === 1 ? "key" : "keys"}</small>
              </span>
            </div>
          </Card>
          <div class="acts">
            <a class="btn main" href={giveAt({ to: p.id })}>
              Give something
            </a>
            <a class="btn" href={pathOf({ page: "take", to: p.id, pick: null })}>
              Take something
            </a>
            <a class="btn" href={p.links.fairplay}>
              Fair play case
            </a>
            <a class="btn" href={p.links.payments}>
              Payments
              <Count n={p.waiting.payments} />
            </a>
            <a class="btn" href={p.links.trades}>
              Trades
            </a>
            <a class="btn" href={p.links.messages}>
              Messages
              <Count n={p.waiting.messages} />
            </a>
          </div>
        </div>
        <Story p={p} />
        <Card title={`What they own (${p.owns.length})`} class="owns" testid="owns">
          <div class="grid">
            {p.owns.map((o) => {
              const d = itemDef(o.def);
              return (
                <span key={o.id} class="it" title={`${d?.name ?? o.def}, ${itemColorName(o.color)}`} style={{ borderBottomColor: d && tierInfo(d.tier).color }}>
                  <Art def={o.def} color={o.color} color2={o.color2} blemish={o.blemish} seed={o.seed} />
                  <small>{d?.name ?? o.def}</small>
                </span>
              );
            })}
          </div>
          {!p.owns.length && <p class="none">No items yet.</p>}
        </Card>
        <div class="col">
          <Card title="Ranks">
            <div class="ranks">
              {p.ranks.map((r) => (
                <span key={r.mode}>
                  <RankEmblem id={r.emblem} />
                  <b>{r.name}</b>
                  <small>{r.mode}</small>
                </span>
              ))}
            </div>
          </Card>
          <Card title="Recent matches">
            {p.matches.map((m) => (
              <div key={m.id} class="grow">
                <b class={m.won === null ? "" : m.won ? "up" : "down"}>{m.won === null ? "Draw" : m.won ? "Won" : "Lost"}</b>
                <span>{m.what}</span>
                <small>{dayOf(m.at)}</small>
              </div>
            ))}
            {!p.matches.length && <p class="none">No matches yet.</p>}
          </Card>
          <Card title="Purchases">
            {p.purchases.map((b) => (
              <div key={b.id} class="grow">
                <span>{b.what}</span>
                <b>{b.price}</b>
                <small>{dayOf(b.at)}</small>
              </div>
            ))}
            {!p.purchases.length && <p class="none">Nothing bought yet.</p>}
          </Card>
        </div>
      </main>
    </>
  );
}
