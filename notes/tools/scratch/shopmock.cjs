const { chromium } = require("playwright");
(async () => { const b = await chromium.launch(); const D="/tmp/claude-0/s/881837694579/scratchpad/";
  await Promise.all([["phone",390,844],["small",360,640],["laptop",1366,768]].map(async([n,w,h])=>{ const c=await b.newContext({viewport:{width:w,height:h},deviceScaleFactor:2}); const p=await c.newPage();
    await p.goto("http://localhost:5417/tower-shop-mock.html",{timeout:60000}); await p.waitForSelector(".keep canvas"); await p.evaluate(()=>document.fonts.ready); await p.waitForTimeout(900);
    console.log(n, await p.evaluate(()=>[document.querySelector(".bag").getBoundingClientRect().bottom, innerHeight].join("/")));
    await p.screenshot({path:D+"shopmock-"+n+".png"}); })); await b.close(); })().catch(e=>{console.log(String(e).slice(0,400));process.exit(1)});
