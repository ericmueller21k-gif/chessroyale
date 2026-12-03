"""Delta review of PR 1195: apply one mutation at a time (exact string replace), run the tests, restore. Usage: python3 -I mutate.py"""
import subprocess, sys, pathlib
ROOT = pathlib.Path(__file__).resolve().parent.parent
TESTS = ["packages/server/test/duel-queue.test.ts", "packages/server/test/duel-do.test.ts", "packages/server/test/ranked-audit.test.ts",
         "packages/server/test/matchmaker.test.ts", "packages/core/test/ranked.test.ts", "packages/server/test/fairplay.test.ts",
         "packages/server/test/residents.test.ts", "packages/server/test/engine-pool.test.ts"]
M = [
 ("S1 restore on start dropped", "packages/server/src/matchmaker.ts", "if (now - p.at <= PLAYING_KEEP_MS) this.q.rememberPlaying(", "if (false) this.q.rememberPlaying("),
 ("S1 stale key on start kept", "packages/server/src/matchmaker.ts", "else await ctx.storage.delete(key);", "else void 0;"),
 ("S1 put at seating dropped", "packages/server/src/matchmaker.ts", "for (const t of tickets) await this.ctx.storage.put(playingKey(view(t).uid), { code, at })", "for (const t of [] as Ticket[]) await this.ctx.storage.put(playingKey(view(t).uid), { code, at })"),
 ("S1 delete on forget dropped", "packages/server/src/matchmaker.ts", "void this.ctx.storage.delete(playingKey(uid)).catch(() => undefined);", "void 0;"),
 ("S1 sweep at seating dropped", "packages/server/src/matchmaker.ts", "for (const uid of this.q.takeForgottenPlaying()) if (!this.q.playingOf(uid)) await", "for (const uid of [] as string[]) if (!this.q.playingOf(uid)) await"),
 ("S1 sweep ignores a newer game", "packages/server/src/matchmaker.ts", "for (const uid of this.q.takeForgottenPlaying()) if (!this.q.playingOf(uid)) await", "for (const uid of this.q.takeForgottenPlaying()) if (true) await"),
 ("S1 forget's newer-game guard dropped", "packages/server/src/matchmaker.ts", "if (this.q.playingOf(uid) !== code) return;\n    this.q.forgetPlaying", "this.q.forgetPlaying"),
 ("S1 expire doesn't report", "packages/server/src/queue.ts", "this.forgottenPlaying.push(uid);", "void 0;"),
 ("S1 rememberPlaying ignores at", "packages/server/src/queue.ts", "if ((this.playing.get(uid)?.at ?? -Infinity) < at) this.playing.set", "this.playing.set"),
 ("S1 phase over -> play", "packages/server/src/matchmaker.ts", 'status.phase !== "over"', 'status.phase === "play"'),
 ("S2 every ticket told", "packages/server/src/matchmaker.ts", "const fromTable = tickets.filter((t) => t.info?.town === true).map", "const fromTable = tickets.map"),
 ("S2 room marks both", "packages/server/src/duel-room.ts", "for (const c of told) this.r.delivered = { ...this.r.delivered, [c]: true };", "this.r.delivered = { w: true, b: true };"),
 ("S2 DO ignores told", "packages/server/src/duel-do.ts", 'core.townSeated((["w", "b"] as const).filter((c) => told.includes(players[c].uid)))', 'core.townSeated(["w", "b"])'),
 ("S3 throw not caught", "packages/server/src/matchmaker.ts", "await game.townSeated(fromTable).catch(() => false)", "await game.townSeated(fromTable)"),
 ("S4 flag after awaits", "packages/server/src/duel-do.ts", "      try {\n        ws.serializeAttachment({ ...attached, hello: true } satisfies Attached);\n      } catch {\n        // Already gone.\n      }\n      // Their chat packs", "      // Their chat packs"),
 ("S4 stale attached read", "packages/server/src/duel-do.ts", "if ((ws.deserializeAttachment() as Attached | null)?.hello) {", "if (attached.hello) {"),
 ("S5 core cap ignored", "packages/core/src/ranked.ts", "points = Math.max(pair?.fromNew !== undefined ? newCapped(capped, me, opp, pair.fromNew, s) : capped, 0 - ladder);", "points = Math.max(capped, 0 - ladder);"),
 ("S5 core cap on established opp too", "packages/core/src/ranked.ts", "return points > 0 && !isNewAccount(me.games, s) && isNewAccount(opp.games, s) ? Math.min(points, Math.max(0, s.newAccounts.pointsPerDay - fromNew)) : points;", "return points > 0 && !isNewAccount(me.games, s) ? Math.min(points, Math.max(0, s.newAccounts.pointsPerDay - fromNew)) : points;"),
 ("S5 core cap for new me too", "packages/core/src/ranked.ts", "return points > 0 && !isNewAccount(me.games, s) && isNewAccount(opp.games, s) ? Math.min(points, Math.max(0, s.newAccounts.pointsPerDay - fromNew)) : points;", "return points > 0 && isNewAccount(opp.games, s) ? Math.min(points, Math.max(0, s.newAccounts.pointsPerDay - fromNew)) : points;"),
 ("S5 server never passes fromNew", "packages/server/src/ranked.ts", "{ ...pair[c], fromNew: await newToday(sql, g.players[c], g) } : pair[c];", "pair[c] : pair[c];"),
 ("S5 newToday reads own games", "packages/server/src/ranked.ts", "${half(\"white\", \"b\")} UNION ALL ${half(\"black\", \"w\")}", "${half(\"white\", \"w\")} UNION ALL ${half(\"black\", \"b\")}"),
 ("S5 newToday < -> <=", "packages/server/src/ranked.ts", "json_extract(pre, '$.${opp}.g') < ?5", "json_extract(pre, '$.${opp}.g') <= ?5"),
 ("S5 newToday counts unrated", "packages/server/src/ranked.ts", "AND event IS NULL AND unrated IS NULL AND json_extract", "AND event IS NULL AND json_extract"),
 ("S5 newToday counts cup games", "packages/server/src/ranked.ts", "AND event IS NULL AND unrated IS NULL AND json_extract", "AND unrated IS NULL AND json_extract"),
 ("S5 newToday no end bound", "packages/server/src/ranked.ts", "ended_at > ?2 AND ended_at <= ?3 AND id != ?4\n       AND event", "ended_at > ?2 AND id != ?4\n       AND event"),
 ("S5 newToday no window start", "packages/server/src/ranked.ts", "ended_at > ?2 AND ended_at <= ?3 AND id != ?4\n       AND event", "ended_at <= ?3 AND id != ?4\n       AND event"),
 ("S5 newToday net (losses count)", "packages/server/src/ranked.ts", "SELECT MAX(0, COALESCE(${me}_points, 0)) AS p", "SELECT COALESCE(${me}_points, 0) AS p"),
 ("S6 nit1 retry recomputes", "packages/server/src/ranked.ts", "const was = row.unrated === 1;", "const was = unranked;"),
 ("M1 residents unranked again", "packages/server/src/ranked.ts", "const unranked = pairUnranked(pair.w);", "const unranked = pairUnranked(pair.w) || (await sql.first<{ n: number }>(\"SELECT COUNT(*) AS n FROM users WHERE resident = 1 AND id IN (?, ?)\", g.players.w, g.players.b))?.n === 1;"),
 ("M1 residents back on ladder", "packages/server/src/ranked-schema.ts", " UNION ALL SELECT id FROM users WHERE resident = 1 AND id IS NOT NULL)`;", ")`;"),
 ("Nit2 SHARED_MATCH one-sided window", "packages/server/src/fairplay.ts", "b.played_at BETWEEN a.played_at - ${RANK_PROTECTION.crowdMatchMs} AND a.played_at + ${RANK_PROTECTION.crowdMatchMs}", "b.played_at BETWEEN a.played_at AND a.played_at + ${RANK_PROTECTION.crowdMatchMs}"),
]
only = sys.argv[1:]
for name, path, old, new in M:
    if only and not any(o in name for o in only):
        continue
    f = ROOT / path
    src = f.read_text()
    n = src.count(old)
    if n != 1:
        print(f"SKIP  {name}: pattern found {n} times"); continue
    f.write_text(src.replace(old, new))
    try:
        r = subprocess.run(["npx", "vitest", "run", *TESTS], cwd=ROOT, capture_output=True, text=True, timeout=600)
        out = r.stdout + r.stderr
        fails = [l.strip() for l in out.splitlines() if l.strip().startswith(("×", "FAIL"))][:3]
        print(("CAUGHT  " if r.returncode else "SURVIVED") + f"  {name}" + ("   <- " + " | ".join(fails)[:300] if fails else ""), flush=True)
    finally:
        f.write_text(src)
