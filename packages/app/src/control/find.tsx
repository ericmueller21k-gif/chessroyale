import { useState } from "preact/hooks";
import type { ControlPlayerRow, ControlSearch, ControlThing, ControlThings } from "@chessroyale/core";
import { Icon, Pawn } from "./parts.tsx";
import { useGet } from "./server.ts";
import { ThingArt } from "./thing-art.tsx";

/** How long typing rests before it's searched. */
export const TYPING_MS = 180;

export function SearchBox({ value, onInput, placeholder, label = placeholder, onEnter }: { value: string; onInput(v: string): void; placeholder: string; label?: string; onEnter?(): void }) {
  return (
    <div class="find">
      <Icon is="find" />
      <input
        type="text"
        value={value}
        placeholder={placeholder}
        aria-label={label}
        autocomplete="off"
        autocapitalize="off"
        spellcheck={false}
        enterkeyhint="search"
        onInput={(e) => onInput(e.currentTarget.value)}
        onKeyDown={(e) => e.key === "Enter" && onEnter?.()}
      />
      <button type="button" class="clear" aria-label="Clear" disabled={!value} onClick={() => onInput("")}>
        <Icon is="x" size={18} />
      </button>
    </div>
  );
}

/**
 * Finds a player (by name, or a whole email) or, with `thingHref`, something to give too. What it finds lies over the page under the box, so nothing
 * moves as he types.
 */
export function Find({ playerHref, thingHref, placeholder }: { playerHref(p: ControlPlayerRow): string; thingHref?(f: ControlThing): string; placeholder: string }) {
  const [text, setText] = useState("");
  const q = text.trim();
  const ask = encodeURIComponent(q);
  const who = useGet<ControlSearch>(q ? `/api/control/players?q=${ask}` : null, TYPING_MS);
  const what = useGet<ControlThings>(q && thingHref ? `/api/control/things?q=${ask}` : null, TYPING_MS);
  const players = who.data?.players.slice(0, 5) ?? [];
  const things = what.data?.things.slice(0, 6) ?? [];
  const answered = who.fresh && (!thingHref || what.fresh);
  return (
    <div class="finder">
      <SearchBox value={text} onInput={setText} placeholder={placeholder} />
      {q && (
        <div class="found" role="listbox" aria-label="Found" onClick={(e) => (e.target as Element).closest("a") && setText("")}>
          {players.map((p) => (
            <a key={p.id} href={playerHref(p)} role="option">
              <span class="pic">
                <Pawn look={p.look} />
              </span>
              <b>{p.name}</b>
              <small>Level {p.level}</small>
            </a>
          ))}
          {things.map((f) => (
            <a key={f.kind + f.id} href={thingHref!(f)} role="option">
              <span class="pic">
                <ThingArt f={f} />
              </span>
              <b>{f.name}</b>
              <small>Give it</small>
            </a>
          ))}
          {!players.length && !things.length && <p>{who.error ?? what.error ?? (answered ? "Nothing found." : "Searching…")}</p>}
        </div>
      )}
    </div>
  );
}
