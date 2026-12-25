# Waits for Eric's OK: one line in `e2e/town-chat.spec.ts` (guards his typing rule)
Line 39, `const run = Date.now().toString(36).slice(-5);`, ends chat lines with random letters the chat filter now and then refuses (about 1 run in 2,000). It becomes
`const run = plainTag(5, { chat: [each text a \`${run}\` ends in that file] });` with the import from `./plain-tag.ts`. No check changes. Goes with the three guard fixes he was already asked about.
