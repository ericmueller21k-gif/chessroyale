import { useState } from "preact/hooks";
import { itemDef, tierInfo, type ControlAct, type ControlPlayer, type ControlTaken } from "@chessroyale/core";
import { Confirm } from "../confirm.tsx";
import { Giving } from "../give/Give.tsx";
import type { PageProps } from "../pages.tsx";
import { Art, Card, Top, Waiting } from "../parts.tsx";
import { pathOf, playerAt, type Route } from "../routes.ts";
import { usePlayer } from "../server.ts";
import { ThingArt } from "../thing-art.tsx";

type TakeRoute = Extract<Route, { page: "take" }>;
/** One thing they have that can be taken: a copy, a champion, or some of an amount (`max`). */
interface Theirs {
  pick: string;
  name: string;
  about: string;
  art: preact.JSX.Element;
  edge?: string;
  max?: number;
  thing(n: number): ControlTaken;
}

export function theirs(p: ControlPlayer): Theirs[] {
  return [
    // (Coins they bought are only taken on the payments page.)
    ...(p.coins.earned > 0 ? [{ pick: "coins.coins", name: "Coins", about: `${p.coins.earned.toLocaleString("en-US")} earned`, art: <ThingArt f={{ kind: "coins", id: "coins" }} />, max: p.coins.earned, thing: (n: number): ControlTaken => ({ kind: "coins", n }) }] : []),
    ...p.holds.map((h): Theirs => {
      const t = h.thing;
      const id = "id" in t ? t.id : "keys";
      return { pick: `${t.kind}.${id}`, name: h.name, about: `They have ${h.n.toLocaleString("en-US")}`, art: <ThingArt f={{ kind: t.kind, id }} />, max: h.n, thing: (n) => ({ ...t, n }) };
    }),
    ...p.copies.map((c): Theirs => {
      const d = itemDef(c.def);
      const art = <Art def={c.def} color={c.color} color2={c.color2} blemish={c.blemish} seed={c.seed} />;
      return { pick: `item.${c.id}`, name: c.name, about: `From ${c.from}${c.worn ? ", on now" : ""}`, art, edge: d && tierInfo(d.tier).color, thing: () => ({ kind: "item", id: c.id }) };
    }),
    ...p.champions.map((c): Theirs => ({ pick: `champion.${c.id}.${c.chroma}`, name: c.name, about: "Champion", art: <ThingArt f={{ kind: "champion", id: c.id }} color={c.chroma} />, thing: () => ({ kind: "champion", id: c.id, chroma: c.chroma }) })),
  ];
}

/** Taking something back: what they have, then how many, then what would happen. Its steps and places are Give's. */
export function Take({ route }: PageProps) {
  const r = route as TakeRoute;
  const { data, error, again } = usePlayer(r.to);
  const p = data?.player.id === r.to ? data : null;
  const [amount, setAmount] = useState<{ pick: string; n: number } | null>(null);
  const list = p ? theirs(p) : [];
  const t = list.find((x) => x.pick === r.pick);
  const n = t?.max === undefined ? 1 : amount?.pick === r.pick ? amount!.n : Math.min(1, t.max);
  const act: ControlAct | null = t && n >= 1 ? { do: "take", thing: t.thing(n) } : null;
  return (
    <>
      <Top page="take" title="Take" up={r.pick ? pathOf({ ...r, pick: null }) : playerAt(r.to)} />
      <main class="give take" data-step={r.pick ? 3 : 1}>
        <Giving name={p?.player.name} look={p?.player.look} words="Taking from" />
        <div class="col look">
          {!p && <Waiting error={error} again={again} />}
          <div class="res" data-testid="theirs">
            {list.map((x) => (
              <a key={x.pick} class={`it lg${x.pick === r.pick ? " on" : ""}`} href={pathOf({ ...r, pick: x.pick })} style={x.edge ? { borderBottomColor: x.edge } : undefined}>
                {x.art}
                <b>{x.name}</b>
                <small>{x.about}</small>
              </a>
            ))}
          </div>
          {p && !list.length && <p class="none">They have nothing that can be taken here.</p>}
        </div>
        <div class="col last">
          <Card class="amount">
            <div class="picked">
              <span class="tile0">{t?.art}</span>
              <h3>
                {t?.name ?? "Nothing picked"}
                <small>{t?.about ?? "Pick something from the list."}</small>
              </h3>
            </div>
            <h4>
              <label for="n">How many</label>
            </h4>
            <input
              id="n"
              class="field"
              type="text"
              inputMode="numeric"
              autocomplete="off"
              disabled={t?.max === undefined}
              value={n ? String(n) : ""}
              onInput={(e) => {
                const typed = Math.min(t!.max!, Number(e.currentTarget.value.replace(/\D/g, "")));
                e.currentTarget.value = typed ? String(typed) : "";
                setAmount({ pick: r.pick!, n: typed });
              }}
            />
          </Card>
          <Card>
            <Confirm to={p?.player ?? null} act={act} button={t ? `Take ${t.max === undefined ? `the ${t.name}` : `${n.toLocaleString("en-US")} × ${t.name}`}` : "Take it"} missing="Pick something to take first." />
          </Card>
        </div>
      </main>
    </>
  );
}
