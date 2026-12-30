import { useLayoutEffect } from "preact/hooks";
import { BoardFoot } from "../board-foot.ts";
import { useRedrawOn } from "../hooks.ts";
import { GameFrame, type FrontNav } from "../components/FrontMenu.tsx";
import { championFile, useBattleChampion } from "../champion-load.ts";
import { game } from "../lazy-game.ts";
import { demoMusic, themeKnown } from "../music.ts";
import type { SoloMatch } from "../solo.ts";

type Screens = NonNullable<Awaited<ReturnType<typeof game.preload>>>;
let screens: Screens | null = null;
/** A battle's screens, for a part's `load`. */
export async function loadBattle(): Promise<Screens> {
  const [m] = await Promise.all([game.preload(), championFile.load()]);
  if (!m) throw new Error("The match's screens didn't load");
  return (screens = m);
}

const noop = () => undefined;
const NO_NAV: FrontNav = { home: noop, chessTown: noop, soloBoss: noop, friends: noop, quests: noop, shop: noop, inventory: noop, profile: noop, settings: noop, friendsList: noop, ladder: noop, handbook: noop, events: noop };

/**
 * A scripted battle (solo-demo.ts) on the game's own screens, in the frame App.tsx gives a battle alone, with its boss's music from his entrance's
 * end to the battle's (App.tsx `musicBattle`; Eric, Dec 26). `song` is the same for every match the script makes of it.
 */
export function BattleView({ match, song }: { match: SoloMatch; song: unknown }) {
  useRedrawOn(match);
  useLayoutEffect(() => {
    const p = match.phase;
    const boss = p.kind === "boss" ? p.boss : match.boss;
    const floor = match.tower;
    const theme = floor ? floor.music(themeKnown()) : boss?.id;
    demoMusic(boss && !boss.result && theme && p.kind !== "results" ? { key: song, boss: theme, live: !(p.kind === "boss" && (p.intro || p.loading)), ...(floor ? { playlist: [theme, ...floor.bosses] } : {}) } : null);
  });
  useLayoutEffect(() => () => demoMusic(null), []);
  const ready = useBattleChampion(true);
  const S = screens;
  const p = match.phase;
  if (!S || !ready || !match.runner) return null;
  const key = "board" in p ? `${p.board.id}:${p.board.generation}:${p.board.ply}` : p.kind;
  const screen =
    p.kind === "boss" ? <S.BossScreen key="boss" match={match} boss={p.boss} until={p.until} thinking={p.thinking} intro={p.intro} lights={p.lights} rush={p.rush} dodge={p.dodge} stack={p.stack} fall={p.fall} timeUp={p.timeUp} />
    : p.kind === "play" ? <S.PlayScreen key={key} match={match} board={p.board} startsAt={p.startsAt} deadline={p.deadline} allowedMs={p.allowedMs} clock={p.clock} strike={p.strike} still={p.still} />
    : p.kind === "scoring" ? <S.PlayScreen key={key} match={match} board={p.board} deadline={0} picked={p.move} strike={p.strike} />
    : p.kind === "reveal" ? <S.CrowdReveal key={key} match={match} mine={p.mine} board={p.board} until={p.until} />
    : null;
  return (
    <GameFrame nav={NO_NAV}>
      <div class="arena">
        <div class="tower-space" aria-hidden="true" />
        {screen}
        <BoardFoot />
      </div>
    </GameFrame>
  );
}
