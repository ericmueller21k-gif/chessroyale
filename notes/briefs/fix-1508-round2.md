# #1508 fix round 2 (Opus xhigh, full lane; branch claude/fairplay-flat-unvouch, head 9a49cf6)

From the delta re-review (Dec 18, 02:36):

**S1 (must fix). A judge can drop and reconnect over and over, pulling a new device onto its job each time.** lobby.ts:4479 (resendJudgeWork re-adds it), lobby.ts:4498 (judgeGone calls replaceJudge whenever no board is in). Job [A,H]; A drops, C replaces it [H,C]; A returns and is re-added [H,C,A]; A drops again, D is drawn... A colluder cycles until its buddy B is drawn, then A and B answer first and H is trimmed (4591), so the pair's first job goes unaudited 80% of the time. And in a Crowd mass close every returning device recomputes the job.
Fix: re-add a returning device (4479) and accept `back` (4554) only while `t.judges.length < t.want`. In settleTask's mayReturn branch (4640), before waiting, give the job to a connected device from mayReturn (push, io.send, leave `sent` alone), so a device that came back while the job was full isn't stranded. Update judges-audit.test.ts:711-712 (mass close: judges == tried), and add a test for the drop/return/drop cycle.

**S2. Stale PR body and no key-size sheet.** Rewrite "No text changed", the "hub's call" follow-up and "+10 lines". UNSCORED_LINE is player-visible: add an online results scene to scenes.ts (Classic or Crowd results with `unscored`) and shoot the sheet, or state why not.

**Nits, same round:** N1, one clause in the decision note and engine.md: the line shows only on the unvouched path (a friends' lobby or no engine server), while public matches show UNAUDITED_LINE. N2: leave the null-pick members out of the board's people (lobby.ts:4650). N3, optional one-line tests: a third device answering on the plain job id is refused; an answer after settle; the app shows UNSCORED_LINE.

**Pre-existing, follow-up only:** P1 the one-answer path (useAlone, 4609) still fails closed at once on a blip; P2 `.results-unranked` is 34em wide, not --es-col (eric.md:108).

Then a delta re-review (fresh helper).
