#!/usr/bin/env python3
"""픽셀 장면 생성기 — 40x20 도트맵을 만들어 src/art.js 로 출력한다."""
import json, os

W, H = 40, 20
PAL = {
    '.': None,          # 투명 (장면 배경색)
    '0': '#05070d', '1': '#0b1020', '2': '#141c33', '3': '#1f2a49',
    '4': '#2c3a60', '5': '#3e5182', '6': '#5e74a8', '7': '#93a7cf',
    '8': '#d8e3f7', '9': '#f4c95c', 'a': '#b8862b', 'b': '#7e2a30',
    'c': '#e0484f', 'd': '#59b39a', 'e': '#2b6b57', 'f': '#5f4a34',
    'g': '#9c7f57', 'h': '#6f7c93', 'i': '#3c465a', 'j': '#ffffff',
    'k': '#7a5cc0', 'l': '#2a2140', 'm': '#f2a65a', 'n': '#ffd9a0',
    'o': '#c96a4a',
}

DIGITS = {
    '0': ["111", "101", "101", "101", "111"],
    '1': ["010", "110", "010", "010", "111"],
    '2': ["111", "001", "111", "100", "111"],
    '3': ["111", "001", "111", "001", "111"],
    '4': ["101", "101", "111", "001", "001"],
    '5': ["111", "100", "111", "001", "111"],
    '6': ["111", "100", "111", "101", "111"],
    '7': ["111", "001", "010", "010", "010"],
    '8': ["111", "101", "111", "101", "111"],
    '9': ["111", "101", "111", "001", "111"],
    ':': ["000", "010", "000", "010", "000"],
    '-': ["000", "000", "111", "000", "000"],
}


class Canvas:
    def __init__(self, w=W, h=H, bg='.'):
        self.w, self.h = w, h
        self.g = [[bg] * w for _ in range(h)]

    def p(self, x, y, ch):
        if 0 <= x < self.w and 0 <= y < self.h:
            self.g[y][x] = ch

    def r(self, x, y, w, h, ch):
        for yy in range(y, y + h):
            for xx in range(x, x + w):
                self.p(xx, yy, ch)

    def frame(self, x, y, w, h, ch):
        self.r(x, y, w, 1, ch); self.r(x, y + h - 1, w, 1, ch)
        self.r(x, y, 1, h, ch); self.r(x + w - 1, y, 1, h, ch)

    def hline(self, x0, x1, y, ch):
        for x in range(min(x0, x1), max(x0, x1) + 1):
            self.p(x, y, ch)

    def vline(self, x, y0, y1, ch):
        for y in range(min(y0, y1), max(y0, y1) + 1):
            self.p(x, y, ch)

    def text(self, x, y, s, ch, spacing=1):
        cx = x
        for c in s:
            if c == ' ':
                cx += 2 + spacing
                continue
            g = DIGITS.get(c)
            if not g:
                cx += 3 + spacing
                continue
            for gy, row in enumerate(g):
                for gx, v in enumerate(row):
                    if v == '1':
                        self.p(cx + gx, y + gy, ch)
            cx += 3 + spacing

    def clockface(self, cx, cy, r, ch, hi='9'):
        """작은 아날로그 시계. r은 반지름(2~3)."""
        for y in range(-r, r + 1):
            for x in range(-r, r + 1):
                if x * x + y * y <= r * r + 1:
                    self.p(cx + x, cy + y, ch)
        # 눈금
        self.p(cx, cy - r, hi)
        self.p(cx, cy + r, hi)
        self.p(cx - r, cy, hi)
        self.p(cx + r, cy, hi)
        # 바늘 (12시 방향 + 4시 방향)
        self.p(cx, cy - 1, hi)
        self.p(cx, cy, hi)
        self.p(cx + 1, cy + 1, hi)

    def blob(self, cx, cy, rx, ry, ch):
        for y in range(cy - ry, cy + ry + 1):
            for x in range(cx - rx, cx + rx + 1):
                dx = (x - cx) / max(rx, 1)
                dy = (y - cy) / max(ry, 1)
                if dx * dx + dy * dy <= 1.02:
                    self.p(x, y, ch)

    def rows(self):
        return [''.join(r) for r in self.g]


def title():
    c = Canvas()
    c.r(0, 0, W, H, '1')
    # 방 벽
    c.r(0, 0, W, 14, '1')
    for y in range(0, 14, 5):
        c.hline(0, W - 1, y, '0')
    # 창문 (오른쪽)
    c.r(27, 3, 12, 9, '0')
    c.frame(27, 3, 12, 9, '0')
    c.r(28, 4, 10, 7, '2')
    c.blob(35, 5, 1, 1, '8')       # 달
    c.p(36, 4, '8'); c.p(34, 6, '8')
    c.vline(32, 4, 10, '0'); c.vline(33, 4, 10, '0')
    c.hline(28, 37, 7, '0')
    # 책상
    c.r(0, 14, W, 6, '2')
    c.r(0, 14, W, 1, '4')
    c.r(0, 15, W, 1, '1')
    for x in range(1, W, 7):
        c.vline(x, 16, 19, '1')
    # 촛불
    c.blob(19, 9, 7, 5, '2')        # 빛무리
    c.blob(19, 9, 4, 3, '3')
    c.r(18, 13, 3, 1, '7')          # 촛농 받침
    c.r(18, 9, 3, 4, '8')           # 초
    c.vline(21, 9, 12, '7')
    c.r(18, 8, 3, 1, '8')
    c.p(19, 7, '9'); c.p(19, 6, 'n'); c.p(20, 6, '9'); c.p(18, 7, 'a')
    # 종이 + 수칙
    c.r(4, 15, 10, 4, '7')
    c.r(5, 16, 8, 1, '6'); c.r(5, 17, 6, 1, '6')
    c.hline(4, 13, 18, 'a')
    # 표
    c.r(26, 16, 8, 3, '8')
    c.r(26, 16, 8, 1, '6')
    c.text(27, 17, "23:11", '2')
    return c.rows()


def platform():
    c = Canvas(bg='0')
    # 천장
    c.r(0, 0, W, 2, '0')
    c.r(0, 1, W, 1, '1')
    for x in (3, 16, 29):
        c.r(x, 1, 6, 1, '9')
        c.r(x, 2, 6, 1, '4')
    # 벽
    c.r(0, 2, W, 10, '2')
    for x in range(0, W, 8):
        c.vline(x, 2, 11, '1')
    c.hline(0, W - 1, 11, '1')
    # 기둥 + 안내문
    c.r(2, 3, 5, 9, '3')
    c.r(2, 3, 1, 9, '4')
    c.r(3, 4, 3, 5, '7')
    c.p(4, 5, '6'); c.p(4, 6, '6'); c.p(4, 7, '6')
    c.r(3, 9, 3, 1, 'a')
    # 전광판 (23:11 · 서울)
    c.r(9, 2, 13, 6, '0')
    c.frame(9, 2, 13, 6, '3')
    c.r(10, 3, 3, 1, '9'); c.r(14, 3, 2, 1, '9'); c.r(17, 3, 2, 1, '9')
    c.r(10, 4, 2, 1, 'a'); c.r(13, 4, 3, 1, 'a'); c.r(17, 4, 2, 1, 'a')
    c.r(10, 6, 4, 1, '9')
    # 열차
    c.r(15, 4, 25, 1, '3')
    c.r(15, 5, 25, 7, '4')
    c.r(15, 5, 25, 1, '5')
    c.r(15, 11, 25, 1, '2')
    # 창문
    for wx in (17, 24, 31):
        c.r(wx, 6, 6, 3, '9')
        c.r(wx, 6, 6, 1, 'n')
        c.p(wx + 2, 7, '2'); c.p(wx + 4, 7, '2')
        c.frame(wx, 6, 6, 3, '2')
    # 문
    c.r(37, 6, 3, 5, '3')
    c.r(38, 7, 1, 3, '9')
    # 하부
    c.r(15, 12, 25, 1, '1')
    # 승강장 바닥 (전체 폭)
    c.r(0, 13, W, 7, '1')
    for y in range(13, 20):
        c.hline(0, W - 1, y, '1' if y % 2 == 0 else '2')
    for x in range(0, W, 5):
        c.vline(x, 13, 19, '1')
    # 안전선
    c.hline(0, W - 1, 12, '9')
    c.hline(0, W - 1, 13, 'a')
    # 실루엣 (열차 창가에 서 있다)
    c.r(30, 8, 2, 1, '0')
    c.r(29, 9, 4, 3, '0')
    c.r(29, 12, 1, 1, '0'); c.r(32, 12, 1, 1, '0')
    return c.rows()


def train():
    c = Canvas(bg='2')
    # 천장
    c.r(0, 0, W, 3, '1')
    c.r(0, 2, W, 1, '3')
    for x in (4, 16, 28):
        c.r(x, 0, 7, 1, '9')
        c.r(x, 1, 7, 1, 'a')
    # 창문 (양쪽 벽)
    for wx in (1, 26):
        c.r(wx, 4, 13, 6, '0')
        c.r(wx + 1, 5, 11, 4, '1')
        for k in range(3):
            c.p(wx + 2 + k * 4, 6, '7'); c.p(wx + 3 + k * 4, 6, '5')
        c.hline(wx + 1, wx + 11, 7, '2')
        c.hline(wx + 1, wx + 11, 8, '1')
    # 창틀 기둥
    c.vline(0, 3, 14, '3'); c.vline(39, 3, 14, '3')
    # 중앙 통로 문
    c.r(16, 3, 9, 12, '3')
    c.r(17, 4, 7, 10, '2')
    c.r(19, 5, 3, 8, '1')
    c.vline(20, 5, 7, '5')
    c.p(20, 9, '9')
    # 좌석
    for x0 in (0, 24):
        c.r(x0, 11, 16, 4, '4')
        c.r(x0, 11, 16, 1, '5')
        c.hline(x0, x0 + 15, 14, '3')
        for i in range(3):
            c.vline(x0 + 5 + i * 5, 11, 13, '3')
    # 좌석 위 고개 숙인 사람
    for x0 in (2, 8, 28, 34):
        c.r(x0, 8, 2, 3, '0')
        c.r(x0 - 1, 11, 4, 2, '0')
    # 통로 바닥
    c.r(13, 15, 14, 5, '3')
    for i, y in enumerate(range(16, 20, 2)):
        c.hline(14 + i, 25 - i, y, '2')
    c.hline(13, 26, 15, '4')
    # 손잡이
    for x in (17, 19, 22, 24):
        c.vline(x, 3, 4, '5'); c.p(x, 5, '6')
    return c.rows()


def window():
    c = Canvas(bg='0')
    c.r(0, 0, W, H, '1')
    # 창틀
    c.r(3, 2, 34, 15, '0')
    c.r(4, 3, 32, 13, '1')
    # 유리: 밤
    c.r(4, 3, 32, 13, '2')
    c.r(4, 3, 32, 1, '1')
    for y in range(4, 15, 3):
        c.hline(4, 35, y, '1')
    # 지나가는 역명판
    c.r(22, 6, 12, 4, '8')
    c.r(22, 6, 12, 1, '7')
    c.r(23, 8, 2, 1, '2'); c.r(26, 8, 3, 1, '2'); c.r(30, 8, 2, 1, '2')
    c.r(23, 7, 10, 1, '6')
    # 유리 반사: 뒤에 서 있는 사람들
    for i, x in enumerate((6, 10, 31)):
        c.r(x, 10, 2, 2, '7')
        c.r(x - 1, 12, 4, 3, '6')
    # 빗줄기
    for (x, y) in ((14, 4), (18, 7), (24, 11), (33, 5), (16, 12), (28, 3), (9, 13)):
        c.p(x, y, '6'); c.p(x, y + 1, '5')
    # 창틀 기둥
    c.vline(19, 3, 15, '0'); c.vline(20, 3, 15, '0')
    c.hline(4, 35, 15, '0')
    # 선반 / 손잡이
    c.r(0, 16, W, 4, '3')
    c.r(0, 16, W, 1, '5')
    c.r(14, 17, 12, 1, '6')
    return c.rows()


def classroom():
    c = Canvas(bg='0')
    # 벽 + 바닥
    c.r(0, 0, W, 13, '2')
    c.r(0, 13, W, 7, '2')
    c.r(0, 13, W, 1, '3')
    for x in range(0, W, 10):
        c.vline(x, 0, 12, '1')
    # 칠판
    c.r(3, 2, 22, 7, 'e')
    c.frame(3, 2, 22, 7, '4')
    c.r(4, 3, 20, 1, 'd')
    for i, x in enumerate((5, 9, 13, 17, 21)):
        c.r(x, 5, 3, 1, '5')
        if i % 2 == 0:
            c.r(x, 6, 2, 1, '5')
    c.r(4, 8, 8, 1, 'd')
    # 시계 (23:59 — 두 바늘이 12에 겹쳐 있다)
    c.r(28, 1, 10, 8, '1')
    c.frame(28, 1, 10, 8, '4')
    c.clockface(32, 5, 2, '8', 'c')
    c.p(32, 4, 'c'); c.p(33, 3, 'c')
    # 창문 (달)
    c.r(28, 9, 11, 5, '1')
    c.frame(28, 9, 11, 5, '0')
    c.r(29, 10, 9, 3, '2')
    c.blob(35, 10, 1, 1, '8')
    # 책상들
    for row, y in enumerate((11, 15)):
        for x0 in (2, 12, 22, 32):
            c.r(x0, y, 7, 2, 'f')
            c.r(x0, y, 7, 1, 'g')
            c.vline(x0 + 1, y + 2, y + 3, 'f')
            c.vline(x0 + 5, y + 2, y + 3, 'f')
    # 다섯 번째 책상 강조 (맨 뒤) — 살짝 붉게
    c.r(32, 15, 7, 1, 'b')
    # 뒤에 서 있는 사람
    c.r(25, 7, 2, 2, '0')
    c.r(24, 9, 4, 4, '0')
    c.r(24, 13, 1, 1, '0'); c.r(27, 13, 1, 1, '0')
    return c.rows()


def hall():
    c = Canvas(bg='0')
    # 원근 복도
    c.r(0, 0, W, H, '1')
    c.r(0, 0, W, 2, '0')
    # 천장 조명
    for x in (6, 18, 30):
        c.r(x, 1, 4, 1, '9')
    # 벽 사물함 (좌)
    c.r(0, 3, 10, 12, '3')
    for y in range(3, 15, 2):
        c.hline(0, 9, y, '4')
    for x in range(1, 10, 3):
        c.vline(x, 3, 14, '4')
    # 벽 사물함 (우)
    c.r(30, 3, 10, 12, '3')
    for y in range(3, 15, 2):
        c.hline(30, 39, y, '4')
    for x in range(31, 40, 3):
        c.vline(x, 3, 14, '4')
    # 문 (우)
    c.r(25, 5, 5, 9, '2')
    c.frame(25, 5, 5, 9, '0')
    c.p(29, 9, '9')
    # 바닥 (원근)
    c.r(0, 15, W, 5, '2')
    for i, y in enumerate(range(15, 20)):
        c.hline(0, W - 1, y, '2' if i % 2 == 0 else '1')
    # 소실점 복도 끝
    c.r(11, 3, 18, 12, '1')
    c.r(13, 5, 14, 9, '2')
    c.r(17, 8, 6, 5, '1')
    # 복도 끝 사람
    c.r(19, 9, 2, 2, '0')
    c.r(18, 11, 4, 3, '0')
    # 꺼진 등 (하나)
    c.r(18, 1, 4, 1, '3')
    return c.rows()


def toilet():
    c = Canvas(bg='0')
    c.r(0, 0, W, H, '2')
    for y in range(0, H, 3):
        c.hline(0, W - 1, y, '1')
    for x in range(0, W, 4):
        c.vline(x, 0, H - 1, '3')
    # 거울
    c.r(6, 2, 17, 9, '0')
    c.frame(6, 2, 17, 9, '5')
    c.r(7, 3, 15, 7, '1')
    # 거울 속 형체
    c.r(13, 5, 3, 3, '5')
    c.r(12, 8, 5, 2, '4')
    c.p(14, 6, '8'); c.p(15, 6, '8')
    # 세면대
    c.r(4, 12, 21, 2, '7')
    c.r(4, 14, 21, 1, '6')
    c.r(11, 11, 2, 1, '6')
    c.vline(12, 10, 10, '6')
    c.r(6, 15, 3, 5, '3'); c.r(20, 15, 3, 5, '3')
    # 칸막이 문 (반쯤 열림) + 붉은 빛
    c.r(27, 4, 12, 1, '3')
    c.r(27, 5, 2, 12, '3')
    c.r(31, 5, 8, 12, 'b')
    c.r(32, 6, 6, 10, 'a')
    c.r(33, 8, 4, 7, '0')
    c.p(34, 9, 'c'); c.p(36, 9, 'c')
    c.r(28, 16, 11, 1, '0')
    c.r(28, 17, 11, 3, 'b')
    c.r(30, 18, 1, 1, 'c')
    return c.rows()


def dawn():
    c = Canvas(bg='0')
    # 하늘 그라데이션
    bands = [(0, '1'), (1, '1'), (2, '2'), (3, 'l'), (4, 'l'), (5, 'k'), (6, 'k'),
             (7, 'o'), (8, 'o'), (9, 'm'), (10, 'm'), (11, 'n')]
    for y, ch in bands:
        c.hline(0, W - 1, y, ch)
    # 해
    c.blob(20, 10, 3, 2, 'n')
    c.blob(20, 10, 2, 1, 'j')
    # 구름
    for (x, y, w_) in ((3, 4, 6), (26, 3, 8), (12, 6, 5), (30, 7, 6)):
        c.r(x, y, w_, 1, '4')
    # 먼 산
    for x in range(0, W):
        hgt = 12 - int(2 * abs(((x * 7) % 40) - 20) / 20)
        c.vline(x, max(hgt, 11), 13, '3')
    # 역 + 선로
    c.r(0, 14, W, 6, '2')
    c.r(0, 14, W, 1, '3')
    for i, y in enumerate(range(14, 20)):
        for x in range(0, W):
            if (x + y * 2) % 9 == 0:
                c.p(x, y, '1')
    # 선로 두 줄 (원근)
    for i in range(10):
        y = 15 + i // 3
        c.p(16 - i // 3, y, '7'); c.p(23 + i // 3, y, '7')
    # 역명판 실루엣
    c.r(2, 12, 3, 3, '0')
    c.r(34, 12, 4, 3, '0')
    return c.rows()


def static():
    c = Canvas(bg='0')
    import random
    rnd = random.Random(7)
    for y in range(H):
        for x in range(W):
            r = rnd.random()
            if r < .30:
                c.p(x, y, '1')
            elif r < .46:
                c.p(x, y, '2')
            elif r < .52:
                c.p(x, y, '4')
            elif r < .54:
                c.p(x, y, 'c')
            elif r < .56:
                c.p(x, y, '7')
    return c.rows()


SCENES = {
    'title': title, 'platform': platform, 'train': train, 'window': window,
    'classroom': classroom, 'hall': hall, 'toilet': toilet, 'dawn': dawn,
    'static': static,
}

if __name__ == '__main__':
    out = {}
    for k, fn in SCENES.items():
        rows = fn()
        assert len(rows) == H, (k, len(rows))
        for r in rows:
            assert len(r) == W, (k, len(r), r)
        out[k] = rows
    here = os.path.dirname(os.path.abspath(__file__))
    with open(os.path.join(here, '..', 'src', 'art.js'), 'w', encoding='utf-8') as f:
        f.write('/* 생성 파일: tools/art.py 로 만든 40x20 픽셀 장면 */\n')
        f.write('const ART = ' + json.dumps(out, ensure_ascii=False, indent=0).replace('\n', '') + ';\n')
    print('art.js ok', len(out), 'scenes')
