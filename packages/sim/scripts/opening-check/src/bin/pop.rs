// pop <earlier month dir> <test dir> <lines40>: the 40 popular positions. Counts only.
use ob::*;use shakmaty::*;use std::collections::{HashMap,BTreeMap,HashSet};
#[derive(Clone,Copy)]struct D{soft:bool,id:u64,op:u8,j:u8,rank:u8,plain:bool,s:i16,rapid:bool,band:u8,visit:u32} // rank 0 = not known
fn pc(a:u32,b:u32)->f64{100.0*a as f64/b.max(1)as f64}
fn band(r:u16)->u8{if r>=2200{22}else if r>=2000{20}else{0}}
fn main(){let a:Vec<String>=std::env::args().collect();let tb=table(&a[1],24);let fs=files(&a[2]);
 let txt=std::fs::read_to_string(&a[3]).unwrap();let names:Vec<String>=txt.lines().map(|l|l.split('|').next().unwrap().to_string()).collect();
 let st:HashMap<u64,(u8,usize,Chess)>=txt.lines().enumerate().map(|(i,l)|{let(p,m)=sans(&Chess::default(),l.split_once('|').unwrap().1);(key(&p),(i as u8,m.len(),p))}).collect();
 // per player: games by color, and decisions after the position
 let parts=par(4,|th|{let mut ds:Vec<D>=vec![];let mut gp:HashMap<(u64,u8),u32>=HashMap::new();let mut runs:HashMap<(u8,u8),[u32;14]>=HashMap::new();let mut vis:HashMap<(u64,u8,u8),u32>=HashMap::new();
  let mut thru:HashMap<(u64,u8,u8),u32>=HashMap::new();let _=&mut thru;
  for f in fs.iter().skip(th).step_by(4){for g in load(f){let(wb,bb)=(band(g.we),band(g.be));
   if wb>0{*gp.entry((g.w,0)).or_default()+=1}if bb>0{*gp.entry((g.b,1)).or_default()+=1}
   let mut p=Chess::default();let mut at:Option<(u8,usize)>=None;let mut cap:Option<Square>=None;let mut live=false;let mut run=0;
   for(i,m)in g.mv.iter().enumerate().take(20){let k=key(&p);
    if let Some((o,_,_))=st.get(&k){at=Some((*o,i));live=true;run=0;if wb>0{*vis.entry((g.w,0,*o)).or_default()+=1}if bb>0{*vis.entry((g.b,1,*o)).or_default()+=1}}
    let Some(y)=dec(&p,*m)else{break};
    if let Some((o,s))=at{let j=i-s;if live&&j<6{match tb.get(&k){None=>{live=false;}Some(r)=>{
      let top=dec(&p,r.known[0]);let plain=p.is_check()||r.top>=0.9||(cap.is_some()&&top.map(|t|t.is_capture()&&Some(t.to())==cap).unwrap_or(false));
      let rk=r.known.iter().position(|x|x==m).map(|x|x+1).unwrap_or(0)as u8;let(id,b)=if i%2==0{(g.w,wb)}else{(g.b,bb)};
      if b>0{ds.push(D{soft:r.soft.contains(m),id,op:o,j:j as u8,rank:rk,plain,s:secs(&g,i).unwrap_or(-1).min(9999)as i16,rapid:g.rapid==1,band:b,visit:(i%2)as u32})}
      if wb==bb&&wb>0{let z=runs.entry((wb,0)).or_default();if run==j{z[j]+=1;if rk>0{run+=1;z[7+j]+=1}}}
      if rk==0{live=false}}}}}
    cap=if y.is_capture(){Some(y.to())}else{None};p.play_unchecked(y);}}}(ds,gp,runs,vis)});
 let mut ds=vec![];let mut gp:HashMap<(u64,u8),u32>=HashMap::new();let mut runs:BTreeMap<(u8,u8),[u32;14]>=BTreeMap::new();let mut vis:HashMap<(u64,u8,u8),u32>=HashMap::new();
 for(a,b,c,d)in parts{ds.extend(a);for(k,v)in b{*gp.entry(k).or_default()+=v}for(k,v)in c{let z=runs.entry(k).or_default();for i in 0..14{z[i]+=v[i]}}for(k,v)in d{*vis.entry(k).or_default()+=v}}
 println!("decisions {} players {}",ds.len(),gp.keys().map(|k|k.0).collect::<HashSet<_>>().len());
 let fam=|d:&D|->&'static str{let n=gp[&(d.id,d.visit as u8)];let v=vis.get(&(d.id,d.visit as u8,d.op)).copied().unwrap_or(1);if n<30{return "z under 30 games"}let f=(v-1)as f64/(n-1)as f64;if v==1{"a only time"}else if f<0.02{"b under 2%"}else if f<0.05{"c 2-5%"}else if f<0.1{"d 5-10%"}else{"e 10%+"}};
 let mut t:BTreeMap<String,([u32;6],Vec<i32>,HashSet<u64>)>=BTreeMap::new();
 for d in &ds{if d.plain{continue}let sp=if d.rapid{"rapid"}else{"blitz"};let b=d.band;let nm=&names[d.op as usize];
  let white=["Alapin","Morra","Rossolimo","Advance","Exchange","Tarrasch","London","Trompowsky","Catalan","Réti","English","Italian","Scotch","Four Knights","Vienna","Ng5","Ruy Lopez, Closed"].iter().any(|x|nm.contains(x));
  let put_to=white!=(d.visit==0);let cg=gp[&(d.id,d.visit as u8)];let vs=vis.get(&(d.id,d.visit as u8,d.op)).copied().unwrap_or(1);let ov=vis.get(&(d.id,1-d.visit as u8,d.op)).copied().unwrap_or(0);
  let mut ex=vec![];if cg>=50&&vs==1&&ov==0{ex.push(format!("{b} G met once in 50+ games of that color, never from the other side"));if put_to{ex.push(format!("{b} G the same, the opponent chose the opening"));}
   if d.rapid{ex.push(format!("{b} G the same, rapid"));}ex.push(format!("{b} G the same, half-move {}",d.j+1));}
  if cg>=50&&vs>=5{ex.push(format!("{b} G met 5+ times in 50+ games"));}ex.push(format!("{b} H {} half-move {}",sp,d.j+1));
  for k in[format!("{b} A all"),format!("{b} B {sp}"),format!("{b} C half-move {}",d.j+1),format!("{b} D {}",fam(d)),format!("{b} D {} {sp}",fam(d)),format!("{b} E {} {}",if d.visit==0{"white"}else{"black"},""),format!("{b} F {}",names[d.op as usize])].into_iter().chain(ex){let z=t.entry(k).or_default();z.0[0]+=1;z.0[5]+=d.soft as u32;if d.rank>0{z.0[d.rank.min(4)as usize]+=1;if d.s>=0{z.1.push(d.s as i32)}}z.2.insert(d.id);}}
 println!("cut | moves people | top, top 2, top 3, any known % | secs of known moves p50 p75 p90 p95 p99");
 for(k,(c,mut s,w))in t{println!("{:72}| {:7} {:6} | {:5.1} {:5.1} {:5.1} {:5.1} | {} {} {} {} {} | over 8 s {:.1} 15 s {:.1} | with 5% moves {:.1}",k,c[0],w.len(),pc(c[1],c[0]),pc(c[1]+c[2],c[0]),pc(c[1]+c[2]+c[3],c[0]),pc(c[1]+c[2]+c[3]+c[4],c[0]),q(&mut s,0.5),q(&mut s,0.75),q(&mut s,0.9),q(&mut s,0.95),q(&mut s,0.99),pc(s.iter().filter(|x|**x>8).count()as u32,s.len()as u32),pc(s.iter().filter(|x|**x>15).count()as u32,s.len()as u32),pc(c[5],c[0]));}
 println!("\nboth sides' moves in a row known, both players in the band, plain moves included");for(k,v)in &runs{let mut c=1.0;print!("{} | starts {} |",k.0,v[0]);for j in 0..6{c*=v[7+j]as f64/v[j].max(1)as f64;print!(" {}:{:.1}",j+1,100.0*c)}println!()}
 // how many of the 40 come up, by games played
 println!("\nof the 40, met as either color: band, games | people | median met 1+, 3+");
 let mut per:HashMap<u64,(u32,HashMap<u8,u32>)>=HashMap::new();for((id,_),n)in &gp{per.entry(*id).or_default().0+=n}for((id,_,o),n)in &vis{if let Some(z)=per.get_mut(id){*z.1.entry(*o).or_default()+=n}}
 for(lo,hi)in[(20,30),(40,60),(90,120),(180,250)]{let mut x:Vec<(i32,i32)>=per.values().filter(|z|z.0>=lo&&z.0<hi).map(|z|(z.1.len()as i32,z.1.values().filter(|v|**v>=3).count()as i32)).collect();if x.is_empty(){continue}let n=x.len();let mut a1:Vec<i32>=x.iter().map(|z|z.0).collect();let mut b1:Vec<i32>=x.iter_mut().map(|z|z.1).collect();println!("{lo}-{hi} | {n} | {} {}",q(&mut a1,0.5),q(&mut b1,0.5));}
 // the check, 9 asked moves drawn from a player's own rare openings (under 2% of their games of that color), at most 3 an opening; and from any opening
 for rare in[true,false]{for b in[22u8,20]{let mut m:HashMap<u64,Vec<&D>>=HashMap::new();for d in &ds{if d.plain||d.band!=b{continue}let f=fam(d);if rare&&!(f.starts_with('a')||f.starts_with('b')){continue}m.entry(d.id).or_default().push(d)}
  for half in 0..2u64{let mut h=[0u32;10];let mut n=0;let mut one=[0u32;4];for(id,v)in &m{if mix(*id)&1!=half{continue}let mut v=v.clone();v.sort_by_key(|d|mix(d.op as u64*977+d.j as u64*31+d.s as u64^*id));let mut c=[0u8;64];let mut got=vec![];for d in v{if c[d.op as usize]<3&&got.len()<9{c[d.op as usize]+=1;got.push(d.rank>0)}}
    if got.len()<9{continue}n+=1;h[got.iter().filter(|x|!**x).count()]+=1;one[got[..3].iter().filter(|x|!**x).count()]+=1;}
   let cum:Vec<String>=(0..10).map(|k|format!("{}+:{:.2}",k,pc(h[k..].iter().sum(),n))).collect();println!("rare={rare} band {b} half {half} people {n} | misses of 9 {}  | of the first 3 {:?}",cum.join(" "),one);}}}
}
