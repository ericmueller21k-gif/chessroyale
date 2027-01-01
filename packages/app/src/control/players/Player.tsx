import { itemDef, tierInfo, type ControlPlayer, type ControlStory, type RankView } from "@chessroyale/core";
import { Coin } from "../../components/Coin.tsx";
import { KeyArt, WinterCrateArt } from "../../components/Items.tsx";
import { RankEmblem } from "../../components/RankEmblem.tsx";
import type { PageProps } from "../pages.tsx";
import { Art, Card, Icon, More, Pawn, RowButton, Say, Top, Waiting, Who, dayIn, dayOf, noOf, timeOf } from "../parts.tsx";
import { giveAt, pathOf } from "../routes.ts";
import { playerPath, usePages, usePlayer } from "../server.ts";
import { ThingArt } from "../thing-art.tsx";

const num = (n: number) => n.toLocaleString("en-US");
const money = (cents: number) => `$${(cents / 100).toFixed(2)}`;
const rankWords = (r: RankView) => (r.placement ? `Placement ${r.placement.played}/${r.placement.of}` : `${r.tier}${r.division ? ` ${r.division}` : ""}`);
const STANDING = { open: "Good standing", closed: "Account closed", banned: "Banned" } as const;

function Story({ id }: { id: string }) {
  const story = usePages(`${playerPath(id)}/story`, (p: ControlStory) => p.rows);
  return (
    <Card title="What changed on the account" class="story" testid="story">
      {story.first.data?.still.map((s) => (
        <p key={s} class="still">
          <Icon is="check" size={16} />
          {s}
        </p>
      ))}
      {story.rows.map((r, i) => {
        const day = dayOf(r.at);
        const no = noOf(r.button);
        return (
          <div key={r.id} class="srow">
            <span class="when">
              <b>{i > 0 && dayOf(story.rows[i - 1]!.at) === day ? "" : day}</b>
              <small>{timeOf(r.at)}</small>
            </span>
            <p>
              {r.by && (
                <>
                  <Who by={r.by} />:{" "}
                </>
              )}
              <Say says={r.says} />
              {r.why && <small>Why: {r.why}</small>}
              {no && <small>{no}</small>}
            </p>
            <RowButton b={r.button} player={id} />
          </div>
        );
      })}
      {!story.rows.length && <p class="none">{story.first.error ?? (story.first.data ? "Nothing has changed yet." : "Loading…")}</p>}
      <More {...story} end="That's all of it" />
    </Card>
  );
}

const count = (p: ControlPlayer, kind: "crate" | "keys") => p.holds.reduce((n, h) => n + (h.thing.kind === kind ? h.n : 0), 0);

/** A link to a page about them, greyed when there's none. */
const To = ({ href, children }: { href: string | null; children: string }) =>
  href ? (
    <a class="btn" href={href}>
      {children}
    </a>
  ) : (
    <button type="button" class="btn" disabled>
      {children}
    </button>
  );

export function Player({ route }: PageProps) {
  const id = route.page === "player" ? route.id : null;
  const { data, error, again } = usePlayer(id);
  const p = data?.player.id === id ? data : null;
  const up = pathOf({ page: "players", find: "" });
  if (!p || !id)
    return (
      <>
        <Top page="player" title="Player" up={up} />
        <main>
          <Waiting error={error} again={again} />
        </main>
      </>
    );
  const { player } = p;
  const others = [
    ...p.holds.flatMap((h) => (h.thing.kind === "tokens" ? [{ pick: `tokens.${h.thing.id}`, name: `${num(h.n)} ${h.name}`, art: <ThingArt f={h.thing} /> }] : [])),
    ...p.champions.map((c) => ({ pick: `champion.${c.id}.${c.chroma}`, name: c.name, art: <ThingArt f={{ kind: "champion", id: c.id }} color={c.chroma} /> })),
  ];
  const [crates, keys] = [count(p, "crate"), count(p, "keys")];
  return (
    <>
      <Top page="player" title="Player" up={up} />
      <main class="player">
        <div class="col">
          <Card class="who">
            <span class="figure">
              <Pawn look={player.look} ride />
            </span>
            <div>
              <h1>{player.name}</h1>
              <span class={`pill ${player.standing === "open" ? "ok" : "bad"}`}>
                {player.standing === "open" && <Icon is="check" size={13} />}
                {STANDING[player.standing]}
              </span>
              <p>
                Level {player.level}, joined {dayIn(player.joinedAt)}
                <br />
                Last here {dayIn(p.lastSeen)}
                <br />
                {player.email ?? "No email"}
              </p>
            </div>
            <div class="nums">
              <span>
                <Coin size={26} />
                <b data-testid="coins">{num(p.coins.all)}</b>
                <small>coins, {num(p.coins.bought)} bought</small>
              </span>
              <span>
                <i>
                  <WinterCrateArt />
                </i>
                <b>{num(crates)}</b>
                <small>{crates === 1 ? "crate" : "crates"}</small>
              </span>
              <span>
                <i>
                  <KeyArt />
                </i>
                <b>{num(keys)}</b>
                <small>{keys === 1 ? "key" : "keys"}</small>
              </span>
            </div>
            {p.wrong.map((w) => (
              <p key={w} class="wrong">
                {w}
              </p>
            ))}
          </Card>
          <div class="acts">
            <a class="btn main" href={giveAt({ to: id })}>
              Give something
            </a>
            <a class="btn" href={pathOf({ page: "take", to: id, pick: null })}>
              Take something
            </a>
            <To href={p.links.case}>Fair play case</To>
            <To href={p.links.payments}>Payments</To>
          </div>
        </div>
        <Story key={id} id={id} />
        <Card title={`What they own (${num(p.copies.length + others.length + p.shop.length)})`} class="owns" testid="owns">
          <div class="grid">
            {p.copies.map((o) => {
              const d = itemDef(o.def);
              return (
                <a key={o.id} class="it" title={`${o.words}, from ${o.from}`} href={pathOf({ page: "take", to: id, pick: `item.${o.id}` })} style={{ borderBottomColor: d && tierInfo(d.tier).color }}>
                  <Art def={o.def} color={o.color} color2={o.color2} blemish={o.blemish} seed={o.seed} />
                  <small>{d?.name ?? o.name}</small>
                </a>
              );
            })}
            {others.map((o) => (
              <a key={o.pick} class="it" title={o.name} href={pathOf({ page: "take", to: id, pick: o.pick })}>
                {o.art}
                <small>{o.name}</small>
              </a>
            ))}
            {p.shop.map((o) => (
              <span key={o.id} class="it" title={o.name}>
                <ThingArt f={o} />
                <small>{o.name}</small>
              </span>
            ))}
          </div>
          {!p.copies.length && !others.length && !p.shop.length && <p class="none">No items yet.</p>}
        </Card>
        <div class="col">
          <Card title="Ranks">
            <div class="ranks">
              {p.ranks.map((r) => (
                <span key={r.mode}>
                  <RankEmblem rank={r.rank} />
                  <b>{rankWords(r.rank)}</b>
                  <small>{r.mode}</small>
                </span>
              ))}
            </div>
            {!p.ranks.length && <p class="none">No ranked games yet.</p>}
          </Card>
          <Card title="Recent matches">
            {p.matches.map((m) => (
              <div key={`${m.at}${m.mode}`} class="grow">
                <span>{m.says}</span>
                <small>
                  {m.mode}, {dayIn(m.at)}
                </small>
              </div>
            ))}
            {!p.matches.length && <p class="none">No matches yet.</p>}
          </Card>
          <Card title="Purchases">
            {p.purchases?.map((b) => (
              <div key={b.order} class="grow">
                <span>{num(b.coins)} coins</span>
                <b>{money(b.cents)}</b>
                <small>
                  {b.status}
                  {b.at !== null && `, ${dayIn(b.at)}`}
                </small>
              </div>
            ))}
            {!p.purchases?.length && <p class="none">Nothing bought yet.</p>}
          </Card>
        </div>
      </main>
    </>
  );
}
