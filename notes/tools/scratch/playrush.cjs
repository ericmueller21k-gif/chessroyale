const {chromium}=require('playwright');const out=process.argv[2];
(async()=>{const b=await chromium.launch();
const one=async(name,w,h,touch)=>{const c=await b.newContext({viewport:{width:w,height:h},deviceScaleFactor:1.5,hasTouch:touch,isMobile:touch,colorScheme:'dark'});const p=await c.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message.slice(0,200)));
await p.goto('http://localhost:5291/?scene=rush-live',{waitUntil:'load',timeout:60000});await p.waitForTimeout(6000);
const cols=[36,101,162,225,289,355];const seq=[0,1,3,6,0,8,1,5,0,7,1,2];const keys='1234567890-='.split('');
const t0=Date.now();let n=0;let shot=0;while(Date.now()-t0<70000){const i=seq[n%seq.length];n++;
if(touch){if(n%4===0)await p.touchscreen.tap(30+((n*7)%8)*47,300);await p.touchscreen.tap(cols[i%6],i<6?672:783);}else{if(n%3===0)await p.keyboard.press(n%2?'ArrowRight':'ArrowLeft');await p.keyboard.press(keys[i]);}
await p.waitForTimeout(1100);if(Date.now()-t0>shot*8000){await p.screenshot({path:`${out}/${name}-${String(shot).padStart(2,'0')}.png`});shot++;}}
console.log(name,n,'taps',errs.length?errs:'no errors');await c.close();};
await Promise.all([one('390',390,844,true),one('1366',1366,768,false)]);await b.close();})();
