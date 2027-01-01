// sides <earlier month dir> <test dir> <out.tsv>: one line per asked-like move: person number, rating band, side (0 own color, 1 the other side of a position only faced), times seen, right.
// At most one line per person and position: the first time it comes up after they qualify. Person numbers are made up here, in random order.
use ob::*;use shakmaty::*;use std::collections::{HashMap,HashSet};use std::fmt::Write;
fn main(){let a:Vec<String>=std::env::args().collect();let tb=table(&a[1],24);let fs=files(&a[2]);
 let gs:Vec<G>=par(4,|k|fs.iter().skip(k).step_by(4).flat_map(|f|load(f)).collect::<Vec<_>>()).into_iter().flatten().collect();
 let mut by:HashMap<u64,Vec<(u32,u32)>>=HashMap::new();
 for(i,g)in gs.iter().enumerate(){if g.we>=2000{by.entry(g.w).or_default().push((g.t,(i as u32)<<1))}if g.be>=2000{by.entry(g.b).or_default().push((g.t,(i as u32)<<1|1))}}
 let mut ppl:Vec<_>=by.into_iter().filter(|x|x.1.len()>=5).collect();ppl.sort_by_key(|x|mix(x.0));
 let out=par(4,|th|{let mut o=String::new();for(pn,(_,l))in ppl.iter().enumerate().skip(th).step_by(4){let mut l=l.clone();l.sort();
   let f0=&gs[(l[0].1>>1)as usize];let band=if(if l[0].1&1==0{f0.we}else{f0.be})>=2200{22}else{20};
   let mut own:HashMap<u64,HashMap<u16,u32>>=HashMap::new();let mut oth:HashMap<u64,HashMap<u16,u32>>=HashMap::new();let mut done:HashSet<(u64,u8)>=HashSet::new();
   for(_,x)in &l{let g=&gs[(x>>1)as usize];let c=(x&1)as usize;let mut p=Chess::default();let mut cap:Option<Square>=None;let mut add=vec![];
    for(i,m)in g.mv.iter().enumerate().take(24){let Some(y)=dec(&p,*m)else{break};
     if i>=5{let k=key(&p);if i%2!=c{add.push((1u8,k,*m))}else{add.push((0u8,k,*m));if i>=6{let r=tb.get(&k);
       let plain=p.is_check()||cap.map(|q|p.legal_moves().iter().any(|z|z.to()==q&&z.is_capture())).unwrap_or(false)||r.map(|r|r.top>=0.9).unwrap_or(false);
       if !plain{let kn=r.map(|r|r.known.contains(m)).unwrap_or(false);
        if let Some(h)=own.get(&k){let right=match r{Some(r)=>h.iter().filter(|z|r.known.contains(z.0)).map(|z|*z.1).sum(),None=>*h.values().max().unwrap()};
          if right>=3&&done.insert((k,0)){writeln!(o,"{pn}\t{band}\t0\t{right}\t{}\t{}",(kn||h.contains_key(m))as u8,r.is_some()as u8).unwrap();}}
        else if let Some(h)=oth.get(&k){let n:u32=h.values().sum();if n>=3&&done.insert((k,1)){writeln!(o,"{pn}\t{band}\t1\t{n}\t{}\t{}",(kn||h.contains_key(m))as u8,r.is_some()as u8).unwrap();}}}}}}
     cap=if y.is_capture(){Some(y.to())}else{None};p.play_unchecked(y);}
    for(s,k,m)in add{let h=if s==0{&mut own}else{&mut oth};*h.entry(k).or_default().entry(m).or_default()+=1}}}o});
 std::fs::write(&a[3],out.concat()).unwrap();}
