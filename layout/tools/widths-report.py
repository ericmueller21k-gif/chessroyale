"""What watch-widths found: python3 widths-report.py <folder>. The same line at several windows is printed once, with the windows."""
import json, glob, sys, collections
for f in sorted(glob.glob(sys.argv[1] + '/widths--*.json')):
    d = json.load(open(f)); seen = collections.OrderedDict(); boards = []
    for w, v in d.items():
        for k in ('errors', 'cut', 'past', 'covered', 'on'):
            for t in v.get(k, []): seen.setdefault((k, t.split(' (')[0]), []).append(w)
        if v.get('side', 0) > 0: seen.setdefault(('scrolls sideways', str(v['side'])), []).append(w)
        if v.get('board'): boards.append(f"{w.split('x')[0]}:{v['board']}")
    print('==', f.split('--')[1][:-5], len(d), 'windows', 'board ' + ' '.join(boards) if boards else '')
    for (k, t), ws in seen.items(): print('  ', k, '|', t, '|', 'all' if len(ws) == len(d) else ' '.join(ws))
