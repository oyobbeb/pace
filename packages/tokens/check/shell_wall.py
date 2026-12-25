#!/usr/bin/env python3
"""셸 모드 창 바탕의 대비 검사.

실행: pnpm --filter @pace/tokens check     실패가 하나라도 있으면 종료 코드 1.
셸 모드에서는 wall 그래디언트 대신 시스템 재질 위에 `bg.sidebar` 틴트를 한 겹 깐다. 재질이 무슨 색을 그릴지 모른다.
  1. 재질이 어떤 색이든(256³) wall·pane의 허용 토큰이 기준을 지키는 최소 틴트 알파. SAFE가 이보다 높아야 한다.
  2. 틴트를 TARGET까지 낮출 때 재질 픽셀이 지켜야 할 회색 범위. 실기에서 잰 값과 비교한다.
"""
import importlib.util
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
spec = importlib.util.spec_from_file_location('glass_contrast', os.path.join(HERE, 'glass_contrast.py'))
g = importlib.util.module_from_spec(spec)
sys.modules['glass_contrast'] = g
spec.loader.exec_module(g)

TARGET = {'light': 0.60, 'dark': 0.60}    # 재질을 잰 뒤의 목표
STATES = ('rest', 'hover', 'pressed', 'selected')

tok, S, _ = g.load(g.SRC, g.RESOLVED)
meta = tok['$extensions']['app.pace.glass']
SAFE = meta['shellWallAlpha']              # 재질을 재기 전의 값. CSS도 이 값을 쓴다
any_colour = g.Backdrop(1, 1, 1)           # 필터 없음


def keys(theme, surface, state):
    allowed = meta['surfaces'][surface]['rest' if state == 'rest' else 'states']
    return {f'{kind} {n}': (g.lum(g.tok_rgb(tok, S[theme], theme, n)), target)
            for kind, target in meta['targets'].items() for n in allowed[kind]}


def layers(theme, surface, state):
    pane, alpha, _ = g.color_of(tok['glass'][theme]['pane']['tint'])
    return ([(pane, alpha)] if surface == 'pane' else []) + g.make_layers(state, tok['glass'][theme]['fill'])


cases = [(s, st) for s in ('wall', 'pane') for st in STATES]
failed = False
for theme in ('light', 'dark'):
    base = S[theme]['bg.sidebar']
    need = {}
    for s, st in cases:
        for n, a in g.min_alphas(any_colour, base, layers(theme, s, st), keys(theme, s, st)).items():
            need[f'{s} {st} {n}'] = 2 if a is None else a
    worst = max(need, key=need.get)
    ok = SAFE[theme] >= need[worst]
    failed |= not ok
    print(f"{'✓' if ok else '✗'} {theme}: 최소 알파 {need[worst]:.3f} ({worst}), 고른 값 {SAFE[theme]:.2f}")

    good = []
    for v in range(256):
        def passes(s, st):
            c = g.over(base, TARGET[theme], (v / 255,) * 3)
            for rgb, a in layers(theme, s, st):
                c = g.over(rgb, a, c)
            return all(g.ratio_l(t, g.lum(c)) >= target for t, target in keys(theme, s, st).values())
        if all(passes(s, st) for s, st in cases):
            good.append(v)
    failed |= not good
    print(f"  {theme}: 알파 {TARGET[theme]:.2f}이면 재질 픽셀은 #{good[0]:02x}–#{good[-1]:02x}(회색 기준) 안이어야 한다")
sys.exit(failed)
