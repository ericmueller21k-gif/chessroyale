const {chromium}=require('playwright');const out=process.argv[2];
(async()=>{const b=await chromium.launch();
const one=async(name,w,h,touch)=>{const c=await b.newContext({viewport:{width:w,height:h},deviceScaleFactor:1,hasTouch:touch,isMobile:touch,colorScheme:'dark'});const p=await c.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message.slice(0,200)));
await p.goto('http://localhost:5291/rush?debug',{waitUntil:'load',timeout:60000});await p.waitForTimeout(7000);await p.screenshot({path:`${out}/${name}-start.png`});
await p.getByRole('button',{name:'PLAY',exact:true}).click({timeout:15000});await p.waitForTimeout(3000);
const seq=['pawn','hand','bishop','pawn','fork','hand','pawn','knight','jester','broker'];const t0=Date.now();let n=0,shot=0,champs=0;const log=[];
while(Date.now()-t0<75000){const pc=seq[n%seq.length];const box=await p.locator(`[data-piece="${pc}"]`).boundingBox();n++;
const tap=(x,y)=>touch?p.touchscreen.tap(x,y):p.mouse.click(x,y);if(box)await tap(box.x+box.width/2,box.y+box.height/2);
if(n%2===0){const r=await p.evaluate(()=>{const s=window.__rush.run.battle.sides[0];const i=s.champs.cards.findIndex((c,i)=>c);const e=[...document.querySelectorAll('.cf-tile')][n=Math.floor(Math.random()*5)];if(!e)return null;const q=e.getBoundingClientRect();return [q.x+q.width/2,q.y+q.height/2]});if(r)await tap(...r);}
await p.waitForTimeout(1500);if(Date.now()-t0>shot*10000){await p.screenshot({path:`${out}/${name}-${shot}.png`});log.push(await p.evaluate(()=>{const b=window.__rush.run.battle;return `${b.tick}: ${b.sides[0].points}-${b.sides[1].points} champs ${b.champs.map(c=>c.side+c.champ)} bar ${b.sides[0].bar}`}));shot++;}}
console.log(name,errs.length?errs:'no errors',log.join('\n'));await c.close();};
for(const a of [['390',390,844,true],['1366',1366,768,false]])one(...a).catch(e=>console.log(a[0],String(e).slice(0,300))).then(()=>{if(++globalThis.k===2)b.close()});globalThis.k=0;})();
