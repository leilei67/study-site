# /// script
# requires-python = ">=3.11"
# dependencies = ["fonttools"]
# ///
"""Draw the unit posters: public/figs/unit-<CODE>.svg, 400 x 400, in the spirit of the OTIS unit artwork.

Usage (on a Mac, for its fonts): uv run scripts/unit-posters.py

A poster fills its square with one scene that plays on the unit's topic, its name in big lettering and a few
small formulas. Lettering is saved as outlines, so showing a poster needs no font. To add one, copy a section below.
"""
import math, random
from functools import lru_cache
from pathlib import Path
from fontTools.ttLib import TTFont, TTCollection
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen

out = Path(__file__).resolve().parents[1] / "public" / "figs"; INK = "#1f2333"
SUP = "/System/Library/Fonts/Supplemental/"; SYS = "/System/Library/Fonts/"
FILES = {"hand": [(SUP + "Comic Sans MS Bold.ttf", None)], "chalk": [(SUP + "Chalkduster.ttf", None)],
  "marker": [(SYS + "MarkerFelt.ttc", "Wide")], "slab": [(SUP + "Rockwell.ttc", "Bold")],
  "script": [(SUP + "SnellRoundhand.ttc", "Black")], "fancy": [(SUP + "Luminari.ttf", None)], "brush": [(SUP + "Brush Script.ttf", None)]}
BACK = [(SUP + "Comic Sans MS Bold.ttf", None), (SUP + "STIXTwoMath.otf", None), (SUP + "Arial Unicode.ttf", None)]

@lru_cache(None)
def font(path, style):
    if not Path(path).exists(): return None
    if path.endswith("ttc"):
        fs = TTCollection(path).fonts
        f = next((f for f in fs if style and f["name"].getDebugName(2) and style in (f["name"].getDebugName(4) or "")), fs[0])
    else: f = TTFont(path)
    return f, f.getGlyphSet(), f.getBestCmap(), f["head"].unitsPerEm

def pick(name, ch):
    for p, s in FILES[name] + BACK:
        f = font(p, s)
        if f and ord(ch) in f[2]: return f
    raise SystemExit(f"no glyph for {ch!r}")

def T(text, x, y, size, name="hand", fill=INK, stroke=None, sw=0, rot=0, anchor="middle", gap=0, wob=0, sizes=None, bend=0, extra=""):
    """_x and ^x make sub- and superscripts. sizes: a size per letter. bend: arch height. wob: jitter per letter, degrees."""
    runs, i = [], 0
    while i < len(text):
        mode = {"_": -1, "^": 1}.get(text[i], 0)
        if mode: i += 1
        runs.append((text[i], mode)); i += 1
    rnd, items, w = random.Random(text), [], 0
    for k, (ch, mode) in enumerate(runs):
        f, gs, cmap, upm = pick(name, ch)
        s = (sizes[k] if sizes else size) * (.62 if mode else 1) / upm
        g = gs[cmap[ord(ch)]]
        items.append((g, gs, s, w, g.width * s, {0: 0, -1: size * .16, 1: -size * .36}[mode]))
        w += g.width * s + gap
    w -= gap; x0 = {"middle": -w / 2, "start": 0, "end": -w}[anchor]
    ca, sa, d = math.cos(math.radians(rot)), math.sin(math.radians(rot)), []
    for g, gs, s, gx, gw, dy in items:
        cx = x0 + gx + gw / 2; u = 2 * (gx + gw / 2) / w - 1 if w else 0
        a = math.radians(rnd.uniform(-wob, wob)) + (math.atan(4 * bend * u / w) if bend else 0)
        ly = dy - bend * (1 - u * u) + (rnd.uniform(-wob, wob) * size * .008)
        c, n = math.cos(a), math.sin(a)
        # glyph space (y up) -> letter turned about its bottom centre -> line -> page
        m = (s * c, s * n, s * n, -s * c, cx - gw / 2 * c, ly - gw / 2 * n)
        m = (ca * m[0] - sa * m[1], sa * m[0] + ca * m[1], ca * m[2] - sa * m[3], sa * m[2] + ca * m[3],
             ca * m[4] - sa * m[5] + x, sa * m[4] + ca * m[5] + y)
        pen = SVGPathPen(gs, ntos=lambda v: f"{v:.1f}".rstrip("0").rstrip(".")); g.draw(TransformPen(pen, m)); d.append(pen.getCommands())
    st = f' stroke="{stroke}" stroke-width="{sw}" paint-order="stroke"' if stroke else ""
    return f'<path fill="{fill}"{st} {extra} d="{"".join(d)}"/>'

n = lambda v: f"{v:.1f}".rstrip("0").rstrip(".")
line = lambda pts: "M" + "L".join(f"{n(x)} {n(y)}" for x, y in pts)
def P(d, fill="none", stroke=INK, sw=4, extra=""): return f'<path d="{d}" fill="{fill}" stroke="{stroke}" stroke-width="{sw}" {extra}/>'
def R(x, y, w, h, fill, rx=4, stroke=INK, sw=4, extra=""): return f'<rect x="{n(x)}" y="{n(y)}" width="{n(w)}" height="{n(h)}" rx="{rx}" fill="{fill}" stroke="{stroke}" stroke-width="{sw}" {extra}/>'
def E(x, y, rx, ry, fill, stroke=INK, sw=4, extra=""): return f'<ellipse cx="{n(x)}" cy="{n(y)}" rx="{n(rx)}" ry="{n(ry)}" fill="{fill}" stroke="{stroke}" stroke-width="{sw}" {extra}/>'
def G(items, tf="", extra=""): return f'<g{f" transform={chr(34)}{tf}{chr(34)}" if tf else ""} {extra}>' + "".join(items) + "</g>"
def grad(i, *stops, kind="linear", at='x1="0" y1="0" x2="0" y2="1"'):
    return f'<{kind}Gradient id="{i}" {at}>' + "".join(f'<stop offset="{o}" stop-color="{c}"/>' for o, c in stops) + f"</{kind}Gradient>"
def save(code, title, defs, body):
    # w: a slight wobble, so lines look drawn by hand
    wob = '<filter id="w" x="-5%" y="-5%" width="110%" height="110%"><feTurbulence type="fractalNoise" baseFrequency=".018" numOctaves="2" seed="4"/><feDisplacementMap in="SourceGraphic" scale="7" xChannelSelector="R" yChannelSelector="G"/></filter>'
    (out / f"unit-{code}.svg").write_text(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400" stroke-linecap="round" stroke-linejoin="round"><title>{title}</title>'
        f'<defs>{wob}{defs}</defs>{"".join(body)}</svg>\n', encoding="utf8")

def cloud(x, y, s, fill="#fff", stroke="none", sw=0):
    return P(f"M{n(x-46*s)} {n(y)}a{n(18*s)} {n(18*s)} 0 0 1 {n(14*s)} {n(-28*s)}a{n(26*s)} {n(26*s)} 0 0 1 {n(48*s)} {n(-8*s)}a{n(20*s)} {n(20*s)} 0 0 1 {n(28*s)} {n(36*s)}Z", fill, stroke, sw)

# ---- SER: a train of terms, each carriage smaller than the last, coloured in blocks of 1, 2, 4, 8
b = [R(0, 0, 400, 400, "url(#sky)", 0, "none", 0), E(330, 205, 46, 46, "#ffd23f", "none", 0), E(330, 205, 62, 62, "#ffe48a", "none", 0, 'opacity=".45"'),
     cloud(330, 60, .8), cloud(210, 178, .6)]
b.append(G([P("M-10 262Q60 190 140 238T300 214T420 236V420H-10Z", "#8fd694"), P("M-10 300Q90 238 200 276T420 262V420H-10Z", "#57b96b"), P("M-10 322H410V410H-10Z", "#d9a066")], extra='filter="url(#w)"'))
ties = [P(f"M{x} 334l-7 14", stroke="#7a4b2a", sw=6) for x in range(8, 410, 22)]
b.append(G(ties + [P("M-10 334H410", stroke="#4a4e69", sw=6)]))
train = [P("M34 318L6 330H40Z", "#4a4e69"), R(36, 190, 20, 44, "#e63946", 3), R(29, 180, 34, 14, "#ffd23f", 4), R(24, 228, 70, 66, "#e63946", 14), R(74, 196, 58, 100, "#c1121f", 6), R(66, 184, 74, 16, "#ffd23f", 5),
         R(86, 212, 34, 32, "#cdefff", 4), R(18, 290, 116, 18, "#4a4e69", 4), E(24, 258, 8, 10, "#ffe48a")]
for wx, r in ((44, 16), (78, 16), (113, 16)): train += [E(wx, 316, r, r, "#ffd23f"), E(wx, 316, 4, 4, INK, "none", 0)]
train.append(T("a_1", 56, 272, 28, "hand", "#fff"))
x, cols = 144, ["#ff9f1c", "#ff9f1c"] + ["#3a86ff"] * 4 + ["#9b5de5"] * 12
for k, c in enumerate(cols, 2):
    w, h = 66 * (2 / k) ** 1.05, 86 * (2 / k) ** .8
    if x + w > 420: break
    r = max(2.5, 13 * (2 / k) ** .7); sw = max(1.6, 4 * (2 / k) ** .35); top = 331 - r - h
    train += [P(f"M{n(x-8)} {n(331-r-4)}H{n(x)}", sw=sw + 1), R(x, top, w, h, c, 4, sw=sw)]
    for q in (.24, .76): train.append(E(x + w * q, 331 - r, r, r, "#ffd23f", sw=sw))
    if k < 6: train.append(T(f"a_{k}", x + w / 2, top + h * .5, w * .42, "hand", "#fff"))
    x += w + 8 * (2 / k) ** .7
b.append(G(train))
for i, (cx, cy, r) in enumerate(((56, 166, 10), (74, 152, 14), (100, 142, 19))): b.append(E(cx, cy, r, r, "#fff", sw=3))
b.append(T("∑", 100, 150, 24, "hand", INK))
b.append(T("SERIES", 200, 112, 100, "marker", "#fff", INK, 13, rot=0, gap=5, wob=4, sizes=[132, 114, 98, 84, 72, 62]))
b.append(T("SERIES", 200, 112, 100, "marker", "url(#t)", gap=5, wob=4, sizes=[132, 114, 98, 84, 72, 62]))
b += [T("n·a_n → 0", 78, 385, 26, "hand", "#5b3419", rot=-3), T("∑1/n^2 = π^2/6", 292, 387, 26, "hand", "#5b3419", rot=2)]
save("SER", "Series: a train whose carriages shrink like the terms", grad("sky", (0, "#4cc9f0"), (.5, "#bdeaf7"), (.75, "#fff3c4")) + grad("t", (0, "#ffd23f"), (1, "#ff6b35")), b)

# ---- A07: guards in uniform along a curve, each inside the same delta by epsilon box
f = lambda x: 298 + 25 * math.sin((x + 20) / 262 * 2 * math.pi)
curve = [(x, f(x)) for x in range(-10, 412, 6)]
b = [R(0, 0, 400, 400, "url(#sky)", 0, "none", 0)]
b += [P(f"M{k} 0V400", stroke="#8fb8de", sw=1, extra='opacity=".45"') for k in range(20, 400, 20)] + [P(f"M0 {k}H400", stroke="#8fb8de", sw=1, extra='opacity=".45"') for k in range(20, 400, 20)]
b.append(P(line(curve) + "V420H-10Z", "url(#hill)", "none", 0))
def guard(x, y):
    return G([R(-13, -26, 12, 24, "#22305c", 2, sw=3), R(1, -26, 12, 24, "#22305c", 2, sw=3), E(-9, -1, 10, 5, INK, "none", 0), E(9, -1, 10, 5, INK, "none", 0),
      P("M-19 -52L-24 -28", stroke=INK, sw=11), P("M19 -52L24 -28", stroke=INK, sw=11), P("M-19 -52L-24 -28", stroke="#d62839", sw=6), P("M19 -52L24 -28", stroke="#d62839", sw=6),
      R(-17, -58, 34, 35, "#d62839", 7, sw=3), P("M-16 -33H16", stroke="#fff", sw=5), P("M0 -54V-38", stroke="#ffd23f", sw=4, extra='stroke-dasharray="0 7"'),
      E(0, -66, 12, 11, "#ffd9b8", sw=3), P("M-17 -69C-20 -106 20 -106 17 -69Q0 -78 -17 -69Z", INK, INK, 3), E(-4.5, -65, 1.8, 2.2, INK, "none", 0), E(4.5, -65, 1.8, 2.2, INK, "none", 0), P("M-4 -59.500Q0 -57 4 -59.500", sw=2)], f"translate({n(x)} {n(y)})")
xs = (52, 151, 250, 349)
for x in xs: b.append(R(x - 34, f(x) - 104, 68, 134, "#fff3a3", 3, "#e07a00", 4, 'fill-opacity=".72" stroke-dasharray="9 8"'))
b.append(P(line(curve), stroke=INK, sw=6))
b += [guard(x, f(x) - 2) for x in xs]
b += [T("δ", 151, f(151) + 54, 30, "hand", "#fff"), T("ε", 201, f(151) - 40, 32, "hand", "#c25e00"), T("|x−y| < δ  ⇒  |f(x)−f(y)| < ε", 200, 389, 21, "hand", "#fff")]
b += [T("UNIFORM", 200, 76, 66, "slab", "#fff", INK, 13, gap=3), T("UNIFORM", 200, 76, 66, "slab", "#d62839", gap=3),
      T("continuity", 200, 140, 76, "script", "#fff", "#fff", 9, gap=-1), T("continuity", 200, 140, 76, "script", "#22305c", "#22305c", 1.5, gap=-1)]
save("A07", "Uniform continuity: guards in uniform along a curve, each in the same box", grad("sky", (0, "#a9d6ff"), (1, "#f4fbff")) + grad("hill", (0, "#54b36a"), (1, "#1f7a4d")), b)

def frog(x, y, s, jump=False, rich=False):
    g, d = "#6cc644", "#3f8f2e"
    legs = [P("M-34 14C-70 30 -66 62 -84 78M34 14C70 30 66 62 84 78", stroke=INK, sw=22), P("M-34 14C-70 30 -66 62 -84 78M34 14C70 30 66 62 84 78", stroke=g, sw=13),
            P("M-84 78l-17 5M-84 78l-9 15M-84 78l5 16M84 78l17 5M84 78l9 15M84 78l-5 16", stroke=INK, sw=12), P("M-84 78l-17 5M-84 78l-9 15M-84 78l5 16M84 78l17 5M84 78l9 15M84 78l-5 16", stroke=g, sw=5),
            P("M-40 -6C-62 -14 -72 -30 -86 -38M40 -6C62 -14 72 -30 86 -38", stroke=INK, sw=18), P("M-40 -6C-62 -14 -72 -30 -86 -38M40 -6C62 -14 72 -30 86 -38", stroke=g, sw=10)] if jump else [
            E(-46, 26, 27, 20, d), E(46, 26, 27, 20, d), P("M-62 44h-20M-56 46l-14 8M62 44h20M56 46l14 8", stroke=INK, sw=11), P("M-62 44h-20M-56 46l-14 8M62 44h20M56 46l14 8", stroke=g, sw=5)]
    face = [E(0, 6, 52, 42, g), E(0, 24, 33, 22, "#e4f7c0", "none", 0), E(-27, -34, 19, 19, g), E(27, -34, 19, 19, g), P("M-42 -22Q0 -34 42 -22L40 -6H-40Z", g, "none", 0),
            E(-27, -36, 12, 12, "#fff", sw=3), E(27, -36, 12, 12, "#fff", sw=3), E(-24, -35, 6, 7, INK, "none", 0), E(24, -35, 6, 7, INK, "none", 0), E(-22, -38, 2, 2, "#fff", "none", 0), E(26, -38, 2, 2, "#fff", "none", 0),
            P("M-28 -4Q0 20 28 -4", sw=4), E(-36, 2, 7, 4.5, "#ff9aa2", "none", 0), E(36, 2, 7, 4.5, "#ff9aa2", "none", 0)]
    if rich: face += [E(27, -36, 17, 17, "none", "#ffd23f", 5), P("M43 -30Q56 -6 46 22", stroke="#ffd23f", sw=3),
        P("M0 28L-24 17V40ZM0 28L24 17V40Z", "#d62839", sw=3), E(0, 28, 6, 6, "#d62839", sw=3),
        R(-28, -118, 56, 62, "#2b2140", 5), R(-28, -76, 56, 13, "#d62839", 0, sw=3), E(0, -56, 47, 8, "#2b2140")]
    return G(legs + face, f"translate({x} {y}) scale({s})")

# ---- DPA: a frog hops from state to state; dp[i] comes from dp[i-1] and dp[i-2]
b = [R(0, 0, 400, 400, "url(#sky)", 0, "none", 0), cloud(66, 52, .7), cloud(352, 150, .75)]
b.append(G([P("M-10 262H410V410H-10Z", "url(#pond)", "none", 0), P("M-10 262Q100 254 200 262T410 260", stroke="#e9fbff", sw=5)], extra='filter="url(#w)"'))
for x in (14, 30, 384, 368): b += [P(f"M{x} 280Q{x+4} 220 {x - 6 + x % 13} {186 + x % 31}", stroke="#2d7a3a", sw=5), E(x - 5 + x % 13, 192 + x % 31, 6, 15, "#8a5a2b", sw=3)]
b += [P(d, stroke="#d8f6ff", sw=4, extra='opacity=".8"') for d in ("M30 372q14 -7 28 0t28 0", "M318 364q14 -7 28 0t28 0", "M170 268q12 -6 24 0", "M108 356q10 -5 20 0")]
def pad(x, y, r, label, fill="#3fae5a", c="#fff"):
    ry = r * .42
    return G([E(x, y + 6, r, ry, "#1c6f86", "none", 0, 'opacity=".5"'), P(f"M{n(x)} {n(y)}L{n(x+r*.55)} {n(y-ry*.83)}A{r} {n(ry)} 0 1 1 {n(x+r*.2)} {n(y-ry*.98)}Z", fill), T(label, x - 3, y + 14, 25, "hand", c, INK, 5)])
b += [pad(72, 318, 54, "i−2"), pad(198, 330, 54, "i−1"), pad(326, 312, 58, "i", "#ffd23f", "#fff")]
b.append(P("M76 292C110 116 282 112 332 262", stroke="#fff", sw=7, extra='stroke-dasharray="2 16"'))
b.append(P("M337 284L320 262L345 256Z", "#fff", "#fff", 3))
b += [P(d, stroke=c, sw=w) for c, w in ((INK, 14), ("#ff6b35", 7)) for d in ("M210 306C222 258 262 250 281 284",)]
b.append(P("M288 300L267 284L292 270Z", "#ff6b35", INK, 3.5))
b.append(frog(186, 196, .82, jump=True))
b += [T("DP I", 200, 116, 124, "marker", "#fff", INK, 16, gap=6, wob=3), T("DP I", 200, 116, 124, "marker", "url(#t)", gap=6, wob=3)]
b.append(T("dp[i] = min_j(dp[j] + cost)", 200, 389, 23, "hand", "#fff", "#12506b", 5))
save("DPA", "DP I: a frog hops from state to state", grad("sky", (0, "#8fe3ff"), (.7, "#f3ffe3")) + grad("pond", (0, "#48bfe3"), (1, "#1d6f8f")) + grad("t", (0, "#c6f432"), (1, "#2f9e44")), b)

# ---- DPB: the same frog, richer, in front of a wall of dominoes
rnd = random.Random(5)
def tiling(N):
    got = {}
    def go():
        c = next(((r, k) for r in range(N) for k in range(N) if (r, k) not in got), None)
        if c is None: return True
        for dr, dk in rnd.sample([(0, 1), (1, 0)], 2):
            o = (c[0] + dr, c[1] + dk)
            if max(o) < N and o not in got:
                got[c] = got[o] = (c, o)
                if go(): return True
                del got[c], got[o]
        return False
    go(); return sorted(set(got.values()))
b = [R(0, 0, 400, 400, "#241640", 0, "none", 0)]
for (r, k), (r2, k2) in tiling(10): b.append(R(k * 40 + 2, r * 40 + 2, (k2 - k + 1) * 40 - 4, (r2 - r + 1) * 40 - 4, rnd.choice(["#4a2c82", "#55349a", "#3d2470", "#6240ad"]), 7, "none", 0))
b.append(R(0, 0, 400, 400, "url(#glow)", 0, "none", 0))
def coin(x, y, r=21, label=""):
    return G([E(x, y, r, r * .8, "#ffca3a", sw=3), E(x, y - 1, r * .7, r * .54, "#ffe07a", "#d08c00", 2), T(label, x, y + 6, 20, "hand", "#8a5a00") if label else ""])
heap = []
for row, (y, half, c) in enumerate(((300, 74, 5), (322, 116, 8), (344, 154, 10), (366, 188, 12), (390, 210, 13))):
    for i in range(c): heap.append(coin(200 - half + 2 * half * i / (c - 1) + rnd.uniform(-4, 4), y + rnd.uniform(-4, 4), label=rnd.choice(["0", "1"]) if row > 0 and rnd.random() < .75 else ""))
b += heap[:5] + [frog(200, 262, .98, rich=True)] + heap[5:]
for x, y, s in ((62, 300, 12), (346, 290, 14), (300, 334, 9), (112, 340, 9)): b.append(P(f"M{x} {y-s}Q{x} {y} {x+s} {y}Q{x} {y} {x} {y+s}Q{x} {y} {x-s} {y}Q{x} {y} {x} {y-s}Z", "#fff", "#fff", 2))
b += [T("DP II", 200, 112, 122, "marker", "#fff", INK, 17, gap=6, wob=3), T("DP II", 200, 112, 122, "marker", "url(#t)", gap=6, wob=3)]
b += [T("dp[mask]", 74, 208, 26, "hand", "#e6d8ff", rot=-9), T("dp[l][r]", 332, 200, 26, "hand", "#e6d8ff", rot=8), T("n·2^n", 58, 254, 24, "hand", "#cdb6ff", rot=5), T("tight?", 344, 246, 23, "hand", "#cdb6ff", rot=-6)]
save("DPB", "DP II, richer states: the same frog in a top hat on a heap of coins", grad("glow", (0, "#ffd97a55"), (.55, "#ffd97a11"), (1, "#0e071f99"), kind="radial", at='cx=".5" cy=".6" r=".7"') + grad("t", (0, "#fff3b0"), (.5, "#ffc300"), (1, "#e07a00")), b)

# ---- C06: a tailor's scissors cut the tail off a tape measure marked with the terms of a series
b = [R(0, 0, 400, 400, "url(#cloth)", 0, "none", 0)]
b += [P(f"M{k} 0V400", stroke="#ffffff", sw=1, extra='opacity=".08"') for k in range(0, 401, 10)] + [P(f"M0 {k}H400", stroke="#ffffff", sw=1, extra='opacity=".08"') for k in range(0, 401, 10)]
chalk = lambda f, c, d: P(line([(x, y) for x in range(-6, 408, 4) if 270 < (y := 322 - 42 * f((x - 96) / 44)) < 420]), stroke=c, sw=4, extra=f'stroke-dasharray="{d}" opacity=".85"')
b += [chalk(math.sin, "#ffffff", "1 0"), chalk(lambda t: t - t**3 / 6, "#ffd23f", "11 9"), chalk(lambda t: t - t**3 / 6 + t**5 / 120, "#8ef0d0", "3 9")]
def tape(w, marks, tail=False):
    g = [R(0, -31, w, 62, "url(#tape)", 3, sw=5)] + [P(f"M{n(x)} -29v{14 if i % 5 else 24}", stroke=INK, sw=2.500) for i, x in enumerate(range(11, int(w) - 4, 11), 1)]
    return g + [T(m, x, 19, s, "slab", "#c1121f") for m, x, s in marks]
b.append(G(tape(300, [("1", 42, 30), ("x", 88, 32), ("x^2/2!", 158, 27), ("x^3/3!", 248, 27)]), "translate(-22 218) rotate(-4)"))
b.append(G(tape(150, [("R_n", 58, 38)]), "translate(306 214) rotate(24)"))
blade = lambda s: G([P("M-9 14L-7 -122Q6 -112 11 -84L10 14Z", "#e8edf5", sw=5), P("M3 -90V-8", stroke="#a9b4c6", sw=3), P("M-6 6L-5 40", stroke=INK, sw=20), P("M-6 6L-5 40", stroke="#e63946", sw=11),
    E(-4, 66, 25, 30, "none", INK, 21), E(-4, 66, 25, 30, "none", "#e63946", 12)], f"scale({s} 1) rotate(17)")
b.append(G([blade(1), blade(-1), E(0, 0, 8, 8, "#ffd23f", sw=4)], "translate(296 268) rotate(-3) scale(.98)"))
b += [T("TAYLOR", 200, 98, 77, "slab", "#fff", INK, 16, gap=2), T("TAYLOR", 200, 98, 77, "slab", "url(#t)", gap=2),
      T("cut the tail, bound the rest", 200, 136, 23, "hand", "#ffffff", INK, 5)]
save("C06", "Taylor's theorem: a tailor's scissors cut the remainder off a tape of terms",
     grad("cloth", (0, "#2a6f97"), (1, "#123a5c")) + grad("tape", (0, "#ffe27a"), (1, "#ffc21f")) + grad("t", (0, "#ffe27a"), (1, "#ff8c42")), b)

# ---- C07: a cat gets furrier as more waves are added to its outline
b = [R(0, 0, 400, 400, "url(#wall)", 0, "none", 0)]
sq = lambda x: 176 - 15 * sum(math.sin((2 * k - 1) * x / 34) / (2 * k - 1) for k in range(1, 7)) * 4 / math.pi
b += [P(line([(x, sq(x)) for x in range(-6, 408, 2)]), stroke="#ffffff", sw=5, extra='opacity=".55"'), P("M-10 352H410V410H-10Z", "#7b3f61", "none", 0), P("M-10 352H410", sw=5)]
def cat(x, y, r, waves, amp, fur, belly, tail):
    rad = lambda a: r + amp * sum(math.sin(k * waves[0] * a) / k for k in range(1, waves[1] + 1))
    ring = lambda q, sx=1, sy=1, cy=0: line([(sx * q * rad(a) * math.cos(a), cy + sy * q * rad(a) * math.sin(a)) for a in (2 * math.pi * i / 720 for i in range(720))]) + "Z"
    u = r / 100
    ear = lambda s: P(f"M{n(s*86*u)} {n(-42*u)}L{n(s*82*u)} {n(-132*u)}L{n(s*22*u)} {n(-90*u)}Z", fur) + P(f"M{n(s*74*u)} {n(-66*u)}L{n(s*73*u)} {n(-108*u)}L{n(s*44*u)} {n(-88*u)}Z", "#ffb3c1", "none", 0)
    eye = lambda s: G([E(s * 36 * u, -14 * u, 17 * u, 19 * u, "#fff", sw=max(2.5, 4 * u)), E(s * 33 * u, -12 * u, 8 * u, 13 * u, INK, "none", 0), E(s * 33 * u + 3 * u, -17 * u, 3.4 * u, 3.4 * u, "#fff", "none", 0)])
    w = max(2.2, 3.6 * u)
    return G([P(tail, stroke=INK, sw=26 * u + 8), P(tail, stroke=fur, sw=26 * u), ear(-1), ear(1), P(ring(1), fur, sw=max(3, 4.5 * u)), P(ring(.5, 1.05, .72, 34 * u), belly, "none", 0), eye(-1), eye(1),
        P(f"M{n(-9*u)} {n(16*u)}H{n(9*u)}L0 {n(26*u)}Z", "#ff6b8a", sw=w), P(f"M0 {n(27*u)}V{n(36*u)}M{n(-20*u)} {n(36*u)}Q{n(-10*u)} {n(50*u)} 0 {n(36*u)}Q{n(10*u)} {n(50*u)} {n(20*u)} {n(36*u)}", sw=w)]
        + [P(f"M{n(s*42*u)} {n(q*u)}L{n(s*104*u)} {n((q*2.1-18)*u)}", sw=w) for s in (-1, 1) for q in (18, 28, 38)], f"translate({x} {y})")
b.append(cat(262, 266, 90, (21, 9), 11, "#ff9f43", "#ffe3bd", "M70 60Q150 70 128 -6"))
b.append(cat(76, 312, 43, (7, 1), 3, "#b9c4d6", "#eef2f8", "M-34 22Q-78 30 -62 -14"))
b += [T("N=1", 74, 243, 26, "hand", "#fff", INK, 6, rot=-6), T("N=9", 358, 172, 28, "hand", "#fff", INK, 6, rot=7),
      T("FOURIER", 200, 108, 98, "marker", "#fff", INK, 17, gap=3, wob=3), T("FOURIER", 200, 108, 98, "marker", "url(#t)", gap=3, wob=3),
      T("f(x) = ∑ γ_n e^i^n^x", 108, 388, 25, "hand", "#fff"), T("∑|γ_n|^2", 330, 388, 25, "hand", "#ffe27a")]
save("C07", "Fourier series: a cat grows furrier as more waves are added", grad("wall", (0, "#ffd1dc"), (.6, "#ff8fab"), (1, "#c9507f")) + grad("t", (0, "#fff3b0"), (.5, "#ffc300"), (1, "#f3722c")), b)

# ---- A06: a goat on a rope; everything within reach of the peg is grazed, nothing beyond it is
b = [R(0, 0, 400, 400, "url(#field)", 0, "none", 0)]
rnd = random.Random(6); cx, cy, rad = 200, 250, 128
def tuft(x, y, s, c): return P(f"M{n(x-7*s)} {n(y)}Q{n(x-8*s)} {n(y-12*s)} {n(x-12*s)} {n(y-19*s)}M{n(x)} {n(y)}Q{n(x)} {n(y-15*s)} {n(x+1*s)} {n(y-26*s)}M{n(x+7*s)} {n(y)}Q{n(x+8*s)} {n(y-12*s)} {n(x+13*s)} {n(y-18*s)}", stroke=c, sw=4.5)
spots = [(x + rnd.uniform(-9, 9), y + rnd.uniform(-7, 7)) for y in range(140, 412, 27) for x in range(8, 410, 30)]
b += [tuft(x, y, 1, rnd.choice(["#0f5132", "#14623d", "#1b7a4b"])) for x, y in spots if math.hypot(x - cx, y - 10 - cy) > rad + 14]
b += [E(cx, cy, rad, rad, "#c9ec8f", INK, 6), E(cx, cy, rad - 11, rad - 11, "none", "#ffffff", 3, 'stroke-dasharray="3 11" opacity=".9"')]
b += [P(f"M{n(x)} {n(y)}l-3 -6M{n(x+5)} {n(y)}l2 -7", stroke="#8cc152", sw=3) for x, y in ((130, 208), (118, 268), (166, 334), (236, 346), (176, 178), (262, 172), (150, 300), (212, 200))]
b += [P(f"M{cx} {cy-6}Q236 296 274 316", stroke=INK, sw=9), P(f"M{cx} {cy-6}Q236 296 274 316", stroke="#e0a458", sw=4.5)]
b += [R(cx - 6, cy - 26, 12, 34, "#8a5a2b", 3), E(cx, cy + 9, 13, 5, "#7a9c46", "none", 0), T("0", cx - 21, cy + 6, 26, "slab", INK), T("R", 214, 306, 36, "slab", "#c1121f", "#fff", 5)]
goat = [P("M-30 20V50M-14 22V52M16 22V52M31 18V50", stroke=INK, sw=14), P("M-30 20V48M-14 22V50M16 22V50M31 18V48", stroke="#fff", sw=7), P("M-42 -8Q-56 -16 -52 -28", stroke=INK, sw=11), P("M-42 -8Q-56 -16 -52 -28", stroke="#fff", sw=5),
  P("M-44 2C-46 -24 -20 -24 0 -22S40 -28 42 -2S34 30 0 28S-42 28 -44 2Z", "#fff", sw=4.5), P("M-22 -8q6 7 12 0M-2 4q6 7 12 0M-20 12q6 7 12 0", stroke="#c8ccd8", sw=3),
  P("M46 -56C38 -84 20 -82 14 -70M58 -56C58 -86 40 -96 30 -90", stroke=INK, sw=10), P("M46 -56C38 -84 20 -82 14 -70M58 -56C58 -86 40 -96 30 -90", stroke="#e0a458", sw=4.5),
  P("M34 -40L16 -34Q20 -24 36 -28Z", "#ffd9e0", sw=4), P("M32 -14C28 -42 36 -60 54 -60S78 -44 84 -26Q84 -12 70 -14Q56 -10 50 4Z", "#fff", sw=4.5),
  P("M66 -12Q68 4 60 12Q56 0 56 -10Z", "#eef0f6", sw=3.5), E(57, -41, 7, 8, "#ffd23f", sw=3), R(52, -43, 10, 4, INK, 1, "none", 0), E(79, -26, 2, 2.500, INK, "none", 0), P("M70 -19Q76 -17 81 -20", sw=3), P("M35 -10Q42 -2 52 -2", stroke="#c1121f", sw=8)]
b.append(G(goat, "translate(240 334) scale(.8)"))
b += [T("POWER", 200, 62, 66, "slab", "#fff", INK, 15, gap=5), T("POWER", 200, 62, 66, "slab", "url(#t)", gap=5), T("SERIES", 200, 112, 58, "slab", "#fff", INK, 15, gap=5), T("SERIES", 200, 112, 58, "slab", "url(#t)", gap=5)]
b += [T("|z| < R", 142, 214, 25, "hand", "#22643c"), T("|z| > R", 52, 178, 25, "hand", "#fff", INK, 6, rot=-7), T("|z| = R ?", 340, 172, 22, "hand", "#ffe27a", INK, 6, rot=7), T("∑ a_n z^n", 54, 384, 27, "hand", "#fff", INK, 6)]
save("A06", "Power series: a goat on a rope of length R grazes everything it can reach and nothing beyond", grad("field", (0, "#7ccf8a"), (.35, "#2f9e5b"), (1, "#1a6e42")) + grad("t", (0, "#fff3b0"), (1, "#ffb627")), b)

# ---- BCS: a cow detective tries every stall door in turn; all are crossed off but one
b = [R(0, 0, 400, 400, "url(#barn)", 0, "none", 0)]
for r in range(4):
    for k in range(6):
        x, y = 5 + k * 66, 132 + r * 67; hit = (r, k) == (1, 4)
        b += [R(x, y, 60, 61, "#ffd166" if hit else "#a4303f", 5, sw=4), P(f"M{x+20} {y+3}V{y+58}M{x+40} {y+3}V{y+58}", stroke="#7d1f2d", sw=2.5)]
        if not hit: b.append(P(f"M{x+15} {y+16}L{x+45} {y+46}M{x+45} {y+16}L{x+15} {y+46}", stroke="#ffd9c7", sw=7, extra='opacity=".85"'))
def cow(x, y, s):
    return G([
        P("M-74 96C-70 58 -40 46 0 46S70 58 74 96L76 130H-76Z", "#7a5230", sw=5), P("M-26 52L0 84L26 52", "#fff", sw=4), P("M0 84V128", sw=4),                      # coat
        P("M-44 -34C-70 -52 -92 -46 -98 -30C-88 -10 -62 -8 -46 -14Z", "#2b2d42", sw=4.5), P("M44 -34C70 -52 92 -46 98 -30C88 -10 62 -8 46 -14Z", "#fff", sw=4.5),    # ears
        P("M-56 -30l-20 2q8 12 22 8ZM56 -30l20 2q-8 12 -22 8Z", "#ffb3c1", "none", 0),
        P("M-48 -40C-52 -68 -30 -78 0 -78S52 -68 48 -40C46 -8 40 20 32 34H-32C-40 20 -46 -8 -48 -40Z", "#fff", sw=5),
        P("M8 -75C34 -76 50 -64 46 -36C44 -16 30 -10 18 -22C6 -36 4 -58 8 -75Z", "#2b2d42", "none", 0),
        E(0, 32, 46, 29, "#ffb3c1", sw=5), E(-17, 27, 6, 8, "#8d4a5b", "none", 0), E(17, 27, 6, 8, "#8d4a5b", "none", 0), P("M-18 45Q0 55 18 45", sw=4),
        E(-21, -26, 12, 14, "#fff", sw=3.5), E(23, -26, 12, 14, "#fff", sw=3.5), E(-16, -25, 6, 8, INK, "none", 0), E(28, -25, 6, 8, INK, "none", 0),
        E(-14, -28, 2.2, 2.2, "#fff", "none", 0), E(30, -28, 2.2, 2.2, "#fff", "none", 0),
        P("M-50 -56C-52 -104 -22 -116 0 -116S52 -104 50 -56C20 -68 -20 -68 -50 -56Z", "#c08552", sw=5),                                                                # hat
        P("M-30 -108C-36 -92 -36 -76 -32 -64M0 -115V-66M30 -108C36 -92 36 -76 32 -64M-50 -84C-20 -94 20 -94 50 -84", stroke="#8a5a33", sw=4),
        P("M-50 -56C-20 -68 20 -68 50 -56C62 -46 66 -44 72 -42C40 -56 -40 -56 -72 -42C-66 -44 -62 -46 -50 -56Z", "#a06a3c", sw=4.5), E(0, -118, 8, 6, "#a06a3c", sw=4)], f"translate({x} {y}) scale({s})")
b.append(cow(112, 290, .98))
b += [P("M250 292L196 376", stroke=INK, sw=30), P("M250 292L196 376", stroke="#8a5a2b", sw=20), E(290, 230, 72, 72, "#fff4cf", INK, 24), E(290, 230, 72, 72, "none", "#e9b949", 13)]
b += [P("M254 232L281 262L330 200", stroke=INK, sw=27), P("M254 232L281 262L330 200", stroke="#2f9e44", sw=16), P("M238 206Q246 184 268 176", stroke="#fff", sw=8)]
b += [E(212, 352, 17, 15, "#fff", sw=5), P("M206 344v15M216 343v15", sw=3)]                                                                                            # hoof on the handle
b += [T("COMPLETE", 200, 62, 57, "slab", "#fff", INK, 15, gap=3), T("COMPLETE", 200, 62, 57, "slab", "url(#t)", gap=3), T("SEARCH", 200, 118, 62, "slab", "#fff", INK, 15, gap=6), T("SEARCH", 200, 118, 62, "slab", "url(#t)", gap=6)]
b += [T("j = i + 1", 330, 340, 27, "hand", "#fff", INK, 7, rot=-6), T("N(N−1)/2", 322, 384, 27, "hand", "#ffe27a", INK, 7, rot=3), T("≤ 10^8", 46, 166, 28, "hand", "#fff", INK, 9, rot=-8)]
save("BCS", "Complete search: a cow detective tries every stall door in turn", grad("barn", (0, "#5c1a1b"), (1, "#8f2d2f")) + grad("t", (0, "#fff3b0"), (.5, "#ffd23f"), (1, "#f77f00")), b)
