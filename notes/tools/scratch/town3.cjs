const {chromium}=require('playwright');const out=process.argv[2];
(async()=>{const b=await chromium.launch({args:['--use-gl=swiftshader','--enable-webgl','--ignore-gpu-blocklist']});
for(const [w,h,sky,th] of [[390,844,'day','light'],[1366,768,'night','dark']]){const c=await b.newContext({viewport:{width:w,height:h},hasTouch:w<500,isMobile:w<500,colorScheme:th});await c.addInitScript(()=>{localStorage.setItem('hunchess.tutorial.dismissed','1');localStorage.setItem('hunchess.tutorials.taken','all')});
const p=await c.newPage();const errs=[];p.on('pageerror',e=>errs.push(String(e).slice(0,160)));p.on('console',m=>m.type()==='error'&&!/api|Failed to load|WebSocket/.test(m.text())&&errs.push(m.text().slice(0,160)));
await p.goto(`http://localhost:5295/town?sky=${sky}`,{timeout:60000});const cv=p.locator('canvas.town-canvas');const t0=Date.now();
await p.waitForFunction(()=>document.querySelector('canvas.town-canvas')?.dataset.ready==='1',null,{timeout:60000}).catch(()=>errs.push('NOT READY'));console.log(w,'ready',Date.now()-t0,await cv.getAttribute('data-you').catch(()=>null));
await p.waitForTimeout(1500);await p.screenshot({path:`${out}/${w}-a.png`});
for(const [k,n] of [['ArrowUp',900],['ArrowLeft',1800],['ArrowDown',1500],['ArrowRight',3000]]){await p.keyboard.down(k);await p.waitForTimeout(n);await p.keyboard.up(k);console.log(w,k,await cv.getAttribute('data-you').catch(()=>'gone'));}
await p.waitForTimeout(600);await p.screenshot({path:`${out}/${w}-b.png`});console.log(w,'errors',JSON.stringify(errs));await c.close();}
await b.close();})();
