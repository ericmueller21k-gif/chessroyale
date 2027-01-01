import { render } from "preact";
import { useEffect, useState } from "preact/hooks";
import "../board/pieces.css";
import "../styles.css";
import "./control.css";
import { watchTheme } from "../theme.ts";
import { PAGES } from "./pages.tsx";
import { pathOf, routeOf, type Route } from "./routes.ts";

/**
 * The Control Room: Eric's page for running HunChess. A page and a build of its own (vite.control.config.ts) at its own address, so none of
 * it is in the game's files and the game's code never runs here. The server checks every request itself; this page only shows.
 */
const here = () => routeOf(location.pathname, location.search);

/** From this width every step of a gift is on screen at once and stays there, so picking something doesn't scroll the page to its top. */
const WIDE = 1100;

/** A link inside the Control Room is opened by the page itself; one with a key held, to another site or to a server page loads as any link. */
function innerLink(e: MouseEvent): string | null {
  if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return null;
  const a = e.target instanceof Element ? e.target.closest("a") : null;
  if (!a || a.target || a.origin !== location.origin) return null;
  const r = routeOf(a.pathname, a.search);
  return r.page === "missing" ? null : pathOf(r);
}

function useRoute(): Route {
  const [route, setRoute] = useState(here);
  useEffect(() => {
    const back = () => setRoute(here());
    const click = (e: MouseEvent) => {
      const to = innerLink(e);
      if (to === null) return;
      e.preventDefault();
      const from = here();
      if (to !== location.pathname + location.search) history.pushState(null, "", to);
      setRoute(here());
      if (from.page !== here().page || innerWidth < WIDE) scrollTo(0, 0);
    };
    addEventListener("popstate", back);
    document.addEventListener("click", click);
    return () => {
      removeEventListener("popstate", back);
      document.removeEventListener("click", click);
    };
  }, []);
  return route;
}

function ControlRoom() {
  const route = useRoute();
  const Page = PAGES[route.page];
  return (
    <div class="cr" data-page={route.page}>
      <Page route={route} />
    </div>
  );
}

watchTheme();
document.title = "HunChess Control Room";
render(<ControlRoom />, document.getElementById("app")!);
