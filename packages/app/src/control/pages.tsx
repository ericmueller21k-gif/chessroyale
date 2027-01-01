import type { ComponentType } from "preact";
import type { Route } from "./routes.ts";

export interface PageProps {
  route: Route;
}

/** (A page not built yet: the pages come with Eric's yes to the pictures.) */
function Soon({ route }: PageProps) {
  return (
    <>
      <h1>{route.page === "missing" ? "This page isn't here." : "HunChess Control Room"}</h1>
      {route.page !== "home" && <a href="/">Home</a>}
    </>
  );
}

/**
 * Each address's page (routes.ts). A page is a component given its route, in a folder of its own (`change/ChangePage.tsx`), and it plugs in
 * here with one line.
 */
export const PAGES: Readonly<Record<Route["page"], ComponentType<PageProps>>> = {
  home: Soon,
  players: Soon,
  player: Soon,
  give: Soon,
  change: Soon,
  requests: Soon,
  request: Soon,
  missing: Soon,
};
