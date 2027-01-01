import type { ComponentType } from "preact";
import { Back } from "./give/Back.tsx";
import { Give } from "./give/Give.tsx";
import { Home } from "./home/Home.tsx";
import { Prepared } from "./home/Waiting.tsx";
import { Card, Top } from "./parts.tsx";
import { Player } from "./players/Player.tsx";
import { Players } from "./players/Players.tsx";
import { ROOT, type Route } from "./routes.ts";
import { Take } from "./take/Take.tsx";

export interface PageProps {
  route: Route;
}

/** (A page not built yet, or no page at all.) */
function Soon({ route }: PageProps) {
  return (
    <>
      <Top page={route.page} title="Control Room" />
      <main class="narrow">
        <Card title={route.page === "missing" ? "This page isn't here." : "This page isn't ready yet."}>
          <a class="btn" href={ROOT}>
            Home
          </a>
        </Card>
      </main>
    </>
  );
}

/**
 * Each address's page (routes.ts). A page is a component given its route, in a folder of its own (`change/ChangePage.tsx`), and it plugs in
 * here with one line.
 */
export const PAGES: Readonly<Record<Route["page"], ComponentType<PageProps>>> = {
  home: Home,
  players: Players,
  player: Player,
  give: Give,
  take: Take,
  undo: Back,
  back: Back,
  waiting: Prepared,
  change: Soon,
  requests: Soon,
  request: Soon,
  missing: Soon,
};
