import sys,re
for p in sys.argv[1:]:
    s=open(p).read()
    s=re.sub(r'<<<<<<< [^\n]*\n(.*?)=======\n(.*?)>>>>>>> [^\n]*\n',lambda m:m.group(1)+('' if p.endswith('LESSONS.md') else '\n')+m.group(2),s,flags=re.S)
    assert '<<<<' not in s and '>>>>' not in s; open(p,'w').write(s)
