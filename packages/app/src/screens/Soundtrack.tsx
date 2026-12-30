import { useEffect, useRef, useState } from "preact/hooks";
import { limitedGuest } from "../account.ts";
import { toolsShown } from "../admin-view.ts";
import { Fit } from "../components/Fit.tsx";
import { BackButton } from "../components/FrontDoor.tsx";
import { PageLoading } from "../components/PageLoading.tsx";
import { t } from "../i18n/index.ts";
import { useTutorialOpen } from "../tutorial/open.ts";
import { useAccount } from "./Profile.tsx";

/**
 * The soundtrack (/soundtrack; Eric, Dec 30: "somewhere where I don't need to keep asking for it"; docs/areas/soundtrack.md): every song
 * the server lists for this visitor (server/src/soundtrack.ts), each with Play and a download, and all of them in one zip. One <audio>
 * plays them, and the next song follows on. (Its controls are ours: the browser's own left a phone no room to seek.) No music of the game's
 * own plays on the front door's pages, so there's none to quiet. The song stops as the page goes (a match, the town and the queue's stage
 * each take its place) and as a tutorial opens over it. It's for accounts: a guest gets the sign-up prompt (App.tsx, `guestOut`).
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

/** An admin seeing the game as a player gets a player's list and zip (Settings → Testing; the server ignores it for anyone else). */
const asked = () => (toolsShown() ? "" : "?as=player");
const length = (s: number) => `${Math.floor(Math.round(s) / 60)}:${String(Math.round(s) % 60).padStart(2, "0")}`;

export function SoundtrackScreen({ onBack }: { onBack: () => void }) {
  const [list, setList] = useState<List | "failed" | null>(null);
  const load = () => {
    setList(null);
    fetch(`/tracks/list.json${asked()}`)
      .then((r) => (r.ok ? (r.json() as Promise<List>) : Promise.reject(new Error(String(r.status)))))
      .then(setList, () => setList("failed"));
  };
  // (Asked once the account is known, and never for a guest, who is on the way home.)
  const { config, profile } = useAccount();
  const mayAsk = (!!profile || config?.accounts === false) && !limitedGuest();
  useEffect(() => void (mayAsk && load()), [mayAsk]);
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

function PlayButton({ on, song, onClick }: { on: boolean; song: string; onClick: () => void }) {
  return (
    <button type="button" class="st-play" aria-label={t(on ? "soundtrack.pause" : "soundtrack.play", { song })} onClick={onClick}>
      <svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor" aria-hidden="true">
        <path d={on ? "M7 5h3.5v14H7zM13.5 5H17v14h-3.5z" : "M8 5v14l11-7z"} />
      </svg>
    </button>
  );
}

function Songs({ songs, zipBytes }: List) {
  const audio = useRef<HTMLAudioElement>(null);
  /** The song in the player: the first until one is picked. */
  const [at, setAt] = useState(0);
  const [playing, setPlaying] = useState(false);
  /** How far into it, in seconds. */
  const [time, setTime] = useState(0);
  const [failed, setFailed] = useState(false);
  const song = songs[at]!;
  const tutorial = !!useTutorialOpen();
  useEffect(() => void (tutorial && audio.current!.pause()), [tutorial]);
  // (Its file let go too, so a phone's lock screen can't start it again under a game.)
  useEffect(() => {
    const el = audio.current!;
    return () => {
      el.pause();
      el.removeAttribute("src");
      el.load();
    };
  }, []);
  // (Set on the element in the tap itself, not by the next draw: an iPhone starts a sound only inside a tap.)
  const play = (i: number) => {
    const el = audio.current!;
    if (i === at && playing) return el.pause();
    if (i !== at || failed) {
      setAt(i);
      setTime(0);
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
          {/* (A song that can't be had has no time to show: its line has the whole width, in two rows where it needs them.) */}
          <span class={`st-now${failed ? " failed" : ""}`}>
            <strong role="status">{failed ? t("common.tryAgain") : song.name}</strong>
            {!failed && <span>{`${length(time)} / ${length(song.seconds)}`}</span>}
          </span>
          <input
            type="range"
            min={0}
            max={Math.round(song.seconds)}
            value={Math.round(time)}
            aria-label={t("soundtrack.seek")}
            aria-valuetext={length(time)}
            style={{ "--at": Math.min(1, time / song.seconds) }}
            onInput={(e) => {
              audio.current!.currentTime = Number(e.currentTarget.value);
              setTime(Number(e.currentTarget.value));
            }}
          />
        </div>
        <PlayButton on={playing} song={song.name} onClick={() => play(at)} />
        <audio
          ref={audio}
          preload="none"
          src={`/tracks/${songs[0]!.id}.mp3`}
          onPlay={() => setPlaying(true)}
          onPause={() => setPlaying(false)}
          onTimeUpdate={(e) => setTime(e.currentTarget.currentTime)}
          onEnded={() => at + 1 < songs.length && play(at + 1)}
          onError={() => (setFailed(true), setPlaying(false))}
        />
      </div>
      <a class="fd-btn st-all" href={`/tracks/all.zip${asked()}`} download="HunChess Soundtrack.zip">
        <Fit k="soundtrack.all" vars={{ n: Math.round(zipBytes / 1e6) }} />
      </a>
      <ol class="st-list">
        {songs.map((s, i) => (
          <li key={s.id} class={i === at ? "on" : ""}>
            <PlayButton on={i === at && playing} song={s.name} onClick={() => play(i)} />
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
        ))}
      </ol>
    </>
  );
}
