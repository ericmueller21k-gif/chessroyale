const { chromium } = require("playwright");
(async()=>{const b=await chromium.launch();
const sets={pagesOnly:[/^\/(terms|privacy|refunds|prices|contact)$/],plusAssets:[/^\/(terms|privacy|refunds|prices|contact)$/,/^\/assets\//],plusFonts:[/^\/(terms|privacy|refunds|prices|contact)$/,/^\/(assets|fonts)\//]};
await Promise.all(Object.entries(sets).flatMap(([n,ok])=>["terms","privacy","refunds","prices","contact"].map(async(pg)=>{const c=await b.newContext({viewport:{width:1366,height:768},serviceWorkers:"block"});const p=await c.newPage();const blocked=new Set();
await p.route("**/*",r=>{const u=new URL(r.request().url());if(ok.some(x=>x.test(u.pathname)))return r.continue();blocked.add(u.pathname);return r.fulfill({status:302,headers:{location:"https://login.invalid/"}})});
await p.goto("http://localhost:5404/"+pg).catch(()=>{});await p.waitForTimeout(7000);
const t=(await p.evaluate(()=>document.body.innerText)).trim();console.log(n,pg,t.length,JSON.stringify(t.slice(0,70)),p.url(),[...blocked].slice(0,9).join(" "));if(n!=="pagesOnly"&&(pg==="terms"||pg==="prices"))await p.screenshot({path:`/tmp/claude-0/s/881837694579/scratchpad/pub-${n}-${pg}.png`});await c.close()})));await b.close()})();
