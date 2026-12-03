import { useEffect, useRef, useState } from "preact/hooks";
import { tooYoung } from "../account.ts";
import { SignIn } from "../components/SignIn.tsx";
import { MuteButton } from "../components/MuteButton.tsx";
import { CROWD_SETTINGS, DEFAULT_SETTINGS, GUEST, PAYMENTS } from "@chessroyale/core";
import { media } from "../media";

/** The 50 v 50's numbers, from its settings: its seats, the cuts (the first, and the 1 v 1 after the last), the move limit. */
const CROWD = { ...DEFAULT_SETTINGS, ...CROWD_SETTINGS };
const CUTS = CROWD.crowdCuts ?? [];

const FAQ: [string, string][] = [
  [
    "Why do I need an account to play online?",
    `Accounts keep online matches to real people. A ban sticks, your stats and rating mean something, and it's much harder to cheat. Without one, a guest can play bots, the first ${GUEST.bosses} bosses and one 50 v 50 a day.`,
  ],
  [
    "How does 50 v 50 work?",
    `${CROWD.lobbySize} players play one game of chess as two teams of ${CROWD.lobbySize / 2}. On your team's turn, everyone on it picks a move, and before the game everyone votes on how the team's move is chosen: Strong (the best of the team's top picks), Majority (the top pick, sometimes the 2nd or 3rd) or Chaos (any pick at all). You score by picking well, even when your team goes another way. From move ${CUTS[0]?.after ?? 14}, the lowest scorers on each side are cut every few moves, until each side's last player finishes the game 1 v 1${CROWD.crowdMoveLimit ? ` (at most ${CROWD.crowdMoveLimit} moves)` : ""}. The best three finish on the podium.`,
  ],
  [
    "Is it free?",
    `Yes. You earn coins by playing, and ${PAYMENTS.live ? "you can also buy them" : "you'll also be able to buy them"}. Coins only get you cosmetics, so they never change the game.`,
  ],
  [
    "How do you deal with cheating?",
    "Our servers check every online move, play that doesn't look human is flagged, and a person reviews each case before anyone is banned.",
  ],
  ["What do you do with my email?", "We use it to sign you in and to email you about your account's security or a fair-play decision on your account. We send game updates or offers only if you tick their box when you sign up, and you can turn them off in Settings. We never sell your email or share it for advertising. See the privacy policy."],
  ["Can I play on my phone?", "Yes, it's made for phones. Add it to your home screen and it opens like an app."],
];

/** Where the computer's reel and layout start (styles.css' `.landing` at 1024 px and up). */
const WIDE_REEL = "(min-width: 1024px)";
const wideNow = () => typeof matchMedia === "function" && matchMedia(media(WIDE_REEL)).matches;

/**
 * The demo reel (Nov 11): 50 v 50, the town and a boss, ranked 1 v 1 and the ranks, the Hidden Boss, 25 s on a loop
 * (scripts/reel/record-reel.ts, scripts/encode-demo.sh). Two cuts of it: a phone's portrait one and a computer's 16:9 one (Eric:
 * "a wide rectangle on the computer… like a cinema"); only the one for this window's width loads, chosen as the page first draws so
 * its box is the right shape from the start. Muted is set on the element itself, as phones only autoplay muted video.
 */
function DemoVideo() {
  const [wide, setWide] = useState(wideNow);
  useEffect(() => {
    const mq = matchMedia(media(WIDE_REEL));
    const on = () => setWide(mq.matches);
    mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, []);
  const ref = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    const v = ref.current;
    if (!v) return;
    v.muted = true;
    v.setAttribute("muted", "");
    void v.play().catch(() => undefined);
  }, [wide]);
  const name = wide ? "hunchess-reel-wide" : "hunchess-reel";
  return (
    <video
      key={name}
      ref={ref}
      class={wide ? "demo-video wide" : "demo-video"}
      poster={`/media/${name}.jpg`}
      autoplay
      muted
      loop
      playsInline
      preload="auto"
      aria-label="A short reel: a 50 v 50 match, the town and a boss battle, a ranked 1 v 1 and its ranks, and the Hidden Boss"
    >
      <source src={`/media/${name}.mp4`} type="video/mp4" />
      {/* (WebM too, for browsers without H.264, e.g. open-source Chromium; neither is precached: vite.config.ts.) */}
      <source src={`/media/${name}.webm`} type="video/webm" />
    </video>
  );
}

/** The front door: what the game looks like, signing in to play online, or playing bots as a guest. */
export function LandingScreen({
  google,
  email,
  joinCode,
  notice,
  failed,
  signUp,
  onGuest,
}: {
  google: boolean;
  email: boolean;
  joinCode?: string;
  /** An old link's lobby has closed ("That match has ended."). */
  notice?: string;
  failed?: boolean;
  /** From the sign-up prompt's Sign up (Dec 2): the box opens at Sign up. */
  signUp?: boolean;
  onGuest: () => void;
}) {
  return (
    <div class="screen landing">
      {/* Two panes on a computer (Eric, Nov 11): the title and the reel stay put on the left, the sign-in and the questions scroll on the
          right. Below 1024 px both wrappers are display: contents, so a phone's column is as before. */}
      <div class="landing-stage">
        <header class="landing-head">
          <h1 class="logo">
            <span class="logo-crown" aria-hidden="true">
              ♚
            </span>
            HunChess
            <MuteButton />
          </h1>
          <p class="landing-tag">
            <strong>{CROWD.lobbySize} players. One board.</strong> Pick the best move for your team of {CROWD.lobbySize / 2}. The crowd plays it.
          </p>
        </header>
        <figure class="demo-frame">
          <DemoVideo />
          <figcaption class="muted small">A look inside HunChess</figcaption>
        </figure>
      </div>
      <div class="landing-side">
        <div class="landing-actions">
          {notice && (
            <p class="landing-notice" role="status">
              {notice}
            </p>
          )}
          <section class="signin landing-signin">
            {/* (Sign in first, then Sign up below it (Eric, Nov 12); the box's heading follows: "Sign in to play online", "Sign up to
                join lobby ABCDE". A device that answered the age question "too young": "Online play needs an account", no sign-in,
                the guest button below.) */}
            <SignIn google={google} email={email} next={joinCode ? `/lobby/${joinCode}` : "/"} failed={failed} title={joinCode ? `join lobby ${joinCode}` : "play online"} start={signUp ? "up" : "in"} steady />
          </section>
          {!tooYoung() && (
            <div class="or-line" aria-hidden="true">
              <span>or</span>
            </div>
          )}
          <button type="button" class="btn btn-secondary btn-wide" onClick={onGuest}>
            Play vs {CROWD.lobbySize - 1} bots as a guest
          </button>
          <p class="muted small landing-note">As a guest you can play three bosses, bots and one 50 v 50 a day. Everything else needs an account.</p>
        </div>
        <section class="faq">
          <h2>Questions</h2>
          {FAQ.map(([q, a]) => (
            <details key={q}>
              <summary>{q}</summary>
              <p>{a}</p>
            </details>
          ))}
        </section>
        <footer class="landing-foot muted small">
          <a href="/privacy">Privacy</a> · <a href="/terms">Terms</a> · <a href="/copyright">Copyright</a>
        </footer>
      </div>
    </div>
  );
}
