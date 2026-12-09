#!/usr/bin/env python3
"""rule-horror-craft 빌드: src/* -> index.html (단일 파일, 폰트 내장)"""
import base64, io, os, re, sys, json
from fontTools import subset
from fontTools.ttLib import TTFont

ROOT = os.path.dirname(os.path.abspath(__file__))          # rule-horror-craft/
SRC = os.path.join(ROOT, 'src')
FONT = os.path.join(SRC, 'fonts', 'Galmuri11.woff2')

def read(p):
    with open(p, encoding='utf-8') as f:
        return f.read()

css = read(os.path.join(SRC, 'styles.css'))
art = read(os.path.join(SRC, 'art.js'))
story = read(os.path.join(SRC, 'story.js'))
engine = read(os.path.join(SRC, 'engine.js'))
tpl = read(os.path.join(SRC, 'template.html'))

js = '\n'.join([art, story, engine])

# ---- 장면 검증 ----
art_data = json.loads(art.split('= ', 1)[1].rstrip(';\n'))
for name, rows in art_data.items():
    assert len(rows) == 20, (name, 'rows', len(rows))
    for i, r in enumerate(rows):
        assert len(r) == 40, (name, i, len(r))

html = tpl.replace('{{CSS}}', css).replace('{{JS}}', js)

# ---- 폰트 서브셋 ----
chars = set(html) | set(' 0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz'
                        '.,:;!?·…—–-–()[]{}<>/\\|@#$%^&*+=~\'"“”‘’`₩')
text = ''.join(sorted(chars))
opts = subset.Options()
opts.flavor = 'woff2'
opts.desubroutinize = True
opts.layout_features = ['*']
opts.name_IDs = ['*']
opts.notdef_outline = True
opts.recalc_bounds = True
opts.drop_tables += ['DSIG']
font = TTFont(FONT)
sub = subset.Subsetter(options=opts)
sub.populate(text=text)
sub.subset(font)
buf = io.BytesIO()
font.flavor = 'woff2'
font.save(buf)
b64 = base64.b64encode(buf.getvalue()).decode('ascii')

html = html.replace('{{FONT}}', b64)
out = os.path.join(ROOT, 'index.html')
with open(out, 'w', encoding='utf-8') as f:
    f.write(html)
print('built', out, len(html.encode('utf-8')), 'bytes; font', len(buf.getvalue()), 'bytes;', len(chars), 'glyph chars')
