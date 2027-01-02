import { asEnglish, t } from "../i18n/index.ts";
import type { ComponentChildren } from "preact";
import { useEffect, useLayoutEffect, useRef, useState } from "preact/hooks";
import { useSeenOnce } from "../seen-once.ts";
import { BackStep } from "../back-steps.ts";
import { FitWords } from "../components/Fit.tsx";
import { SignIn } from "../components/SignIn.tsx";
import { Logo } from "../components/FrontDoor.tsx";
import { AntiCheatIcon, ChessFirstIcon, RankProtectionIcon } from "../components/LandingIcons.tsx";
import { useMedia } from "../components/QuickChat.tsx";
import { media } from "../media";
import { useTheme } from "../theme.ts";
import { FRONT_DOOR, GUEST } from "@chessroyale/core";
import { CHESS_FIRST } from "../handbook/chess-first.ts";
import { LANDING_SLIDES, soundCredit, type LandingSlide } from "../landing-slides.ts";

/** A computer's layout (styles.css, the landing). */
const COMPUTER = "(min-width: 900px)";

/**
 * The mode carousel (Eric, Dec 3): one slide at a time, dots under it, a swipe or a dot to change slides, and on its own every
 * `landingSlideMs` until the visitor taps a dot or swipes, while the page is visible. Only the slide on show plays its clip; the others
 * show their still and load nothing more. Reduced motion: it never moves on its own, and a clip plays only once its slide is tapped.
 * A slow connection (the review of #1225, S3): a clip asked to play that hasn't started when its slide's time is up is dropped (its
 * download stops), and the slides after it show their stills, so each new slide doesn't start another download; a tap on a dot or a
 * swipe asks for that slide's clip again.
 */
function ModeCarousel() {
  const [at, setAt] = useState(0);
  const [auto, setAuto] = useState(true);
  const still = useMedia("(prefers-reduced-motion: reduce)");
  // (Reduced motion: which slide's clip the visitor started with a tap.)
  const [started, setStarted] = useState<string | null>(null);
  const { theme } = useTheme();
  // (A computer's slides are 16:9 captures of the game's computer screens, a phone's square ones of its own: Eric, Dec 3.)
  const wide = useMedia(COMPUTER);
  const media = (id: string) => `/media/landing/${id}-${theme}${wide ? "-wide" : ""}`;
  const n = LANDING_SLIDES.length;
  // (The slide on show's clip: asked to play, and playing. `slow`: one didn't start in its slide's time, so stills from then on.)
  const clip = useRef({ asked: false, playing: false });
  const [slow, setSlow] = useState(false);
  const go = (i: number) => {
    setAuto(false);
    setSlow(false);
    clip.current = { asked: false, playing: false };
    setAt(((i % n) + n) % n);
  };
  useEffect(() => {
    if (!auto || still) return;
    let timer = 0;
    const next = () => {
      if (clip.current.asked && !clip.current.playing) setSlow(true);
      clip.current = { asked: false, playing: false };
      setAt((a) => (a + 1) % n);
    };
    const arm = () => {
      clearTimeout(timer);
      if (!document.hidden) timer = window.setTimeout(next, FRONT_DOOR.landingSlideMs);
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
    <section class="lp-carousel" aria-roledescription={t("landing.carousel")} aria-label={t("landing.modes")}>
      <div class="lp-slides" onPointerDown={down} onPointerUp={up} onPointerCancel={() => (from.current = null)}>
        <div class="lp-track" style={{ transform: `translateX(${-100 * at}%)` }}>
          {LANDING_SLIDES.map((s, i) => (
            <div key={s.id} class="lp-slide" role="group" aria-roledescription={t("landing.slide")} aria-label={t("landing.slideOf", { n: i + 1, of: n, title: s.title })} aria-hidden={i !== at}>
              {i === at && !slow && (!still || started === s.id) ? (
                <SlideClip slide={s} name={media(s.id)} state={clip} />
              ) : (
                <img class="lp-media" src={`${media(s.id)}.jpg`} alt={s.alt} loading={i === 0 ? "eager" : "lazy"} draggable={false} />
              )}
              {i === at && still && started !== s.id && (
                <button type="button" class="lp-play" onClick={() => setStarted(s.id)} aria-label={t("landing.playClip", { title: s.title })}>
                  <svg viewBox="0 0 24 24" width="28" height="28" aria-hidden="true">
                    <path d="M8 5v14l11-7z" fill="currentColor" />
                  </svg>
                </button>
              )}
            </div>
          ))}
        </div>
      </div>
      <div class="lp-dots" role="tablist" aria-label={t("landing.chooseMode")}>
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
            {/* (The mode's name in the caption line, off the clip: on the slide it covered the board's corner.) */}
            <span class="lp-chip"><FitWords words={s.title} en={asEnglish(() => s.title)} /></span> <span class="lp-words">{s.blurb}</span>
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
function SlideClip({ slide, name, state }: { slide: LandingSlide; name: string; state: { current: { asked: boolean; playing: boolean } } }) {
  const ref = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    const v = ref.current;
    if (!v) return;
    v.muted = true;
    v.setAttribute("muted", "");
    // (Nothing loads until the slide is on screen: preload none, then play while in view and pause when scrolled away.)
    const io = new IntersectionObserver(
      (seen) => {
        // (A busy device reports several changes at once: the last is where the slide is now.)
        if (!seen[seen.length - 1]?.isIntersecting) return v.pause();
        state.current.asked = true;
        void v.play().catch(() => undefined);
      },
      { threshold: 0.25 },
    );
    io.observe(v);
    return () => {
      io.disconnect();
      // (A clip dropped stops loading: with no source left, the browser ends its download.)
      v.pause();
      for (const src of v.querySelectorAll("source")) src.removeAttribute("src");
      v.load();
    };
  }, [name]);
  return (
    <video key={name} ref={ref} class="lp-media" poster={`${name}.jpg`} muted loop playsInline preload="none" aria-label={slide.alt} onPlaying={() => (state.current.playing = true)}>
      <source src={`${name}.mp4`} type="video/mp4" />
      <source src={`${name}.webm`} type="video/webm" />
    </video>
  );
}

/**
 * One of the three promises (Eric, Dec 3: "each card ... should have 3 bullet points"): its heading, three short points and Read more, a
 * link to its place in the Handbook (a link, not an expander: the page never grows or moves).
 */
function PromiseCard({ cls, icon, title, bullets, anchor }: { cls: string; icon: ComponentChildren; title: string; bullets: readonly string[]; anchor: string }) {
  return (
    <section class={`lp-card ${cls}`} aria-labelledby={`${cls}-h`}>
      <h2 id={`${cls}-h`}>
        {icon}
        {title}
      </h2>
      <ul class="lp-points">
        {bullets.map((b) => (
          <li key={b}>{b}</li>
        ))}
      </ul>
      <a class="lp-more" href={`/handbook#hb-${anchor}`} aria-label={t("landing.readAbout", { title })}>
        {t("landing.readMore")}
        <span aria-hidden="true"> →</span>
      </a>
    </section>
  );
}

/** Chess first, HunChess AntiCheat and Rank Protection (the Handbook's own points, handbook/chess-first.ts: the i18n test holds the English to them). */
function Promises() {
  const C = CHESS_FIRST;
  return (
    <>
      <PromiseCard
        cls="lp-chess"
        title={t("landing.chessFirst")}
        bullets={[t("landing.chess1"), t("landing.chess2"), t("landing.chess3")]}
        anchor={C.anchor}
        icon={<ChessFirstIcon />}
      />
      <PromiseCard
        cls="lp-anticheat"
        title={C.antiCheat.title}
        bullets={[t("landing.cheat1"), t("landing.cheat2"), t("landing.cheat3")]}
        anchor={C.antiCheat.anchor}
        icon={<AntiCheatIcon />}
      />
      <PromiseCard cls="lp-rank" title={t("notices.rankProtection")} bullets={[t("landing.rank1"), t("landing.rank2"), t("landing.rank3")]} anchor={C.rankProtection.anchor} icon={<RankProtectionIcon />} />
    </>
  );
}

/**
 * A computer's layout (styles.css, the landing at 900 px and up; Eric, Dec 3: "just move the 3 things up, and I want everything above
 * that to stay where it was"): the demo keeps its place, centered in the rows above the promises; this measures it and sets three lengths
 * on the page. `--lp-h`: the height everything needs, so a window shorter than that scrolls the page and cuts nothing off (the review of
 * #1225, M1); a window that fits is laid out as before. `--lp-top`: the room above the wordmark, so it starts level with the demo's top,
 * and never more than the room under the links (the right column stays inside its rows). `--lp-lift`: how far the promises' row moves up
 * to sit just under the mode's caption, and never onto the links and the credit above it (M2). A transform, so nothing else moves.
 * Measured again whenever the page or one of its parts changes size.
 */
const CAPTION_GAP = 24;
/** The least room between the links and credit and the promises' rule, where the right column reaches lower than the caption. */
const FOOT_GAP = 12;
function fitComputer(root: HTMLElement) {
  const st = root.style;
  if (!matchMedia(media(COMPUTER)).matches) {
    for (const v of ["--lp-top", "--lp-lift", "--lp-h"]) st.removeProperty(v);
    return;
  }
  const slides = root.querySelector(".lp-slides");
  const caption = root.querySelector(".lp-blurbs");
  const stage = root.querySelector(".lp-stage");
  const foot = root.querySelector(".lp-foot");
  const promises = root.querySelector<HTMLElement>(".lp-promises");
  if (!slides || !caption || !stage || !foot || !promises) return;
  // (What the page needs: its rows' own height with no room above the wordmark. Read with the height let go, then set, in one pass.)
  st.setProperty("--lp-top", "0px");
  st.height = "auto";
  const need = Math.ceil(root.getBoundingClientRect().height);
  st.removeProperty("height");
  st.setProperty("--lp-h", `${need}px`);
  const cs = getComputedStyle(root);
  const gridTop = root.getBoundingClientRect().top + parseFloat(cs.paddingTop);
  const gap = parseFloat(cs.rowGap) || 0;
  const level = Math.max(0, Math.round(slides.getBoundingClientRect().top - gridTop - gap));
  // (The room under the links, inside the demo's rows: the spare row's height.)
  const room = Math.max(0, stage.getBoundingClientRect().bottom - foot.getBoundingClientRect().bottom - gap);
  st.setProperty("--lp-top", `${level > room + 1 ? Math.floor(room) : level}px`);
  // (The promises' place before the lift: its box less the lift now on it.)
  const lifted = parseFloat(st.getPropertyValue("--lp-lift")) || 0;
  const top = promises.getBoundingClientRect().top + lifted;
  const under = Math.max(caption.getBoundingClientRect().bottom + CAPTION_GAP, foot.getBoundingClientRect().bottom + FOOT_GAP);
  st.setProperty("--lp-lift", `${Math.max(0, Math.round(top - under))}px`);
}

/**
 * The front door (Dec 3): the wordmark, the modes, the sign-in card (the one way in, Eric: "why is there 2 sign in buttons"), a quiet
 * "Play as a guest" under it, then what we promise.
 */
export function LandingScreen({
  google,
  email,
  joinCode,
  notices,
  failed,
  start,
  onGuest,
}: {
  google: boolean;
  email: boolean;
  joinCode?: string;
  /** An old link's lobby has closed ("That match has ended."). */
  /** What there is to say, the first that matters most: one at a time, each once (seen-once.ts). */
  notices: readonly { id: string; text: string }[];
  failed?: boolean;
  /** The view the box opens at (Dec 24): Create your account, or Sign in from a Sign in button. */
  start?: "up" | "in";
  onGuest: () => void;
}) {
  // "Play as a guest" (Eric, Dec 3: "should not be encouraged ... it should be smaller option and we should capture how many click through
  // go that route"): counted for the day on the server (a number only: server funnel.ts), then the guest's way in as before.
  const oneNotice = useSeenOnce(notices.map((n) => n.id));
  const notice = notices.find((n) => n.id === oneNotice.up)?.text;
  const root = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const el = root.current;
    if (!el) return;
    const fit = () => fitComputer(el);
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(el);
    // (The parts whose height the page's own depends on.)
    for (const part of el.querySelectorAll(".lp-signin, .lp-promises, .lp-foot")) ro.observe(part);
    // (The demo's still or its wordmark's font arriving can move the caption: once more when everything has loaded.)
    void document.fonts?.ready.then(fit);
    return () => ro.disconnect();
  }, []);
  const guest = () => {
    void fetch("/api/auth/guest-start", { method: "POST", keepalive: true }).catch(() => undefined);
    onGuest();
  };
  // The guest pop-up (Dec 15, Eric: guests are limited to protect the game's integrity): "Play as a guest" opens it first, and only its
  // "I understand" does `guest`. Escape closes it, as does a tap outside the box. Its key and its focus go in a layout effect, as it's drawn.
  const [ask, setAsk] = useState(false);
  const okBtn = useRef<HTMLButtonElement>(null);
  useLayoutEffect(() => {
    if (!ask) return;
    okBtn.current?.focus({ preventScroll: true });
    const key = (e: KeyboardEvent) => e.key === "Escape" && setAsk(false);
    addEventListener("keydown", key);
    return () => removeEventListener("keydown", key);
  }, [ask]);
  return (
    <div ref={root} class={`screen landing lp${joinCode ? " lp-invite" : ""}`}>
      <header class="lp-head">
        <h1 class="lp-logo">
          <Logo />
        </h1>
        {notice && (
          <p class="landing-notice" role="status" ref={oneNotice.box}>
            {notice}
          </p>
        )}
      </header>
      <div class="lp-stage">
        <ModeCarousel />
      </div>
      <div class="lp-side">
        <div class="lp-signin">
          <section class="lp-card signin landing-signin">
            <SignIn google={google} email={email} next={joinCode ? `/lobby/${joinCode}` : "/"} failed={failed} lobby={joinCode ?? undefined}
              start={start}
              after={() => (
                <div class="lp-guest">
                  <button type="button" class="lp-guest-link" onClick={() => setAsk(true)}>
                    {t("landing.asGuest")}
                  </button>
                  <p class="muted small landing-note">{t("landing.guestNote", { bosses: GUEST.bosses === 3 ? t("landing.three") : GUEST.bosses, n: GUEST.trialMinutes })}</p>
                </div>
              )}
            />
          </section>
        </div>
        <div class="lp-promises">
          <Promises />
        </div>
      </div>
      <footer class="landing-foot lp-foot">
        <a href="/handbook">{t("menu.handbook")}</a> · <a href="/privacy">{t("landing.privacy")}</a> · <a href="/terms">{t("landing.terms")}</a> · <a href="/copyright">{t("landing.copyright")}</a>
        {/* (Eric, Dec 3: a quiet line at the foot. True once every sound is our own: the sounds PR, claude/own-sounds-all.) */}
        <p class="lp-credit">{soundCredit()}</p>
      </footer>
      {/* (The sign-up prompt's card and scrim, over the page: a fixed layer that moves nothing. components/SignUpPrompt.tsx.) */}
      {ask && (
        <div class="fd-sheet-scrim su-scrim" onClick={(e) => e.target === e.currentTarget && setAsk(false)}>
          <BackStep onClose={() => setAsk(false)} />
          <div class="fd-sheet su-card" role="dialog" aria-modal="true" aria-labelledby="gp-title" aria-describedby="gp-body">
            <button type="button" class="fd-icon-btn su-close" aria-label={t("common.close")} onClick={() => setAsk(false)}>
              ✕
            </button>
            <h2 id="gp-title" class="su-title">
              {t("landing.guestTitle")}
            </h2>
            <p id="gp-body" class="fd-sub su-body">
              {t("landing.guestBody", { bosses: GUEST.bosses, n: GUEST.trialMinutes })}
            </p>
            <button ref={okBtn} type="button" class="fd-btn primary" onClick={guest}>
              {t("landing.guestOk")}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
