"""Pasa las partituras completas (MIDI hechos con LilyPond a partir de Mutopia) a src/scores.js.
Uso: python3 partituras.py <carpeta con <pieza>N, <pieza>T y <pieza>P> <salida>    (necesita `pip install mido`)
Cada pieza se genera tres veces: N con articulate.ly y sin trinos, T con trinos y P tal cual. Las horas salen de P, las duraciones de N,
y la diferencia entre N y T dice dónde hay un trino y cuál es su nota de arriba. Los trinos y los adornos se escriben aquí."""
import sys, math, collections, mido
SRC, OUT = sys.argv[1:3]
def load(path):
    m = mido.MidiFile(path); q = m.ticks_per_beat; tracks = []
    for tr in m.tracks:
        t = 0; on = {}; out = []
        for e in tr:
            t += e.time
            if e.type == 'note_on' and e.velocity: on.setdefault(e.note, []).append((t, e.velocity))
            elif e.type in ('note_off', 'note_on') and on.get(e.note):
                a, v = on[e.note].pop(0); out.append((a / q, (t - a) / q, e.note, v))
        if out: tracks.append(sorted(out))
    return tracks
# tempo: (negra, pulsaciones) y se mantiene; con tres datos (negra, de, a) cambia poco a poco hasta el siguiente. hold: (negra, negras de más).
# delta: ms entre notas de adorno. upper: el trino empieza por arriba.
P = {
 'bach': dict(tempo=[(0, 86), (81, 86, 58), (85.5, 58)], hold=[(77.75, .6)], delta=60, upper=1),
 'montana': dict(tempo=[(0, 90), (4, 120, 140), (100, 140, 152), (196, 160, 176), (228, 176, 214), (290, 206), (334, 206, 220), (348, 200)], delta=45, swell=1, octave=[(3, 100, 12), (196, 999, -12)]),
 'luna': dict(tempo=[(0, 156), (1004, 130, 250), (1014, 250), (1017.5, 84), (1020.5, 76), (1028.5, 156), (1064.5, 144)], hold=[(53, 1.2), (309, 1.2), (713, 1.2), (909, 1.2), (917, 1.5), (1000, 1.5)], delta=62),
 'appassionata': dict(tempo=[(0, 134), (988, 140), (990, 148), (992, 157), (994, 166), (1132, 140)], delta=55, ritard=1),
 'turca': dict(tempo=[(0, 126), (427, 126, 108)], delta=42, upper=1, roll=30),
 'chopin': dict(tempo=[(0, 160), (152, 160, 130), (160, 66), (168, 84), (324, 84, 62), (328, 164), (508, 164, 128), (540, 118, 76), (544, 58)], delta=78, rollat=[544, 548]),
 'sonata22': dict(tempo=[(0, 112), (644, 146)], delta=60),
 'penique': dict(tempo=[(0, 144), (935, 130)], delta=50, above={414: 63}),
}
SAFE = ''.join(chr(c) for c in range(35, 127) if chr(c) not in '\\`$')      # 89 signos
def clock(p):
    segs = p['tempo']; hold = p.get('hold', []); pts = []
    def at(q):
        t = 0
        for i, s in enumerate(segs):
            a = s[0]; b = segs[i + 1][0] if i + 1 < len(segs) else 1e9
            if q <= a: break
            x = min(q, b) - a; v0 = s[1]; v1 = s[2] if len(s) > 2 else v0
            if v1 == v0: t += x * 60 / v0
            else: L = b - a; t += 60 * L / (v1 - v0) * math.log((v0 + (v1 - v0) * x / L) / v0)
        for h, extra in hold:
            if q > h: t += extra * 60 / 140 * min(1, (q - h) / .5)
        return t * 1000
    return at
out = {}
for name, p in P.items():
    N, T, S = [load(f'{SRC}/{name}{k}/x.midi') for k in 'NTP']; ms = clock(p); d = p['delta']; notes = []; info = collections.Counter()
    if p.get('ritard'):      # el «ritard.» que lleva la partitura, las dos veces: do sostenido y do en octavas
        for a in sorted({a for a, l, m, _ in S[0] if m == 85 and .9 < l < 1.1 and any(x[2] == 73 and x[0] == a for x in S[0]) and any(x[2] == 84 and abs(x[0] - a - 1) < .01 for x in S[0])}): p.setdefault('hold', []).extend([(a, .4), (a + 1, .5), (a + 2, .6)]); info['ritard'] += 1
        ms = clock(p)
    if p.get('octave'):      # tramos que se pasan de octava: en el altavoz de un móvil o de unas gafas, si no, no se oyen o chirrían
        move = lambda a: next((o for x, y, o in p['octave'] if x <= a < y), 0)
        N, T, S = [[[(a, l, m + (move(a + .2) if h == 0 or a < 150 else 0), v) for a, l, m, v in tr] for h, tr in enumerate(k)] for k in (N, T, S)]
    for i, tr in enumerate(S):
        plain = collections.Counter((round(a, 3), m) for a, _, m, _ in T[i]); trills = {}
        for a, l, m, _ in N[i]:
            if not plain[(round(a, 3), m)]: trills.setdefault(round(a, 3), []).append(m)
        durs = {(round(a, 2), m): l for a, l, m, _ in N[i]}
        best = {}
        for a, l, m, v in tr:                                  # la misma nota escrita en dos voces
            k = (round(a, 3), m)
            if k not in best or best[k][1] < l: best[k] = (a, l, m, max(v, best[k][3] if k in best else 0))
        tr = sorted(best.values()); short = lambda n: n[1] < .1 and ms(n[0] + n[1]) - ms(n[0]) < 38
        starts = sorted({n[0] for n in tr if not short(n)}); graces = sorted({n[0] for n in tr if short(n)}); moved = {}
        import bisect
        groups = collections.defaultdict(list)
        for g in graces:
            k = bisect.bisect_right(starts, g)
            groups[starts[k] if k < len(starts) else g + .1].append(g)
        for main, gs in groups.items():
            for k, g in enumerate(gs): moved[g] = ms(main) - d * (len(gs) - k)
        info['adornos'] += len(graces)
        for a, l, m, v in tr:
            chord = [n for n in tr if abs(n[0] - a) < 1e-6]
            top = m == max(n[2] for n in chord); low = m == min(n[2] for n in chord)
            if name == 'bach': kind = i
            elif i == 0: kind = 0 if top else 1
            else: kind = 2 if low else 3
            vol = len(chord) ** -.6 if name != 'bach' else 1
            base = v / 127
            if p.get('swell'): base = min(1, .5 + .5 * a / 230) * (.85 + .15 * base)
            else: base = .5 + .5 * max(0, base - .26) / .74
            t0 = moved.get(a, ms(a)); key = (round(a, 2), m)
            if a in moved: t1 = t0 + d * .95
            else: t1 = t0 + (ms(a + l) - t0) * (min(1, durs[key] / l) if key in durs else .92)
            near = [k for k in trills if abs(k - a) < .02]
            if near and m == max(trills[near[0]]):
                lead = [x for x in starts if x > a + .01]; after = [g for g in moved if a < g < lead[0]]
                end = min(moved[g] for g in after) if after else ms(a + l)
                ups = [x for x in {n[2] for n in T[i] if abs(n[0] - near[0]) < .002} if m < x <= m + 2]; u = p.get('above', {}).get(round(a), ups[0] if ups else m + 2)
                n = max(4 if p.get('upper') else 5, round((end - t0) / 72)); n += (n % 2 == 0) != bool(p.get('upper'))
                for k in range(n):
                    b = t0 + (end - t0) * k / n; notes.append((b, (end - t0) / n * .95, (u if k % 2 == 0 else m) if p.get('upper') else (m if k % 2 == 0 else u), kind, vol * base))
                info['trinos'] += 1; continue
            if round(a) in p.get('rollat', []) or (p.get('roll') and i == 0 and len(chord) == 4 and l >= .9): info['arpegiados'] += 1; whole = sorted(n[2] for x in (S if p.get('rollat') else [tr]) for n in x if abs(n[0] - a) < .01); s = whole.index(m) * p.get('roll', 70); t0 += s
            notes.append((t0, max(35, t1 - t0), m, kind, vol * base))
    notes.sort(); seen = {}; clean = []
    for n in notes:                                             # la misma tecla con las dos manos a la vez suena una vez
        k = n[2]
        if name != 'bach' and k in seen and n[0] - seen[k][0] < 12: continue
        seen[k] = n; clean.append(n)
    start = min(0, clean[0][0]); text = []; prev = 0; U = 4
    for t, l, m, kind, vol in clean:
        x = round((t - start) / U); dt = x - prev; prev = x
        if dt < len(SAFE) - 1: text.append(SAFE[dt])
        else: text.append(SAFE[-1] + SAFE[dt // 80] + SAFE[dt % 80])
        text.append(SAFE[m - 21] + SAFE[min(87, max(0, round(math.log(l / 30) / math.log(1.07))))] + SAFE[kind * 20 + max(0, min(19, round(vol * 20) - 1))])
    end = max(t + l for t, l, *_ in clean); q1 = max(a + l for x in S for a, l, *_ in x)
    out[name] = (round(end - start), ''.join(text), len(clean)); print(name, len(clean), 'notas', round(end / 1000), 's', dict(info), len(''.join(text)) // 1024, 'KB', 'tesitura', min(n[2] for n in clean), max(n[2] for n in clean))
with open(OUT, 'w') as f:
    f.write('''/* Partituras completas de las piezas clásicas, para src/music.js. Lo genera tools/partituras.py: no editar a mano.
 * Obras de dominio público. Notas tomadas de las ediciones de Mutopia Project (https://www.mutopiaproject.org), menos sonata22:
 *  - bach: BWV 801, edición de Olivier Vermersch, CC0.
 *  - montana: Peer Gynt op. 46 n.º 4, versión para piano de Grieg, edición de Coyau, CC0. El principio va una octava más arriba y la mano derecha del final, una más abajo.
 *  - luna: op. 27 n.º 2, tercer movimiento, edición de Stewart Holmes, CC BY-SA 4.0 (https://creativecommons.org/licenses/by-sa/4.0/).
 *    Cambios: pasada a esta notación, con trinos y calderones escritos, sin digitación ni pedal. Se usa aquí bajo la GPL v3, compatible.
 *  - appassionata: op. 57, tercer movimiento, edición de Stelios Samelis, CC0.
 *  - turca: K. 331, tercer movimiento, edición de Rune Zedeler y Chris Sawer, CC0.
 *  - chopin: op. 66, edición de Guy D. Lederfein, CC0.
 *  - penique: op. 129, edición de Magnus Lewis-Smith, CC0.
 *  - sonata22: op. 54, segundo movimiento, edición de Durand (1915, dominio público), a través de la transcripción de Craig Stuart Sapp
 *    (https://github.com/craigsapp/beethoven-piano-sonatas); de ella solo se toman notas, valores, trinos y matices.
 * Cada nota: tiempo desde la anterior (en 4 ms), tecla, duración y voz con fuerza. */
Tubularix.scores = {
''')
    for k, (end, text, n) in out.items(): f.write(f"  {k}: {{ ms: {end}, notes: `{text}` }},\n")
    f.write('};\n')
