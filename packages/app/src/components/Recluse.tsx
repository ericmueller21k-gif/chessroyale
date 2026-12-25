import { t as say } from "../i18n/index.ts";
import { ultimate } from "../boss-words.ts";
import { useLayoutEffect } from "preact/hooks";
import { BOSS_POWERS } from "@chessroyale/core";
import { RECLUSE_FX, bulletIncrementAt, kingHelpBlocked } from "@chessroyale/chess";
import { drawAhead } from "../characters/drawn.ts";
import { RECLUSE, RECLUSE_BUST, coated } from "../characters/recluse.ts";
import { RECLUSE_CUTSCENE } from "../characters/recluse-ages.ts";
import { RECLUSE_CHANGE, RECLUSE_CHANGE_BOOK, RECLUSE_CHANGE_KID } from "../characters/recluse-transform.ts";
import { lazyTable, type Character } from "../characters/sprite.ts";
import { RECLUSE_LINES } from "../characters/recluse-lines.ts";
import { animLength, cueAt } from "../characters/power-art.ts";
import type { BossView } from "../game.ts";
import { hisHelper } from "../champion-on.ts";
import { kingSay } from "../godKing.ts";
import { warmSounds } from "../sound.ts";
import { CRITICAL, bossVoice } from "../speech.tsx";
import { prewarmSprite } from "./BossEffect.tsx";
import { figureLoop, playInPlace } from "./BossCharacter.tsx";
import { hash, type BossUi, type KitMoment, type MomentProps } from "./PowerParts.tsx";
import { resetGrowing } from "./RecluseChild.ts";
import { notTwice } from "../characters/said.ts";

/**
 * The Hidden Boss on screen (his rules: packages/chess/src/bosses/recluse.ts; an admin's Boss alone, and the Crowd's boss
 * final for everyone, solo and online):
 * - **The bullet clock** (his ultimate, no warning): where he stands (his bust in a phone's boss bar, his whole figure by
 *   the board on a computer) he consults the red book, then opens it like a spell book, its pages glowing and turning,
 *   his hair in the wind, laughing; holds the spell; slams it shut. His line as it begins; "BULLET!" as the book falls
 *   open. From then on the dock says "Bullet" with the time left in your bank on every move (Play.tsx).
 * - **He adds time per move** (Eric, Oct 14), a few moves into it (`bulletPlus`): his line as he consults the book, then
 *   "+10 s a move from now on" across the board's middle until your clock starts; the dock's "Bullet 1+10" from then on.
 * - **The God King's help blocked** (his passive): tapping the God King's move or strike, the help doesn't come but the
 *   charge is spent as if it had (SoloMatch.callKing; online NetMatch.callKing, the lobby spending it); he slams the book
 *   shut and mocks it, and the God King says his help won't take hold (on the device that tried: the others see the
 *   charge gone).
 * All of it where he stands (playInPlace): he never steps onto the board.
 */

/** The bullet clock's moment where he stands: the book consulted, opened like a spell book, the spell held, slammed shut. */
export const BULLET_ANIMS = ["consult", "spellbook", "spellLoop", "spellClose"] as const;
/** Its beats (ms into the moment): "BULLET!" as the book falls open (spellbook's `open`), for BOSS_BANNER.ms; its runs' end. */
export const BULLET = lazyTable(() => {
  const a = RECLUSE.anims;
  const bannerAt = animLength(a.consult!) + (cueAt(a.spellbook!, "open") ?? 0);
  return { bannerAt, runMs: BULLET_ANIMS.reduce((t, n) => t + animLength(a[n]!), 0) };
});

/** The bullet clock is on: his ultimate has come (to the end of the battle). */
export const bulletOn = (boss: Pick<BossView, "powers" | "result"> | null | undefined): boolean =>
  !!boss?.powers && boss.powers.ultimate === "bullet" && boss.powers.ultAt !== null && boss.powers.ultAt !== undefined && !boss.result;

/** The increment on the bullet clock now (seconds a move adds to your bank): 0 before he adds it, or off the bullet clock. */
export const bulletIncrementOn = (boss: Pick<BossView, "powers" | "result"> | null | undefined): number =>
  bulletOn(boss) ? bulletIncrementAt(boss!.powers!.turn, boss!.powers!.ultAt) : 0;

/** The bullet clock as a chess time control: "1+10" (the bank in minutes, plus the increment), once he has added one. */
export const bulletControl = (inc: number): string => `${Math.round((BOSS_POWERS.bulletBankSeconds / 60) * 100) / 100}+${inc}`;

/** The God King's help doesn't work against this boss (the Hidden Boss's passive). */
export const kingBlocked = (boss: Pick<BossView, "id"> | null | undefined): boolean => kingHelpBlocked(boss);

/** Starts a run of his animations where he stands, once per moment (a moment's view draws this). */
function InPlace({ runKey, anims, since }: { runKey: string; anims: readonly string[]; since: number }) {
  useLayoutEffect(() => playInPlace(runKey, anims, since), [runKey]);
  return null;
}

function bulletMoment({ moment, banner }: MomentProps) {
  return (
    <div class="power-moment pm-bullet pm-stay">
      <InPlace runKey={moment.key} anims={BULLET_ANIMS} since={moment.at} />
      {banner(say("boss.bullet"), say("boss.noAddedTime"), "rage", Infinity, BULLET.bannerAt)}
    </div>
  );
}

/**
 * He adds time per move (`bulletPlus`): as its moment begins he consults the book and says so (his line, BULLET_PLUS
 * lines); from `textAt` to its end, the increment across the board's middle, gone as your clock starts.
 */
export const BULLET_PLUS = { anims: ["consult"] as const, textAt: 500, text: () => say("boss.plusFromNow", { n: BOSS_POWERS.bulletIncrementSeconds }) };

function bulletPlusMoment({ moment, t }: MomentProps) {
  return (
    <div class="power-moment pm-bullet-plus pm-stay">
      <InPlace runKey={moment.key} anims={BULLET_PLUS.anims} since={moment.at} />
      {t >= BULLET_PLUS.textAt && (
        <div class="rc-plus" role="status" style={{ "--rc-plus-ms": `${RECLUSE_FX.bulletPlus - BULLET_PLUS.textAt}ms` }}>
          {BULLET_PLUS.text()}
        </div>
      )}
    </div>
  );
}

let mocks = 0;
/**
 * The God King's help tried against him (his move or his strike, from the dock): it doesn't come (the charge is spent
 * all the same: SoloMatch.callKing). He slams the book shut and mocks it (his lines in turn), and the God King says his
 * help won't take hold.
 */
export function mockKingHelp(boss: BossView): void {
  const n = mocks++;
  const key = `${boss.id}:${boss.startMove}:mock:${boss.crowdMoves}:${n}`;
  // (Phase 2, revived: the same slam with his hair in the wind.)
  playInPlace(key, [figureLoop() === "idle2" ? "slam2" : "slam"]);
  bossVoice.say(hisHelper(RECLUSE_LINES.mock[n % RECLUSE_LINES.mock.length]!), key, CRITICAL);
  kingSay("foeBlocked", key);
}

/**
 * His phase change's frames drawn ahead, a slice each animation frame, from when his battle shows (it comes only once he's beaten,
 * minutes later), so none stalls a slow phone the first time it shows (.claude/LESSONS.md: "A stall the first time an effect
 * shows"): his cutscene's first frames, his transformation's (the man, the child, the book), then his final form where he stands (the
 * bust's and the figure's phase 2 idle and ultimate; the figure's results, beaten or laughing); and its sounds, made ahead in the
 * sound worker. (Into BossEffect's frame cache, the one BossCharacter draws from too.)
 */
export function prewarmRecluse(side: "w" | "b"): void {
  if (!drawAhead(`recluse:${side}`)) return;
  const frames = (ch: Character, names: readonly string[]) => names.flatMap((n) => ch.anims[n]?.frames ?? []);
  // (In his final form: each frame numbered within its own animation, as BossCharacter numbers it (it turns his helix).)
  const worn = (ch: Character, names: readonly string[]) => names.flatMap((n) => (ch.anims[n]?.frames ?? []).map((f, i) => coated(f, i)));
  // (His cutscene's first frames: the man alone in the light, the child's poof, drop and landing.)
  const SCENE = ["idle", "poof", "drop", "land"];
  const CHANGE = Object.keys(RECLUSE_CHANGE.anims);
  // (In his final form where he stands: phase 2's idle and the spellbook as he's beaten on all four; on the results, beaten (and
  // slumped) or laughing.)
  const SUITED = ["idle2", "spellbook2", "spellLoop2", "spellClose2"];
  const SUITED_RESULTS = ["collapse", "collapseLoop", "laugh"];
  // One after another, in the order they show, so only one slice of drawing ahead is ever at work in a frame.
  prewarmSprite(RECLUSE_CUTSCENE, frames(RECLUSE_CUTSCENE, SCENE), undefined, () =>
    prewarmSprite(RECLUSE_CHANGE, frames(RECLUSE_CHANGE, CHANGE), undefined, () =>
      prewarmSprite(RECLUSE_CHANGE_KID, frames(RECLUSE_CHANGE_KID, ["together"]), undefined, () =>
        prewarmSprite(RECLUSE_CHANGE_BOOK, frames(RECLUSE_CHANGE_BOOK, ["glow"]), undefined, () =>
          prewarmSprite(RECLUSE_BUST, worn(RECLUSE_BUST, SUITED), undefined, () => prewarmSprite(RECLUSE, worn(RECLUSE, [...SUITED, ...SUITED_RESULTS]))),
        ),
      ),
    ),
  );
  warmSounds(["recluseSpark", "recluseArc", "bannerStart"]);
}

export const RECLUSE_UI = {
  id: "recluse",
  ultimate: ultimate("boss.ultBullet"),
  moments: {
    bullet: { order: 2, kit: "ultimate" as KitMoment, view: bulletMoment },
    // (His line, one of RECLUSE_LINES.bulletPlus by the battle, said as it begins; it cuts in, as his ultimate's does.)
    bulletPlus: {
      order: 3,
      kit: "ultimate" as KitMoment,
      line: (_kit, m) => notTwice(RECLUSE_LINES.bulletPlus, m.key, hash(m.key)),
      view: bulletPlusMoment,
    },
  },
  // (His phase change: his rage, his leap onto the board, the book thrown down, the chant.)
  prewarm: (ch, boss) => {
    if (ch.id === "recluse") prewarmRecluse(boss.crowdSide);
  },
  // (His child's growing figure: its run forgotten.)
  reset: () => resetGrowing(),
} satisfies BossUi;
