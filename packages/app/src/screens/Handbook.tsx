import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "preact/hooks";
import { t } from "../i18n/index.ts";
import type { ComponentChildren } from "preact";
import { Fit } from "../components/Fit.tsx";
import { BackButton } from "../components/FrontDoor.tsx";
import { HANDBOOK_DEFAULTS, HANDBOOK_INTRO, handbookPage } from "../handbook/content.ts";
import { handbookTarget, pageOf } from "../handbook/route.ts";
import type { Block, Inline } from "../handbook/markdown.ts";
import { useUnlocks } from "../unlocks.ts";
import { RankEmblem } from "../components/RankEmblem.tsx";
import { Contact, Privacy, Terms, Updated } from "./Legal.tsx";

/**
 * The HunChess Handbook (Eric, Dec 1; it replaced the FAQ and the legal pages): Chess first, each live mode, bosses, fair play, crates,
 * XP, coins and prices, refunds, then the privacy policy, the terms and Contact, one page. Its words are in `handbook/content.ts` and `screens/Legal.tsx`; this draws them:
 * the contents with tap-to-jump links, then each section. Anchors are `hb-<id>`; the old addresses (/faq#faq-…, /privacy, /terms,
 * /copyright) open at their section (`handbook/route.ts`).
 */
const anchor = (id: string) => `hb-${id}`;

/** Scrolls to a section or heading, and keeps it in the address (so the link can be shared). */
function jump(id: string, smooth = true) {
  const el = document.getElementById(anchor(id));
  if (!el) return;
  // Reduced motion: no slide, the page just moves.
  const reduce = typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
  el.scrollIntoView({ behavior: smooth && !reduce ? "smooth" : "auto", block: "start" });
  // (The step keeps what it carries: the page, and the one under it. front-steps.ts.)
  history.replaceState(history.state, "", `/handbook${location.search}#${anchor(id)}`);
}

/** The legal text's own links inside the page (`#hb-…`, and the addresses /privacy, /terms, /refunds and the like): a jump, not a page load. */
function onLegalClick(e: MouseEvent) {
  const a = (e.target as Element | null)?.closest?.("a");
  const href = a?.getAttribute("href") ?? "";
  const id = href.startsWith("#hb-") ? href.slice(4) : (pageOf(href) ?? "");
  if (!id) return;
  e.preventDefault();
  jump(id);
}

function Link({ href, children }: { href: string; children: ComponentChildren }) {
  if (href.startsWith("#")) {
    const id = href.slice(1);
    return (
      <a
        href={`#${anchor(id)}`}
        onClick={(e) => {
          e.preventDefault();
          jump(id);
        }}
      >
        {children}
      </a>
    );
  }
  // Files and other sites open in a new tab. A source archive (.tar.gz) downloads when tapped.
  if (/\.tar\.gz$/.test(href)) return <a href={href} download>{children}</a>;
  return (
    <a href={href} target="_blank" rel="noopener noreferrer">
      {children}
    </a>
  );
}

function Text({ parts }: { parts: readonly Inline[] }) {
  return (
    <>
      {parts.map((p, i) =>
        p.kind === "bold" ? <strong key={i}>{p.text}</strong> : p.kind === "em" ? <em key={i}>{p.text}</em> : p.kind === "link" ? <Link key={i} href={p.href}>{p.text}</Link> : p.text,
      )}
    </>
  );
}

function BlockView({ b }: { b: Block }) {
  switch (b.kind) {
    case "heading":
      return (
        <h3 id={anchor(b.id)} class="faq-h3">
          {b.text}
        </h3>
      );
    case "para":
      return (
        <p>
          <Text parts={b.inlines} />
        </p>
      );
    case "note":
      return (
        <aside class="faq-note">
          <Text parts={b.inlines} />
        </aside>
      );
    case "formula":
      return (
        <div class="faq-formula">
          {b.lines.map((l, i) => (
            <div key={i}>{l}</div>
          ))}
        </div>
      );
    case "emblems":
      return (
        <div class="faq-emblems">
          {b.items.map((it) => (
            <figure key={it.id} class="faq-emblem">
              <RankEmblem id={it.id} />
              <figcaption>{it.caption}</figcaption>
            </figure>
          ))}
        </div>
      );
    case "list": {
      const items = b.items.map((it, i) => (
        <li key={i}>
          <Text parts={it} />
          {b.subs?.[i] && (
            <ul>
              {b.subs[i]!.map((x, k) => (
                <li key={k}>
                  <Text parts={x} />
                </li>
              ))}
            </ul>
          )}
        </li>
      ));
      return b.ordered ? <ol>{items}</ol> : <ul>{items}</ul>;
    }
    case "table":
      return (
        <div class="faq-table-wrap">
          <table class="faq-table">
            <thead>
              <tr>
                {b.head.map((c, i) => (
                  <th key={i} scope="col">
                    <Text parts={c} />
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {b.rows.map((r, i) => (
                <tr key={i}>
                  {r.map((c, k) => (
                    <td key={k}>
                      <Text parts={c} />
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );
  }
}

/** How long the reader rests (no touch, no scroll) before "Back to top" fades in (Eric, Dec 2). */
const TOP_BUTTON_IDLE_MS = 1000;

/**
 * "Back to top" (Eric, Dec 2: "if you don't tap for a second, fade in a 'back to top' small button bottom centered"): once the reader is
 * more than a screen down and has rested a second, a small pill fades in over the page at the bottom center; any touch or scroll fades it
 * out again. It floats (fixed), so nothing moves. Phones only: a computer's frame hides it (styles.css, `.hb-top`).
 */
function BackToTop() {
  const [shown, setShown] = useState(false);
  useEffect(() => {
    let timer = 0;
    let touching = false;
    const arm = () => {
      clearTimeout(timer);
      if (!touching) timer = window.setTimeout(() => setShown(scrollY > innerHeight), TOP_BUTTON_IDLE_MS);
    };
    // (A touch on the pill itself is its own tap, never "busy": hiding it there switched its taps off (pointer-events) before Safari
    // sent the click, so Back to top did nothing on an iPhone. Eric, Dec 5.)
    const onPill = (e: Event) => e.target instanceof Element && !!e.target.closest(".hb-top");
    const busy = (e?: Event) => {
      if (e && onPill(e)) return;
      setShown(false);
      arm();
    };
    const down = (e: Event) => {
      if (onPill(e)) return;
      touching = true;
      busy();
    };
    const up = () => {
      touching = false;
      arm();
    };
    const opts = { passive: true } as const;
    addEventListener("scroll", busy, opts);
    addEventListener("touchstart", down, opts);
    addEventListener("touchmove", busy, opts);
    addEventListener("touchend", up, opts);
    addEventListener("touchcancel", up, opts);
    addEventListener("wheel", busy, opts);
    return () => {
      clearTimeout(timer);
      removeEventListener("scroll", busy);
      removeEventListener("touchstart", down);
      removeEventListener("touchmove", busy);
      removeEventListener("touchend", up);
      removeEventListener("touchcancel", up);
      removeEventListener("wheel", busy);
    };
  }, []);
  const toTop = () => {
    const reduce = typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
    window.scrollTo({ top: 0, behavior: reduce ? "auto" : "smooth" });
  };
  return (
    <button type="button" class={`hb-top${shown ? " shown" : ""}`} aria-hidden={!shown} tabIndex={shown ? 0 : -1} onClick={toTop}>
      <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <path d="M12 19V5M5 12l7-7 7 7" />
      </svg>
      <Fit k="handbook.backToTop" />
    </button>
  );
}

export function HandbookScreen({ onBack, backLabel = "Back" }: { onBack: () => void; backLabel?: string }) {
  // (The bosses you've unlocked by a win are in it; the others aren't told: Eric, Dec 26.)
  const unlocked = useUnlocks();
  // (They come once the server answers, over what may be on screen: the first line in view then keeps its place. Safari doesn't do it itself.)
  const held = useRef<{ el: Element; top: number } | null>(null);
  const page = useMemo(() => {
    const el = [...document.querySelectorAll(".fd-faq :is(h2, h3, p, li)")].find((h) => h.getBoundingClientRect().top >= 0);
    held.current = el ? { el, top: el.getBoundingClientRect().top } : null;
    return handbookPage({ ...HANDBOOK_DEFAULTS, unlocked });
  }, [unlocked]);
  useLayoutEffect(() => {
    if (held.current) window.scrollBy({ top: held.current.el.getBoundingClientRect().top - held.current.top, behavior: "instant" });
  }, [page]);
  // Opens at the section its address names (a heading, an old FAQ link, /privacy, /terms, /copyright, /refunds, /prices, /contact), else at the top.
  useLayoutEffect(() => {
    const id = handbookTarget(location.pathname, location.hash, (x) => !!document.getElementById(anchor(x)));
    if (id) jump(id, false);
    else window.scrollTo(0, 0);
  }, []);
  const sectionHead = (id: string, title: string, i: number) => (
    <h2 id={anchor(id)} class="faq-h2">
      <span class="faq-num" aria-hidden="true">
        {i + 1}
      </span>
      {title}
    </h2>
  );
  const toContents = (
    <p class="faq-top">
      <Link href="#contents">{t("handbook.toContents")}</Link>
    </p>
  );
  const own = page.sections.length;
  return (
    <div class="fd-page fd-faq">
      <header class="fd-page-head">
        <BackButton onClick={onBack} label={backLabel} />
        <h1>{t("handbook.title")}</h1>
        <span class="fd-head-spacer" />
      </header>
      <p class="faq-intro">{HANDBOOK_INTRO}</p>

      {/* Plain text links, no boxes: one per section. */}
      <nav class="faq-toc" id={anchor("contents")} aria-label={t("handbook.contents")}>
        <p class="faq-toc-label">{t("handbook.contents")}</p>
        <ul>
          {page.toc.map((e) => (
            <li key={e.id}>
              <Link href={`#${e.id}`}>{e.id === "privacy" || e.id === "terms" || e.id === "contact" ? t(`handbook.${e.id}`) : e.title}</Link>
            </li>
          ))}
        </ul>
      </nav>

      {page.sections.map((s, i) => (
        <section key={s.id} class="faq-section" aria-labelledby={anchor(s.id)}>
          {sectionHead(s.id, s.title, i)}
          {s.blocks.map((b, k) => (
            <BlockView key={k} b={b} />
          ))}
          {toContents}
        </section>
      ))}

      {/* The privacy policy and the terms, word for word (screens/Legal.tsx); the credits close the terms. */}
      <section class="faq-section legal" aria-labelledby={anchor("privacy")} onClick={onLegalClick}>
        {sectionHead("privacy", t("handbook.privacy"), own)}
        <Updated />
        <Privacy />
        {toContents}
      </section>
      <section class="faq-section legal" aria-labelledby={anchor("terms")} onClick={onLegalClick}>
        {sectionHead("terms", t("handbook.terms"), own + 1)}
        <Updated />
        <Terms />
        <h3 id={anchor("credits")} class="faq-h3">
          {t("handbook.credits")}
        </h3>
        {page.credits.map((b, k) => (
          <BlockView key={k} b={b} />
        ))}
        {toContents}
      </section>
      <section class="faq-section legal" aria-labelledby={anchor("contact")} onClick={onLegalClick}>
        {sectionHead("contact", t("handbook.contact"), own + 2)}
        <Updated />
        <Contact />
        {toContents}
      </section>
      <BackToTop />
    </div>
  );
}
