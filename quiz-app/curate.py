#!/usr/bin/env python3
"""정예화된 문제은행을 parts/data.js의 KH2 · SOC 블록에 다시 넣는 스크립트.

- 주제 메타데이터(제목·쪽수·개념 카드)는 지금 data.js에 있는 그대로 둔다.
- 문제만 curated/q/<topic-id>.json 으로 교체한다.
- 공개 기출(pub-*)은 큐레이션 파일에 넣지 않아도 자동으로 뒤에 붙는다.

    python3 curate.py && python3 build.py && python3 test/run.py
"""
import io, json, os, sys

BASE = os.path.dirname(os.path.abspath(__file__))
DATA = os.path.join(BASE, 'parts', 'data.js')
QDIR = os.path.join(BASE, 'curated', 'q')


def dumps(obj):
    return json.dumps(obj, ensure_ascii=False, separators=(',', ':'))


def read_block(lines, name):
    for i, line in enumerate(lines):
        stripped = line.lstrip()
        if stripped.startswith('const %s = ' % name):
            indent = line[:len(line) - len(stripped)]
            body = stripped[len('const %s = ' % name):].rstrip(';')
            return i, indent, json.loads(body)
    sys.exit('data.js에서 %s 블록을 찾지 못했습니다.' % name)


def curate(block, subject):
    total = 0
    missing = []
    for t in block['topics']:
        path = os.path.join(QDIR, t['id'] + '.json')
        if not os.path.exists(path):
            missing.append(t['id'])
            total += len(t['questions'])
            continue
        with io.open(path, encoding='utf-8') as fp:
            qs = json.load(fp)
        pub = [q for q in t['questions'] if str(q.get('id', '')).startswith('pub-')]
        t['questions'] = qs + pub
        total += len(t['questions'])
    if missing:
        print('  (큐레이션 파일 없음, 그대로 둠: %s)' % ', '.join(missing))
    return total


def main():
    lines = io.open(DATA, encoding='utf-8').read().split('\n')

    i, ind1, kh2 = read_block(lines, 'KH2')
    nkh = curate(kh2, 'kh2')
    lines[i] = ind1 + 'const KH2 = ' + dumps(kh2) + ';'

    j, ind2, soc = read_block(lines, 'SOC')
    nsoc = curate(soc, 'soc')
    lines[j] = ind2 + 'const SOC = ' + dumps(soc) + ';'

    io.open(DATA, 'w', encoding='utf-8').write('\n'.join(lines))
    print('data.js 갱신 — 한국사2 %d문항 · 통합사회 %d문항' % (nkh, nsoc))


if __name__ == '__main__':
    main()
