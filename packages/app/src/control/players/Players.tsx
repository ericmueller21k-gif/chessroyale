import { useState } from "preact/hooks";
import type { ControlSearch } from "@chessroyale/core";
import { SearchBox, TYPING_MS } from "../find.tsx";
import { Card, Icon, Pawn, Top } from "../parts.tsx";
import { pathOf, playerAt } from "../routes.ts";
import { useGet } from "../server.ts";
import type { PageProps } from "../pages.tsx";

/** Finding a player. With nothing typed, who was here last. What's typed stays in the address, so Back from a player finds it again. */
export function Players({ route }: PageProps) {
  const [text, setText] = useState(route.page === "players" ? route.find : "");
  const { data, error } = useGet<ControlSearch>(`/api/control/players?q=${encodeURIComponent(text.trim())}`, TYPING_MS);
  const type = (v: string) => {
    setText(v);
    history.replaceState(null, "", pathOf({ page: "players", find: v.trim() }));
  };
  return (
    <>
      <Top page="players" title="Players" />
      <main class="narrow">
        <SearchBox value={text} onInput={type} placeholder="A name, or a whole email" />
        <Card title={text.trim() ? "Found" : "Here lately"} testid="players">
          {data?.players.map((p) => (
            <a key={p.id} class="row" href={playerAt(p.id)}>
              <span class="pic">
                <Pawn look={p.look} />
              </span>
              <span class="tx">
                <b>{p.name}</b>
                <small>
                  Level {p.level}
                  {p.standing !== "open" && `, ${p.standing}`}
                </small>
              </span>
              <Icon is="go" size={18} />
            </a>
          ))}
          {!data?.players.length && <p class="none">{error ?? (data ? "Nobody found. Check the spelling, or try their email." : "Loading…")}</p>}
        </Card>
      </main>
    </>
  );
}
