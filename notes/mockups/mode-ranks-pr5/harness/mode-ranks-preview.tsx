import { render } from "preact";
import "../board/pieces.css";
import "../styles.css";
import "../board-size.css";
import "../game-frame.css";
import { CROWD_SETTINGS, DEFAULT_SETTINGS, modeRankSettings, rankView, type RankChange, type RankView } from "@chessroyale/core";
import { loadAccount } from "../account.ts";
import { watchTheme } from "../theme.ts";
import { CrowdPodium, type PodRank } from "../components/Podium.tsx";
import { EndHeadline, EndRewards, type EndRp } from "../components/EndScreen.tsx";
import { SquadsResults } from "../screens/Squads.tsx";

/**
 * MOCKUP ONLY (mode ranks PR 5; not committed to main): the 50 v 50 podium and Squads' results with a made-up rank, from the real
 * components (CrowdPodium, EndHeadline, EndRewards and its RP slot and bar, SquadsResults) and made-up data. `?view=crowd|squads|states`,
 * `?case=` one of CASES. The API is faked by the Playwright script (notes/mockups/mode-ranks-pr5/shoot.spec.ts).
 */
const q = new URLSearchParams(location.search);
const CROWD = modeRankSettings("crowd");
const SQUADS = modeRankSettings("squads");
const at = (ladder: number | null, games: number, s = CROWD): RankView => rankView({ games, ladder }, s);
const GOLD_II_27 = 800 + 240 + 27;

/** The cases the results can be in: a gain, a loss, a division up, placements, the placing match, nobody to compare with, waiting. */
const CASES: Record<string, { rp: EndRp; pod: PodRank; label: string }> = {
  gain: {
    label: "A counted match: +18",
    rp: { change: { before: at(GOLD_II_27, 40), after: at(GOLD_II_27 + 18, 41), points: 18, placed: false }, now: null },
    pod: { big: "+18 RP", small: at(GOLD_II_27 + 18, 41).label, tone: "gain", color: at(GOLD_II_27, 40).color },
  },
  loss: {
    label: "A low finish among strong players: −6",
    rp: { change: { before: at(GOLD_II_27, 40), after: at(GOLD_II_27 - 6, 41), points: -6, placed: false }, now: null },
    pod: { big: "−6 RP", small: at(GOLD_II_27 - 6, 41).label, tone: "loss", color: at(GOLD_II_27, 40).color },
  },
  up: {
    label: "A division up: Gold II → Gold I",
    rp: { change: { before: at(800 + 240 + 70, 40), after: at(800 + 320 + 4, 41), points: 14, placed: false }, now: null },
    pod: { big: "+14 RP", small: at(800 + 320 + 4, 41).label, tone: "gain", color: at(800, 40).color },
  },
  placement: {
    label: "A placement match (2 of 3)",
    rp: { change: { before: at(null, 1), after: at(null, 2), points: null, placed: false }, now: null },
    pod: { big: "2/3", small: "Placement", tone: "none" },
  },
  placed: {
    label: "The match that places you",
    rp: { change: { before: at(null, 2), after: at(1205, 3), points: null, placed: true }, now: null },
    pod: { big: "Placed!", small: at(1205, 3).label, tone: "gain", color: at(1205, 3).color },
  },
  alone: {
    label: "Nobody else to compare with",
    rp: { change: null, now: at(GOLD_II_27, 40) },
    pod: { big: "0 RP", small: "No other players", tone: "none" },
  },
  waiting: {
    label: "Still writing the rank",
    rp: { change: undefined, now: at(GOLD_II_27, 40) },
    pod: { big: "… RP", small: "Updating…", tone: "none" },
  },
};
const pick = CASES[q.get("case") ?? "gain"] ?? CASES.gain!;

// ---- 50 v 50 ----

const NAMES = ["Kestrel", "Marlowe", "Juniper", "Tobias", "Quill", "Harper", "Rowan", "Sable", "Ines", "Dashiell", "Wren", "Otto", "Lark", "Beck"];
function fakeMatch() {
  const rows = Array.from({ length: 100 }, (_, i) => {
    const place = i + 1;
    const you = place === 7;
    return {
      id: `p${place}`,
      uid: `u${place}`,
      name: you ? "Hunter" : place <= NAMES.length ? NAMES[i]! : `Player${100 + place}`,
      isYou: you,
      isBot: place % 9 === 0,
      team: place % 2 ? "w" : "b",
      placement: place,
      perMove: 0.31 + place * 0.019,
      outAtMove: place <= 2 ? null : place <= 8 ? 52 - place : 40 - Math.floor(place / 4),
      look: {},
    };
  });
  const settings = { ...DEFAULT_SETTINGS, ...CROWD_SETTINGS } as never;
  return {
    settings,
    standings: () => rows,
    slots: () => [{ fen: "6k1/5ppp/8/8/8/8/5PPP/3R2K1 b - - 0 54" }],
    totalPlayers: 100,
  } as never;
}

function CrowdView() {
  const xp = { before: 1180, after: 1310, levelBefore: 9, levelAfter: 9, parts: [{ label: "Match", xp: 90 }, { label: "Top 10", xp: 40 }], coins: { play: 18, bonus: 5, parts: [{ label: "Top 10", coins: 5 }], step: 0, today: { play: 86, bonus: 40 } } };
  return (
    <div class="screen results mm-screen es-screen">
      <div class="results-top">
        <EndHeadline title="Victory!" line="7th of 100" tone="win" />
        <EndRewards xp={xp as never} rp={pick.rp} middle={() => <CrowdPodium match={fakeMatch()} titles={{ winner: "p1", best: "p1" }} gameWinner="w" rank={pick.pod} />} />
      </div>
    </div>
  );
}

// ---- Squads ----

function fakeSquads() {
  const names = ["Hunter", "Maya", "Rook-E", "Jules"];
  const others = ["Kestrel", "Marlowe", "Juniper", "Tobias", "Quill", "Harper", "Rowan", "Sable", "Ines", "Dash", "Wren", "Otto", "Lark", "Beck", "Cal", "Del", "Emrys", "Fenn", "Gid", "Hollis", "Ivo", "Jess", "Kit", "Lucan", "Mira", "Nell", "Orin", "Pip"];
  const players: object[] = [];
  const squads = Array.from({ length: 8 }, (_, id) => {
    const seats = Array.from({ length: 4 }, (_, k) => {
      const pid = `s${id}p${k}`;
      const bot = id === 2 ? k === 3 : (id + k) % 3 === 2;
      players.push({ id: pid, uid: bot ? null : `u${pid}`, name: bot ? `Bot ${["Ada", "Max", "Ivy", "Zed"][k]}` : id === 2 ? names[k]! : others[(id * 4 + k) % others.length]!, isBot: bot });
      return pid;
    });
    const placement = id === 5 ? 1 : id === 2 ? 2 : id === 0 || id === 7 ? 3 : 5;
    return { id, seats, placement };
  });
  const win = (a: number, b: number, w: number) => ({ squads: [a, b], winner: w, state: "over", points: w === a ? [2, 1] : [1, 2], how: "score" });
  const bracket = [
    { key: "r0m0", round: 0, index: 0, format: "relay", ...win(0, 1, 0) },
    { key: "r0m1", round: 0, index: 1, format: "relay", ...win(2, 3, 2) },
    { key: "r0m2", round: 0, index: 2, format: "relay", ...win(4, 5, 5) },
    { key: "r0m3", round: 0, index: 3, format: "relay", ...win(6, 7, 7) },
    { key: "r1m0", round: 1, index: 0, format: "pairs", ...win(0, 2, 2) },
    { key: "r1m1", round: 1, index: 1, format: "pairs", ...win(5, 7, 5) },
    { key: "r2m0", round: 2, index: 0, format: "final", ...win(2, 5, 5) },
  ];
  const lobby = { phase: "results", squads, players, bracket, test: false, wallets: [] };
  return {
    lobby,
    code: "MOCK1",
    myId: "s2p0",
    mySquad: squads[2],
    placed: { squadId: 2, placement: 2, crates: 1 },
    matches: new Map(),
  } as never;
}

function SquadsView() {
  (window as unknown as { __mockRp: EndRp }).__mockRp = q.get("case")
    ? pick.rp
    : { change: { before: at(GOLD_II_27, 22, SQUADS), after: at(GOLD_II_27 + 15, 23, SQUADS), points: 15, placed: false } as RankChange, now: null };
  return <SquadsResults client={fakeSquads()} actions={{ onAgain: () => undefined, onHome: () => undefined, party: false } as never} />;
}

// ---- Every state of the podium's box, side by side ----

function States() {
  const row = (k: string) => {
    const c = CASES[k]!;
    return (
      <div class="mk-state" key={k}>
        <p class="mk-state-label">{c.label}</p>
        <div class="pod-you">
          <span class="pod-you-place">7th</span>
          <span class="pod-you-mid">
            <span>
              <strong>You</strong>
              <span class="muted"> · out at move 45</span>
            </span>
            <span class="muted">0.44 a move</span>
          </span>
          <span class={`pod-rp pod-rp-on ${c.pod.tone}`}>
            <strong>{c.pod.big}</strong>
            <span class="small" style={c.pod.color ? { color: c.pod.color } : undefined}>
              {c.pod.small}
            </span>
          </span>
        </div>
      </div>
    );
  };
  return (
    <div class="mk-states">
      <h2 class="mk-states-title">The podium's rank box, every case</h2>
      {Object.keys(CASES).map(row)}
    </div>
  );
}

const CSS = `
.pod-rp.pod-rp-on { opacity: 1; color: var(--text, inherit); min-width: 92px; text-align: right; }
.pod-rp.pod-rp-on.gain strong { color: #2fae5e; }
.pod-rp.pod-rp-on.loss strong { color: #e0524a; }
.pod-rp.pod-rp-on .small { white-space: nowrap; font-weight: 700; }
.mk-states { max-width: 420px; margin: 0 auto; padding: 16px; display: grid; gap: 10px; }
.mk-states-title { font: 800 18px Archivo, system-ui, sans-serif; text-align: center; margin: 4px 0 6px; }
.mk-state-label { margin: 0 0 4px; font: 600 13px system-ui; opacity: .7; text-align: center; }
`;

watchTheme();
const style = document.createElement("style");
style.textContent = CSS;
document.head.appendChild(style);
void loadAccount().finally(() => {
  const view = q.get("view") ?? "crowd";
  render(view === "squads" ? <SquadsView /> : view === "states" ? <States /> : <CrowdView />, document.getElementById("app")!);
});
