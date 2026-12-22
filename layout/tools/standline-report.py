"""What watch-standline found: python3 standline-report.py <folder>."""
import json, glob, sys
for f in sorted(glob.glob(sys.argv[1] + '/standline--*.json')):
    d = json.load(open(f)); part, size = f[:-5].split('--')[1:]
    print('==', part, size, d.pop('errors') or '')
    for k, v in d.items():
        if v and 'tries' in v:
            t = v['tries']; bad = [x for x in t if x['bad']]
            print('  ', k, '| room', t[0]['room'], '| type', sorted({p for x in t for p in x['px']}), '| came as', t[0]['says'], '| widest', max((x['says'] for x in t), key=len), '| BAD ' + '; '.join(f"{x['says']}: {', '.join(x['bad'])}" for x in bad[:4]) + f" ({len(bad)} of {len(t)})" if bad else '| all whole')
        elif v and 'moved' in v: print('  ', k, 'nothing moves' if not v['moved'] and not v['scrolled'] else v)
        else: print('  ', k, v)
