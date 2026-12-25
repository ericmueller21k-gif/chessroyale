import { rich } from "../i18n/rich.ts";
import { t, type Key } from "../i18n/index.ts";
import { Component, type ComponentChildren } from "preact";
import { dropShell } from "../shell.ts";
import { useEffect, useState } from "preact/hooks";
import { limitedGuest, youngGuest } from "../account.ts";
import { openSignUp } from "../signup-prompt.ts";
import { captureError, reportProblem, type ReportKind } from "../problems.ts";
import { FdButton } from "./FrontDoor.tsx";
import { Glyph, type GlyphId } from "./Glyph.tsx";
import { BackStep } from "../back-steps.ts";
import { useEscape } from "../hooks.ts";

/**
 * The app's one error boundary, at its root (main.tsx): a render error is reported, and instead of a blank page the
 * player sees "Something went wrong" and a way back in.
 */
export class ErrorBoundary extends Component<{ children: ComponentChildren }, { failed: boolean }> {
  state = { failed: false };

  componentDidCatch(error: unknown) {
    captureError("render", error);
    this.setState({ failed: true });
    // (The shell, index.html, never covers the error.)
    dropShell();
    // (Still a page error too, as before the boundary: the console and the e2e tests' error checks see it. Reported
    // once: the page's listener skips an error already captured.)
    queueMicrotask(() => {
      throw error;
    });
  }

  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <div class="screen center crash">
        <h1>{t("notices.wrong")}</h1>
        <p class="muted">{t("notices.wrongAbout")}</p>
        <button type="button" class="btn btn-primary" onClick={() => location.reload()}>
          {t("notices.reload")}
        </button>
      </div>
    );
  }
}

/** The feedback sheet's kinds, as its choice shows them; a bug comes with this device's diagnostics. */
const KINDS: { id: ReportKind; glyph: GlyphId; label: Key; placeholder: Key; hint: Key; thanks?: Key }[] = [
  { id: "bug", glyph: "bug", label: "notices.bug", placeholder: "notices.bugAsk", hint: "notices.bugAbout" },
  { id: "feedback", glyph: "speech", label: "notices.feedback", placeholder: "notices.feedbackAsk", hint: "notices.onlyNote", thanks: "notices.feedbackThanks" },
  { id: "idea", glyph: "bulb", label: "notices.idea", placeholder: "notices.ideaAsk", hint: "notices.onlyNote", thanks: "notices.ideaThanks" },
];

/** The feedback sheet: closed, or open on a kind; kept here so anything can open it (the match menu, Settings). */
let sheet: ReportKind | null = null;
const sheetSeen = new Set<(kind: ReportKind | null) => void>();
/**
 * A guest where sign-in is set up sends us no report, feedback or idea (Eric, Dec 14: nothing on our servers for a guest): its ways in
 * show greyed and open the sign-up prompt (the review of #1415, M1). A device the age gate marked too young keeps its bug report.
 */
export const reportLocked = (): boolean => limitedGuest() && !youngGuest();

export function openReport(kind: ReportKind | null) {
  if (kind && reportLocked()) return void openSignUp();
  // (A guest on a device that answered the age question "too young" types nothing to us: a bug report, its diagnostics
  // only. The sheet opens on that kind, whichever was asked for.)
  sheet = kind && youngGuest() ? "bug" : kind;
  for (const f of sheetSeen) f(sheet);
}

/**
 * The feedback sheet, over any screen (main.tsx, beside the ban notice and drawn like it, so a match redrawing its
 * screen with each move never takes the form or the keyboard away): a bug (an optional note, sent with this device's
 * diagnostics: problems.ts), feedback or an idea (a note, alone). The answer for a bug is its short id for the player
 * to pass on.
 */
export function ReportSheet() {
  const [open, setOpen] = useState(sheet);
  const [note, setNote] = useState("");
  const [sending, setSending] = useState(false);
  const [answer, setAnswer] = useState<{ id: string } | { error: string } | null>(null);
  const close = () => {
    openReport(null);
    setNote("");
    setAnswer(null);
  };
  useEffect(() => {
    sheetSeen.add(setOpen);
    return () => void sheetSeen.delete(setOpen);
  }, []);
  // (Never what you've typed: Escape does nothing until it's sent. The ✕ and a tap outside close it.)
  useEscape(() => (!note.trim() || (answer && "id" in answer)) && close(), !!open);
  if (!open) return null;
  const kind = KINDS.find((k) => k.id === open)!;
  const young = youngGuest();
  return (
    <div class="fd-sheet-scrim rp-scrim" onClick={(e) => e.target === e.currentTarget && close()}>
      {/* (Over any screen and not part of one: the back gesture closes it, and the page under it stays.) */}
      <BackStep onClose={close} />
      <div class="fd-sheet" role="dialog" aria-modal="true" aria-labelledby="rp-title">
        <div class="fd-sheet-head">
          <h2 id="rp-title">{t("notices.loveFeedback")}</h2>
          <button type="button" class="fd-icon-btn" aria-label={t("common.close")} onClick={close}>
            ✕
          </button>
        </div>
        {answer && "id" in answer ? (
          <>
            <p class="rp-id" role="status">
              {kind.thanks ? t(kind.thanks) : rich("notices.reportId", { id: <strong>{answer.id}</strong> })}
            </p>
            <FdButton primary onClick={close}>
              {t("common.done")}
            </FdButton>
          </>
        ) : (
          <>
            {!young && (
              <>
                <div class="fd-seg three rp-kinds" role="radiogroup" aria-label={t("notices.whatKind")}>
                  {KINDS.map((k) => (
                    <button
                      type="button"
                      role="radio"
                      key={k.id}
                      aria-checked={k.id === open}
                      class={k.id === open ? "on" : ""}
                      onClick={() => {
                        setAnswer(null);
                        setOpen(k.id);
                      }}
                    >
                      <b aria-hidden="true">
                        <Glyph id={k.glyph} />
                      </b>
                      {t(k.label)}
                    </button>
                  ))}
                </div>
                <textarea class="fp-appeal" rows={3} maxLength={500} aria-label={t(kind.placeholder)} placeholder={t(kind.placeholder)} value={note} onInput={(e) => setNote(e.currentTarget.value)} />
              </>
            )}
            <p class="fd-sub">{t(young ? "notices.detailsOnly" : kind.hint)}</p>
            {answer && (
              <p class="fd-sub rp-error" role="alert">
                {answer.error}
              </p>
            )}
            <FdButton
              primary
              disabled={sending || (open !== "bug" && !note.trim())}
              onClick={() => {
                setSending(true);
                void reportProblem(open, note).then((a) => {
                  setSending(false);
                  setAnswer(a);
                });
              }}
            >
              {t(sending ? "notices.sending" : "notices.send")}
            </FdButton>
          </>
        )}
      </div>
    </div>
  );
}
