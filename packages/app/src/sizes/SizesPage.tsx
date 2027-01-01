import { render } from "preact";
import { useEffect, useState } from "preact/hooks";
import { loadAccount, onAccountChange } from "../account.ts";
import { adminTools } from "../admin-tools.ts";
import { SCENES, sceneOf } from "../scenes.ts";
import { KEY_SIZES, type KeySize } from "./key-sizes.ts";
import { frameSize } from "./frame-size.ts";
import "./sizes.css";

// ("Change a page", the Control Room's: draw on a screen, type on it, send it. The same address with ?change. Eric, Dec 31.)
const openChange = (app: HTMLElement) => void import("../change/ChangePage.tsx").then(({ ChangePage }) => render(<ChangePage />, app));

/**
 * The sizes page (Eric, Dec 13: "an intermediary step that allows us to see every different screen size that we're offering for each
 * different possible thing on a moment's notice ... on an admin URL"; docs/decisions/2026-12-13-sizes-page.md): /sizes, admins only. Pick
 * a scene (scenes.ts) or type any address, light or dark, and every key size (KEY_SIZES) shows it side by side, each a live frame of its
 * true size scaled down, so a tap inside one works as on that screen. A phone's and a tablet's frames are told to be touch screens
 * (device.ts); a sideways tablet's frame is the size the browser lays it out at there (frame-size.ts).
 *
 * The page's own address keeps the choice (`?scene=`, or `?path=`, and `&theme=`), so a link opens the same sheet.
 */

type Theme = "light" | "dark";

/** How much each frame is drawn (one scale for all, so the sizes compare). */
const ZOOMS = [0.25, 0.33, 0.5, 0.75, 1] as const;
const startZoom = () => (innerWidth >= 1800 ? 0.5 : 0.33);

/** A frame's address: the scene's (or the typed address), told its theme, and for a phone or a tablet to be a touch screen. */
export function frameUrl(target: { scene: string } | { path: string }, s: KeySize, theme: Theme): string {
  const f = frameSize(s);
  const own = "scene" in target ? `/?scene=${encodeURIComponent(target.scene)}` : target.path.startsWith("/") ? target.path : `/${target.path}`;
  const q = [`theme=${theme}`, ...(s.mobile ? ["device=touch"] : []), ...(f.screen ? [`screen=${f.screen}`] : [])].join("&");
  return `${own}${own.includes("?") ? "&" : "?"}${q}`;
}

/** One key size: its box the screen's own size at the zoom, its frame the page as laid out there, scaled into it (a sideways tablet's
 * laptop-wide page shrinks to its screen as on the device). */
function Cell({ s, src, zoom }: { s: KeySize; src: string; zoom: number }) {
  const f = frameSize(s);
  const k = (zoom * s.width) / f.width;
  return (
    <figure class="sz-cell">
      <figcaption>
        {s.name} · {s.width} × {s.height}
      </figcaption>
      <div class="sz-box" style={{ width: `${Math.round(s.width * zoom)}px`, height: `${Math.round(s.height * zoom)}px` }}>
        <iframe title={`${s.name}, ${s.width} by ${s.height}`} src={src} width={f.width} height={f.height} style={{ transform: `scale(${k})` }} />
      </div>
    </figure>
  );
}

function SizesPage() {
  const q = new URLSearchParams(location.search);
  const [scene, setScene] = useState<string | null>(() => (q.has("path") ? null : (sceneOf(q.get("scene"))?.id ?? SCENES[0]!.id)));
  const [path, setPath] = useState(() => q.get("path") ?? "/");
  const [typed, setTyped] = useState(path);
  const [theme, setTheme] = useState<Theme>(() => (q.get("theme") === "light" ? "light" : "dark"));
  const [zoom, setZoom] = useState<number>(startZoom);
  // (Loaded again, every frame: the same choice reloads them.)
  const [round, setRound] = useState(0);
  useEffect(() => {
    const next = new URLSearchParams();
    if (scene) next.set("scene", scene);
    else next.set("path", path);
    next.set("theme", theme);
    history.replaceState(null, "", `?${next}`);
  }, [scene, path, theme]);
  const target = scene ? { scene } : { path };
  const open = (e: Event) => {
    e.preventDefault();
    setScene(null);
    setPath(typed.trim() || "/");
    setRound((n) => n + 1);
  };
  return (
    <div class="sz-page">
      <header class="sz-bar">
        <h1>Screen sizes</h1>
        <label class="sz-field">
          <span>Scene</span>
          <select value={scene ?? ""} onChange={(e) => setScene((e.target as HTMLSelectElement).value || null)} data-testid="sz-scene">
            {!scene && <option value="">Your address</option>}
            {SCENES.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
        </label>
        <form class="sz-field sz-path" onSubmit={open}>
          <span>Or an address</span>
          <input type="text" value={typed} onInput={(e) => setTyped((e.target as HTMLInputElement).value)} placeholder="/boss?nolanding" spellcheck={false} aria-label="Any address in the app" />
          <button type="submit" class="sz-btn">
            Open
          </button>
        </form>
        <div class="sz-seg" role="group" aria-label="Theme">
          {(["light", "dark"] as const).map((t) => (
            <button key={t} type="button" class={`sz-btn${theme === t ? " on" : ""}`} aria-pressed={theme === t} onClick={() => setTheme(t)}>
              {t === "light" ? "Light" : "Dark"}
            </button>
          ))}
        </div>
        <label class="sz-field">
          <span>Zoom</span>
          <select value={String(zoom)} onChange={(e) => setZoom(Number((e.target as HTMLSelectElement).value))}>
            {ZOOMS.map((z) => (
              <option key={z} value={String(z)}>
                {Math.round(z * 100)}%
              </option>
            ))}
          </select>
        </label>
        <button type="button" class="sz-btn" onClick={() => setRound((n) => n + 1)}>
          Reload all
        </button>
        <a class="sz-btn sz-link" href={`/sizes?change${scene ? `&scene=${scene}` : ""}&theme=${theme}`}>
          Change this page
        </a>
      </header>
      <div class="sz-grid">
        {KEY_SIZES.map((s) => (
          <Cell key={`${s.name}:${round}`} s={s} src={frameUrl(target, s, theme)} zoom={zoom} />
        ))}
      </div>
    </div>
  );
}

/** The page, once the account says you're an admin; anyone else is told it's for admins (main.tsx, at /sizes). */
export function openSizesPage(app: HTMLElement) {
  app.textContent = "";
  let shown = false;
  const show = () => {
    if (shown || !adminTools()) return;
    shown = true;
    off();
    if (new URLSearchParams(location.search).has("change")) openChange(app);
    else render(<SizesPage />, app);
  };
  const off = onAccountChange(show);
  void loadAccount()
    .catch(() => undefined)
    .then(() => {
      show();
      if (!shown) {
        const p = document.createElement("p");
        p.className = "sz-refused";
        p.textContent = "This page is for admins only.";
        app.replaceChildren(p);
      }
    });
}
