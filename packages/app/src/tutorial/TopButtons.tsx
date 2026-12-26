import { tt } from "./words.ts";

/**
 * The three buttons at the top right of every part, in the strip the real screens start under (tutorial.css): "Save & exit", "Skip tutorial" and the
 * narrator's voice. `data-tut` for the first part's one line about them (Stage.tsx).
 */
export function TopButtons({ quiet, onExit, onSkip, onVoice }: { quiet: boolean; onExit: () => void; onSkip: () => void; onVoice: () => void }) {
  const tap = (f: () => void) => (e: MouseEvent) => {
    e.stopPropagation();
    f();
  };
  return (
    <div class="tut-top">
      <div class="tut-top-strip" data-tut="tut-buttons" data-tut-room="0" />
      <button type="button" class="tut-skip" data-testid="tut-exit" onClick={tap(onExit)}>
        <span>{tt("tutorial.kit.exit")}</span>
      </button>
      <button type="button" class="tut-skip" data-testid="tut-skip" onClick={tap(onSkip)}>
        <span>{tt("tutorial.kit.skip")}</span>
      </button>
      <button type="button" class="tut-skip tut-voice" data-testid="tut-voice" aria-label={tt(quiet ? "tutorial.kit.voiceOn" : "tutorial.kit.voiceOff")} onClick={tap(onVoice)}>
        <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5z" fill="currentColor" />
          <path d={quiet ? "M16 9.5l5 5M21 9.5l-5 5" : "M15.5 9a4.2 4.2 0 0 1 0 6M18.2 6.5a7.8 7.8 0 0 1 0 11"} />
        </svg>
      </button>
    </div>
  );
}
