import type { ComponentChildren } from "preact";
import { useEffect, useMemo, useState } from "preact/hooks";
import { BOSS_ROSTER, EXCLUSIVE_COLORS, ITEM_COLORS, SMILEY_EXPRESSIONS, bossOfRide, itemColor, itemDef, smileyExpression, tierInfo, SLOT_NAMES, type ControlAct, type ControlPlayerRow, type ControlThing, type ControlThings, type ItemLook } from "@chessroyale/core";
import { Confirm } from "../confirm.tsx";
import { Find, SearchBox, TYPING_MS } from "../find.tsx";
import type { PageProps } from "../pages.tsx";
import { Card, Icon, Pawn, Top } from "../parts.tsx";
import { KINDS, giveAt, pathOf, playerAt, type Route } from "../routes.ts";
import { useGet, usePlayer } from "../server.ts";
import { ThingArt, pickOf } from "../thing-art.tsx";

type GiveRoute = Extract<Route, { page: "give" }>;
/** How many results show before "Show more". */
const PAGE = 30;

const swatch = (id: string, hex: string) => {
  const c = itemColor(id);
  const stops = c.id === id ? (c.stops ?? (c.hex2 ? [c.hex, c.hex2] : null)) : null;
  return stops ? `linear-gradient(135deg, ${stops.join(", ")})` : hex;
};

/** Who it's for, or the box that finds them: the same place and size. */
function To({ r, player }: { r: GiveRoute; player: ControlPlayerRow | null }) {
  if (!r.to) return <Find placeholder="Who is it for?" playerHref={(p) => giveAt({ ...r, to: p.id })} />;
  return <Giving name={player?.name} look={player?.look} href={giveAt({ ...r, to: null, sure: false })} />;
}
export const Giving = ({ name, look, href, words = "Giving to" }: { name?: string; look?: ItemLook; href?: string; words?: string }) => (
  <div class="to">
    <span class="pic">
      <Pawn look={look} />
    </span>
    <span>
      <small>{words}</small>
      <b>{name ?? "Loading…"}</b>
    </span>
    {href && (
      <a class="btn sm" href={href}>
        Change
      </a>
    )}
  </div>
);

// ---- Finding it ----

interface Filters {
  slot: string;
  color: string;
  tier: string;
  crate: string;
  boss: string;
}
const NO_FILTERS: Filters = { slot: "", color: "", tier: "", crate: "", boss: "" };
const passes = (f: ControlThing, x: Filters) => {
  const def = itemDef(f.id);
  return (
    (!x.slot || def?.slot === x.slot) &&
    (!x.color || !!f.colors?.some((c) => c.id === x.color)) &&
    (!x.tier || def?.tier === x.tier) &&
    (!x.crate || !!f.crates?.includes(x.crate)) &&
    (!x.boss || bossOfRide(f.id) === x.boss)
  );
};
const uniq = <T,>(list: readonly T[]) => [...new Set(list)];

/** One filter: the phone's own list of choices, as a chip. */
const Chip = ({ name, value, options, disabled, set }: { name: string; value: string; options: readonly (readonly [string, string])[]; disabled: boolean; set(v: string): void }) => (
  <label class={`chip${value ? " on" : ""}${disabled ? " off" : ""}`}>
    <span>{options.find(([id]) => id === value)?.[1] ?? name}</span>
    <Icon is="down" size={14} />
    <select aria-label={name} value={value} disabled={disabled} onChange={(e) => set(e.currentTarget.value)}>
      <option value="">{`Any ${name.toLowerCase()}`}</option>
      {options.map(([id, n]) => (
        <option key={id} value={id}>
          {n}
        </option>
      ))}
    </select>
  </label>
);

function Look({ r, all, error }: { r: GiveRoute; all: ControlThing[] | null; error: string | null }) {
  const [text, setText] = useState("");
  const [filters, setFilters] = useState(NO_FILTERS);
  const [shown, setShown] = useState(PAGE);
  const q = text.trim();
  const found = useGet<ControlThings>(q ? `/api/control/things?kind=${r.kind}&q=${encodeURIComponent(q)}` : null, TYPING_MS);
  const items = r.kind === "items";
  const list = ((q ? found.data?.things : all) ?? []).filter((f) => !items || passes(f, filters));
  useEffect(() => setShown(PAGE), [q, filters, r.kind]);
  const choices = useMemo(() => {
    const have = items ? (all ?? []) : [];
    const defs = have.map((f) => itemDef(f.id)!).filter(Boolean);
    const bosses = new Set(have.map((f) => bossOfRide(f.id)));
    return {
      slot: uniq(defs.map((d) => d.slot)).map((s) => [s, SLOT_NAMES[s]] as const),
      color: [...ITEM_COLORS, ...EXCLUSIVE_COLORS].map((c) => [c.id, c.name] as const),
      tier: uniq(defs.map((d) => d.tier)).map((t) => [t, tierInfo(t).name] as const),
      crate: uniq(have.flatMap((f) => f.crates ?? [])).map((c) => [c, c] as const),
      boss: BOSS_ROSTER.filter((b) => bosses.has(b.id)).map((b) => [b.id, b.name] as const),
    };
  }, [all, items]);
  const chip = (name: string, k: keyof Filters) => <Chip name={name} value={items ? filters[k] : ""} options={choices[k]} disabled={!items} set={(v) => setFilters({ ...filters, [k]: v })} />;
  return (
    <div class="col look">
      <div class="seg" data-testid="kinds">
        {KINDS.map((k) => (
          <a key={k.id} class={k.id === r.kind ? "on" : ""} aria-current={k.id === r.kind ? "true" : undefined} href={giveAt({ to: r.to, kind: k.id, pick: k.id === "coins" ? "coins.coins" : null })}>
            {k.name}
          </a>
        ))}
      </div>
      <SearchBox value={text} onInput={setText} placeholder="Santa hat, red board, bear unicycle" label="Find something to give" />
      <div class="chips">
        {chip("Kind", "slot")}
        {chip("Color", "color")}
        {chip("Rarity", "tier")}
        {chip("Crate", "crate")}
        {chip("Boss", "boss")}
      </div>
      <div class="res" data-testid="results">
        {list.slice(0, shown).map((f) => {
          const p = pickOf(f);
          const tier = f.kind === "item" ? tierInfo(itemDef(f.id)!.tier) : null;
          return (
            <a key={p.pick} class={`it lg${r.pick === p.pick ? " on" : ""}`} href={giveAt({ to: r.to, ...p })} style={tier ? { borderBottomColor: tier.color } : undefined}>
              <ThingArt f={f} color={(items && filters.color) || undefined} />
              <b>{f.name}</b>
              <small>
                {tier && <i class="dot" style={{ background: tier.color }} />}
                {tier?.name ?? f.about}
              </small>
            </a>
          );
        })}
      </div>
      {!list.length && <p class="none">{found.error ?? error ?? ((q ? found.fresh : all) ? "Nothing like that. Try fewer words or filters." : "Loading…")}</p>}
      <button type="button" class="btn" disabled={list.length <= shown} onClick={() => setShown(shown + PAGE)}>
        {list.length > shown ? `Show more (${list.length - shown})` : "That's all of them"}
      </button>
    </div>
  );
}

// ---- Setting it up ----

/** What's set for the thing picked. */
interface Setup {
  color?: string;
  color2?: string;
  purity: number;
  face?: string;
  n: number;
  free: boolean;
}
const setupFor = (f: ControlThing): Setup => ({ color: f.color ?? f.colors?.[0]?.id, color2: f.colors2?.[0]?.id, purity: 100, face: f.faces?.[0]?.id, n: f.kind === "coins" ? 100 : 1, free: false });

export function actOf(f: ControlThing, s: Setup): ControlAct | null {
  const free = s.free && !f.neverTrades ? { tradeable: true as const } : {};
  if (f.kind === "item")
    return { do: "give", thing: { kind: "item", id: f.id, ...(f.colors ? { color: s.color } : {}), ...(f.colors2 ? { color2: s.color2 } : {}), purity: s.purity, ...(f.faces ? { face: s.face } : {}) }, ...free };
  if (f.kind === "champion") return { do: "give", thing: { kind: "champion", id: f.id, chroma: s.color! } };
  if (f.kind === "board" || f.kind === "king" || f.kind === "chat") return { do: "give", thing: { kind: "shop", id: f.id } };
  if (!Number.isInteger(s.n) || s.n < 1) return null;
  if (f.kind === "coins" || f.kind === "keys") return { do: "give", thing: { kind: f.kind, n: s.n } };
  return { do: "give", thing: { kind: f.kind, id: f.id, n: s.n }, ...(f.kind === "crate" ? free : {}) };
}

const Swatches = ({ name, colors, on, pick, disabled = false }: { name: string; colors: readonly { id: string; name: string; hex: string }[]; on?: string; pick(id: string): void; disabled?: boolean }) => (
  <div class="sw" role="radiogroup" aria-label={name}>
    {colors.map((c) => (
      <button key={c.id} type="button" role="radio" aria-checked={on === c.id} aria-label={c.name} title={c.name} class={on === c.id ? "on" : ""} disabled={disabled} style={{ background: swatch(c.id, c.hex) }} onClick={() => pick(c.id)} />
    ))}
  </div>
);

const SPECIAL = new Set(EXCLUSIVE_COLORS.map((c) => c.id));
/** How many at once, by kind: the buttons under the box. */
const AMOUNTS: Partial<Record<ControlThing["kind"], readonly number[]>> = { coins: [100, 500, 1000, 2500], keys: [1, 3, 5, 10], crate: [1, 3, 5, 10], tokens: [1, 5, 10, 25] };

/** A seed that shows this expression, for the picture only (the server rolls the real one). */
const faceSeed = (def: string, face?: string) => {
  if (!face) return undefined;
  for (let seed = 1; seed < 5000; seed++) if (smileyExpression({ def, seed })?.id === face) return seed;
  return undefined;
};

function SetUp({ f, s, set, player }: { f: ControlThing; s: Setup; set(s: Setup): void; player: ControlPlayerRow | null }) {
  const def = f.kind === "item" ? itemDef(f.id) : undefined;
  const seed = useMemo(() => faceSeed(f.id, s.face), [f.id, s.face]);
  const nameOf = (id?: string) => [...(f.colors ?? []), ...(f.colors2 ?? [])].find((c) => c.id === id)?.name;
  const worn: ItemLook | null = def && def.slot !== "board" ? { ...player?.look, [def.slot]: { def: f.id, color: s.color ?? "red", color2: s.color2, blemish: 100 - s.purity, seed: seed ?? 5 } } : null;
  const tier = def && tierInfo(def.tier);
  const usual = f.colors?.filter((c) => !SPECIAL.has(c.id)) ?? [];
  const amounts = AMOUNTS[f.kind];
  const edge = tier && { borderBottomColor: tier.color };
  return (
    <>
      <div class={`prev${worn ? "" : " one"}`}>
        <span class="tile0" style={edge}>
          <ThingArt f={f} color={s.color} color2={s.color2} purity={s.purity} seed={seed} />
        </span>
        {worn && (
          <span class="tile0">
            <Pawn look={worn} ride={def!.slot === "ride"} />
          </span>
        )}
      </div>
      <h3>
        {f.name}
        <small>
          {tier && <i class="dot" style={{ background: tier.color }} />}
          {[f.about, ...(f.crates ?? [])].join(", ")}
        </small>
      </h3>
      {usual.length > 0 && (
        <>
          <h4>
            Color <b>{nameOf(s.color)}</b>
          </h4>
          <Swatches name="Color" colors={usual} on={s.color} pick={(color) => set({ ...s, color })} />
        </>
      )}
      {f.colors2 && (
        <>
          <h4>
            Second color <b>{nameOf(s.color2)}</b>
          </h4>
          <Swatches name="Second color" colors={f.colors2} on={s.color2} pick={(color2) => set({ ...s, color2 })} />
        </>
      )}
      {def && (
        <>
          <h4>
            Special colors <small>only on a boss's own ride</small>
          </h4>
          <Swatches name="Special colors" colors={EXCLUSIVE_COLORS} on={s.color} disabled={!f.colors?.some((c) => SPECIAL.has(c.id))} pick={(color) => set({ ...s, color })} />
          <h4>
            <label for="purity">Purity</label> <b>{s.purity}%</b>
          </h4>
          <input id="purity" class="slide" type="range" min="0" max="100" step="1" value={s.purity} onInput={(e) => set({ ...s, purity: Number(e.currentTarget.value) })} />
        </>
      )}
      {f.faces && (
        <>
          <h4>
            <label for="face">Expression</label>
          </h4>
          <select id="face" class="field" value={s.face} onChange={(e) => set({ ...s, face: e.currentTarget.value })}>
            {(f.faces ?? SMILEY_EXPRESSIONS).map((x) => (
              <option key={x.id} value={x.id}>
                {x.name}
              </option>
            ))}
          </select>
        </>
      )}
      {amounts && (
        <>
          <h4>
            <label for="n">How many</label>
          </h4>
          <input
            id="n"
            class="field"
            type="text"
            inputMode="numeric"
            autocomplete="off"
            value={s.n ? String(s.n) : ""}
            onInput={(e) => {
              const n = Number(e.currentTarget.value.replace(/\D/g, "").slice(0, 6));
              e.currentTarget.value = n ? String(n) : "";
              set({ ...s, n });
            }}
          />
          <div class="amounts">
            {amounts.map((n) => (
              <button key={n} type="button" class={`btn sm${s.n === n ? " gold" : ""}`} onClick={() => set({ ...s, n })}>
                {n.toLocaleString("en-US")}
              </button>
            ))}
          </div>
        </>
      )}
      {(def || f.kind === "crate") && (
        <label class={`opt${f.neverTrades ? " off" : ""}`}>
          <input type="checkbox" checked={s.free && !f.neverTrades} disabled={f.neverTrades} onChange={(e) => set({ ...s, free: e.currentTarget.checked })} />
          <span>
            <b>Can be traded</b>
            <small>{f.neverTrades ? "This one never trades." : s.free ? "On: they can trade it away." : "Off: it stays on this account."}</small>
          </span>
        </label>
      )}
    </>
  );
}

// ---- The page ----

/**
 * Giving something. On a phone it's three steps, each its own address, so Back goes one step back: find it, set it up, say yes. Wider, the
 * three are beside each other, greyed until they apply.
 */
export function Give({ route }: PageProps) {
  const r = route as GiveRoute;
  const { data: theirs } = usePlayer(r.to);
  const { data, error } = useGet<ControlThings>(`/api/control/things?kind=${r.kind}&q=`);
  const all = data?.things ?? null;
  const picked = all?.find((f) => `${f.kind}.${f.id}` === r.pick) ?? null;
  const [setup, setSetup] = useState<{ pick: string; s: Setup } | null>(null);
  const s = picked && (setup?.pick === r.pick ? setup!.s : setupFor(picked));
  const act = picked && s && actOf(picked, s);
  const who = r.to && theirs?.player.id === r.to ? theirs.player : null;
  const step = !r.pick ? 1 : r.sure ? 3 : 2;
  const up = step === 3 ? giveAt({ ...r, sure: false }) : step === 2 ? giveAt({ ...r, pick: null }) : r.to ? playerAt(r.to) : pathOf({ page: "home" });
  const n = s?.n.toLocaleString("en-US");
  const button = !picked ? "Give it" : picked.kind === "coins" ? `Give ${n} ${s!.n === 1 ? "coin" : "coins"}` : picked.kind === "keys" ? `Give ${n} crate ${s!.n === 1 ? "key" : "keys"}` : AMOUNTS[picked.kind] && s!.n !== 1 ? `Give ${n} × ${picked.name}` : `Give the ${picked.name}`;
  const Empty = ({ children }: { children: ComponentChildren }) => <p class="none">{children}</p>;
  return (
    <>
      <Top page="give" title="Give" up={up} />
      <main class="give" data-step={step}>
        <To r={r} player={who} />
        <Look r={r} all={all} error={error} />
        <Card class="setup" testid="setup">
          {picked && s ? <SetUp key={r.pick} f={picked} s={s} player={who} set={(next) => setSetup({ pick: r.pick!, s: next })} /> : <Empty>{r.pick && !all ? "Loading…" : "Pick something from the list to set it up here."}</Empty>}
        </Card>
        <a class={`btn main xl next${who && act ? "" : " off"}`} aria-disabled={!(who && act)} href={who && act ? giveAt({ ...r, sure: true }) : undefined}>
          {r.to ? "Next" : "Pick who it's for first"}
        </a>
        <div class="col last">
          <Card class="sum">
            {picked && s && (
              <>
                <span class="tile0">
                  <ThingArt f={picked} color={s.color} color2={s.color2} purity={s.purity} seed={faceSeed(picked.id, s.face)} />
                </span>
                <h3>{picked.name}</h3>
              </>
            )}
          </Card>
          <Card>
            <Confirm to={who} act={act} button={button} missing={!r.to ? "Pick who it's for first." : "Pick something to give first."} />
          </Card>
        </div>
      </main>
    </>
  );
}
