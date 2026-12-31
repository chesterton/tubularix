"""Pasa una partitura en formato Humdrum (**kern, dos pentagramas) a los tres MIDI que pide partituras.py.
Uso: python3 kern.py <archivo.krn> <carpeta> <pieza>    (necesita `pip install mido`)
Solo toma lo que escribió el compositor: notas, valores, ligaduras, repeticiones, trinos, adornos, staccato y matices."""
import sys, re, os, mido
from fractions import Fraction as F
SRC, OUT, NAME = sys.argv[1:4]
rows = [l.split('\t') for l in open(SRC, encoding='utf-8').read().replace('8FzF', '8FFz').split('\n') if l and not l.startswith('!!')]
order = next(r[0] for r in rows if r[0].startswith('*>['))[3:-1].split(',')
PITCH = dict(zip('cdefgab', (0, 2, 4, 5, 7, 9, 11)))
def key(s):
    m = re.search(r'([a-gA-G])\1*([#-]*)', s); c = m[1]; n = len(m[0]) - len(m[2])
    return (60 + 12 * (n - 1) if c.islower() else 48 - 12 * (n - 1)) + PITCH[c.lower()] + m[2].count('#') - m[2].count('-')
def length(s):
    m = re.search(r'(\d+)(\.*)', s); v = F(4, int(m[1])); return v * (2 - F(1, 2 ** len(m[2])))
LEVEL = {'pp': 48, 'p': 62, 'mp': 72, 'mf': 82, 'f': 96, 'ff': 112}
# 1. Lee el archivo de principio a fin, por secciones.
sections = {}; bars = []; spines = [1, 0, None]; now = F(0); free = [F(0)] * 3; graces = []; cur = None
for r in rows:
    if r[0].startswith('*>') and not r[0].startswith(('*>[', '*>n')): cur = sections.setdefault(r[0][2:], dict(start=now, ev=[], marks=[])); continue
    if r[0].startswith('*'):
        if any(x in ('*^', '*v') for x in r):
            new = []; i = 0
            while i < len(r):
                if r[i] == '*^': new += [spines[i], spines[i]]
                elif r[i] == '*v':
                    j = i
                    while j + 1 < len(r) and r[j + 1] == '*v' and spines[j + 1] == spines[i]: j += 1
                    new.append(spines[i]); i = j
                else: new.append(spines[i])
                i += 1
            spines = new; free = [now] * len(spines)
        continue
    if r[0].startswith('='): bars.append(now); continue
    if r[0].startswith('!'): continue
    assert len(r) == len(spines), r
    grace = any('q' in x for x, s in zip(r, spines) if s is not None)
    for i, (x, s) in enumerate(zip(r, spines)):
        if x == '.': continue
        if s is None: cur['marks'].append((now, x)); continue
        if 'q' in x: graces.append((s, [key(n) for n in x.split()])); continue
        assert free[i] <= now, (now, x)
        for n in x.split(): 
            l = length(n) if re.search(r'\d', n) else l
            if 'r' not in n: cur['ev'].append(dict(at=now, len=l, key=key(n), hand=s, tie=n if set(n) & set('[_]') else '', trill='T' in n, short=bool(set(n) & set("'`")), sf='z' in n))
        free[i] = now + l
    if not grace: now = min(f for f, s in zip(free, spines) if s is not None and f > now)
    if grace: cur.setdefault('gr', []).append((now, graces[-1][0], graces[-1][1]))
    ends = now
names = list(sections)
for a, b in zip(names, names[1:] + [None]): sections[a]['end'] = sections[b]['start'] if b else ends
print({k: (float(v['start']), float(v['end'] - v['start'])) for k, v in sections.items()}); odd = [(i + 1, float(b - a)) for i, (a, b) in enumerate(zip(bars, bars[1:])) if b - a != 2]; print(len(bars), 'compases; con duración rara:', odd)
# 2. Pone las secciones en el orden en que se tocan y une las notas ligadas.
notes = []; gr = []; marks = []; at = F(0)
for k in order:
    s = sections[k]; d = at - s['start']; print(k, 'empieza en la negra', float(at))
    notes += [dict(e, at=e['at'] + d) for e in s['ev']]; gr += [(t + d, h, ks) for t, h, ks in s.get('gr', [])]; marks += [(t + d, m) for t, m in s['marks']]; at += s['end'] - s['start']
notes.sort(key=lambda e: e['at']); out = []; open_ = {}
for e in notes:
    k = (e['hand'], e['key']); p = open_.get(k)
    if e['tie'] and e['tie'].strip('(){}<>&')[0:1] != '[' and '[' not in e['tie'] and p and p['at'] + p['len'] == e['at']: p['len'] += e['len']; p['trill'] |= e['trill']; 
    else: out.append(p := dict(e)); open_[k] = p
    if ']' in e['tie']: open_.pop(k, None)
    elif e['tie'] and '[' in e['tie']: open_[k] = p
# 3. Matices: el nivel escrito, los reguladores entre uno y otro, y los acentos.
points = [(F(0), 62)]; accents = {}
for t, m in marks:
    w = m.strip('<>[]()')
    if w in LEVEL: points.append((t, LEVEL[w]))
    elif w.startswith(('sf', 'fz', 'fp')): accents[t] = 1
    if m.startswith('<'): points += [(t, None), (t, '<')]
    elif m.startswith('>'): points += [(t, None), (t, '>')]
for e in out:
    if e['sf']: accents[e['at']] = 1
def vol(t):
    v = 62; i = 0; ramp = None
    for j, (q, x) in enumerate(points):
        if q > t: 
            if ramp: v += (max(-20, min(20, (x if isinstance(x, int) else v + 14 * ramp[1]) - v))) * float((t - ramp[0]) / (q - ramp[0]))
            break
        if isinstance(x, int): v = x; ramp = None
        elif x: ramp = (q, 1 if x == '<' else -1)
    return round(v + (22 if t in accents else 0))
Q = 960
for kind in 'NTP':
    mf = mido.MidiFile(ticks_per_beat=Q)
    for hand in (0, 1):
        ev = []
        def put(a, l, k, v): ev.extend([(round(a * Q), 1, k, v), (round((a + l) * Q), 0, k, 0)])
        for e in out:
            if e['hand'] != hand: continue
            l = e['len']; v = max(30, min(127, vol(e['at'])))
            if kind == 'N': l *= F(1, 2) if e['short'] else F(96, 100)
            put(e['at'], l - F(1, Q), e['key'] + (2 if kind == 'T' and e['trill'] else 0), v)
        for h, group in ((h, [g for g in gr if g[1] == h]) for h in (hand,)):
            for t in sorted({g[0] for g in group}):
                ks = [g[2] for g in group if g[0] == t]
                for n, k in enumerate(ks):
                    for x in k: put(t - F(3 * (len(ks) - n), 100), F(28, 1000), x, 70)
        tr = mido.MidiTrack(); mf.tracks.append(tr); last = 0
        for t, on, k, v in sorted(ev): tr.append(mido.Message('note_on' if on else 'note_off', note=k, velocity=v, time=t - last)); last = t
    os.makedirs(f'{OUT}/{NAME}{kind}', exist_ok=True); mf.save(f'{OUT}/{NAME}{kind}/x.midi')
print(len(out), 'notas,', len(gr), 'adornos,', sum(e['trill'] for e in out), 'trinos, acentos', len(accents), 'matices', len(points), 'ligadas sin cerrar', len(open_) and [float(o['at']) for o in open_.values() if o['tie']][:9])
