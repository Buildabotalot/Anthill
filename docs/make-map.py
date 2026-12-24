"""Writes docs/map.json: 6 hills, 38 spots, and every connection. Run: python3 docs/make-map.py"""
import json, math, os
HILLS = {  # id: name, x, z, resource, troop, corner hill?
    'g': ('Garden', -18, -11, 'leaves', 'harvester', True),
    'c': ('Compost Heap', 0, -11, 'any', 'any', False),
    'p': ('Picnic', 18, -11, 'sugar', 'scout', True),
    'w': ('Woodpile', -18, 11, 'sap', 'engineer', True),
    'b': ('Birdbath', 0, 11, 'any', 'any', False),
    's': ('Sandbox', 18, 11, 'grit', 'soldier', True),
}
# Each foot faces the hill (or point) it leads to, given as an angle target.
FEET = {
    'g': ['c', 'w', (0, 0)], 'p': ['c', 's', (0, 0)], 'w': ['b', 'g', (0, 0)], 's': ['b', 'p', (0, 0)],
    'c': ['g', 'p', (-7, 11), (7, 11)], 'b': ['w', 's', (-7, -11), (7, -11)],
}
PATHS = [  # foot to foot, between hills
    ('g1', 'c1'), ('c2', 'p1'), ('w1', 'b1'), ('b2', 's1'),   # along the rows
    ('g2', 'w2'), ('p2', 's2'), ('c3', 'b3'), ('c4', 'b4'),   # up and down
    ('g3', 'b3'), ('p3', 'b4'), ('w3', 'c3'), ('s3', 'c4'),   # the two crossings
]
spots, links = {}, []
for h, (name, x, z, res, troop, corner) in HILLS.items():
    n = len(FEET[h])
    for i, t in enumerate(FEET[h], 1):
        tx, tz = (HILLS[t][1], HILLS[t][2]) if isinstance(t, str) else t
        a = math.atan2(tz - z, tx - x)
        spots[f'{h}{i}'] = dict(hill=h, level='foot', x=round(x + 6 * math.cos(a), 1), y=1, z=round(z + 6 * math.sin(a), 1))
    s1, s2, top = f'{h}{n+1}', f'{h}{n+2}', f'{h}{n+3}'
    side = 1 if z < 0 else -1
    if corner:  # slopes sit left and right of the crown
        links += [(f'{h}1', f'{h}2'), (f'{h}1', f'{h}3'), (f'{h}2', f'{h}3'), (f'{h}1', s1), (f'{h}3', s1), (f'{h}2', s2), (f'{h}3', s2)]
        inward = 1 if x < 0 else -1
    else:
        links += [(f'{h}1', f'{h}2'), (f'{h}1', f'{h}3'), (f'{h}3', f'{h}4'), (f'{h}4', f'{h}2'), (f'{h}1', s1), (f'{h}3', s1), (f'{h}2', s2), (f'{h}4', s2)]
        inward = -1
    spots[s1] = dict(hill=h, level='slope', x=round(x + 3.2 * inward, 1), y=2.4, z=z)
    spots[s2] = dict(hill=h, level='slope', x=round(x - 3.2 * inward, 1), y=2.4, z=z)
    spots[top] = dict(hill=h, level='crown', x=x, y=3.8, z=z)
    links += [(s1, s2), (s1, top), (s2, top)]
links += PATHS
adj = {k: set() for k in spots}
for a, b in links: adj[a].add(b); adj[b].add(a)
seen, todo = set(), ['g1']
while todo:
    k = todo.pop()
    if k not in seen: seen.add(k); todo += adj[k]
assert len(spots) == 38 and len(seen) == 38 and len(links) == len({frozenset(l) for l in links})
corner_profiles = {h: sorted(len(adj[k]) for k in spots if spots[k]['hill'] == h) for h in 'gpws'}
assert len({tuple(v) for v in corner_profiles.values()}) == 1, corner_profiles
out = dict(
    hills={h: dict(name=v[0], x=v[1], z=v[2], resource=v[3], troop=v[4], home=v[5]) for h, v in HILLS.items()},
    spots=spots, links=sorted([sorted(l) for l in links]))
json.dump(out, open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'map.json'), 'w'), indent=1)
print(len(spots), 'spots,', len(links), 'links,', len(PATHS), 'paths between hills')
