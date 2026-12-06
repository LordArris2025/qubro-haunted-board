import subprocess, pathlib, html
root = pathlib.Path(__file__).resolve().parents[2]
src = root/'docs/source'
parts = ''.join((src/'parts'/f'p{i}.html').read_text() for i in range(1,6))
rows = []
for p in sorted((root/'src').rglob('*')):
    if p.is_file():
        n = sum(1 for _ in p.open(errors='ignore'))
        rows.append(f'<tr><td><code>{html.escape(str(p.relative_to(root)))}</code></td><td>{n}</td></tr>')
tbl = '<p>Line counts at the time of writing.</p><table><tr><th>File</th><th>Lines</th></tr>' + ''.join(rows) + '</table>'
parts = parts.replace('<!--FILES-->', tbl)
import figs
for k,f in [('FIG1',figs.fig1),('FIG2',figs.fig2),('FIG3',figs.fig3),('FIG4',figs.fig4)]: parts = parts.replace('{{'+k+'}}', f())
css = (src/'style.css').read_text()
doc = f'<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Qubro Haunted Board: System documentation</title><style>{css}</style></head><body>{parts}</body></html>'
(src/'system-documentation.html').write_text(doc)
print(len(doc))
