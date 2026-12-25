#!/usr/bin/env python3
"""PACE 유리 재질 대비 증명.

실행: pnpm --filter @pace/tokens check        (토큰을 먼저 빌드한다)
      python3 -I glass_contrast.py --src 원본폴더 --resolved resolved.json경로
표준 라이브러리만 쓴다. 5초 안팎 걸린다.

무엇을 증명하나
  1. 떠 있는 유리(thin, regular): 뒤에 무엇이 와도(8비트 RGB 256³ 전체) 허용한 글자 토큰이 4.5:1, 아이콘·UI 경계가 3:1을 지킨다.
     뒤 배경은 backdrop-filter(contrast → brightness → saturate)를 거친 뒤 유리 채움과 감마 sRGB로 합성된다.
     blur는 넓은 단색 면을 바꾸지 못하므로 최악 계산에서 뺀다(넓은 검은 사진·영상 위를 가정).
     합성색 휘도의 최저·최고를 256³ 전체에서 정확히 찾는다(분기 한정법. 아래 extreme() 설명).
     글자는 그 범위 밖에서 가장 가까운 끝과 비교한다. 범위 안에 들면 실패다.
  2. 각 토큰의 최소 알파: 알파 1.000에서 0.001씩 내려가며, 그 알파 이상 모든 칸에서 기준을 지키는 가장 작은 값.
  3. 판(pane)과 창 바탕(wall): 뒤가 wall 토큰으로 정해져 있다. 두 번짐의 세기를 0–100%로 0.01씩 모두 조합한 10,201점을 본다.
     합성 순서는 CSS와 같다. background의 앞에 적은 층(bloomA)이 위에 그려진다. 곧 A over (B over base)다.
     렌더 오차(층마다 8비트 반올림, 그래디언트 디더링)를 덮으려고 최악 색을 1/255 더 나쁜 쪽으로 민 값도 판정한다.
  4. 상태 면(hover, pressed, selected 행과 fill 캡슐)을 유리·판·wall 위에 한 겹 더 얹은 경우. 글자·아이콘에 더해
     UI 경계(초점 링, 체크 채움, 상태 면용 테두리 glass.ink.borderOnFill)도 본다. 초점 링은 링 전체가 fill 위에 놓인다고 본다.
  5. 토큰 파일 일관성: sRGB 색역(성분 0–1), hex와 성분 일치, CSS 리터럴(backdrop-filter, wall)이 토큰 값·순서와 같음,
     유리·wall 색이 C 팔레트 안에 있거나 cDeviations에 적혀 있음.
     상태 면 범위: 면마다 쉬는 상태에 허용한 토큰은 상태 면 목록에 그대로 있거나, 덮어쓰기(stateOverrides·surfaceOverrides)로
     상태 면 목록의 토큰이 되거나, notOnStates에 이유와 함께 있어야 한다. 덮어쓰기는 stateCss 문자열에 선언으로 있어야 한다.
     (쉬는 상태에만 계산하고 상태 면을 말없이 빼는 일을 막는다.)
  토큰 이름이 glass.로 시작하면 color·effect.{테마}.json의 glass 값이고, 아니면 C 시맨틱 토큰이다.
실패가 하나라도 있으면 종료 코드 1.

계산 규칙은 contrast.mjs와 같다(WCAG 2.x 상대 휘도, 임계 0.04045, 8비트로 반올림한 색으로 판정).
8비트 반올림은 floor(x·255 + 0.5)다.
"""
import argparse
import functools
import heapq
import json
import math
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
SRC = os.path.join(HERE, '..', 'src')
RESOLVED = os.path.join(HERE, '..', 'generated', 'resolved.json')

# ---------- 색 계산 ----------


def _cl(x):
    return 0.0 if x < 0 else 1.0 if x > 1 else x


def to8(x):
    return math.floor(_cl(x) * 255 + 0.5)


def hex2rgb(h):
    h = h.lstrip('#')
    return tuple(int(h[i:i + 2], 16) / 255 for i in (0, 2, 4))


def rgb2hex(c):
    return '#' + ''.join(f'{to8(x):02x}' for x in c)


def q8(c):
    return tuple(to8(x) / 255 for x in c)


def _lin(x):
    return x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4


LUT = [_lin(i / 255) for i in range(256)]
W = (0.2126, 0.7152, 0.0722)


def lum(c):
    """8비트로 반올림한 색의 WCAG 상대 휘도."""
    return W[0] * LUT[to8(c[0])] + W[1] * LUT[to8(c[1])] + W[2] * LUT[to8(c[2])]


def ratio_l(l1, l2):
    hi, lo = (l1, l2) if l1 >= l2 else (l2, l1)
    return (hi + 0.05) / (lo + 0.05)


def over(top, a, bottom):
    """감마 sRGB source-over. 브라우저(WebKit·Chrome) 합성과 같다(실측)."""
    return tuple(a * t + (1 - a) * b for t, b in zip(top, bottom))


def sat_matrix(s):
    return ((0.213 + 0.787 * s, 0.715 - 0.715 * s, 0.072 - 0.072 * s),
            (0.213 - 0.213 * s, 0.715 + 0.285 * s, 0.072 - 0.072 * s),
            (0.213 - 0.213 * s, 0.715 - 0.715 * s, 0.072 + 0.928 * s))


def css_filter(c, k, br, s):
    """Filter Effects 1: contrast(k) → brightness(br) → saturate(s). 각 단계 뒤 0–1로 자른다."""
    p = [_cl(_cl((x - 0.5) * k + 0.5) * br) for x in c]
    return tuple(_cl(m[0] * p[0] + m[1] * p[1] + m[2] * p[2]) for m in sat_matrix(s))


def worst_ratio(token_l, lo, hi):
    """합성색 휘도가 [lo, hi] 어디든 될 수 있을 때 글자와의 최저 대비. 글자가 범위 안이면 1."""
    if lo <= token_l <= hi:
        return 1.0
    return ratio_l(token_l, hi if token_l > hi else lo)


# ---------- 뒤 배경 256³ 전체에서 합성색 휘도의 최저·최고 ----------


class Backdrop:
    """backdrop-filter 하나. 8비트 입력 v(0–255)마다 contrast·brightness를 거친 값 P[v]를 미리 구해 둔다."""

    def __init__(self, k, br, s):
        self.P = [_cl(_cl((v / 255 - 0.5) * k + 0.5) * br) for v in range(256)]
        self.M = sat_matrix(s)
        self.warm = {}


def extreme(bd, chain, want_max):
    """chain = [(색, 알파), …]를 필터 거친 뒤 배경 위에 차례로 합성할 때, 256³ 뒤 배경 중 합성색 휘도의 최저(또는 최고).

    분기 한정법. 상자(채널별 0–255 구간)마다 필터 출력의 각 채널 하한을 구한다. saturate 행렬의 계수가 양수면 그 입력의
    하한을, 음수면 상한을 넣으면 된다. 합성과 8비트 반올림과 휘도는 모두 각 채널에 대해 줄지 않는 함수라서,
    이 하한으로 계산한 휘도는 상자 안 어느 점의 휘도보다도 크지 않다(부동소수 연산도 단조라 그대로 성립한다).
    상자의 하한이 지금까지 찾은 최저 이상이면 그 상자를 버리고, 아니면 반으로 나눈다. 점 하나짜리 상자의 하한은 그 점의 값이다.
    그래서 결과는 256³ 전수 탐색과 같다. 최고는 부호만 바꿔 같은 방법으로 찾는다.
    돌려주는 값: (휘도, (r, g, b) 0–255 뒤 배경).
    """
    P, M = bd.P, bd.M
    sgn = -1.0 if want_max else 1.0
    pick = [tuple((m >= 0) != want_max for m in row) for row in M]   # True면 구간의 아래 끝

    def bound(i0, i1, j0, j1, k0, k1):
        tot = 0.0
        for c in range(3):
            m0, m1, m2 = M[c]
            p0, p1, p2 = pick[c]
            x = _cl(m0 * (P[i0] if p0 else P[i1]) + m1 * (P[j0] if p1 else P[j1]) + m2 * (P[k0] if p2 else P[k1]))
            for col, a in chain:
                x = a * col[c] + (1 - a) * x
            tot += W[c] * LUT[math.floor(_cl(x) * 255 + 0.5)]
        return sgn * tot

    key = (want_max, len(chain))
    seeds = [(i, j, k) for i in (0, 128, 255) for j in (0, 128, 255) for k in (0, 128, 255)]
    if key in bd.warm:
        seeds.append(bd.warm[key])
    best, arg = math.inf, None
    for i, j, k in seeds:
        v = bound(i, i, j, j, k, k)
        if v < best:
            best, arg = v, (i, j, k)
    heap = [(bound(0, 255, 0, 255, 0, 255), (0, 255, 0, 255, 0, 255))]
    while heap:
        b, box = heapq.heappop(heap)
        if b >= best:
            break
        i0, i1, j0, j1, k0, k1 = box
        di, dj, dk = i1 - i0, j1 - j0, k1 - k0
        if di == 0 and dj == 0 and dk == 0:
            best, arg = b, (i0, j0, k0)
            continue
        if di >= dj and di >= dk:
            m = (i0 + i1) // 2
            kids = ((i0, m, j0, j1, k0, k1), (m + 1, i1, j0, j1, k0, k1))
        elif dj >= dk:
            m = (j0 + j1) // 2
            kids = ((i0, i1, j0, m, k0, k1), (i0, i1, m + 1, j1, k0, k1))
        else:
            m = (k0 + k1) // 2
            kids = ((i0, i1, j0, j1, k0, m), (i0, i1, j0, j1, m + 1, k1))
        for kb in kids:
            bb = bound(*kb)
            if bb < best:
                ci, cj, ck = (kb[0] + kb[1]) // 2, (kb[2] + kb[3]) // 2, (kb[4] + kb[5]) // 2
                v = bound(ci, ci, cj, cj, ck, ck)
                if v < best:
                    best, arg = v, (ci, cj, ck)
                if bb < best:
                    heapq.heappush(heap, (bb, kb))
    bd.warm[key] = arg
    return sgn * best, arg


def lum_range(bd, chain):
    (lo, lo_bd), (hi, hi_bd) = extreme(bd, chain, False), extreme(bd, chain, True)
    return lo, lo_bd, hi, hi_bd


def composite_hex(bd, chain, idx):
    c = tuple(_cl(sum(m[j] * bd.P[idx[j]] for j in range(3))) for m in bd.M)
    for col, a in chain:
        c = over(col, a, c)
    return rgb2hex(c)


def min_alphas(bd, tint, layers, keys):
    """keys = {이름: (글자 휘도, 기준)}. 알파 1.000부터 0.001씩 내려가다 처음 실패하는 칸 바로 위가 최소 알파다.
    알파 1.000에서도 실패하면 None(어떤 알파로도 안 된다)."""
    res = {}
    alive = dict(keys)
    for i in range(1000, -1, -1):
        a = i / 1000
        lo, _, hi, _ = lum_range(bd, [(tint, a)] + layers)
        for name, (tl, tg) in list(alive.items()):
            if worst_ratio(tl, lo, hi) < tg - 1e-9:
                res[name] = None if i == 1000 else (i + 1) / 1000
                del alive[name]
        if not alive:
            break
    for name in alive:
        res[name] = 0.0
    return res


def fmt_a(v):
    return '불가능' if v is None else f'{v:.3f}'


# ---------- 토큰 읽기 ----------


def color_of(tok):
    """계산에는 hex(8비트) 값을 쓴다. CSS 리터럴이 rgb(31 31 31 / …)처럼 8비트이기 때문이다.
    components는 소수 넷째 자리로 줄인 값이라 반올림 경계에서 결과가 0.001 달라질 수 있다(1절에서 hex와 일치만 확인한다)."""
    v = tok['$value'] if '$value' in tok else tok
    return hex2rgb(v['hex']), v.get('alpha', 1.0), v['hex']


def merge(a, b):
    """두 dict를 깊게 합친다. 같은 자리에 값이 둘이면 b를 쓴다."""
    if not (isinstance(a, dict) and isinstance(b, dict)):
        return b
    return {**a, **{k: merge(a[k], v) if k in a else v for k, v in b.items()}}


def load(src_dir, resolved_path):
    """토큰 원본과 빌드가 별칭을 푼 값 → (유리 토큰, 테마별 C 시맨틱 색, C 팔레트의 hex)."""
    def read(path):
        with open(path, encoding='utf-8') as f:
            return json.load(f)
    themes = ('light', 'dark')
    color, effect = ({th: read(os.path.join(src_dir, f'{kind}.{th}.json')) for th in themes} for kind in ('color', 'effect'))
    rules, resolved = read(os.path.join(src_dir, 'rules.json')), read(resolved_path)
    for th in themes:
        for name, value in resolved[th].items():
            if name.startswith('glass.'):   # 원본에는 별칭으로 적혀 있을 수 있다
                token = functools.reduce(dict.get, name.split('.'), color[th])
                token['$value'] = {'colorSpace': 'srgb', 'components': hex2rgb(value['hex']), **value}
    tok = {
        # 빌드가 유리의 색을 color에서 꺼내므로 겹치면 color가 이긴다.
        'glass': {th: merge(effect[th]['glass'], color[th]['glass']) for th in themes},
        'wall': {th: effect[th]['wall'] for th in themes},
        '$extensions': {'app.pace.glass': rules['glass']},
    }
    sem = {th: {n: hex2rgb(v['hex']) for n, v in resolved[th].items() if not n.startswith(('base.', 'glass.'))} for th in themes}
    # 분류 색은 유리에 쓰지 않는다. 넣으면 팔레트 밖 색을 놓친다.
    palette = {v['hex'].lower() for th in themes for n, v in resolved[th].items() if not n.startswith(('base.category.', 'category.', 'glass.'))}
    return tok, sem, palette | {h.lower() for h in rules['shadowPalette']}


def tok_rgb(tok, S, theme, name):
    """허용 목록의 토큰 이름을 색으로. 'glass.ink.borderOnFill'이면 glass.{theme}.ink.borderOnFill, 아니면 C 시맨틱."""
    if name.startswith('glass.'):
        o = tok['glass'][theme]
        for part in name.split('.')[1:]:
            o = o[part]
        return color_of(o)[0]
    return S[name]


def css_var(meta, name):
    """토큰 이름 → CSS 변수 이름. C 토큰은 점을 하이픈으로(text.tertiary → --text-tertiary), glass 토큰은 cssVariables에서 찾는다."""
    if name.startswith('glass.'):
        want = 'glass.{theme}.' + name[len('glass.'):]
        hits = [k for k, v in meta['cssVariables'].items() if v == want]
        return hits[0] if hits else None
    return '--' + name.replace('.', '-')


def material_params(tok, theme, name):
    m = tok['glass'][theme][name]
    tint, alpha, _ = color_of(m['tint'])
    return tint, alpha, m['blur']['$value']['value'], m['contrast']['$value'], m['brightness']['$value'], m['saturate']['$value']


def make_layers(state, fills):
    if state == 'rest':
        return []
    rgb, a, _ = color_of(fills[state])
    return [(rgb, a)]


def wall_colors(w):
    base, _, _ = color_of(w['base'])
    A, aA, _ = color_of(w['bloomA']['$value'][0]['color'])
    B, aB, _ = color_of(w['bloomB']['$value'][0]['color'])
    return base, A, aA, B, aB


def wall_sweep(base, A, aA, B, aB, n=100):
    """두 번짐의 세기 tA, tB(0–1, 1/n 간격) 모든 조합. CSS 순서: A over (B over base)."""
    pts = []
    for i in range(n + 1):
        for j in range(n + 1):
            pts.append(((i / n, j / n), over(A, aA * i / n, over(B, aB * j / n, base))))
    return pts


# ---------- 검사 ----------


class Report:
    def __init__(self):
        self.fail = 0
        self.ok = 0

    def check(self, cond):
        if cond:
            self.ok += 1
        else:
            self.fail += 1
        return '✓' if cond else '✗'


def run(src_dir, resolved_path):
    tok, sem, cpal = load(src_dir, resolved_path)
    meta = tok['$extensions']['app.pace.glass']
    targets = meta['targets']
    surfaces = meta['surfaces']
    states = ['rest'] + meta['states']
    rep = Report()

    print('PACE 유리 재질 대비 증명')
    print(f'토큰: {os.path.relpath(src_dir, HERE)}  기준 C: {os.path.relpath(resolved_path, HERE)}')
    print('판정: 글자 4.5:1, 아이콘·UI 경계 3:1. 합성은 감마 sRGB, 8비트 반올림. 뒤 배경은 256³ 전체. ✓ 통과 ✗ 실패\n')

    # 1. 일관성
    print('## 1. 토큰 파일 일관성(sRGB 색역, hex, CSS 리터럴과 순서, C 팔레트)')
    bad = []
    ncolor = [0]
    ncss = [0]

    def walk(o, path):
        if isinstance(o, dict):
            if o.get('colorSpace') == 'srgb':
                ncolor[0] += 1
                comps = o['components']
                if not all(0 <= x <= 1 for x in comps):
                    bad.append(f'{path}: 성분이 0–1 밖(sRGB 색역 밖)')
                if rgb2hex(comps) != o['hex'].lower():
                    bad.append(f'{path}: hex {o["hex"]} ≠ 성분 {rgb2hex(comps)}')
                if not 0 <= o.get('alpha', 1) <= 1:
                    bad.append(f'{path}: alpha 범위 밖')
            for k, v in o.items():
                walk(v, f'{path}.{k}')
        elif isinstance(o, list):
            for i, v in enumerate(o):
                walk(v, f'{path}[{i}]')
    walk(tok, '$')
    for th in ('light', 'dark'):
        for name in ('thin', 'regular'):
            tint, alpha, blur, k, br, s = material_params(tok, th, name)
            css = tok['glass'][th][name]['$extensions']['app.pace']['css']
            want = f'blur({blur:g}px) contrast({k:g}) brightness({br:g}) saturate({s:g})'
            ncss[0] += 2
            if css['backdropFilter'] != want:
                bad.append(f'glass.{th}.{name}: backdropFilter "{css["backdropFilter"]}" ≠ "{want}"')
            if 'var(' in css['backdropFilter']:
                bad.append(f'glass.{th}.{name}: backdropFilter에 var()가 있다(WebKit 297620)')
            r, g, b = (to8(x) for x in tint)
            if css['background'] != f'rgb({r} {g} {b} / {alpha:g})':
                bad.append(f'glass.{th}.{name}: background 리터럴이 tint와 다름')
        w = tok['wall'][th]
        wcss = w['$extensions']['app.pace']['css']['background']
        ncss[0] += 1
        at = {}
        for key in ('bloomA', 'bloomB'):
            c0 = w[key]['$value'][0]['color']
            r, g, b = (to8(x) for x in c0['components'])
            lit = f'rgb({r} {g} {b} / {c0["alpha"]:g})'
            at[key] = wcss.find(lit)
            if at[key] < 0:
                bad.append(f'wall.{th}.{key}: CSS 그래디언트에 시작색이 없음')
        if at['bloomA'] >= 0 and at['bloomB'] >= 0 and not at['bloomA'] < at['bloomB']:
            bad.append(f'wall.{th}: CSS에서 bloomA가 bloomB보다 앞에 있어야 한다(앞 층이 위에 그려진다. 계산은 A over B)')
        if not wcss.endswith(color_of(w['base'])[2]):
            bad.append(f'wall.{th}: CSS 끝 바탕색이 base와 다름')
    # C 팔레트 밖의 색
    dev_colors = {}
    for d in meta.get('cDeviations', []):
        for h in d.get('colors', []):
            dev_colors.setdefault(h.lower(), []).append(d['id'])
    outside = {}

    def walk_c(o, path):
        if isinstance(o, dict):
            if o.get('colorSpace') == 'srgb':
                h = o['hex'].lower()
                if h not in cpal:
                    outside.setdefault(h, []).append(path)
            for k, v in o.items():
                walk_c(v, f'{path}.{k}')
        elif isinstance(o, list):
            for i, v in enumerate(o):
                walk_c(v, f'{path}[{i}]')
    walk_c(tok['glass'], 'glass')
    walk_c(tok['wall'], 'wall')
    for h, paths in sorted(outside.items()):
        if h not in dev_colors:
            bad.append(f'{h}: C 팔레트에 없는 색인데 cDeviations에 없다({paths[0]} 외 {len(paths) - 1}곳)')
    for line in bad:
        print('  ✗', line)
    print(f'  {rep.check(not bad)} 색 {ncolor[0]}개, CSS 리터럴 {ncss[0]}개 확인, 문제 {len(bad)}건')
    print(f'  C 팔레트 밖 색: {", ".join(sorted(outside)) if outside else "없음"}')
    # 상태 면 범위: 쉬는 상태에 허용한 토큰이 상태 면에서 말없이 빠지지 않았는지
    gaps = []
    ncov = 0
    state_css = meta.get('stateCss', {})
    for sname, spec in surfaces.items():
        ovr = {**spec.get('surfaceOverrides', {}), **spec.get('stateOverrides', {})}
        nos = spec.get('notOnStates', {})
        for kind, toks in spec['rest'].items():
            st_list = spec['states'].get(kind, [])
            for t0 in toks:
                ncov += 1
                if t0 in st_list:
                    continue
                if t0 in ovr and ovr[t0] in st_list:
                    continue
                if t0 in nos and nos[t0].strip():
                    continue
                gaps.append(f'{sname} {kind} {t0}: 쉬는 상태에만 허용하고 상태 면 처리가 없다(states·덮어쓰기·notOnStates 어디에도 없음)')
        for kind, toks in spec['states'].items():
            for t0 in toks:
                for th in ('light', 'dark'):
                    try:
                        tok_rgb(tok, sem[th], th, t0)
                    except KeyError:
                        gaps.append(f'{sname} states {kind} {t0}: {th} 토큰이 없다')
        for key, rule in (('surfaceOverrides', 'thin'), ('stateOverrides', 'fill')):
            for a, b in spec.get(key, {}).items():
                va, vb = css_var(meta, a), css_var(meta, b)
                decl = f'{va}: var({vb})'
                if va is None or vb is None or decl not in state_css.get(rule, ''):
                    gaps.append(f'{sname} {key} {a} → {b}: stateCss.{rule}에 "{decl}" 선언이 없다')
    for line in gaps:
        print('  ✗', line)
    print(f'  {rep.check(not gaps)} 상태 면 범위: 쉬는 상태 허용 {ncov}개가 상태 면에 그대로 있거나, 덮어쓰기로 바뀌거나, 이유와 함께 빠졌다. 문제 {len(gaps)}건')
    for sname, spec in surfaces.items():
        o = {**spec.get('surfaceOverrides', {}), **spec.get('stateOverrides', {})}
        if o or spec.get('notOnStates'):
            print(f'    - {sname}: 덮어쓰기 ' + (', '.join(f'{a}→{b}' for a, b in o.items()) or '없음')
                  + ' / 상태 면에 두지 않음 ' + (', '.join(spec.get('notOnStates', {})) or '없음'))
    print('  C에서 벗어나는 값(cDeviations, 사용자 결정 대상):')
    for d in meta.get('cDeviations', []):
        print(f'    - {d["id"]}: {d["what"]}')
    print()

    # 2. 떠 있는 유리
    print('## 2. 떠 있는 유리: 뒤 배경을 모르는 면(최악 = 8비트 RGB 256³ 전체)')
    summary = []
    ref_tertiary = {}
    for th in ('light', 'dark'):
        S = sem[th]
        fills = tok['glass'][th]['fill']
        for name in ('thin', 'regular'):
            tint, alpha, blur, k, br, s = material_params(tok, th, name)
            bd = Backdrop(k, br, s)
            spec = surfaces[name]
            print(f'\n### {th} {name}: 채움 {rgb2hex(tint)} 알파 {alpha:g}, backdrop-filter blur({blur:g}px) contrast({k:g}) brightness({br:g}) saturate({s:g})')
            for st in states:
                layers = make_layers(st, fills)
                chain = [(tint, alpha)] + layers
                lo, lo_bd, hi, hi_bd = lum_range(bd, chain)
                allowed = spec['rest'] if st == 'rest' else spec['states']
                print(f'- {st}: 합성색 범위 {composite_hex(bd, chain, lo_bd)}(뒤 #{"%02x%02x%02x" % lo_bd}) … '
                      f'{composite_hex(bd, chain, hi_bd)}(뒤 #{"%02x%02x%02x" % hi_bd})')
                keys = {}
                for kind in ('text', 'icon', 'ui'):
                    for name_t in allowed.get(kind, []):
                        keys[(kind, name_t)] = (lum(tok_rgb(tok, S, th, name_t)), targets[kind])
                extra = None
                if name == 'regular' and st != 'rest' and ('text', 'text.tertiary') not in keys:
                    extra = ('ref', 'text.tertiary')
                    keys[extra] = (lum(S['text.tertiary']), targets['text'])
                mins = min_alphas(bd, tint, layers, keys)
                for key, (tl, tg) in keys.items():
                    if key == extra:
                        ref_tertiary[(th, st)] = mins[key]
                        continue
                    kind, name_t = key
                    wr = worst_ratio(tl, lo, hi)
                    mark = rep.check(wr >= tg - 1e-9)
                    ma = mins[key]
                    margin = '—' if ma is None else f'{alpha - ma:+.3f}'
                    print(f'    {mark} {kind:4} {name_t:22} 최악 {wr:5.2f}:1 (기준 {tg:g})  최소 알파 {fmt_a(ma)}  여유 {margin}')
                    summary.append((th, name, st, kind, name_t, wr, ma, alpha))
    print('\n### 면마다 가장 빠듯한 조합(필요한 알파 = 허용 조합의 최소 알파 중 가장 큰 값)')
    for th in ('light', 'dark'):
        for name in ('thin', 'regular'):
            rows = [r for r in summary if r[0] == th and r[1] == name]
            need = max(r[6] for r in rows)
            tight = sorted(rows, key=lambda r: -r[6])[:3]
            print(f'- {th} {name}: 필요 {need:.3f}, 고른 알파 {rows[0][7]:g}, 여유 {rows[0][7] - need:+.3f}  ← '
                  + ', '.join(f'{r[2]} {r[3]} {r[4]} {r[6]:.3f}' for r in tight))
    print()

    # 3. wall과 판
    print('## 3. 창 바탕(wall)과 판(pane): 뒤가 wall로 정해진 면')
    print('   번짐 세기 tA, tB를 0–1에서 0.01 간격으로 모두 조합(10,201점). 합성 순서 A over (B over base) = CSS 순서.')
    print('   "렌더 여유"는 최악 색을 채널마다 1/255 더 나쁜 쪽으로 민 값이다.')
    for th in ('light', 'dark'):
        S = sem[th]
        w = tok['wall'][th]
        base, A, aA, B, aB = wall_colors(w)
        pts = wall_sweep(base, A, aA, B, aB)
        corner = {'base': base, 'A': over(A, aA, base), 'B': over(B, aB, base), 'A over B': over(A, aA, over(B, aB, base))}
        print(f'\n### {th} wall 모서리: ' + ', '.join(f'{k} {rgb2hex(v)}(휘도 {lum(v):.4f})' for k, v in corner.items()))
        fills = tok['glass'][th]['fill']
        ptint, palpha, _ = color_of(tok['glass'][th]['pane']['tint'])
        for surf in ('wall', 'pane'):
            spec = surfaces[surf]
            for st in states:
                layers = make_layers(st, fills)
                best_lo = best_hi = None
                for t, p in pts:
                    c = p if surf == 'wall' else over(ptint, palpha, p)
                    for rgb, a in layers:
                        c = over(rgb, a, c)
                    c = q8(c)
                    L = lum(c)
                    if best_lo is None or L < best_lo[0]:
                        best_lo = (L, c, t)
                    if best_hi is None or L > best_hi[0]:
                        best_hi = (L, c, t)
                lo, hi = best_lo[0], best_hi[0]
                lo2 = lum(tuple(_cl(x - 1 / 255) for x in best_lo[1]))
                hi2 = lum(tuple(_cl(x + 1 / 255) for x in best_hi[1]))
                allowed = spec['rest'] if st == 'rest' else spec['states']
                extra = '' if surf == 'wall' else f' (판 채움 {rgb2hex(ptint)} 알파 {palpha:g})'
                print(f'- {surf} {st}{extra}: 면 {rgb2hex(best_lo[1])}(tA {best_lo[2][0]:.2f}, tB {best_lo[2][1]:.2f}, 휘도 {lo:.4f}) … '
                      f'{rgb2hex(best_hi[1])}(tA {best_hi[2][0]:.2f}, tB {best_hi[2][1]:.2f}, 휘도 {hi:.4f})')
                for kind in ('text', 'icon', 'ui'):
                    for name_t in allowed.get(kind, []):
                        tl = lum(tok_rgb(tok, S, th, name_t))
                        wr = worst_ratio(tl, lo, hi)
                        wr2 = worst_ratio(tl, lo2, hi2)
                        mark = rep.check(wr >= targets[kind] - 1e-9 and wr2 >= targets[kind] - 1e-9)
                        print(f'    {mark} {kind:4} {name_t:22} 최악 {wr:5.2f}:1  렌더 여유 {wr2:5.2f}:1 (기준 {targets[kind]:g})')
    print()

    # 4. 참고: 허용하지 않은 조합(왜 막았는지)
    print('## 4. 참고: 허용 목록 밖 조합(판정에 넣지 않음)')
    print('### 4.1 상태 면 위 tertiary 글자(4.5:1)에 필요한 최소 알파, regular 필터')
    for th in ('light', 'dark'):
        print(f'- {th}: ' + ', '.join(f'{st} {fmt_a(ref_tertiary[(th, st)])}' for st in meta['states']))
    print('### 4.2 고른 알파에서 허용 밖 토큰의 최악 대비')
    extra_tokens = ['text.primary', 'text.secondary', 'text.tertiary', 'accent.text', 'status.danger.text', 'border.strong', 'focus.ring']
    short = {'text.primary': '1차', 'text.secondary': '2차', 'text.tertiary': '3차', 'accent.text': '파랑글자',
             'status.danger.text': '빨강글자', 'border.strong': '입력경계', 'focus.ring': '초점링'}
    print('   글자는 4.5:1, 입력경계(C border.strong)·초점링(C focus.ring)은 3:1과 비교한다. 상태 면 위 입력경계와 thin 위 초점링이')
    print('   덮어쓰기(glass.ink.*)를 둔 이유다.')
    for th in ('light', 'dark'):
        S = sem[th]
        fills = tok['glass'][th]['fill']
        for name in ('thin', 'regular'):
            tint, alpha, blur, k, br, s = material_params(tok, th, name)
            bd = Backdrop(k, br, s)
            row = []
            for st in states:
                lo, _, hi, _ = lum_range(bd, [(tint, alpha)] + make_layers(st, fills))
                row.append(st + ' ' + ' '.join(f'{short[t]} {worst_ratio(lum(S[t]), lo, hi):.2f}' for t in extra_tokens))
            print(f'- {th} {name}: ' + ' | '.join(row))
    print('### 4.3 덮어쓰기 대신 알파를 올린다면: C 토큰 그대로 상태 면 위 3:1에 필요한 최소 알파')
    for th in ('light', 'dark'):
        S = sem[th]
        fills = tok['glass'][th]['fill']
        parts = []
        for name, t0 in (('regular', 'border.strong'), ('thin', 'focus.ring')):
            tint, alpha, blur, k, br, s = material_params(tok, th, name)
            bd = Backdrop(k, br, s)
            vals = []
            for st in meta['states']:
                ma = min_alphas(bd, tint, make_layers(st, fills), {t0: (lum(S[t0]), targets['ui'])})[t0]
                vals.append(f'{st} {fmt_a(ma)}')
            parts.append(f'{name} {t0}(고른 알파 {alpha:g}): ' + ', '.join(vals))
        print(f'- {th}: ' + ' / '.join(parts))
    print('### 4.4 wall·pane 상태 면 위 C 토큰 그대로(최악, 렌더 여유는 3절과 같은 방법)')
    for th in ('light', 'dark'):
        S = sem[th]
        fills = tok['glass'][th]['fill']
        base, A, aA, B, aB = wall_colors(tok['wall'][th])
        pts = wall_sweep(base, A, aA, B, aB)
        ptint, palpha, _ = color_of(tok['glass'][th]['pane']['tint'])
        for surf in ('wall', 'pane'):
            row = []
            for st in meta['states']:
                rgb, a, _ = color_of(fills[st])
                ls = []
                for _, p in pts:
                    c = p if surf == 'wall' else over(ptint, palpha, p)
                    ls.append(q8(over(rgb, a, c)))
                lo_c, hi_c = min(ls, key=lum), max(ls, key=lum)
                lo2 = lum(tuple(_cl(x - 1 / 255) for x in lo_c))
                hi2 = lum(tuple(_cl(x + 1 / 255) for x in hi_c))
                cells = []
                for t0 in ('border.strong', 'accent.text', 'status.danger.text'):
                    tl = lum(S[t0])
                    cells.append(f'{short[t0]} {worst_ratio(tl, lum(lo_c), lum(hi_c)):.2f}({worst_ratio(tl, lo2, hi2):.2f})')
                row.append(st + ' ' + ' '.join(cells))
            print(f'- {th} {surf}: ' + ' | '.join(row))
    print()

    # 5. 참고: 휘도 압축을 뺄 때 필요한 최소 알파
    print('## 5. 참고: 휘도 압축(contrast·brightness)을 뺄 때 필요한 최소 알파(saturate만 유지)')
    print('   2절과 같은 허용 목록(쉬는 상태와 상태 면 모두). 필요 = 허용 조합의 최소 알파 중 가장 큰 값.')
    for th in ('light', 'dark'):
        S = sem[th]
        fills = tok['glass'][th]['fill']
        for name in ('thin', 'regular'):
            tint, alpha, blur, k, br, s = material_params(tok, th, name)
            bd = Backdrop(1.0, 1.0, s)
            spec = surfaces[name]
            rows = []
            for st in states:
                layers = make_layers(st, fills)
                allowed = spec['rest'] if st == 'rest' else spec['states']
                keys = {(kind, t): (lum(tok_rgb(tok, S, th, t)), targets[kind]) for kind in ('text', 'icon', 'ui') for t in allowed.get(kind, [])}
                for key, v in min_alphas(bd, tint, layers, keys).items():
                    rows.append((st, key[0], key[1], v))
            rest = max(r[3] for r in rows if r[0] == 'rest')
            rest_by = max((r for r in rows if r[0] == 'rest'), key=lambda r: r[3])
            allv = max(r[3] for r in rows)
            all_by = max(rows, key=lambda r: r[3])
            print(f'- {th} {name}: 쉬는 상태만 {rest:.3f}({rest_by[1]} {rest_by[2]}), 상태 포함 {allv:.3f}({all_by[0]} {all_by[1]} {all_by[2]})')
    mock = meta.get('mockupForComparison')
    if mock:
        print('\n   목업(glass.html) 값으로 같은 계산(쉬는 상태, 최악 배경):')
        for th in ('light', 'dark'):
            S = sem[th]
            hexv, a = mock[th]['tint']
            sat = 1.8 if th == 'light' else 1.6
            lo, _, hi, _ = lum_range(Backdrop(1.0, 1.0, sat), [(hex2rgb(hexv), a)])
            vals = ', '.join(f'{t} {worst_ratio(lum(S[t]), lo, hi):.2f}' for t in ['text.primary', 'text.secondary', 'text.tertiary', 'accent.text'])
            print(f'   - {th} {hexv} 알파 {a:g}: {vals}')
    print()

    # 6. 참고: wall 대안 값
    alts = meta.get('wallAlternatives', {})
    if alts:
        print('## 6. 참고: 9절 wall 대안 값의 최악 대비(쉬는 상태 wall, 판정에 넣지 않음)')
        for alt_id, alt in alts.items():
            for th in ('light', 'dark'):
                S = sem[th]
                a = alt[th]
                base, A, aA, B, aB = wall_colors(tok['wall'][th])
                if 'base' in a:
                    base = hex2rgb(a['base'])
                if 'bloomA' in a:
                    A, aA = hex2rgb(a['bloomA'][0]), a['bloomA'][1]
                if 'bloomB' in a:
                    B, aB = hex2rgb(a['bloomB'][0]), a['bloomB'][1]
                ls = [(lum(q8(p)), q8(p)) for _, p in wall_sweep(base, A, aA, B, aB)]
                lo, hi = min(ls), max(ls)
                vals = ', '.join(f'{t} {worst_ratio(lum(S[t]), lo[0], hi[0]):.2f}' for t in ['text.tertiary', 'accent.text', 'border.strong'])
                print(f'- {alt_id} {th}: 최악 면 {rgb2hex(lo[1] if th == "light" else hi[1])}: {vals}')
        print()

    print(f'결과: 통과 {rep.ok}, 실패 {rep.fail}')
    return rep.fail == 0


def main():
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    ap.add_argument('--src', default=SRC)
    ap.add_argument('--resolved', default=RESOLVED)
    args = ap.parse_args()
    ok = run(os.path.abspath(args.src), os.path.abspath(args.resolved))
    sys.exit(0 if ok else 1)


if __name__ == '__main__':
    main()
