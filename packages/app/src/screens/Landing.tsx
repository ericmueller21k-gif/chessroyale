import { useEffect, useRef, useState } from "preact/hooks";
import { tooYoung } from "../account.ts";
import { SignIn } from "../components/SignIn.tsx";
import { Logo } from "../components/FrontDoor.tsx";
import { RankEmblem } from "../components/RankEmblem.tsx";
import { useMedia } from "../components/QuickChat.tsx";
import { CROWD_SETTINGS, DEFAULT_SETTINGS, FRONT_DOOR, SQUADS } from "@chessroyale/core";
import { CHESS_FIRST, type PledgePoint } from "../handbook/chess-first.ts";

/** The 50 v 50's numbers, from its settings. */
const CROWD = { ...DEFAULT_SETTINGS, ...CROWD_SETTINGS };

/**
 * The mode carousel's slides (Eric, Dec 3: "50v50 first, shows a normal move being played, then 1v1, then squads, a few more"), each a
 * short muted loop of the real game (`/media/landing/<id>.mp4|webm`, its first frame `<id>.jpg`; scripts/encode-landing.sh) and a blurb
 * under it. Every blurb is written to fit the same box (the tallest sets it), so changing slides moves nothing.
 */
export interface LandingSlide {
  id: string;
  title: string;
  blurb: string;
  /** What the clip shows, for a screen reader. */
  alt: string;
  /** False while the slide has only its still (no clip yet). */
  clip: boolean;
}

export const LANDING_SLIDES: LandingSlide[] = [
  {
    id: "crowd",
    title: `${CROWD.lobbySize / 2} v ${CROWD.lobbySize / 2}`,
    blurb: `${CROWD.lobbySize} players share one board, ${CROWD.lobbySize / 2} on each side. On your team's turn everyone picks a move, the team plays one of the picks, and you score for picking well.`,
    alt: "A 50 v 50 game: the team's picks gather on the board, then the move is played",
    clip: true,
  },
  {
    id: "duel",
    title: "1 v 1",
    blurb: "Ranked 1 v 1 is full, true chess. You play one opponent near your level on a real clock for a real rating, with no power-ups, bosses or boosts.",
    alt: "A ranked 1 v 1 game on a real clock",
    clip: true,
  },
  {
    id: "squads",
    title: "Squads",
    blurb: `${SQUADS.squadCount} squads of ${SQUADS.squadSize} play a knockout. You take turns on a relay, pick moves with a partner, and the whole squad votes in the final.`,
    alt: "A Squads match: two partners pick a move together",
    clip: false,
  },
  {
    id: "boss",
    title: "Boss Battle",
    blurb: "Take on a boss alone or with friends. Every boss bends the rules with powers of its own, and good chess still wins.",
    alt: "A boss battle: the boss arrives on the board",
    clip: true,
  },
  {
    id: "town",
    title: "Chess Town",
    blurb: "Walk around town, meet other players and sit down for a game. The bosses live here too, each in a home of its own.",
    alt: "Chess Town: players walking around the town square",
    clip: true,
  },
];

/**
 * The mode carousel (Eric, Dec 3): one slide at a time, dots under it, a swipe or a dot to change slides, and on its own every
 * `landingSlideMs` until the visitor taps a dot or swipes, while the page is visible. Only the slide on show plays its clip; the others
 * show their still and load nothing more. Reduced motion: it never moves on its own, and a clip plays only once its slide is tapped.
 */
function ModeCarousel() {
  const [at, setAt] = useState(0);
  const [auto, setAuto] = useState(true);
  const still = useMedia("(prefers-reduced-motion: reduce)");
  // (Reduced motion: which slide's clip the visitor started with a tap.)
  const [started, setStarted] = useState<string | null>(null);
  const n = LANDING_SLIDES.length;
  const go = (i: number) => {
    setAuto(false);
    setAt(((i % n) + n) % n);
  };
  useEffect(() => {
    if (!auto || still) return;
    let timer = 0;
    const arm = () => {
      clearTimeout(timer);
      if (!document.hidden) timer = window.setTimeout(() => setAt((a) => (a + 1) % n), FRONT_DOOR.landingSlideMs);
    };
    arm();
    document.addEventListener("visibilitychange", arm);
    return () => {
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", arm);
    };
  }, [auto, still, at, n]);
  // A swipe: a sideways drag; an upward or downward one scrolls the page as usual (touch-action: pan-y).
  const from = useRef<{ x: number; y: number } | null>(null);
  const down = (e: PointerEvent) => {
    from.current = { x: e.clientX, y: e.clientY };
  };
  const up = (e: PointerEvent) => {
    const f = from.current;
    from.current = null;
    if (!f) return;
    const dx = e.clientX - f.x;
    if (Math.abs(dx) >= FRONT_DOOR.landingSwipePx && Math.abs(dx) > Math.abs(e.clientY - f.y)) go(at + (dx < 0 ? 1 : -1));
  };
  const slide = LANDING_SLIDES[at]!;
  return (
    <section class="lp-carousel" aria-roledescription="carousel" aria-label="Game modes">
      <div class="lp-slides" onPointerDown={down} onPointerUp={up} onPointerCancel={() => (from.current = null)}>
        <div class="lp-track" style={{ transform: `translateX(${-100 * at}%)` }}>
          {LANDING_SLIDES.map((s, i) => (
            <div key={s.id} class="lp-slide" role="group" aria-roledescription="slide" aria-label={`${i + 1} of ${n}: ${s.title}`} aria-hidden={i !== at}>
              {i === at && s.clip && (!still || started === s.id) ? (
                <SlideClip slide={s} />
              ) : (
                <img class="lp-media" src={`/media/landing/${s.id}.jpg`} alt={s.alt} loading={i === 0 ? "eager" : "lazy"} draggable={false} />
              )}
              {i === at && s.clip && still && started !== s.id && (
                <button type="button" class="lp-play" onClick={() => setStarted(s.id)} aria-label={`Play the ${s.title} clip`}>
                  <svg viewBox="0 0 24 24" width="28" height="28" aria-hidden="true">
                    <path d="M8 5v14l11-7z" fill="currentColor" />
                  </svg>
                </button>
              )}
              <span class="lp-chip">{s.title}</span>
            </div>
          ))}
        </div>
      </div>
      <div class="lp-dots" role="tablist" aria-label="Choose a mode">
        {LANDING_SLIDES.map((s, i) => (
          <button key={s.id} type="button" role="tab" class="lp-dot" aria-selected={i === at} aria-label={s.title} onClick={() => go(i)}>
            <span />
          </button>
        ))}
      </div>
      {/* Every blurb in one cell, the one on show visible: the box is the tallest's, so nothing below it moves. */}
      <div class="lp-blurbs" aria-live={auto ? "off" : "polite"}>
        {LANDING_SLIDES.map((s, i) => (
          <p key={s.id} class={i === at ? "lp-blurb on" : "lp-blurb"} aria-hidden={i !== at}>
            <strong>{s.title}.</strong> {s.blurb}
          </p>
        ))}
      </div>
      <span class="lp-sr" aria-live="polite">
        {auto ? "" : slide.title}
      </span>
    </section>
  );
}

/** The slide on show's clip: muted (set on the element too, as phones only autoplay muted video), inline, looping, its still first. */
function SlideClip({ slide }: { slide: LandingSlide }) {
  const ref = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    const v = ref.current;
    if (!v) return;
    v.muted = true;
    v.setAttribute("muted", "");
    void v.play().catch(() => undefined);
  }, [slide.id]);
  return (
    <video key={slide.id} ref={ref} class="lp-media" poster={`/media/landing/${slide.id}.jpg`} autoplay muted loop playsInline preload="auto" aria-label={slide.alt}>
      <source src={`/media/landing/${slide.id}.mp4`} type="video/mp4" />
      <source src={`/media/landing/${slide.id}.webm`} type="video/webm" />
    </video>
  );
}

const Point = ({ p }: { p: PledgePoint }) => (
  <li>
    <strong>{p.lead}</strong> {p.text}
  </li>
);

/** The pledge (the Handbook's Chess first: handbook/chess-first.ts, one source). */
function ChessFirstSection() {
  return (
    <section class="lp-card lp-chess" aria-labelledby="lp-chess-h">
      <h2 id="lp-chess-h">
        <span class="lp-icon" aria-hidden="true">
          ♚
        </span>
        Chess first
      </h2>
      <p class="lp-lead">{CHESS_FIRST.intro}</p>
      <ul>
        {CHESS_FIRST.points.map((p) => (
          <Point key={p.lead} p={p} />
        ))}
        <Point p={CHESS_FIRST.last} />
      </ul>
    </section>
  );
}

/** HunChess AntiCheat: what it catches, never how (the same points as the Handbook's Chess first). */
function AntiCheatSection() {
  const F = CHESS_FIRST.fairPlay;
  const L = F.landing;
  // (The Handbook's points, the landing's two after the second: what it catches over many games and in 1 v 1.)
  const points = [...F.points.slice(0, 2), ...L.extra, ...F.points.slice(2)];
  return (
    <section class="lp-card lp-anticheat" aria-labelledby="lp-ac-h">
      <h2 id="lp-ac-h">
        <span class="lp-icon" aria-hidden="true">
          <svg viewBox="0 0 24 24" width="20" height="20">
            <path d="M12 2 4 5v6c0 5 3.4 9.4 8 11 4.6-1.6 8-6 8-11V5z" fill="currentColor" />
            <path d="m8.5 12 2.5 2.5 4.5-5" fill="none" stroke="var(--lp-ink)" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" />
          </svg>
        </span>
        HunChess AntiCheat
      </h2>
      <p class="lp-lead">
        <strong>{L.lead}</strong> {L.text}
      </p>
      <ul>
        {points.map((p) => (
          <li key={p}>{p}</li>
        ))}
      </ul>
    </section>
  );
}

/** Rank Protection (Eric: "our ranked guarantee"), from RANK_PROTECTION_TEXT as the Handbook has it. */
function RankProtectionSection() {
  const R = CHESS_FIRST.rankProtection;
  return (
    <section class="lp-card lp-rank" aria-labelledby="lp-rank-h">
      <h2 id="lp-rank-h">
        <RankEmblem id="gold-d1" class="lp-emblem" />
        Rank Protection
      </h2>
      <p class="lp-lead">
        <strong>{R.text}</strong>
      </p>
      <ul>
        {R.points.map((p) => (
          <li key={p}>{p}</li>
        ))}
      </ul>
    </section>
  );
}

/** The front door (Dec 3): the wordmark and the ways in, the modes, then what we promise. Signing in to play online, or playing as a guest. */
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
  const young = tooYoung();
  // "Sign in" at the top takes you to the sign-in box (on a phone it's under the modes; on a computer beside them) and its first button.
  const toSignIn = () => {
    const box = document.querySelector<HTMLElement>(".landing-signin");
    box?.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "start" });
    box?.querySelector<HTMLElement>("button, input")?.focus({ preventScroll: true });
  };
  return (
    <div class={`screen landing lp${joinCode ? " lp-invite" : ""}`}>
      <header class="lp-head">
        <h1 class="lp-logo">
          <Logo />
        </h1>
        <p class="lp-tag">Play chess with a crowd of {CROWD.lobbySize}, with your friends or against bosses.</p>
        {notice && (
          <p class="landing-notice" role="status">
            {notice}
          </p>
        )}
        <div class="lp-ways">
          <button type="button" class="lp-btn lp-btn-gold" onClick={onGuest}>
            Play now
            <small>as a guest</small>
          </button>
          <button type="button" class="lp-btn lp-btn-line" onClick={toSignIn} aria-disabled={young || undefined}>
            Sign in
            <small>or sign up</small>
          </button>
        </div>
      </header>
      <div class="lp-stage">
        <ModeCarousel />
      </div>
      <div class="lp-side">
        <section class="lp-card signin landing-signin">
          {/* (Sign in first, then Sign up below it (Eric, Nov 12); a device that answered the age question "too young": "Online play needs
              an account", no sign-in.) */}
          <SignIn google={google} email={email} next={joinCode ? `/lobby/${joinCode}` : "/"} failed={failed} title={joinCode ? `join lobby ${joinCode}` : "play online"} start={signUp ? "up" : "in"} steady />
          <p class="muted small landing-note">As a guest you can play three bosses, bots and one 50 v 50 a day. Everything else needs an account.</p>
        </section>
        <RankProtectionSection />
        <div class="lp-promises">
          <ChessFirstSection />
          <AntiCheatSection />
        </div>
      </div>
      <footer class="landing-foot lp-foot">
        <a href="/handbook">Handbook</a> · <a href="/privacy">Privacy</a> · <a href="/terms">Terms</a> · <a href="/copyright">Copyright</a>
      </footer>
    </div>
  );
}
