import { useEffect, useRef, useState } from "preact/hooks";
import { Fit } from "../components/Fit.tsx";
import { BackButton } from "../components/FrontDoor.tsx";
import { PageLoading } from "../components/PageLoading.tsx";
import { t } from "../i18n/index.ts";

/**
 * The soundtrack (/soundtrack; Eric, Dec 30: "somewhere where I don't need to keep asking for it"; docs/areas/soundtrack.md): every song
 * the server lists for this visitor (server/src/soundtrack.ts), each with Play and a download, and all of them in one zip. One <audio>
 * plays them, with the browser's own controls (seeking, the phone's lock screen), and the next song follows on. No music of the game's
 * own plays on the front door's pages, so there's none to quiet; leaving the page stops the song with it.
 */
interface Song {
  id: string;
  name: string;
  n: number;
  seconds: number;
}
interface List {
  songs: Song[];
  zipBytes: number;
}

const length = (s: number) => `${Math.floor(Math.round(s) / 60)}:${String(Math.round(s) % 60).padStart(2, "0")}`;

export function SoundtrackScreen({ onBack }: { onBack: () => void }) {
  const [list, setList] = useState<List | "failed" | null>(null);
  const load = () => {
    setList(null);
    fetch("/tracks/list.json")
      .then((r) => (r.ok ? (r.json() as Promise<List>) : Promise.reject(new Error(String(r.status)))))
      .then(setList, () => setList("failed"));
  };
  useEffect(load, []);
  return (
    <div class="fd-page st">
      <header class="fd-page-head">
        <BackButton onClick={onBack} />
        <h1>{t("soundtrack.title")}</h1>
        <span class="fd-head-spacer" />
      </header>
      {list === "failed" ? (
        <div class="st-failed">
          <p>{t("soundtrack.failed")}</p>
          <button type="button" class="fd-btn" onClick={load}>
            {t("common.tryAgainButton")}
          </button>
        </div>
      ) : list ? (
        <Songs {...list} />
      ) : (
        <PageLoading />
      )}
    </div>
  );
}

function Songs({ songs, zipBytes }: List) {
  const audio = useRef<HTMLAudioElement>(null);
  /** The song in the player: the first until one is picked. */
  const [at, setAt] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [failed, setFailed] = useState(false);
  const song = songs[at]!;
  // (Set on the element in the tap itself, not by the next draw: an iPhone starts a sound only inside a tap.)
  const play = (i: number) => {
    const el = audio.current!;
    if (i === at && playing) return el.pause();
    if (i !== at || failed) {
      setAt(i);
      setFailed(false);
      el.src = `/tracks/${songs[i]!.id}.mp3`;
    }
    // (Turned down when another song is picked before this one starts: `onError` is what tells of a song that can't be had.)
    void el.play().catch(() => undefined);
  };
  return (
    <>
      <div class="st-player">
        <img src={`/tracks/${song.id}.jpg`} width="64" height="64" alt="" />
        <div>
          <strong role="status">{failed ? t("common.tryAgain") : song.name}</strong>
          <audio
            ref={audio}
            controls
            controlsList="nodownload"
            preload="none"
            src={`/tracks/${songs[0]!.id}.mp3`}
            onPlay={() => setPlaying(true)}
            onPause={() => setPlaying(false)}
            onEnded={() => at + 1 < songs.length && play(at + 1)}
            onError={() => (setFailed(true), setPlaying(false))}
          />
        </div>
      </div>
      <ol class="st-list">
        {songs.map((s, i) => {
          const on = i === at && playing;
          return (
            <li key={s.id} class={i === at ? "on" : ""}>
              <button type="button" class="st-play" aria-label={t(on ? "soundtrack.pause" : "soundtrack.play", { song: s.name })} onClick={() => play(i)}>
                <svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor" aria-hidden="true">
                  <path d={on ? "M7 5h3.5v14H7zM13.5 5H17v14h-3.5z" : "M8 5v14l11-7z"} />
                </svg>
              </button>
              <img src={`/tracks/${s.id}.jpg`} width="48" height="48" alt="" loading="lazy" />
              <span class="st-name">
                <strong>{s.name}</strong>
                <span>{length(s.seconds)}</span>
              </span>
              <a class="st-get" href={`/tracks/${s.id}.mp3`} download={`${String(s.n).padStart(2, "0")} ${s.name}.mp3`} aria-label={t("soundtrack.download", { song: s.name })}>
                <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                  <path d="M12 4v11M7 10.5l5 5 5-5M5 20h14" />
                </svg>
              </a>
            </li>
          );
        })}
      </ol>
      <a class="fd-btn st-all" href="/tracks/all.zip" download="HunChess Soundtrack.zip">
        <Fit k="soundtrack.all" vars={{ n: Math.round(zipBytes / 1e6) }} />
      </a>
    </>
  );
}
