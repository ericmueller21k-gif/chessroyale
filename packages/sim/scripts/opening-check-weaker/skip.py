import sys,zstandard
i,o=sys.stdin.buffer,sys.stdout.buffer
M=bytes.fromhex('502a4d1804000000')
b=b''
while M not in b:
    c=i.read(1<<20)
    if not c: sys.exit('no block')
    b+=c
b=b[b.index(M):]
d=zstandard.ZstdDecompressor(max_window_size=2**31).decompressobj(read_across_frames=True)
while b:
    o.write(d.decompress(b)); b=i.read(1<<20)
