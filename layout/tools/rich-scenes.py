"""Lets the test pages (/?scene=…) show a game's fullest rewards: python3 rich-scenes.py <checkout>, before its build. Never commit what it changes.
A tool then puts window.__rich in the page before it loads: {xp, quests, names, challenges, unranked}. Without it every page is as it was."""
import sys, pathlib
src = pathlib.Path(sys.argv[1]) / "packages/app/src"
def edit(name, pairs):
    f = src / name; t = f.read_text()
    for a, b in pairs:
        assert t.count(a) == 1, (name, a, t.count(a)); t = t.replace(a, b)
    f.write_text(t)
R = "(globalThis as any).__rich"
edit("scene-views.tsx", [
    ("function sampleXp(won: boolean): XpGrant {\n", f"function sampleXp(won: boolean): XpGrant {{\n  if ({R}?.xp) return {R}.xp;\n"),
    ('const CROWD_NAMES = [', f'const CROWD_NAMES: string[] = {R}?.names ?? ['),
    ('name: "Knightowl", look: etch', f'name: CROWD_NAMES[0]!, look: etch'),
    ("    sceneGame(m, sampleXp(won));\n    return m;\n  });\n  return <ResultsScreen match={match} placement={(match", f"    if ({R}?.match) Object.assign(m, {R}.match);\n    sceneGame(m, sampleXp(won));\n    return m;\n  }});\n  return <ResultsScreen match={{match}} placement={{(match"),
])
edit("quests.ts", [("export function questRowsBy(grant: object | null): Promise<QuestRow[]> {\n", f"export function questRowsBy(grant: object | null): Promise<QuestRow[]> {{\n  if ({R}?.quests) return Promise.resolve({R}.quests);\n")])
