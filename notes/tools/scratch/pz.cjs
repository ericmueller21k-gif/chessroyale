const {chromium}=require('playwright');(async()=>{const b=await chromium.launch();
const sizes=[[320,568],[390,664],[390,844],[820,1180],[1180,820],[1280,600],[1536,730],[1886,959]];
await Promise.all(['duel-search-hidden','autochess-start'].flatMap(sc=>sizes.map(async([w,h])=>{const c=await b.newContext({viewport:{width:w,height:h},deviceScaleFactor:w<700?2:1,hasTouch:w<700,isMobile:w<700});const p=await c.newPage();
await p.addInitScript(()=>localStorage.setItem('brc.searchPuzzlesHidden','1'));
try{await p.goto('http://localhost:5198/?scene='+sc,{timeout:60000});await p.waitForSelector('.dv-wait-row',{timeout:50000});await p.waitForTimeout(1500);
const bad=await p.evaluate(()=>{const o=[];for(const e of document.querySelectorAll('.dv-st-head h2,.dv-st-spot,.dv-st-name,.dv-st-rank,.dv-st-finding,.dv-pz-show,.dv-wait-row .btn')){const r=e.getBoundingClientRect();if(r.left<-.5||r.right>innerWidth+.5||r.top<-.5||r.bottom>innerHeight+.5)o.push(e.className+' '+[r.left,r.top,r.right,r.bottom].map(Math.round))}
const s=document.querySelector('.dv-pz-show')?.getBoundingClientRect();o.push('show '+(s?[s.left,s.top,s.right,s.bottom].map(Math.round):'none')+' scrollH '+document.documentElement.scrollHeight+' pz '+document.querySelectorAll('.dv-pz').length);return o});console.log(sc,w+'x'+h,bad.join(' | '))
await p.screenshot({path:`/tmp/claude-0/s/881837694579/scratchpad/pz-${sc}-${w}x${h}.png`});}catch(e){console.log(sc,w,h,String(e).slice(0,200))}await c.close()})));await b.close()})()
