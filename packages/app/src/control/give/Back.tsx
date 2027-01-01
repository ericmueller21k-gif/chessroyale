import { Confirm } from "../confirm.tsx";
import type { PageProps } from "../pages.tsx";
import { Card, Top } from "../parts.tsx";
import { playerAt } from "../routes.ts";
import { usePlayer } from "../server.ts";
import type { PlayerAnswer } from "../shapes.ts";
import { Giving } from "./Give.tsx";

/** Undoing an act of the log, or putting back something a player lost: only what would happen, why, and yes. */
export function Back({ route: r }: PageProps) {
  const there = r.page === "undo" || r.page === "back" ? r : null;
  const { data: player } = usePlayer<PlayerAnswer>(there?.to ?? null);
  if (!there) return null;
  const undo = there.page === "undo";
  return (
    <>
      <Top page={there.page} title={undo ? "Undo" : "Put back"} up={playerAt(there.to)} />
      <main class="narrow">
        <Giving player={player} words={undo ? "Undoing for" : "Giving back to"} />
        <Card>
          <Confirm to={player} act={there.page === "undo" ? { do: "undo", id: there.id } : { do: "putBack", op: there.op, leg: there.leg }} button={undo ? "Undo it" : "Put it back"} missing="Loading…" />
        </Card>
      </main>
    </>
  );
}
