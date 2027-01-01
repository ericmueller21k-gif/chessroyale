import re
p='packages/app/test/boss-clock.test.ts'; s=open(p).read()
i=s.index('  it("a real battle (no test switch'); j=s.index('  it("disposed mid-move', i)
b=s[i:j]
body=b[b.index('=> {')+4:b.rindex('}, 60_000);')]
body=body.replace('expect(m.phase.kind).toBe("play");','if (m.phase.kind !== "play") { const f = m.runner.boards?.[0]?.fen ?? (m.runner as any).state?.boards?.[0]?.fen; out.push(`seed ${seed} move ${move} tested ${tested} ${m.phase.kind} ${f}`); break; }',1)
body=re.sub(r'expect\(tested, .*\n\s*expect\(beats.length\).*','if (!tested) out.push(`seed ${seed} never tested`); m.dispose();',body)
new='  it("PROBE", async () => {\n const out: string[] = []; for (let seed = 1; seed <= 600; seed++) { let a = seed * 7919; vi.spyOn(Math, "random").mockImplementation(() => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; });\n try {'+body+'\n } catch (e) { out.push(`seed ${seed} threw ${String(e).slice(0,120)}`); } }\n vi.restoreAllMocks(); require("node:fs").writeFileSync(process.env.PROBE_OUT!, out.join("\\n")+"\\ndone\\n"); }, 900_000);\n'
open('packages/app/test/zz-probe.test.ts','w').write(s[:i]+new+s[j:])
