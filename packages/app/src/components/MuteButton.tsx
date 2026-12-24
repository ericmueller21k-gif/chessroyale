import { useLayoutEffect, useState } from "preact/hooks";
import { isMuted, onMuteChange, setMuted, unlockAudio } from "../sound.ts";
import { Glyph } from "./Glyph.tsx";

/** Sound on/off, remembered on this device. */
export function MuteButton() {
  const [m, setM] = useState(isMuted());
  useLayoutEffect(() => onMuteChange(() => setM(isMuted())), []);
  return (
    <button
      type="button"
      class="mute-btn"
      aria-label={m ? "Turn sound on" : "Turn sound off"}
      title={m ? "Sound off" : "Sound on"}
      onClick={() => {
        unlockAudio();
        setMuted(!m);
      }}
    >
      <Glyph id={m ? "soundOff" : "soundOn"} />
    </button>
  );
}
