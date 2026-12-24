import { useLayoutEffect, useState } from "preact/hooks";
import { isMuted, onMuteChange, setMuted, unlockAudio } from "../sound.ts";
import { Glyph } from "./Glyph.tsx";
import { t } from "../i18n/index.ts";

/** Sound on/off, remembered on this device. */
export function MuteButton() {
  const [m, setM] = useState(isMuted());
  useLayoutEffect(() => onMuteChange(() => setM(isMuted())), []);
  return (
    <button
      type="button"
      class="mute-btn"
      aria-label={t(m ? "common.turnSoundOn" : "common.turnSoundOff")}
      title={t(m ? "common.soundOff" : "common.soundOn")}
      onClick={() => {
        unlockAudio();
        setMuted(!m);
      }}
    >
      <Glyph id={m ? "soundOff" : "soundOn"} />
    </button>
  );
}
