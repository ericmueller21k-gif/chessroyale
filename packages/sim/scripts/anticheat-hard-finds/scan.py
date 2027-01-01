import sys,os,subprocess,re,time
import pyarrow.parquet as pq, pyarrow.compute as pc, pyarrow as pa
i,n=int(sys.argv[1]),int(sys.argv[2])
B='https://huggingface.co/datasets/Lichess/standard-chess-games/resolve/main/data/year=2025/month=09/train-%05d-of-00062.parquet'
def fnv(s):
    h=0x811c9dc5
    for c in s: h=((h^ord(c))*0x01000193)&0xffffffff
    return h
def ok(tc):
    m=re.match(r'^(\d+)\+(\d+)$',tc or '')
    if not m: return False
    b,c=int(m[1]),int(m[2]); e=b+40*c
    return b>=120 and 160<=e<1500
elig=lambda s:(lambda h:h%8!=0 and h%16!=3)(fnv(s.lower()))
cols=['Site','White','Black','Result','WhiteTitle','BlackTitle','WhiteElo','BlackElo','UTCDate','UTCTime','Termination','TimeControl','movetext']
for k in range(i,62,n):
    out=f'raw/{k:02d}.parquet'
    if os.path.exists(out): continue
    t=time.time(); f=f'dl{k}'
    subprocess.run(['curl','-sSL','--retry','4','--retry-all-errors','-o',f,B%k],check=True)
    t1=time.time(); tabs=[]; P=pq.ParquetFile(f); tot=0
    for b in P.iter_batches(batch_size=50000,columns=cols):
        T=pa.Table.from_batches([b]); tot+=len(T)
        T=T.filter(pc.match_substring(T['movetext'],'[%eval'))
        tcs=T['TimeControl'].unique().to_pylist(); T=T.filter(pc.is_in(T['TimeControl'],pa.array([x for x in tcs if ok(x)],pa.string())))
        T=T.filter(pc.and_(pc.not_equal(pc.fill_null(T['WhiteTitle'],''),'BOT'),pc.not_equal(pc.fill_null(T['BlackTitle'],''),'BOT')))
        T=T.append_column('we',pa.array([elig(x) for x in T['White'].to_pylist()])).append_column('be',pa.array([elig(x) for x in T['Black'].to_pylist()]))
        tabs.append(T.combine_chunks())
    T=pa.concat_tables(tabs); pq.write_table(T,out+'.t',compression='zstd'); os.rename(out+'.t',out); os.remove(f)
    print(k,tot,len(T),round(t1-t),round(time.time()-t1),os.path.getsize(out)>>20,flush=True)
