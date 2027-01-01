const { chromium } = require("playwright");
(async () => {
  const b = await chromium.launch(); const D="/tmp/claude-0/s/881837694579/scratchpad/";
  for (const [n,w,h,m] of [["phone",390,844,1],["laptop",1366,768,0]]) {
    const c = await b.newContext({viewport:{width:w,height:h},deviceScaleFactor:2,hasTouch:!!m,isMobile:!!m}); const p = await c.newPage();
    await p.goto("http://localhost:5417/tower-shop-preview.html?items=extra-time,crystal-ball,queens-return&held=extra-pawn,dice-block&tickets=240"+(m?"":"&top=0"),{waitUntil:"load",timeout:60000});
    await p.waitForSelector(".tws[data-ready]",{timeout:30000}); await p.waitForTimeout(1200);
    await p.screenshot({path:D+"shopnow-"+n+".png"}); await c.close();
  }
  await b.close();
})().catch(e=>{console.log(String(e).slice(0,500));process.exit(1)});
