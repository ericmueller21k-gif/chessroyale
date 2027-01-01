const {chromium}=require('playwright');const out=process.argv[2];
(async()=>{const b=await chromium.launch();
const one=async(name,w,h,touch,lang)=>{const c=await b.newContext({viewport:{width:w,height:h},hasTouch:touch,isMobile:touch});await c.addInitScript(l=>{localStorage.setItem('hunchess.tutorial.dismissed','1');localStorage.setItem('hunchess.tutorials.taken','all');if(l)localStorage.setItem('brc.lang',l)},lang);
const p=await c.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message.slice(0,150)));let asked=0;
await p.route('**/api/engine/ping',r=>r.fulfill({status:200,body:'{}'}));await p.route('**/api/engine/score',()=>{asked++;});
await p.goto('http://localhost:5292/?debug&pace=quick&mode=crowd&augments=0',{waitUntil:'load',timeout:60000});await p.waitForTimeout(5000);
await p.evaluate(()=>window.scrollTo(0,0));
const row=p.getByRole('radiogroup',{name:'RANKED'});await row.getByRole('radio').first().waitFor({timeout:40000});if(await p.locator('.fd-mode-panel.idle').count())await row.getByRole('radio',{name:/^50 v 50/}).click();
if(!lang){await p.getByRole('radiogroup',{name:'Matchmaking'}).getByRole('radio',{name:/^Bots/}).click();await p.getByRole('button',{name:'PLAY',exact:true}).click();const box=p.getByRole('dialog',{name:'Bot level'});await box.waitFor();const ok=box.getByRole('button',{name:'OK',exact:true});if(await ok.isDisabled())await box.getByRole('radio',{name:/^Medium/}).click();await p.locator('html[data-match-chunk]').waitFor({state:'attached',timeout:60000});await ok.click();}
const t0=Date.now();let last='',waits=[],shot=false,from=0;
while(Date.now()-t0<130000){const s=await p.evaluate(()=>{const m=window.match;const ph=m?.phase;const d=document.querySelector('.play-slot .waiting-banner:not(.slot-idle)');return {k:ph?.kind,picked:ph?.picked,fen:ph?.board?.fen,t:d?.textContent??'',o:d?d.scrollWidth-d.clientWidth:0}}).catch(()=>({}));
if(s.k==='play'&&s.picked===undefined){await p.evaluate(()=>{const m=window.match;const ch=['h2h3','a2a3','h7h6','a7a6'];const f=m.phase.board.fen;m.submit(f.includes(' w ')?'h2h3':(window.__n=(window.__n||0)+1,['h7h6','a7a6','g7g6','b7b6'][window.__n-1]||'h6h5'))}).catch(()=>{});}
if(s.t!==last){if(s.t&&!/choosing/.test(s.t))console.log(name,((Date.now()-t0)/1000).toFixed(1),s.k,s.t,'over',s.o);last=s.t;}
if(/^Move in\. Count/.test(s.t)&&!shot){shot=true;await p.waitForTimeout(500);await p.screenshot({path:`${out}/${name}.png`});}
if(shot)break;await p.waitForTimeout(100);}
console.log(name,'asked',asked,errs.length?errs:'no errors');await c.close();};
const L=process.argv[3];await Promise.all([one('390',390,844,true,L),one('1366',1366,768,false,L)].map(q=>q.catch(e=>console.log(String(e).slice(0,300)))));await b.close();})();
