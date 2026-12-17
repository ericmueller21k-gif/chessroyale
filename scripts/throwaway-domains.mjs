#!/usr/bin/env node
/**
 * Rewrites packages/server/src/throwaway-domains.ts (Dec 17; docs/decisions/2026-12-17-throwaway-emails.md) from a copy of the
 * disposable-email-domains project's list: its `disposable_email_blocklist.conf` (one domain a line), or the `__init__.py` of its Python
 * package on PyPI (`disposable-email-domains`: `pip download disposable-email-domains --no-deps`, then unzip the wheel; the domains are the
 * quoted strings of its `blocklist`). Nothing in the copy is run: it's read as text.
 *
 *   node scripts/throwaway-domains.mjs <the list's file> "<where it came from, e.g. PyPI disposable-email-domains 0.0.304, Dec 15, 2026>"
 *
 * Keeps each lowercase name of letters, digits, dots and hyphens with at least one dot, once each, sorted; then run the server's test
 * (`npx vitest run packages/server/test/throwaway-emails.test.ts`): it checks well-known real providers are still allowed and the size.
 * The privacy relays (throwaway-emails.ts PRIVACY_RELAYS) are never refused, whatever this list names: nothing to take out by hand.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const [file, source] = process.argv.slice(2);
if (!file || !source) {
  console.error('Usage: node scripts/throwaway-domains.mjs <list file> "<source>"');
  process.exit(1);
}
const text = readFileSync(file, "utf8");
const block = text.includes("blocklist = {") ? text.split("blocklist = {")[1].split("}")[0] : null;
const raw = block ? [...block.matchAll(/'([^'\n]*)'|"([^"\n]*)"/g)].map((m) => m[1] ?? m[2]) : text.split("\n").filter((l) => !l.trim().startsWith("#"));
const domains = [...new Set(raw.map((d) => d.trim().toLowerCase()).filter((d) => /^[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(d)))].sort();
if (domains.length < 1000) {
  console.error(`Only ${domains.length} domains found in ${file}: is it the right file?`);
  process.exit(1);
}
const out = join(dirname(fileURLToPath(import.meta.url)), "..", "packages", "server", "src", "throwaway-domains.ts");
writeFileSync(
  out,
  `/**
 * Throwaway email domains (Dec 17; docs/decisions/2026-12-17-throwaway-emails.md): an address at one of these, or under one, can't make an
 * account by an emailed code (throwaway-emails.ts). ${domains.length} domains, one a line, sorted. Made by scripts/throwaway-domains.mjs;
 * never edited by hand: to refresh, run it on a newer copy of the list (its comment says how to get one).
 *
 * Source: ${source}. The list is the disposable-email-domains project's (github.com/disposable-email-domains/disposable-email-domains,
 * which states CC0 1.0), as mirrored by its Python package \`disposable-email-domains\`, under the MIT License, whose notice follows.
 *
 * The MIT License (MIT). Copyright (c) 2016 Dustin Ingram. Permission is hereby granted, free of charge, to any person obtaining a copy of
 * this software and associated documentation files (the "Software"), to deal in the Software without restriction, including without
 * limitation the rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of the Software, and to permit
 * persons to whom the Software is furnished to do so, subject to the following conditions: The above copyright notice and this permission
 * notice shall be included in all copies or substantial portions of the Software. THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY
 * KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND
 * NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN
 * ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
 * SOFTWARE.
 */
export const THROWAWAY_DOMAINS = \`
${domains.join("\n")}
\`;
`,
);
console.log(`${out}: ${domains.length} domains`);
