import { chromium } from "/home/user/chessroyale/node_modules/playwright/index.mjs";
const [S,out,only]=process.argv.slice(2); const b=await chromium.launch({executablePath:"/opt/pw-browsers/chromium"});
const jobs=[];for(const t of ["light","dark"])for(const s of ["home","player","give1","give2","give3","draw","requests"])for(const d of ["phone","computer"]){if(d==="computer"&&/give[23]/.test(s))continue;if(only&&!only.split(",").includes(s))continue;jobs.push([t,s,d])}
const run=async([t,s,d])=>{const ph=d==="phone";const c=await b.newContext({viewport:ph?{width:390,height:844}:{width:1366,height:768},deviceScaleFactor:2,isMobile:ph});const g=await c.newPage();await g.route("**/crimg/*",r=>r.fulfill({path:S+"/cr/"+r.request().url().split("/").pop()}));g.on("pageerror",e=>console.log(s,d,e.message));
 await g.goto(`http://localhost:5231/control-mock.html?s=${s}&t=${t}&cr=${S}/cr`);await g.waitForSelector(".cr");await g.evaluate(()=>document.fonts.ready);await g.waitForTimeout(1500);
 const m=await g.evaluate(()=>({w:document.documentElement.scrollWidth,h:document.querySelector(".cr").scrollHeight,clip:[...document.querySelectorAll(".cr *")].filter(e=>{const r=e.getBoundingClientRect();return r.width&&r.right>innerWidth+1&&!e.closest("svg")}).slice(0,3).map(e=>e.className||e.tagName)}));
 if(t==="light")console.log(s,d,JSON.stringify(m));
 const n=(s==="give1"&&!ph?"give":s)+`-${d}-${t}`;await g.screenshot({path:`${out}/${n}.png`});
 if(ph&&m.h>860)await g.screenshot({path:`${out}/${n}-whole.png`,fullPage:true});await c.close()};
await Promise.all([0,1,2,3].map(async()=>{let j;while(j=jobs.shift())await run(j)}));await b.close();
