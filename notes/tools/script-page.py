"""One tutorial script (notes/tutorial/<part>.md, the table) as a plain page for Eric: what happens, what he says, what you do.
   python3 script-page.py <in.md> <out.html> "<title>" """
import re,sys,html
src,out,title=sys.argv[1:4]
rows=[]
for l in open(src):
    c=[x.strip() for x in l.strip().strip('|').split('|')]
    if len(c)>=6 and c[0].isdigit(): rows.append(c)
f=lambda s: re.sub(r'\{([^}]*)\}',r'\1',html.escape(re.sub(r'[*`]','',s),quote=False))
def says(s):
    q=re.findall(r'"([^"]+)"',s); return ''.join(f'<p class="say">{f(x)}</p>' for x in q) or f'<p class="what">{f(s)}</p>'
body=''.join(f'<li><p class="what">{f(c[2])}</p>{says(c[4])}'+('' if c[5]=='tap' else f'<p class="do">You: {f(c[5])}</p>')+'</li>' for c in rows)
open(out,'w').write(f'''<!DOCTYPE html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>{html.escape(title)}</title>
<style>:root{{color-scheme:light dark}}body{{font:16px/1.5 system-ui,sans-serif;max-width:40rem;margin:auto;padding:1.25rem;background:light-dark(#faf8f4,#17161a);color:light-dark(#222,#eee)}}h1{{font-size:1.4rem}}li{{margin:0 0 1.4rem;padding-left:.3rem}}p{{margin:.2rem 0}}.what{{color:light-dark(#666,#a9a6b0);font-size:.9rem}}.say{{font-size:1.1rem;font-weight:600}}.do{{color:light-dark(#8a5a00,#f2c14e);font-size:.9rem}}</style>
<h1>{html.escape(title)}</h1><p class="what">Bold is what the narrator says. Gray is what's on the screen. Gold is what the player does; everywhere else it's a tap to go on.</p><ol>{body}</ol></html>''')
print(len(rows),'steps')
