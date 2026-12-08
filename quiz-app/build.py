#!/usr/bin/env python3
"""복습 퀴즈실 빌드: parts/head.html + parts/data.js + parts/app.js -> index.html

문제 데이터(KH2 한국사2 / SOC 통합사회 / DEFAULT_SET / QUOTES / 세션 크기 / 세트 구성)는
parts/data.js 하나에만 있습니다. 문제은행을 갱신할 때는 parts/data.js의
`const KH2 = {...};` 또는 `const SOC = {...};` 한 줄만 새 JSON으로 바꾸고
이 스크립트를 실행한 뒤, test/run.py로 검증하세요.

    python3 build.py && python3 test/run.py
"""
import io, json, os, re, sys, collections

BASE = os.path.dirname(os.path.abspath(__file__))
head = io.open(os.path.join(BASE, 'parts', 'head.html'), encoding='utf-8').read()
data = io.open(os.path.join(BASE, 'parts', 'data.js'), encoding='utf-8').read()
timeline = io.open(os.path.join(BASE, 'parts', 'timeline.js'), encoding='utf-8').read()
socguide = io.open(os.path.join(BASE, 'parts', 'socguide.js'), encoding='utf-8').read()
app = io.open(os.path.join(BASE, 'parts', 'app.js'), encoding='utf-8').read()

# --- 데이터 무결성 가드 ---
def block(name):
    m = re.search(r'const %s = (\{.*\});\s*$' % name, data, re.M)
    if not m:
        sys.exit('data.js에서 `const %s = {...};` 한 줄을 찾지 못했습니다.' % name)
    return json.loads(m.group(1))

kh2 = block('KH2')
soc = block('SOC')

# --- 연표 데이터 무결성 가드 ---
tm = re.search(r'const TIMELINE = (\{.*\});\s*$', timeline, re.S)
if not tm:
    sys.exit('timeline.js에서 `const TIMELINE = {...};`를 찾지 못했습니다.')
tl = json.loads(tm.group(1))

assert len(tl['master']) == 33, '연표 줄 수: %d' % len(tl['master'])
for r in tl['master']:
    assert r.get('year') and r.get('event') and r.get('gov'), r
    assert isinstance(r.get('govs'), list) and r['govs'], r
assert len(tl['brief']) == 8, tl['brief']
assert len(tl['topics']) == 11, len(tl['topics'])
for t in tl['topics']:
    assert t.get('label') and t.get('title') and t.get('flows'), t
    for f in t['flows']:
        assert f.get('label') and len(f.get('steps') or []) >= 2, (t['label'], f)
assert len(tl['between']) == 6, len(tl['between'])
assert len(tl['north']) == 6, len(tl['north'])
assert len(tl['source']) == 6, len(tl['source'])
for g in tl['source']:
    assert g.get('label') and g.get('rows'), g
    for row in g['rows']:
        assert len(row) == 2 and row[0] and row[1], row
assert len(tl['traps']) == 12, len(tl['traps'])
source_rows = sum(len(g['rows']) for g in tl['source'])

# --- 통합사회 핵심 정리 무결성 가드 ---
sg_m = re.search(r'const SOC_GUIDE = (\{.*\});\s*$', socguide, re.S)
if not sg_m:
    sys.exit('socguide.js에서 `const SOC_GUIDE = {...};`를 찾지 못했습니다.')
sg = json.loads(sg_m.group(1))
assert sg['meta'].get('title') and sg['meta'].get('kicker'), sg.get('meta')
PANELS = ['justice', 'capital', 'fail', 'choice', 'finance', 'pop', 'energy', 'exam']
assert [p['id'] for p in sg['panels']] == PANELS, [p['id'] for p in sg['panels']]
assert set(sg['body']) == set(PANELS), sorted(sg['body'])
sg_tables = sg_cells = sg_match = sg_traps = 0
for pid in PANELS:
    blocks = sg['body'][pid]
    assert blocks, pid
    for b in blocks:
        assert b['t'] in ('table', 'cards', 'list', 'flow', 'match', 'traps'), (pid, b.get('t'))
        if b['t'] == 'table':
            assert b.get('head') and b.get('rows'), (pid, b.get('title'))
            n = len(b['head'])
            assert n >= 2, (pid, b['title'])
            for row in b['rows']:
                assert len(row) == n, (pid, b['title'], row)
                sg_cells += n
            sg_tables += 1
        elif b['t'] == 'cards':
            assert b.get('items') and all(c.get('h') and c.get('p') for c in b['items']), pid
        elif b['t'] == 'list':
            assert b.get('items') and all(isinstance(x, str) and x for x in b['items']), pid
        elif b['t'] == 'flow':
            assert b.get('items') and all(len(x) == 2 and x[0] and x[1] for x in b['items']), pid
        elif b['t'] == 'match':
            assert b.get('items') and all(len(x) == 2 and x[0] and x[1] for x in b['items']), pid
            sg_match += len(b['items'])
        elif b['t'] == 'traps':
            assert b.get('items') and all(t.get('k') and t.get('ok') and t.get('no') for t in b['items']), pid
            sg_traps += len(b['items'])

kh2_q = [q for t in kh2['topics'] for q in t['questions']]
soc_q = [q for t in soc['topics'] for q in t['questions']]
kh2_c = [c for t in kh2['topics'] for c in t['concepts']]
soc_c = [c for t in soc['topics'] for c in t['concepts']]
questions = kh2_q + soc_q

# --- 순서·연표형 금지 가드 (사용자 요청: 순서 문제 대신 연도 문제) ---
ORDER_PATTERN = re.compile(r'순서|나열|배열|시간 순|연대순|연표에서')
for q in questions:
    assert not ORDER_PATTERN.search(q.get('stem') or ''), '순서·연표형 문항은 넣지 않습니다: %s' % q['id']
for q in kh2_q:
    assert not ORDER_PATTERN.search(q.get('stem') or ''), '한국사2에 순서·연표형 문항이 있습니다: %s' % q['id']
    if '연도' in (q.get('tag') or ''):
        assert re.search(r'\d{4}\s*년', q.get('explanation') or ''), '연도 문항 해설에 연도 표기가 없습니다: %s' % q['id']

ids = [q['id'] for q in questions]
dupes = [i for i, n in collections.Counter(ids).items() if n > 1]
assert not dupes, '중복된 문제 id: %s' % dupes[:5]

for q in questions:
    assert q['type'] in ('mcq', 'ox', 'blank'), q['id']
    assert q.get('stem') and q.get('explanation'), q['id']
    if q['type'] == 'ox':
        assert isinstance(q['oxAnswer'], bool), q['id']
    else:
        assert isinstance(q.get('choices'), list) and 2 <= len(q['choices']) <= 5, q['id']
        assert len(set(q['choices'])) == len(q['choices']), '중복 선지: ' + q['id']
        assert isinstance(q.get('answer'), int) and 0 <= q['answer'] < len(q['choices']), q['id']

for c in kh2_c + soc_c:
    assert c.get('title') and c.get('body')

# --- 통합사회 문제 품질 가드 ---
BAD_PARTICLE = re.compile(r'(을\(를\)|이\(가\)|은\(는\)|과\(와\)|로\(으로\)|\(이\)라고)')
for q in soc_q:
    assert q['id'].startswith('soc-'), q['id']
    texts = [q['stem'], q.get('passage') or '', q.get('source') or '', q.get('explanation') or '']
    texts += q.get('choices') or []
    texts += q.get('box') or []
    for t in texts:
        m = BAD_PARTICLE.search(t)
        assert not m, '%s: 기계적 조사 %r' % (q['id'], m.group(1))
    if q['type'] in ('mcq', 'blank'):
        answer = q['choices'][q['answer']]
        hay = ' '.join([q['stem'], q.get('passage') or ''] + (q.get('box') or []))
        assert answer not in hay, '%s: 정답 누설 가능성 (%s)' % (q['id'], answer)

# --- 통합사회 세트 구성 확인 ---
soc_topics = [t for t in soc['topics'] if t['questions']]
assert soc_topics, '통합사회 주제가 없습니다.'
unit_groups = collections.OrderedDict()
for t in soc_topics:
    unit_groups.setdefault(t['unitTitle'], []).append(t)
for g, ts in unit_groups.items():
    print('  %-28s %2d개 주제 · %4d문항' % (g, len(ts), sum(len(t['questions']) for t in ts)))

out = (head + data.rstrip('\n') + '\n\n' + timeline.rstrip('\n') + '\n\n' +
       socguide.rstrip('\n') + '\n\n' + app + '\n  </script>\n</body>\n</html>\n')
io.open(os.path.join(BASE, 'index.html'), 'w', encoding='utf-8').write(out)

def tally(qs):
    c = collections.Counter(q['type'] for q in qs)
    return '객관식 %d · OX %d · 빈칸 %d' % (c['mcq'], c['ox'], c['blank'])

print('built index.html  (%d topics · %d questions · %d concept cards · %d chars)'
      % (len(kh2['topics']) + len(soc['topics']), len(questions), len(kh2_c) + len(soc_c), len(out)))
print('  연표      %d줄 · 주제 순서 %d · 사이 사건 %d · 남북 %d정부 · 사료 %d그룹/%d행 · 함정 %d'
      % (len(tl['master']), len(tl['topics']), len(tl['between']), len(tl['north']),
         len(tl['source']), source_rows, len(tl['traps'])))
print('  통합사회 핵심 정리  %d패널 · 표 %d개(%d칸) · 키워드 %d · 함정 %d'
      % (len(PANELS), sg_tables, sg_cells, sg_match, sg_traps))
print('  한국사2  %4d문항 (%s)' % (len(kh2_q), tally(kh2_q)))
print('  통합사회 %4d문항 (%s) · %d개 세트 · 개념 %d장'
      % (len(soc_q), tally(soc_q), len(soc_topics) + 1, len(soc_c) + 1))
