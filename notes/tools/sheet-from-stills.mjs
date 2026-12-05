// Composes labeled stills into one sheet at half scale (as scripts/key-sizes.mjs's sizesSheet): node sheet.mjs <out.png> <label>=<file>:<cssWidth> ...
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
const require = createRequire(process.cwd() + "/package.json");
const { chromium } = require("playwright");
const [out, ...cells] = process.argv.slice(2);
const browser = await chromium.launch({ executablePath: "/opt/pw-browsers/chromium_headless_shell" });
const page = await browser.newPage({ viewport: { width: 2600, height: 800 } });
const html = cells
  .map((c) => {
    const [label, rest] = c.split("=");
    const [file, w] = rest.split(":");
    return `<figure><figcaption>${label}</figcaption><img src="data:image/png;base64,${readFileSync(file).toString("base64")}" style="width:${Number(w) / 2}px"></figure>`;
  })
  .join("");
await page.setContent(
  `<body style="margin:0;padding:16px;background:#222;font:600 14px system-ui;color:#eee;display:flex;flex-wrap:wrap;gap:16px;align-items:flex-start">${html}</body><style>figure{margin:0}figcaption{margin-bottom:6px;max-width:260px}img{display:block;border:1px solid #555}</style>`,
);
await page.screenshot({ path: out, fullPage: true });
await browser.close();
