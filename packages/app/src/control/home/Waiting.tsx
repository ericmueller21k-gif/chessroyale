import { useState } from "preact/hooks";
import type { ControlWaitingList } from "@chessroyale/core";
import { Sure } from "../confirm.tsx";
import { Giving } from "../give/Give.tsx";
import type { PageProps } from "../pages.tsx";
import { Card, Top, Waiting as Loading, sinceOf } from "../parts.tsx";
import { ROOT } from "../routes.ts";
import { sayYes, useGet, usePlayer, wordsOf, send } from "../server.ts";

/** Something Claude prepared for a player: what a yes would do now, Claude's reason, and yes or no. */
export function Prepared({ route }: PageProps) {
  const id = route.page === "waiting" ? route.id : "";
  const { data, error, again } = useGet<ControlWaitingList>("/api/control/waiting");
  // (Kept once it's answered: it's off the list by then.)
  const [kept, keep] = useState<ControlWaitingList["waiting"][number] | null>(null);
  const [no, setNo] = useState<"idle" | "busy" | "said" | string>("idle");
  const [yes, setYes] = useState(false);
  const w = data?.waiting.find((x) => x.id === id) ?? (kept?.id === id ? kept : undefined);
  const { data: theirs } = usePlayer(w?.player.id ?? null);
  const seen = w && !("no" in w.preview) ? w.preview : null;
  const sayNo = async () => {
    keep(w!);
    setNo("busy");
    try {
      await send("/api/control/waiting/no", { id });
      setNo("said");
    } catch (e) {
      setNo(wordsOf(e));
    }
  };
  return (
    <>
      <Top page="waiting" title="Claude prepared this" />
      <main class="narrow">
        {!w ? (
          <Loading error={error ?? (data ? "This was answered already." : null)} again={again} />
        ) : (
          <>
            <Giving name={w.player.name} look={theirs?.player.look} words={`Waiting ${sinceOf(w.at)} for your OK`} />
            <Card>
              <Sure
                to={w.player}
                seen={seen}
                problem={"no" in w.preview ? w.preview.no : ""}
                can={no !== "said" && no !== "busy"}
                button="Yes, do it"
                send={async (over) => {
                  keep(w);
                  const out = await sayYes("/api/control/waiting/yes", { id, look: seen!.look, ...(over ? { over } : {}) });
                  if (out.ok) setYes(true);
                  return out;
                }}
                failed={again}
                gift
              >
                {() => (
                  <>
                    <h4>Claude's reason</h4>
                    <p>{w.why}</p>
                  </>
                )}
              </Sure>
              <button type="button" class="btn xl" disabled={yes || no === "busy" || no === "said"} onClick={sayNo}>
                {no === "said" ? "You said no. Nothing was changed." : "No, don't do it"}
              </button>
              <p class="said" role="status">
                {["idle", "busy", "said"].includes(no) ? "" : no}
              </p>
              <a class="btn xl" href={ROOT}>
                Home
              </a>
            </Card>
          </>
        )}
      </main>
    </>
  );
}
