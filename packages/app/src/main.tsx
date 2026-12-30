// First, before anything is laid out: a sizes page's frame answers as a touch screen if it's told to (sizes/device.ts; Eric, Dec 13), then a
// tablet held sideways lays the page out at the laptop's width (tablet-across.ts; Eric, Dec 7), asking through it.
import { SIZES_PATH, sizesFrame } from "./sizes/device.ts";
// (A computer window that isn't a real size: the page stops here and shows the game in a frame that is one. fit/open.ts; Eric, Dec 30.)
import "./fit/open.ts";
import "./tablet-across.ts";
// (Safari's boxes in a zoomed page, before anything measures one.)
import "./zoom-rects.ts";
import { render } from "preact";
import { checkBan, isBanned, watchBans } from "./ban.ts";
import "./board/pieces.css";
import { App } from "./App.tsx";
import { watchShell } from "./shell.ts";
import { loadStep } from "./loadbar.ts";
import { BanScreen, useBanned } from "./components/FairPlay.tsx";
import { PayTab, useSignedOutReturn } from "./components/PayTab.tsx";
import { leftOpen } from "./pay-tab.ts";
import { ErrorBoundary, ReportSheet } from "./components/Problems.tsx";
import { MaintenanceBanner } from "./components/MaintenanceBanner.tsx";
import { TutorialLayer } from "./tutorial/Layer.tsx";
import { WelcomeChestLayer } from "./welcome-chest/Layer.tsx";
import { ClosedCard } from "./components/ClosedCard.tsx";
import { SignUpPrompt } from "./components/SignUpPrompt.tsx";
import { SaidNote } from "./components/SaidNote.tsx";
import { Popups } from "./components/Popups.tsx";
import { SiteGateNotice } from "./components/SiteGateNotice.tsx";
import { SearchBar } from "./components/SearchBar.tsx";
import { GameInProgress } from "./components/GameInProgress.tsx";
import { startStatus } from "./status.ts";
import { hapticsDebug } from "./haptics.ts";
import { pageWindow } from "./fit/page.ts";
import { setUpInstall, sizeAppWindow } from "./install.ts";
import { watchErrors } from "./problems.ts";
import { watchStaleChunks } from "./stale.ts";
import { prepareAudio, wakeAudio } from "./sound.ts";
import { holdTheme, watchTheme } from "./theme.ts";
import { sceneAsked, scenePath, type Scene } from "./scenes.ts";
import { chosenLang, loadAllWords, loadLang, matchLang } from "./i18n/index.ts";
import { loadServerWords } from "./i18n/server-line.ts";
import { warmWords } from "./lazy.tsx";
import { testSwitchesAllowed } from "./test-switches.ts";
import { applyBoardColors } from "./prefs.ts";
import { LETTERS_WAIT_MS, mountOf, setBannerPlusSource, shownLook } from "@chessroyale/core";
import { bannerPlusAsked } from "./test-switches.ts";
import { askChampion, championFile } from "./champion-load.ts";
import { setAccountChampion } from "./champion-on.ts";
import { account, accountUnknown, championWorn, followBoards, guardGuestRequests, loadAccount, onAccountChange } from "./account.ts";
import { adminTools } from "./admin-tools.ts";
import { loadRide } from "./components/rides/load.ts";
import "./styles.css";
// (A computer's board as big as the window's height: after styles.css, whose computer sizes it takes over.)
import "./board-size.css";
// (A computer's game screens: the side menu beside them, and a boss battle's top, Nov 1: after board-size.css.)
import "./game-frame.css";
// (Every end screen's look, and home's ranked card (RankBar.tsx, Dec 13): after styles.css and the computer's sizes, where it
// sat when it came with the match's screens. Imported here, not by EndScreen.tsx: once home imported that file, its sheet loaded before
// styles.css and lost every tie to it (Dec 13: the boss result's title took styles.css' 12 and 14 px margins).)
import "./end-screen.css";

// No pinch zoom on a phone (Eric, Nov 6): the viewport meta says user-scalable=no, which iOS Safari ignores, so its pinch
// gesture is stopped here, and any two-finger move (a pinch) is too. Single-finger scrolling and taps are left alone; the
// game's own pointer handlers are on their own elements.
document.addEventListener("gesturestart", (e) => e.preventDefault());
document.addEventListener("touchmove", (e) => {
  if (e.touches.length > 1) e.preventDefault();
}, { passive: false });
// No browser menu on the game's drawings (Eric, Dec 2: a right-click in Chess Town said "Save image as", "like every screen is just an
// image"): the town, the board's pieces, the art and the GIF-like sprites are canvases, images and SVG, and a right-click or a long
// press on them does nothing, as in any game. Text, links and fields keep the browser's menu (copy, paste, open in a new tab).
document.addEventListener("contextmenu", (e) => {
  const t = e.target;
  if (t instanceof Element && t.closest("canvas, img, svg, video")) e.preventDefault();
});

// A ban means you can't sign in (Eric, Nov 13; ban.ts): every answer the page gets is looked at for the server's ban answer, from
// the first request on; a device that remembers the ban asks the server once whether it still holds.
watchBans();
if (isBanned()) void checkBan();

// The app's script has run: the loading bar (index.html's shell, if it's showing) moves on to signing in (loadbar.ts).
loadStep("signIn");

// A guest where sign-in is set up asks our server only a guest's few routes (account.ts guardGuestRequests, Dec 14), from the start.
guardGuestRequests();
// Errors on this device are reported (problems.ts), from the start.
watchErrors();
// A chunk of an older version gone after a deploy (opening the town square): the page loads again (stale.ts).
watchStaleChunks();
setUpInstall();
// The installed app on a computer opens once at a computer size, not Chrome's narrow default (install.ts).
sizeAppWindow(pageWindow());
// A phone is upright (Eric, Nov 11): where the browser allows a lock (an installed app, or full screen) it is locked to portrait. Elsewhere
// index.html's panel covers a phone held sideways. Refused or unsupported (a computer): nothing happens.
try {
  (screen.orientation as ScreenOrientation & { lock?: (o: "portrait") => Promise<void> }).lock?.("portrait")?.catch(() => {});
} catch {
  /* Not supported here. */
}
// Light or dark: the page already shows the right one (index.html's script); from here on it follows the device
// while nothing is picked.
watchTheme();
// The board colors picked on this device (the locker's Boards tab): on the page before any board is drawn.
applyBoardColors();
// The boards on your account (the town shop's board keeper's, Dec 12; a crate board, Dec 19; one for each color, Dec 30), as it loads and
// changes.
{
  onAccountChange(followBoards);
  followBoards();
}
// The champion on your account (the Shop's, Dec 21), in the God King's place in your battles: his file is asked for at once.
onAccountChange(() => {
  // (Until it answers, the one this device last had on: champion-on.ts.)
  if (!accountUnknown()) setAccountChampion(championWorn());
  askChampion();
});
askChampion();
// A tester's ?bannerplus= (test-switches.ts): the banners' extra for the games on this device.
setBannerPlusSource(bannerPlusAsked);
// Browsers allow sound only after a tap. iPhones don't count every event as one (a pointerdown alone isn't
// enough), so every tap tries until sound is on (cheap once it is). The audio graph is made beforehand, while the page
// is idle, so the first tap (often a game's first move) only switches it on and starts the samples loading after its
// own frame. Every tap also checks the sound is still on and brings it back if not (wakeAudio: a new audio context if iOS left
// the old one dead, coming back from another app or with the page on screen; Eric, Nov 3). Capture: it runs before the page's
// own handlers, so that tap's sound plays too.
prepareAudio();
for (const ev of ["pointerdown", "touchend", "click", "keydown"]) window.addEventListener(ev, wakeAudio, { passive: true, capture: true });
// The kill switches and the maintenance banner (status.ts), asked now and every minute.
startStatus();
// (`?haptics=debug`: the on-screen log of each tick tried, haptics.ts.)
hapticsDebug();
// (The shell in index.html goes as soon as #app draws anything but the splash: shell.ts.)
watchShell();
// (A banned account sees fair play's ban screen and nothing else, on every URL: no menus, no town, no solo, no chat. Otherwise the
// feedback sheet sits over any screen, from the match menu or Settings, and the maintenance banner, at the top, with the 1 v 1
// search's bar under it while you browse, and a solo boss battle kept on this device asks Resume or Forfeit. A render error anywhere shows "Something went wrong" instead of a blank page.)
function Root() {
  const payLine = useSignedOutReturn();
  if (useBanned()) return <BanScreen />;
  if (payLine) return <PayTab line={payLine} />;
  return (
    <ErrorBoundary>
      <App />
      <ReportSheet />
      <SiteGateNotice />
      <SearchBar />
      {/* (What can pop up by itself: it all waits while a 1 v 1 in Focus mode is played, Dec 30.) */}
      <Popups>
        <MaintenanceBanner />
        {/* (A solo boss battle kept on this device: Resume or Forfeit, over any screen; step 2, Nov 22.) */}
        <GameInProgress />
        {/* (A guest's sign-up prompt, over any screen: Dec 2, signup-prompt.ts.) */}
        <SignUpPrompt />
        <ClosedCard />
        {/* (Why your last tap changed nothing, over any screen: said.ts, Dec 24.) */}
        <SaidNote />
      </Popups>
      {/* (A tutorial, over any screen: tutorial/, Dec 23.) */}
      <WelcomeChestLayer />
      <TutorialLayer />
    </ErrorBoundary>
  );
}
// Chandy's art preview (Nov 16; admins only, in no menu: dev/chandy-preview.tsx), at /chandy: loaded once the account says admin.
if (location.pathname === "/chandy") {
  const app = document.getElementById("app")!;
  app.textContent = "Admins only.";
  const open = () => {
    if (!adminTools()) return;
    off();
    void import("./dev/chandy-preview.tsx");
  };
  const off = onAccountChange(open);
  // (The account loads in <App>, which this page never renders: ask for it here.)
  void loadAccount();
  open();
} else if (location.pathname === SIZES_PATH) {
  // The sizes page (Eric, Dec 13; admins only: sizes/SizesPage.tsx), in place of the app.
  void import("./sizes/SizesPage.tsx").then((m) => m.openSizesPage(document.getElementById("app")!));
} else void openApp();

/**
 * The app, or a scene (scenes.ts, `?scene=<id>`). A sizes frame's `&theme=` shows at once, nothing remembered. A path scene takes the
 * address to its page (and the page's step) before the app reads it. A drawn scene is a test switch: once the account says the switches
 * count here, its screen alone; otherwise the app, as if the switch weren't there.
 */
async function openApp() {
  // (The app's own styles didn't load: index.html says so and loads the page again, so nothing is drawn without them. Dec 24.)
  if ((window as { hcLoadFailed?: boolean }).hcLoadFailed) return;
  const asked = new URLSearchParams(location.search);
  // (Back from Stripe's page in a tab of its own, with the game's tab waiting: this one closes. pay-tab.ts, Dec 30.)
  const left = leftOpen();
  // (The language first, so the first screen is already in it: the pick, else the browser's; a `?lang=` frame's at once, not kept.)
  // (With the page's letters, so no screen shows the device's own first; Russian's too. A font that won't load, or is slower than
  // LETTERS_WAIT_MS, leaves the device's until it lands.)
  const lang = matchLang(asked.get("lang")) ?? chosenLang();
  const letters = document.fonts?.load('16px "Archivo Game"', lang === "ru" ? "Aя" : "A").catch(() => []);
  await Promise.all([loadLang(lang), Promise.race([letters, new Promise((done) => setTimeout(done, LETTERS_WAIT_MS))])]);
  void loadServerWords();
  if (await left) return render(<PayTab line="coins.closeTab" />, document.getElementById("app")!);
  const theme = asked.get("theme");
  const held = () => (theme === "light" || theme === "dark" ? holdTheme(theme) : undefined);
  if (sizesFrame()) held();
  const scene = sceneAsked(asked);
  const app = document.getElementById("app")!;
  if (scene?.path) {
    history.replaceState(scene.step ? { ...(history.state ?? {}), front: scene.step } : history.state, "", scenePath(scene, location.search));
    render(<Top />, app);
  } else if (scene?.view) void openScene(scene.view, app, held);
  else render(<Top />, app);
}

async function openScene(view: NonNullable<Scene["view"]>, app: HTMLElement, held: () => void) {
  await loadAccount().catch(() => undefined);
  if (!testSwitchesAllowed()) return render(<Top />, app);
  held();
  const [{ SceneRoot }] = await Promise.all([import("./scene-views.tsx"), loadAllWords(), championFile.load()]);
  render(
    <ErrorBoundary>
      <SceneRoot view={view} />
    </ErrorBoundary>,
    app,
  );
}

/**
 * What `render` is given: a component that never renders again. (Nov 27: Preact keeps the vnode given to `render` for good, and the
 * children it had at its first render. Given Root, which renders again as the account loads, it kept the first screen's components
 * (the town, opened at /town or after a reload) and through them the whole town and some 240 MB of its pictures, for the life of the
 * page. Top's one vnode is always current, so a screen once gone is let go.)
 */
function Top() {
  return <Root />;
}

// Your own worn ride's drawing (its own chunk, rides/load.ts), asked for after the first paint and again whenever your look
// changes (once a ride: it's kept), so your pawn on home, in your ring and in the town rarely waits for it (Nov 1, rides lazy).
requestAnimationFrame(() =>
  setTimeout(() => {
    const wornRide = () => void loadRide(mountOf(shownLook(account().profile?.locker?.look))?.def);
    onAccountChange(wornRide);
    wornRide();
    // (And the words of the screens a tap away: lazy.tsx.)
    warmWords();
  }),
);

