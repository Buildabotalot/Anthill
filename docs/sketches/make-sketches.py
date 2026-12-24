"""Draws the Ant Hill sketches as SVG in index.html, using ../map.json. Run: python3 make-sketches.py"""
import json, math, os, random
HERE = os.path.dirname(os.path.abspath(__file__))
M = json.load(open(os.path.join(HERE, '..', 'map.json')))
R = random.Random(7)
COL = dict(red='#e2453c', blue='#2f7fe0', yellow='#f2b51d', purple='#8d4fd0', wild='#8a7763')
CREAM, SOIL, SOIL2 = '#f8e6c1', '#2f1f18', '#4a3226'
F = "font-family=\"'Arial Rounded MT Bold','Avenir Next',sans-serif\""

def text(x, y, s, size=20, fill=CREAM, anchor='start', extra=''):
    return f'<text x="{x:.0f}" y="{y:.0f}" font-size="{size}" fill="{fill}" text-anchor="{anchor}" {F} {extra}>{s}</text>'
def panel(x, y, w, h, r=16, fill=SOIL, stroke='#c08f55', op=.95):
    return f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="{r}" fill="{fill}" fill-opacity="{op}" stroke="{stroke}" stroke-width="2.5"/>'
def ell(x, y, rx, ry, fill, extra=''):
    return f'<ellipse cx="{x:.1f}" cy="{y:.1f}" rx="{rx:.1f}" ry="{ry:.1f}" fill="{fill}" {extra}/>'
def poly(pts, fill, extra=''):
    return f'<polygon points="{" ".join(f"{a:.1f},{b:.1f}" for a, b in pts)}" fill="{fill}" {extra}/>'
def line(x1, y1, x2, y2, c, w=3, extra=''):
    return f'<line x1="{x1:.1f}" y1="{y1:.1f}" x2="{x2:.1f}" y2="{y2:.1f}" stroke="{c}" stroke-width="{w}" stroke-linecap="round" {extra}/>'
def shade(c, k):
    v = [int(c[i:i+2], 16) for i in (1, 3, 5)]
    return '#' + ''.join(f'{max(0, min(255, int(a*k))):02x}' for a in v)

def ant(x, y, s, who, flip=1, gear=None):
    c, d = COL[who], shade(COL[who], .62)
    g = [ell(0, 13, 30, 6, '#000', 'opacity=".22"')]
    for lx in (-9, 0, 9): g += [line(lx, 2, lx-7, 13, d, 3), line(lx, 2, lx+7, 13, d, 3)]
    g += [ell(-18, -4, 15, 12, c, f'stroke="{d}" stroke-width="1.5"')]
    g += {'red': [line(-24, -13, -24, 5, d, 3), line(-16, -15, -16, 7, d, 3)],
          'blue': [ell(-22, -7, 2.8, 2.8, CREAM), ell(-14, -9, 2.8, 2.8, CREAM), ell(-17, 0, 2.8, 2.8, CREAM)],
          'yellow': [f'<path d="M-28 -5 l5 -5 l5 5 M-19 -5 l5 -5 l5 5" stroke="{d}" stroke-width="3" fill="none"/>'],
          'purple': [], 'wild': []}[who]
    g += [ell(0, -3, 8, 8, c, f'stroke="{d}" stroke-width="1.5"'), ell(15, -9, 12, 12, c, f'stroke="{d}" stroke-width="1.5"')]
    g += [line(18, -19, 23, -29, d, 2.5), line(12, -20, 11, -31, d, 2.5), ell(23, -30, 2.5, 2.5, d), ell(11, -32, 2.5, 2.5, d)]
    g += [ell(18, -11, 4.6, 5.4, '#fff'), ell(11, -11, 4, 5, '#fff'), ell(19.5, -10, 2.2, 2.8, '#111'), ell(12.5, -10, 2, 2.6, '#111')]
    if gear == 'helmet': g += [f'<path d="M3 -13 a12 11 0 0 1 24 0 z" fill="#b9bec6" stroke="#6b7078" stroke-width="1.5"/>']
    if gear == 'leaf': g += [f'<path d="M-30 -14 q14 -20 30 -4 q-16 10 -30 4" fill="#6fae3c" stroke="#3d6d1f" stroke-width="1.5"/>']
    if gear == 'shield': g += [ell(24, -1, 6, 10, '#8b5a2b', 'stroke="#55341a" stroke-width="2"')]
    if gear == 'crown': g += [f'<path d="M6 -19 l1 -11 l5 5 l4 -8 l4 8 l5 -5 l0 11 z" fill="#ffd23c" stroke="#a97c10" stroke-width="1.5"/>']
    return f'<g transform="translate({x:.1f},{y:.1f}) scale({s*flip:.3f},{s:.3f})">{"".join(g)}</g>'

def svg(w, h, body, id_):
    return (f'<svg id="{id_}" viewBox="0 0 {w} {h}" width="{w}" height="{h}" xmlns="http://www.w3.org/2000/svg"><defs>'
            '<radialGradient id="sun" cx=".25" cy=".1" r="1.1"><stop offset="0" stop-color="#ffe9a8" stop-opacity=".28"/><stop offset=".6" stop-color="#ffd27a" stop-opacity="0"/></radialGradient>'
            '<radialGradient id="vig" cx=".5" cy=".5" r=".75"><stop offset=".6" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#10200a" stop-opacity=".55"/></radialGradient>'
            '<linearGradient id="dirt" x1="0" x2="1"><stop offset="0" stop-color="#c58a52"/><stop offset=".5" stop-color="#a06a3a"/><stop offset="1" stop-color="#6d4424"/></linearGradient>'
            '<pattern id="check" width="44" height="28" patternUnits="userSpaceOnUse"><rect width="44" height="28" fill="#f7efe2"/><rect width="22" height="14" fill="#d9483f"/><rect x="22" y="14" width="22" height="14" fill="#d9483f"/><rect x="22" width="22" height="14" fill="#eb9d94"/><rect y="14" width="22" height="14" fill="#eb9d94"/></pattern>'
            f'</defs>{"".join(body)}</svg>')

# ---------- screen 1: the yard ----------
S, CX, CY = 22, 800, 412
def P(x, y, z):
    k = 1 + z * .004
    return CX + S * x * k, CY + S * (z * .86 * k - y * .55)
def ring(cx, cz, r, y, n=40): return [P(cx + r*math.cos(2*math.pi*i/n), y, cz + r*math.sin(2*math.pi*i/n)) for i in range(n)]
def tier(cx, cz, r0, y0, r1, y1):
    lo, hi, n = ring(cx, cz, r0, y0), ring(cx, cz, r1, y1), 40
    front = [hi[i] for i in range(0, 21)] + [lo[i] for i in range(20, -1, -1)]
    return poly(lo, '#5a371d') + poly(front, 'url(#dirt)') + poly(hi, '#c99663', 'stroke="#e4b987" stroke-width="2"')

OWN = {}
for h, who in zip('gpsw', ('red', 'blue', 'yellow', 'purple')):
    for i in range(1, 7): OWN[f'{h}{i}'] = who
OWN.update({'c1': 'red', 'c3': 'red', 'c5': 'red', 'c2': 'blue', 'c4': 'purple', 'c6': 'blue', 'b1': 'purple', 'b2': 'yellow', 's3': 'blue', 'w3': 'yellow'})
NUM = {'c5': 8, 'c6': 3, 'c7': 4, 'g6': 5, 'p6': 4, 's6': 6, 'w6': 3, 'c1': 2, 'c3': 1, 'c4': 3, 'b7': 4, 'b2': 5}

def props(h):
    x, z = M['hills'][h]['x'], M['hills'][h]['z']; o = []
    if h == 'g':
        for dx, dz, s in ((-8, -5, 1), (-3, -8, 1.2), (4, -8, 1), (8, -6, .8)):
            a, b = P(x+dx, 0, z+dz); o += [line(a, b, a, b-60*s, '#3f7a28', 5)]
            for q in (-1, 1): o += [f'<path d="M{a} {b-28*s} q{q*30*s} {-26*s} {q*46*s} {4*s} q{-q*22*s} {12*s} {-q*46*s} {-4*s}" fill="#5c9e35"/>']
            o += [ell(a+7, b-62*s, 11*s, 11*s, '#e5442f'), ell(a+4, b-66*s, 3*s, 3*s, '#ff9a86')]
    if h == 'p':
        a, b = P(x+6.6, 0, z-7); o += [f'<rect x="{a-24}" y="{b-92}" width="48" height="92" rx="8" fill="#d8322a"/><rect x="{a-24}" y="{b-60}" width="48" height="26" fill="#fff"/>', ell(a, b-92, 24, 8, '#cfd4da'), text(a, b-40, 'FIZZ', 15, '#d8322a', 'middle')]
        a, b = P(x-6, 0, z-8); o += [f'<path d="M{a-46} {b-6} a46 46 0 0 1 92 0 z" fill="#ef5350"/><path d="M{a-46} {b-6} h92" stroke="#4c9a3a" stroke-width="9"/>'] + [ell(a+d, b-20-e, 2.6, 4, '#3a1512') for d, e in ((-22, 0), (-4, 10), (16, 2))]
    if h == 's':
        a, b = P(x+8.6, 0, z-5.5); o += [poly([(a-28, b-62), (a+28, b-62), (a+20, b), (a-20, b)], '#2f9ad6'), ell(a, b-62, 28, 9, '#7cc6ec'), f'<path d="M{a-26} {b-62} q26 -44 52 0" stroke="#fff" stroke-width="5" fill="none"/>']
        a, b = P(x-7.5, 0, z-6.4); o += [line(a, b, a+14, b-48, '#f2b51d', 8), f'<path d="M{a-12} {b-10} l22 6 l-10 24 q-16 -8 -12 -30" fill="#f2b51d"/>']
    if h == 'w':
        a, b = P(x-7.5, 0, z-5.5)
        for i, (dx, dy) in enumerate(((0, 0), (40, 0), (80, 0), (20, -30), (60, -30))): o += [ell(a+dx, b-16+dy, 21, 17, '#8b5a2b', 'stroke="#553417" stroke-width="3"'), ell(a+dx, b-16+dy, 13, 10, '#d8a766'), ell(a+dx, b-16+dy, 6, 5, '#b98246')]
    if h == 'c':
        a, b = P(x-5, 0, z-8); o += [f'<path d="M{a} {b} q-6 -40 -34 -44 q18 -6 32 10 q2 -26 26 -30 q-10 14 -8 34 q16 -6 26 6 q-26 0 -42 24" fill="#f4d03f" stroke="#a98612" stroke-width="2"/>']
        a, b = P(x+6, 0, z-7.6); o += [f'<path d="M{a-16} {b} q12 -20 0 -44 h34 q-12 22 0 44 z" fill="#fff3d6"/><path d="M{a-18} {b-44} h38 M{a-18} {b} h38" stroke="#c9352b" stroke-width="8" stroke-linecap="round"/>', line(a+2, b-46, a+8, b-62, '#5b3a1d', 4)]
    if h == 'b':
        a, b = P(x+7.8, 0, z-6); o += [f'<rect x="{a-10}" y="{b-50}" width="20" height="50" fill="#9aa3a8"/>', ell(a, b-52, 46, 15, '#b8c0c4'), ell(a, b-55, 37, 10, '#5fb7dc')]
    return o
GROUND = dict(g='#4f7f2c', p='url(#check)', s='#ecd08d', w='#7a5433', c='#4b3a22', b='#8fa3a0')

def yard():
    o = ['<rect width="1600" height="900" fill="#6f9f3b"/>']
    for _ in range(900):
        x, y, hgt = R.uniform(0, 1600), R.uniform(0, 900), R.uniform(8, 20)
        o.append(line(x, y, x+R.uniform(-5, 5), y-hgt, R.choice(['#5e8d2f', '#83b548', '#4f7c27', '#92c355']), 2))
    for h, v in M['hills'].items(): o.append(poly(ring(v['x'], v['z'], 8.7, 0), GROUND[h], 'opacity=".95"'))
    sp = M['spots']
    for a, b in M['links']:
        if sp[a]['hill'] != sp[b]['hill']:
            (x1, y1), (x2, y2) = P(sp[a]['x'], 0, sp[a]['z']), P(sp[b]['x'], 0, sp[b]['z'])
            o += [line(x1, y1, x2, y2, '#8a5a30', 20, 'opacity=".9"'), line(x1, y1, x2, y2, '#c99663', 11, 'stroke-dasharray="2 16"')]
    act = []
    for h in 'gcpwbs':
        v = M['hills'][h]; x, z = v['x'], v['z']
        o += props(h) + [tier(x, z, 7.9, 0, 7.2, 1), tier(x, z, 5.2, 1, 4.6, 2.4), tier(x, z, 2.5, 2.4, 1.9, 3.8)]
        keys = sorted((k for k in sp if sp[k]['hill'] == h), key=lambda k: (sp[k]['level'] == 'crown', sp[k]['level'] == 'slope', sp[k]['z']))
        for k in keys:
            who = OWN.get(k, 'wild'); px, py = P(sp[k]['x'], sp[k]['y'], sp[k]['z']); n = NUM.get(k, {'foot': 2, 'slope': 2, 'crown': 4}[sp[k]['level']] if who != 'wild' else {'foot': 1, 'slope': 2, 'crown': 4}[sp[k]['level']])
            oct_ = [(px+25*math.cos(math.pi/8+i*math.pi/4), py+16*math.sin(math.pi/8+i*math.pi/4)) for i in range(8)]
            o += [poly(oct_, shade(COL[who], .75), 'stroke="#fff3d6" stroke-width="2.5"')]
            o += [ant(px-2, py-8, .72 if n < 6 else .86, who, 1 if sp[k]['x'] >= x else -1, 'crown' if k[0] in 'gpsw' and sp[k]['level'] == 'crown' else None)]
            o += [ell(px+21, py-26, 12.5, 12.5, SOIL, f'stroke="{COL[who]}" stroke-width="3"'), text(px+21, py-20, n, 17, CREAM, 'middle')]
        o += [f'<rect x="{P(x,0,z+8)[0]-72:.0f}" y="{P(x,0,z+8.3)[1]-6:.0f}" width="144" height="26" rx="13" fill="{SOIL}" opacity=".88"/>', text(P(x, 0, z+8)[0], P(x, 0, z+8.3)[1]+13, v['name'], 16, CREAM, 'middle')]
    (x1, y1), (x2, y2) = P(*[sp['b2'][q] for q in 'xyz']), P(*[sp['c6'][q] for q in 'xyz'])
    o += [line(x1+34, y1-8, x2+40, y2+16, '#2f1f18', 7, 'stroke-dasharray="1 15"'), ell(x1+34, y1-6, 15, 9, '#1d120c', 'stroke="#f2b51d" stroke-width="3"'), ell(x2+40, y2+14, 15, 9, '#1d120c', 'stroke="#f2b51d" stroke-width="3"')]
    (x1, y1), (x2, y2) = P(*[sp['c5'][q] for q in 'xyz']), P(*[sp['c6'][q] for q in 'xyz'])
    o += [f'<path d="M{x1+10} {y1-44} q{(x2-x1)/2-10} -80 {x2-x1-16} 0" stroke="#fff" stroke-width="8" fill="none" stroke-dasharray="14 10"/>', poly([(x2-18, y2-54), (x2+8, y2-50), (x2-8, y2-28)], '#fff')]
    o += ['<rect width="1600" height="900" fill="url(#sun)"/><rect width="1600" height="900" fill="url(#vig)"/>']
    for i, (who, nm, sp_, cr) in enumerate((('red', 'You', 9, 1), ('blue', 'Friend 2', 9, 1), ('yellow', 'Friend 3', 7, 1), ('purple', 'Bot', 7, 1))):
        assert sp_ == sum(v == who for v in OWN.values())
        y = 100 + i*76
        o += [panel(16, y, 206, 66, 14, SOIL if i else SOIL2, COL[who]), ant(48, y+42, .8, who), text(80, y+29, nm, 18), text(80, y+51, f'{sp_} spots, {cr} crown', 13.5, '#d9bd8f')]
    o += [panel(16, 16, 206, 72, 14), text(34, 46, 'Round 3 of 8', 19), text(34, 70, 'Hold 3 crowns to win', 14, '#d9bd8f')]
    for i, (nm, cost) in enumerate((('Recruit', '2 of a kind'), ('Wall', 'grit + sap'), ('Dig', 'leaf + grit'), ('Rush', 'sap + sugar'), ('Power-up', 'leaf + sugar'))):
        y = 60 + i*84; o += [panel(1420, y, 164, 74, 14, SOIL2), text(1502, y+33, nm, 20, CREAM, 'middle'), text(1502, y+57, cost, 14, '#d9bd8f', 'middle')]
    o += [text(1502, 44, 'Build', 22, '#fff', 'middle'), panel(16, 806, 420, 80, 16)]
    for i, (nm, n, c) in enumerate((('Leaves', 4, '#7dbb46'), ('Sugar', 2, '#fff'), ('Grit', 3, '#d9b36a'), ('Sap', 1, '#e39a2d'))):
        x = 62 + i*102; o += [ell(x, 836, 14, 14, c, 'stroke="#fff3d6" stroke-width="2"'), text(x+21, 844, n, 23), text(x+6, 873, nm, 13.5, '#d9bd8f', 'middle')]
    o += [panel(1130, 806, 454, 80, 16), text(1150, 838, 'March 7 ants to the other Compost slope', 18), text(1150, 866, 'Blue holds it with 3. This will be a duel.', 15, '#d9bd8f'), f'<rect x="1496" y="846" width="74" height="32" rx="16" fill="{COL["red"]}"/>', text(1533, 868, 'Go', 18, '#fff', 'middle')]
    return svg(1600, 900, o, 's1')

# ---------- screen 2: pile on and the wheel ----------
def wheel():
    o = ['<rect width="1600" height="900" fill="#3b2a1c"/>']
    for _ in range(260): o.append(ell(R.uniform(0, 1600), R.uniform(0, 900), R.uniform(3, 16), R.uniform(2, 10), R.choice(['#4a3423', '#2f2015', '#5a402b']), ''))
    o += [text(800, 78, 'Battle for the Compost Heap slope', 40, CREAM, 'middle')]
    names = ['Bottle Cap Sumo', 'Berry Fight', 'Crumb Rush', 'Drain Climb', 'Three Tunnels', 'Cookie Crumble']; cs = ['#c94f7c', '#e07a3f', '#7dbb46', '#3f9fd0', '#8d6ad0', '#d9a23c']
    cx, cy, r = 800, 455, 245
    for i, (n, c) in enumerate(zip(names, cs)):
        a0, a1 = math.radians(i*60-120), math.radians(i*60-60); m = (a0+a1)/2
        o += [f'<path d="M{cx} {cy} L{cx+r*math.cos(a0):.0f} {cy+r*math.sin(a0):.0f} A{r} {r} 0 0 1 {cx+r*math.cos(a1):.0f} {cy+r*math.sin(a1):.0f} Z" fill="{c}" stroke="{CREAM}" stroke-width="5"/>']
        w = n.split(' '); w = [' '.join(w[:-1]), w[-1]]
        for j, q in enumerate(w): o += [text(cx+158*math.cos(m), cy+158*math.sin(m)+j*24-4, q, 21, '#fff', 'middle')]
    o += [ell(cx, cy, 44, 44, SOIL, f'stroke="{CREAM}" stroke-width="5"'), ant(cx, cy+8, 1.1, 'wild'), poly([(cx-24, cy-r-34), (cx+24, cy-r-34), (cx, cy-r+14)], '#fff', f'stroke="{SOIL}" stroke-width="4"')]
    def side(x, y, who, nm, role, n, lives, note, gear):
        q = [panel(x, y, 400, 220, 20, SOIL, COL[who]), ant(x+75, y+100, 2, who, 1, gear), text(x+150, y+48, nm, 28), text(x+150, y+76, role, 17, '#d9bd8f'), text(x+150, y+118, f'{n} ants', 26), text(x+24, y+200, note, 16, '#d9bd8f')]
        for i in range(lives): q += [ell(x+162+i*32, y+148, 12, 12, COL[who], 'stroke="#fff" stroke-width="2.5"')]
        return q
    o += side(60, 170, 'red', 'You', 'Attacking', 7, 5, 'Soldiers: push 25% harder', 'helmet') + side(1140, 170, 'blue', 'Friend 2', 'Defending with a wall', 3, 3, 'Scouts: move 12% faster', None)
    o += side(60, 470, 'yellow', 'Friend 3', 'Piling on by tunnel', 4, 3, 'Engineers: first hit is free', 'shield')
    o += [f'<rect x="1140" y="470" width="400" height="220" rx="20" fill="{SOIL}" fill-opacity=".5" stroke="{COL["purple"]}" stroke-width="2.5" stroke-dasharray="10 8"/>', ant(1215, 570, 2, 'purple'), text(1290, 540, 'Bot', 28), text(1290, 572, 'Has ants next door.', 17, '#d9bd8f'), text(1290, 598, 'Pile on? 4 seconds', 20)]
    o += [panel(480, 762, 640, 96, 18), text(800, 802, 'Bottle Cap Sumo', 28, CREAM, 'middle'), text(800, 836, 'Shove rivals off the cap. Button: dash.', 19, '#d9bd8f', 'middle')]
    return svg(1600, 900, o, 's2')

# ---------- screen 3: a duel ----------
def cookie():
    o = ['<rect width="1600" height="900" fill="#7fb4c9"/><rect width="1600" height="900" y="420" fill="#4c7a2e"/>']
    for _ in range(150):
        x = R.uniform(0, 1600); o.append(f'<path d="M{x:.0f} 900 q{R.uniform(-40,40):.0f} {-R.uniform(250,480):.0f} {R.uniform(-90,90):.0f} {-R.uniform(420,640):.0f}" stroke="{R.choice(["#5e9636","#76b144","#47752a"])}" stroke-width="{R.uniform(8,22):.0f}" fill="none" stroke-linecap="round" opacity=".75"/>')
    def hexes(cx, cy, rad, size, sq, top, side, gone, crack, depth):
        q = []
        for r_ in range(-rad, rad+1):
            for c in range(-rad, rad+1):
                if abs(r_+c) > rad: continue
                x, y = cx + size*1.76*(c+r_/2), cy + size*1.53*r_*sq
                if (c, r_) in gone: continue
                pts = [(x+size*.97*math.cos(math.radians(60*i-30)), y+size*.97*math.sin(math.radians(60*i-30))*sq) for i in range(6)]
                q += [poly([(a, b+depth) for a, b in pts], side), poly([pts[0], pts[1], pts[2], pts[3], (pts[3][0], pts[3][1]+depth), (pts[2][0], pts[2][1]+depth), (pts[1][0], pts[1][1]+depth), (pts[0][0], pts[0][1]+depth)], side), poly(pts, '#e8c184' if (c, r_) in crack else top, 'stroke="#a8703a" stroke-width="2"')]
                if (c, r_) in crack: q += [f'<path d="M{x-24:.0f} {y-8:.0f} l14 10 l8 -12 l12 16 l14 -8" stroke="#6b3f1a" stroke-width="4" fill="none"/>']
                elif (c*7+r_*5) % 4 == 0: q += [ell(x-10, y-2, 11, 7, '#4a2a15'), ell(x-13, y-4, 3, 2, '#8a5a38')]
        return q
    o += hexes(800, 730, 4, 58, .5, '#b98650', '#7a5028', set(), set(), 26)
    gone = {(-4, 1), (-4, 2), (-3, 0), (-3, 1), (-2, 0), (1, -3), (2, -4), (2, -3), (3, -2), (1, 2), (0, 3), (1, 3), (0, -1), (1, -1)}
    o += hexes(800, 420, 4, 68, .52, '#dca463', '#9a6632', gone, {(-2, 1), (-1, 1), (2, -2), (2, 1)}, 32)
    for x, y, a in ((420, 560, 18), (1060, 300, -24), (980, 640, 40)): o += [f'<g transform="translate({x},{y}) rotate({a})">{poly([(-44,0),(-22,-22),(22,-22),(44,0),(22,22),(-22,22)], "#cf9655", "stroke=#9a6632 stroke-width=3".replace("=#", "=\"#").replace(" stroke-width=3", "\" stroke-width=\"3\""))}</g>']
    o += [ant(610, 440, 2.3, 'red', 1, 'helmet'), ant(1010, 372, 2.2, 'blue', -1), ant(770, 575, 2.4, 'yellow', 1, 'shield')]
    o += ['<rect width="1600" height="900" fill="url(#sun)"/>']
    for x, who, nm, n, full in ((40, 'red', 'You', 4, 5), (600, 'blue', 'Friend 2', 2, 3), (1160, 'yellow', 'Friend 3', 1, 3)):
        o += [panel(x, 24, 400, 74, 18, SOIL, COL[who]), ant(x+48, 72, 1, who), text(x+94, 70, nm, 24)] + [ell(x+232+i*32, 61, 12, 12, COL[who] if i < n else '#5b4a3d', 'stroke="#fff" stroke-width="2.5"') for i in range(full)]
    o += [ell(800, 150, 42, 42, SOIL, f'stroke="{CREAM}" stroke-width="4"'), text(800, 164, '18', 38, CREAM, 'middle')]
    return svg(1600, 900, o, 's3')

# ---------- screen 4: the lobby ----------
def lobby():
    o = ['<rect width="1600" height="900" fill="#f0b866"/>', ell(640, 330, 70, 70, '#fff0c2'), '<path d="M0 620 Q400 520 800 600 T1600 560 V900 H0 Z" fill="#6f9f3b"/>']
    for _ in range(300):
        x = R.uniform(0, 1600); y = R.uniform(640, 900); o.append(line(x, y, x+R.uniform(-8, 8), y-R.uniform(20, 60), R.choice(['#5e8d2f', '#83b548', '#4f7c27']), 4))
    o += ['<path d="M30 770 Q150 700 176 612 L230 480 Q300 430 322 332 H418 Q440 430 510 480 L564 612 Q600 700 720 770 Z" fill="url(#dirt)"/>', ell(370, 332, 42, 12, '#2f1f18'), poly([(150, 610), (580, 610), (600, 640), (130, 640)], '#c99663'), poly([(232, 465), (508, 465), (522, 490), (218, 490)], '#c99663')]
    o += [ant(370, 312, 1.8, 'red', 1, 'crown'), ant(260, 446, 1.5, 'blue', 1, 'leaf'), ant(470, 446, 1.5, 'yellow', -1, 'helmet'), ant(210, 588, 1.7, 'purple', 1, 'shield'), ant(540, 588, 1.7, 'red', -1)]
    o += [text(370, 190, 'Ant Hill', 120, SOIL, 'middle')]
    o += [panel(780, 60, 760, 780, 28), text(820, 124, 'Room FERN', 40), panel(1240, 84, 262, 54, 27, COL['blue'], CREAM), text(1371, 119, 'Copy invite link', 20, '#fff', 'middle')]
    for i, (who, nm, st) in enumerate((('red', 'You', 'Host, on this screen'), ('blue', 'Friend 2', 'On this screen, controller'), ('yellow', 'Friend 3', 'Online, ready'), ('purple', 'Bot', 'Open seat for a friend'))):
        x, y = 820 + (i % 2)*346, 166 + (i//2)*124; o += [panel(x, y, 334, 110, 16, SOIL2, COL[who]), ant(x+56, y+66, 1.35, who), text(x+112, y+50, nm, 24), text(x+112, y+80, st, 14.5, '#d9bd8f')]
    o += [text(820, 462, 'Mini games', 26)]
    for i, (nm, d, on) in enumerate((('Survive', 'Stay alive', 1), ('Shoot', 'Aim and hit', 1), ('Race', 'Get there first', 1), ('Grab', 'Collect the most', 1), ('Outsmart', 'Read your rivals', 0))):
        x, y = 820 + (i % 3)*230, 482 + (i//3)*92; o += [panel(x, y, 218, 78, 14, '#5d8a33' if on else SOIL2, CREAM if on else '#7a6350'), text(x+20, y+35, nm, 21, '#fff' if on else '#b09a80'), text(x+20, y+60, d if on else 'Off', 15, '#e8f3d6' if on else '#b09a80')]
    o += [text(820, 706, 'Length', 26), panel(940, 676, 240, 48, 24, SOIL2, '#7a6350'), text(1060, 707, 'Quick, 30 minutes', 17, '#d9bd8f', 'middle'), panel(1192, 676, 240, 48, 24, '#5d8a33', CREAM), text(1312, 707, 'Full, 45 minutes', 17, '#fff', 'middle'), panel(820, 752, 680, 64, 32, COL['red'], CREAM), text(1160, 794, 'Start the war', 28, '#fff', 'middle')]
    return svg(1600, 900, o, 's4')

# ---------- twelve mini games ----------
def thumb(i, name, cat, how, scene):
    c = dict(Survive='#c94f7c', Shoot='#e07a3f', Race='#3f9fd0', Grab='#5d8a33', Outsmart='#8d6ad0')[cat]
    return f'<g transform="translate({20+(i%4)*395},{20+(i//4)*295})"><clipPath id="t{i}"><rect width="380" height="200" rx="16"/></clipPath><g clip-path="url(#t{i})">{"".join(scene)}</g><rect width="380" height="200" rx="16" fill="none" stroke="{SOIL}" stroke-width="4"/>{text(6, 230, name, 22, SOIL)}<rect x="284" y="212" width="96" height="26" rx="13" fill="{c}"/>{text(332, 230, cat, 14, "#fff", "middle")}{text(6, 256, how, 15, "#5a4636")}</g>'
def bg(c): return f'<rect width="380" height="200" fill="{c}"/>'
def minis():
    g = []
    g.append(('Bottle Cap Sumo', 'Survive', 'Shove rivals off a cap that keeps shrinking.', [bg('#5a7d3a'), poly([(190+150*k*math.cos(i*math.pi/22), 122+62*k*math.sin(i*math.pi/22)) for i in range(44) for k in [1 if i % 2 else .93]], '#a9242a'), ell(190, 116, 134, 52, '#d23a3f'), ell(190, 116, 92, 35, 'none', 'stroke="#fff" stroke-width="3" stroke-dasharray="8 7"'), ant(160, 112, 1.1, 'red', 1), ant(216, 112, 1.1, 'blue', -1), line(118, 98, 134, 98, '#fff', 4), line(112, 110, 130, 110, '#fff', 4)]))
    hx = [bg('#6a9ab0')]
    for r_ in range(4):
        for c in range(7):
            if (r_, c) in ((0, 5), (1, 1), (2, 4), (3, 0), (1, 5)): continue
            x, y = 50+c*48+(r_ % 2)*24, 62+r_*30; p = [(x+27*math.cos(math.radians(60*k-30)), y+16*math.sin(math.radians(60*k-30))) for k in range(6)]; hx += [poly([(a, b+12) for a, b in p], '#9a6632'), poly(p, '#dca463', 'stroke="#a8703a" stroke-width="1.5"')]
    g.append(('Cookie Crumble', 'Survive', 'Every tile you step on falls away.', hx + [ant(125, 86, 1, 'yellow'), ant(250, 146, 1, 'purple', -1)]))
    g.append(('Hose Whip', 'Survive', 'Jump the hose. It keeps speeding up.', [bg('#a7a39a'), ell(190, 120, 160, 64, '#bdb9af'), f'<path d="M190 116 Q260 60 350 92" stroke="#2f9b4d" stroke-width="13" fill="none" stroke-linecap="round"/><path d="M190 116 Q240 40 320 40" stroke="#2f9b4d" stroke-width="10" fill="none" opacity=".25"/>', ell(350, 92, 11, 11, '#e8b23a'), ell(190, 118, 22, 13, '#4a4a4a'), ell(286, 142, 24, 6, '#000', 'opacity=".25"'), ant(286, 82, 1.1, 'blue', -1), ant(92, 128, 1.1, 'red')]))
    g.append(('Magnifying Glass', 'Survive', 'Outrun a burning spot of sunlight.', [bg('#c9ad74'), poly([(250, 0), (330, 0), (262, 132), (170, 132)], '#fff6c4', 'opacity=".55"'), ell(216, 132, 48, 19, '#fff3a0'), ell(216, 132, 24, 9, '#fff'), f'<circle cx="300" cy="30" r="58" fill="#cfeaf5" fill-opacity=".45" stroke="#454545" stroke-width="9"/>', line(256, 72, 214, 116, '#ff9d2e', 0), ant(126, 140, 1.1, 'red', -1), ant(62, 100, 1, 'purple', -1), ell(178, 138, 5, 5, '#ff7a2e'), ell(166, 130, 4, 4, '#ffb52e')]))
    g.append(('Berry Fight', 'Shoot', 'Throw berries across a plate. Mind the cubes.', [bg('#d9483f'), ell(190, 112, 178, 78, '#dfe3e6'), ell(190, 108, 162, 68, '#fff')] + [f'<path d="M{x} {y} l22 -9 l22 9 v20 l-22 9 l-22 -9 z" fill="#f3efe6" stroke="#c9c2b2" stroke-width="2"/>' for x, y in ((166, 70), (112, 112), (236, 108))] + ['<path d="M82 92 Q190 -10 296 92" stroke="#5b3fb0" stroke-width="3" stroke-dasharray="5 7" fill="none"/>', ell(196, 41, 10, 10, '#5b3fb0'), ell(304, 124, 22, 9, 'none', 'stroke="#d23a3f" stroke-width="3"'), ant(72, 108, 1.1, 'red'), ant(318, 108, 1.1, 'blue', -1)]))
    g.append(('Acid Bounce', 'Shoot', 'Shots bounce off the pebble walls.', [bg('#7a5a3c')] + [ell(x, y, 17, 13, c, 'stroke="#55534f" stroke-width="2"') for x, y, c in ((120, 60, '#9b9891'), (150, 60, '#b3afa6'), (180, 60, '#8b8880'), (232, 136, '#9b9891'), (262, 136, '#b3afa6'), (292, 136, '#8b8880'), (12, 100, '#9b9891'), (368, 90, '#b3afa6'), (190, 192, '#8b8880'), (190, 8, '#9b9891'))] + ['<path d="M84 142 L188 184 L300 64" stroke="#b6f04a" stroke-width="4" stroke-dasharray="3 9" stroke-linecap="round" fill="none"/>', ell(272, 94, 9, 9, '#b6f04a'), ant(66, 136, 1.1, 'yellow'), ant(318, 52, 1.1, 'purple', -1)]))
    g.append(('Drain Climb', 'Race', 'Climb the drainpipe ahead of the water.', [bg('#b5714d')] + [line(0, y, 380, y, '#9c5d3c', 2) for y in range(0, 200, 25)] + ['<rect x="110" width="160" height="200" fill="#cdd3d6"/><rect x="110" width="26" height="200" fill="#eef1f2"/>'] + [f'<rect x="{x}" y="{y}" width="58" height="9" rx="4" fill="#7b858a"/>' for x, y in ((116, 132), (204, 100), (122, 66), (206, 34))] + ['<path d="M110 172 q20 -12 40 0 t40 0 t40 0 t40 0 V200 H110 Z" fill="#3f9fd0"/>', ant(232, 90, .95, 'red', -1), ant(146, 122, .95, 'blue'), ell(184, 62, 6, 9, '#6fc3ea')]))
    g.append(('Mower Run', 'Race', 'Weave through grass with a mower behind.', [bg('#6f9f3b')] + [line(x, 200-(x*37 % 170), x+4, 176-(x*37 % 170), '#8fc552', 5) for x in range(110, 380, 9)] + ['<rect width="92" height="200" fill="#a6cc72"/>', '<rect x="6" y="42" width="86" height="116" rx="14" fill="#d8322a"/><rect x="22" y="66" width="44" height="68" rx="8" fill="#8f1d18"/>', ell(98, 100, 14, 60, '#cfd4da'), line(98, 46, 98, 154, '#6b7078', 5), ant(186, 74, 1.1, 'blue'), ant(270, 138, 1.1, 'yellow'), ant(330, 62, 1.1, 'red')]))
    g.append(('Crumb Rush', 'Grab', 'Carry crumbs home. Bump rivals to spill theirs.', [bg('#f0e6d3'), '<rect width="380" height="200" fill="url(#check)" opacity=".55"/>', ell(38, 168, 46, 26, COL['red']), ell(38, 168, 30, 16, '#8b5a2b'), ell(342, 32, 46, 26, COL['blue']), ell(342, 32, 30, 16, '#8b5a2b')] + [ell(x, y, 8, 6, '#d9a04f', 'stroke="#8f6426" stroke-width="1.5"') for x, y in ((150, 60), (230, 150), (120, 128), (286, 96), (180, 176), (212, 40))] + [ell(196, 104, 15, 11, '#ffd23c', 'stroke="#a97c10" stroke-width="2"'), ant(104, 96, 1.1, 'red', -1), ell(84, 70, 9, 7, '#d9a04f'), ell(98, 66, 9, 7, '#d9a04f'), ant(262, 120, 1.1, 'blue', -1)]))
    g.append(('Gummy Bear', 'Grab', 'Hold it longest while everyone chases you.', [bg('#8c6a45'), ell(190, 116, 170, 70, '#a07d55'), '<g transform="translate(196,48)"><ellipse rx="19" ry="16" fill="#57c95a"/><circle cx="-13" cy="-13" r="7" fill="#57c95a"/><circle cx="13" cy="-13" r="7" fill="#57c95a"/><ellipse cy="24" rx="22" ry="21" fill="#57c95a"/><ellipse cx="-6" cy="-3" rx="2.5" ry="3" fill="#1f5a20"/><ellipse cx="6" cy="-3" rx="2.5" ry="3" fill="#1f5a20"/><ellipse cx="-7" cy="16" rx="5" ry="9" fill="#a8efa9" opacity=".7"/></g>', ant(200, 122, 1.3, 'yellow'), ant(108, 134, 1.1, 'red'), ant(86, 88, 1, 'purple'), line(56, 124, 76, 124, '#fff', 4)]))
    g.append(('Bird Freeze', 'Outsmart', 'Sneak up on the pie. Freeze when it looks.', [bg('#9cc7d8'), '<rect y="118" width="380" height="82" fill="#c9a46c"/>', ell(312, 70, 52, 46, '#4f6fa8'), ell(286, 42, 34, 31, '#5f82c0'), poly([(258, 40), (222, 52), (260, 60)], '#f2a51d'), ell(280, 36, 10, 11, '#fff'), ell(276, 37, 5, 6, '#111'), poly([(268, 42), (30, 112), (110, 168)], '#fff6c4', 'opacity=".45"'), ell(342, 152, 40, 16, '#b5713a'), ell(342, 146, 34, 12, '#e8b46a'), ant(90, 144, 1.1, 'blue'), ant(176, 162, 1.1, 'red')]))
    tn = [bg('#5d412b'), '<rect y="136" width="380" height="64" fill="#8a6540"/>']
    for k, x in enumerate((70, 190, 310)): tn += [f'<path d="M{x-42} 138 v-44 a42 42 0 0 1 84 0 v44 z" fill="#1d120c" stroke="#a9794c" stroke-width="7"/>'] + [ell(x-(2-k)*11+j*22, 30, 9, 7, '#d9a04f', 'stroke="#fff3d6" stroke-width="1.5"') for j in range(3-k)]
    g.append(('Three Tunnels', 'Outsmart', 'Pick a tunnel nobody else picks.', tn + [ant(150, 176, 1.1, 'red'), ant(232, 176, 1.1, 'yellow', -1)]))
    return svg(1600, 905, [f'<rect width="1600" height="905" fill="{CREAM}"/>'] + [thumb(i, *q) for i, q in enumerate(g)], 's5')

SCREENS = [('yard', 'The yard: six hills, each with a foot, slopes and a crown', yard), ('battle', 'Before a duel: rivals pile on while the wheel picks a game', wheel), ('duel', 'In a duel: Cookie Crumble with three ants', cookie), ('lobby', 'The lobby: share a link, pick mini game types and length', lobby), ('minigames', 'Twelve of the mini games', minis)]
html = ['<!doctype html><meta charset="utf-8"><title>Ant Hill sketches</title><style>body{margin:0;background:#f4ead6;font-family:"Avenir Next",sans-serif;color:#2f1f18}main{max-width:1240px;margin:0 auto;padding:32px 20px}h1{margin:0 0 24px}h2{font-size:20px;margin:36px 0 10px}svg{width:100%;height:auto;border-radius:14px;display:block}</style><main><h1>Ant Hill sketches</h1>']
for k, title, fn in SCREENS:
    s = fn(); html.append(f'<h2>{title}</h2>{s}'); open(os.path.join(HERE, f'{k}.svg'), 'w').write(s)
open(os.path.join(HERE, 'index.html'), 'w').write(''.join(html) + '</main>')
