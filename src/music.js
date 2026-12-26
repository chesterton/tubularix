/* Música sintetizada en el momento, sin grabaciones ni archivos.
 *  - tunnel:  tema original para esta versión.
 *  - turca:   Rondo alla turca, sonata K. 331 (W. A. Mozart, hacia 1783). Dominio público; arreglo propio.
 *  - montana: En la gruta del rey de la montaña, Peer Gynt op. 23 (E. Grieg, 1875). Dominio público; arreglo propio.
 *  - luna:    sonata n.º 14 «Claro de luna», op. 27 n.º 2, tercer movimiento (L. van Beethoven, 1801). Dominio público; arreglo propio.
 *  - appassionata: sonata n.º 23, op. 57, tercer movimiento (L. van Beethoven, 1805). Dominio público; arreglo propio.
 *  - bach:    sinfonía (invención a tres voces) n.º 15 en si menor, BWV 801 (J. S. Bach, 1723). Dominio público; las tres voces
 *             completas, contadas en fusas.
 *
 * Notación: "A4:2" es la nota A4 (la) durante 2 semicorcheas; "A4+C5:2" suena a la vez; R es silencio; | separa compases.
 * Acordes por compás, y "/" lo parte en dos. */
(() => {
  const T = Tubularix;
  const STEP = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
  const midi = n => { const m = /^([A-G])([#b]?)(\d)$/.exec(n); return 12 * (+m[3] + 1) + STEP[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0); };
  const chord = n => {
    const [, r, a, q] = /^([A-G])([#b]?)(m|7|5|o)?$/.exec(n), root = midi(`${r}${a}2`);
    return { root, tones: { m: [0, 3, 7], 7: [0, 4, 10], 5: [0, 7, 12], o: [0, 3, 6] }[q] ?? [0, 4, 7] };
  };

  // Partes de cada tema: [melodía, acordes, opciones]
  const TUNNEL_A = [`D5:2 A4:2 D5:2 F5:2 E5:2 D5:2 A4:4 | D5:2 F5:2 Bb5:4 A5:2 F5:2 D5:4 | C5:2 F5:2 A5:4 G5:2 F5:2 C5:4 | E5:2 G5:2 E5:2 C5:2 D5:4 E5:4 |
    F5:2 E5:2 D5:2 A4:2 D5:4 F5:4 | G5:2 F5:2 D5:2 Bb4:2 D5:4 F5:4 | G5:4 Bb5:2 A5:2 G5:2 F5:2 E5:2 D5:2 | C#5:4 E5:4 A5:6 R:2`, 'Dm Bb F C Dm Bb Gm A'];
  const TUNNEL_B = [`F5:6 D5:2 F5:4 Bb5:4 | G5:6 E5:2 G5:4 C6:4 | A5:6 F5:2 A5:4 D6:4 | C6:2 A5:2 F5:2 A5:2 D5:8 |
    F5:6 D5:2 Bb5:4 A5:4 | G5:6 E5:2 C6:4 Bb5:4 | A5:4 F5:4 C6:4 A5:4 | G5:4 E5:4 C#5:4 A4:4`, 'Bb C Dm Dm Bb C F A'];

  const TURCA_A = [`C5:2 R:2 D5:1 C5:1 B4:1 C5:1 | E5:2 R:2 F5:1 E5:1 D#5:1 E5:1 | B5:1 A5:1 G#5:1 A5:1 B5:1 A5:1 G#5:1 A5:1 | C6:4 A5:2 C6:2 |
    B5:2 A5:2 G5:2 A5:2 | B5:2 A5:2 G5:2 A5:2 | B5:2 A5:2 G5:2 F#5:2 | E5:4 B4:1 A4:1 G#4:1 A4:1`, 'Am Am Am Am Em Em Em/B7 Em'];
  const TURCA_A2 = [TURCA_A[0].replace(/B4:1 A4:1 G#4:1 A4:1$/, 'E5:2 F5:2'), TURCA_A[1]];
  const TURCA_B = [`G5:2 G5:2 A5:1 G5:1 F5:1 E5:1 | D5:4 E5:2 F5:2 | G5:2 G5:2 A5:1 G5:1 F5:1 E5:1 | D5:4 C5:2 D5:2 |
    E5:2 E5:2 F5:1 E5:1 D5:1 C5:1 | B4:4 C5:2 D5:2 | E5:2 E5:2 F5:1 E5:1 D5:1 C5:1 | B4:4 B4:1 A4:1 G#4:1 A4:1`, 'C G C G Am E Am E'];
  const TURCA_C = [`C5:2 R:2 D5:1 C5:1 B4:1 C5:1 | E5:2 R:2 F5:1 E5:1 D#5:1 E5:1 | B5:1 A5:1 G#5:1 A5:1 B5:1 A5:1 G#5:1 A5:1 | C6:4 A5:2 B5:2 |
    C6:2 B5:2 A5:2 G#5:2 | A5:2 E5:2 F5:2 D5:2 | C5:4 B4:4 | A4:4 `, 'Am Am Am Am Am Dm Am/E Am'];
  const TURCA_D = [`C#6:4 A5:2 B5:2 | C#6:2 B5:2 A5:2 G#5:2 | F#5:2 G#5:2 A5:2 B5:2 | G#5:2 E5:2 A5:2 B5:2 | C#6:4 A5:2 B5:2 | C#6:2 B5:2 A5:2 G#5:2 | F#5:2 B5:2 G#5:2 E5:2 | A5:4 `, 'A A D E A A Bm/E A'];
  const end = ([m, c], tail) => [m + tail, c];

  const MONT_A = [`B3:2 C#4:2 D4:2 E4:2 F#4:2 D4:2 F#4:4 | F4:2 C#4:2 F4:4 E4:2 C4:2 E4:4 | B3:2 C#4:2 D4:2 E4:2 F#4:2 D4:2 F#4:2 B4:2 | A4:2 F#4:2 D4:2 F#4:2 A4:8`, 'Bm C#/C Bm D'];
  const MONT_B = [`F#4:2 G#4:2 A#4:2 B4:2 C#5:2 A#4:2 C#5:4 | D5:2 A#4:2 D5:4 C#5:2 A#4:2 C#5:4 | F#4:2 G#4:2 A#4:2 B4:2 C#5:2 A#4:2 C#5:4 | D5:2 A#4:2 D5:4 C#5:8`, 'F# F#5/F# F# F#5/F#'];

  // Claro de luna: compases 1-14, 21-36, 43-57 y uno de vuelta al principio.
  const LUNA_A = [`R:1 G#2:1 C#3:1 E3:1 G#3:1 C#3:1 E3:1 G#3:1 C#4:1 E3:1 G#3:1 C#4:1 E4:1 G#3:1 C#4:1 E4:1 | G#4:1 C#4:1 E4:1 G#4:1 C#5:1 E4:1 G#4:1 C#5:1 E5:1 G#4:1 C#5:1 E5:1 C#5+E5+G#5:2 C#5+E5+G#5:2 |
    R:1 G#2:1 C3:1 D#3:1 G#3:1 C3:1 D#3:1 G#3:1 C4:1 D#3:1 G#3:1 C4:1 D#4:1 G#3:1 C4:1 D#4:1 | G#4:1 C4:1 D#4:1 G#4:1 C5:1 D#4:1 G#4:1 C5:1 D#5:1 G#4:1 C5:1 D#5:1 C5+D#5+G#5:2 C5+D#5+G#5:2 |
    R:1 C#3:1 F3:1 G#3:1 C#4:1 F3:1 G#3:1 C#4:1 F4:1 G#3:1 C#4:1 F4:1 G#4:1 C#4:1 F4:1 G#4:1 | C#5:1 F4:1 G#4:1 C#5:1 F5:1 G#4:1 C#5:1 F5:1 G#5:1 C#5:1 F5:1 G#5:1 F5+G#5+C#6:2 F5+G#5+C#6:2 |
    R:1 C#3:1 F#3:1 A3:1 C#4:1 C#4:1 F#4:1 A4:1 C#5:1 C#5:1 F#5:1 A5:1 C#5+F#5+C#6:2 C#5+F#5+C#6:2 | R:1 C#3:1 E3:1 G3:1 C#4:1 C#4:1 E4:1 G4:1 C#5:1 C#5:1 E5:1 G5:1 C#5+G5+C#6:2 C#5+G5+C#6:2`,
    'C#m C#m G# G# C#7 C#7 F#m A7'];
  const LUNA_B = [`C5+G#5+C6:2 G#4:1 G#5:1 G#4:1 G#5:1 A#4:1 G#5:1 C5:1 G#5:1 C#5:1 G#5:1 D#5:1 G#5:1 C5:1 G#5:1 | D#5:1 G#5:1 C#5:1 G#5:1 F#5:1 G#5:1 E5:1 G#5:1 D#5:1 G#5:1 C#5:1 G#5:1 C5:1 G#5:1 A4:1 G5:1 |
    G#4:1 G#5:1 G#4:1 G#5:1 G#4:1 G#5:1 A#4:1 G#5:1 C5:1 G#5:1 C#5:1 G#5:1 D#5:1 G#5:1 C5:1 G#5:1 | D#5:1 G#5:1 C#5:1 G#5:1 F#5:1 G#5:1 E5:1 G#5:1 D#5:1 G#5:1 C#5:1 G#5:1 C5:1 G#5:1 A4:1 G5:1 |
    G#4:1 G#5:1 A4:1 G5:1 G#4:1 G#5:1 A4:1 G5:1 G#4:1 G#5:1 A4:1 G5:1 G#4:1 G#5:1 A4:1 G5:1 | G#4+G#5:4 G#3:4 G#2:4 R:4`,
    'G# G# G# G# G# G#'];
  const LUNA_C = [`B4:4 D#5:8 B4:3 G#4:1 | G#4:4 G4:8 D#5:3 G4:1 |
    A#4:4 G#4:8 D#5:3 G#4:1 | B4:4 A#4:8 D#5:3 A#4:1 |
    B4:2 D#5+D#6:4 D#5+D#6:4 D#5+D#6:2 B4+B5:2 G#4+G#5:2 | G#4+G#5:2 G4+G5:4 G4+G5:4 G4+G5:2 D#5+D#6:2 G4+G5:2 |
    A#4+A#5:2 G#4+G#5:4 G#4+G#5:4 G#4+G#5:2 D#5+D#6:2 G#4+G#5:2 | B4+B5:2 A#4+A#5:4 A#4+A#5:4 A#4+A#5:2 D#5+D#6:2 A#4+A#5:2 |
    C5+C6:8 C#5+C#6:8 | A#4+A#5:4 B4+B5:12 |
    G#4+G#5:8 A4+A5:8 | G4+G5:4 G#4+G#5:12`,
    'G#m D#7 G#m D#7 G#m D#7 G#m D#7 G#7/C#m F#7/B E7/A D#7/G#m'];
  const LUNA_D = [`A4+C#5+E5+A5:9 E5:1 F#5:1 G#5:1 A5:1 B5:1 C#6:1 B5:1 | A5:1 E5:1 F#5:1 G#5:1 A5:1 B5:1 C#6:1 B5:1 A5:1 E5:1 F#5:1 G#5:1 A5:1 B5:1 C#6:1 B5:1 |
    A5:1 E5:1 F#5:1 G#5:1 A5:1 B5:1 C#6:1 D6:1 E6:1 D#6:1 E6:1 D#6:1 E6:1 C#6:1 B5:1 A5:1 | G#4+B4+G#5:8 A#4+C#5+A#5:8`,
    'A A A G#m/D#7'];
  const LUNA_E = [`D#4+G#4:2 D#4+B4:2 D#4+B4:2 D#4+B4:2 D#4+B4:2 D#4+B4:2 D#4+A#4:2 D#4+G#4:2 | D#4+G4:2 G4+D#5:2 G4+D#5:2 G4+D#5:2 G4+D#5:2 G4+D#5:2 G#4+D#5:2 A#4+D#5:2 |
    B4+D#5:2 D#4+B4:2 D#4+B4:2 D#4+B4:2 D#4+B4:2 D#4+B4:2 D#4+A#4:2 D#4+G#4:2 | D#4+G4:2 G4+D#5:2 G4+D#5:2 G4+D#5:2 G4+D#5:2 G4+D#5:2 G#4+D#5:2 A#4+D#5:2 |
    B4+D#5:2 B4+D#5:2 B4+D#5:2 G#4+B4:2 R:2 C#5+E5:2 C#5+E5:2 G#4+C#5:2 | R:2 B4+D#5:2 B4+D#5:2 G#4+B4:2 R:2 A#4+D#5:2 A#4+D#5:2 G4+A#4:2 |
    G#4+B4:2 B4+B5:2 B4+B5:2 B4+B5:2 B4+B5:2 B4+B5:2 A#4+A#5:2 G#4+G#5:2 | G4+G5:2 E5+E6:2 E5+E6:2 E5+E6:2 E5+E6:2 E5+E6:2 D#5+D#6:2 C#5+C#6:2 |
    B4+B5:2 B4+B5:2 B4+B5:2 B4+B5:2 B4+B5:2 B4+B5:2 A#4+A#5:2 G#4+G#5:2 | G4+G5:2 E5+E6:2 E5+E6:2 E5+E6:2 E5+E6:2 E5+E6:2 D#5+D#6:2 C#5+C#6:2 |
    G#5+B5:2 G#5+B5:2 G#5+B5:2 B5+D#6:2 R:2 G#5+C#6:2 G#5+C#6:2 C#6+E6:2 | R:2 G#5+B5:2 G#5+B5:2 B5+D#6:2 R:2 G5+A#5:2 G5+A#5:2 A#5+D#6:2 |
    R:2 D#5+B5:2 D#5+B5:2 G#5+D#6:2 R:2 C#5+A5:2 C#5+A5:2 E5+C#6:2 | R:2 B4+G#5:2 B4+G#5:2 D#5+B5:2 R:2 A#4+G5:2 A#4+G5:2 C#5+A#5:2 |
    B4+G#5:12 B4:3 G#4:1 | G#5:1 F#5:1 D#5:1 C5:1 F#5:1 D#5:1 C5:1 G#4:1 D#5:1 C5:1 G#4:1 F#4:1 C5:1 G#4:1 F#4:1 D#4:1`,
    'G#m D#7 G#m D#7 G#m/C#m G#m/D# G#m D#7 G#m D#7 G#m/C#m G#m/D# G#m/A G#m/D# G#m G#7'];

  // Appassionata: compases 20-73, sin la entrada. Donde la mano izquierda lleva su propia voz, va aparte (over).
  const APA_T = [`R:1 C3:1 F3:1 G#3:1 C4:1 C#4:1 C4:1 A#3:1 | G#3:1 A#3:1 G#3:1 G3:1 F3:1 G3:1 G#3:1 F3:1 |
    R:1 C3:1 F3:1 G#3:1 C4:1 C#4:1 C4:1 A#3:1 | G#3:1 A#3:1 G#3:1 G3:1 F3:1 G3:1 G#3:1 F3:1 |
    R:1 C#3:1 F#3:1 A#3:1 C#4:1 D#4:1 C#4:1 C4:1 | A#3:1 C4:1 A#3:1 G#3:1 F#3:1 G#3:1 F#3:1 F3:1 |
    E3:1 F3:1 G3:1 E3:1 F3:1 G3:1 G#3:1 F3:1 | G3:1 G#3:1 A#3:1 G3:1 E3:1 F3:1 G3:1 E3:1`,
    'Fm Fm Fm Fm F# F# C7 C7'];
  const APA_T2 = [`F3:1 C3:1 F3:1 G#3:1 C4:1 C#4:1 C4:1 A#3:1 | G#3:1 A#3:1 G#3:1 G3:1 F3:1 G3:1 G#3:1 F3:1 |
    R:1 C3:1 F3:1 G#3:1 C4:1 C#4:1 C4:1 A#3:1 | G#3:1 A#3:1 G#3:1 G3:1 F3:1 G3:1 G#3:1 F3:1 |
    R:1 C#3:1 F#3:1 A#3:1 C#4:1 D#4:1 C#4:1 C4:1 | A#3:1 C4:1 A#3:1 G#3:1 F#3:1 G#3:1 F#3:1 F3:1 |
    E3:1 F3:1 G3:1 E3:1 F3:1 G3:1 G#3:1 F3:1 | G3:1 G#3:1 A#3:1 G3:1 E3:1 F3:1 G3:1 E3:1`,
    'Fm Fm Fm Fm F# F# C7 C7'];
  const APA_T2_OVER = `R:7 G#4+C5:1 | G#4+C5:4 F4+G#4:4 |
    R:7 G#4+C5:1 | G#4+C5:4 F4+G#4:4 |
    R:7 A#4+C#5:1 | A#4+C#5:8 |
    A#4+C5:2 R:6 | R:8`;
  const APA_M = [`F3:1 C4:1 F4:1 G#4:1 C5:1 C4:1 F4:1 G#4:1 | R:1 C4:1 F4:1 G#4:1 C5:1 C4:1 F4:1 G#4:1 |
    R:1 B3:1 D4:1 G#4:1 B4:1 B3:1 D4:1 G#4:1 | R:1 B3:1 E4:1 G4:1 C5:1 C4:1 E4:1 G4:1 |
    R:1 C4:1 E4:1 G4:1 C5:1 C4:1 E4:1 G4:1 | R:1 C4:1 E4:1 G4:1 C5:1 C4:1 E4:1 G4:1 |
    R:1 C4:1 E4:1 G4:1 C5:1 C4:1 E4:1 G4:1 | R:1 C4:1 E4:1 G4:1 C5:1 C4:1 F4:1 G#4:1 |
    R:1 F4:1 A4:1 C5:1 F5:1 F4:1 A4:1 C5:1 | R:1 F4:1 A4:1 C5:1 F5:1 F4:1 A4:1 C5:1 |
    R:1 F4:1 A4:1 C5:1 F5:1 F4:1 A4:1 C5:1 | A4:1 F5:1 A#4:1 F5:1 C5:1 F5:1 C#5:1 F5:1 |
    R:1 C4:1 F4:1 G#4:1 C5:1 C4:1 F4:1 G#4:1 | R:1 C4:1 G4:1 A#4:1 C5:1 C4:1 E4:1 G4:1`,
    'Fm Fm Fo C C7 C7 C7 Fm F7 F7 F7 A#m Fm C7'];
  const APA_M_OVER = `R:7 F3+G#3:1 | F3+G#3:4 R:3 F3+G#3:1 |
    F3+G#3:8 | E3+G3:4 R:4 |
    R:7 G3+A#3:1 | G3+A#3:4 R:3 G3+A#3:1 |
    G3+A#3:8 | F3+G#3:4 R:4 |
    R:7 C4+D#4:1 | C4+D#4:4 R:3 C4+D#4:1 |
    C4+D#4:8 | C4+D#4:2 A#3+C#4:2 G#3+C4:2 G3+A#3:2 |
    F3+G#3:4 R:3 F3+G#3:1 | G3+A#3:4 R:3 E3+G3:1`;
  const APA_R = [`F3:1 C4:1 G#3:1 F3:1 C3:1 G#3:1 F3:1 C3:1 | G#2:1 F3:1 C3:1 G#2:1 F2:1 C3:1 G#2:1 F2:1 |
    C2:1 F2:1 G#2:1 C3:1 B2:1 C3:1 B2:1 C3:1 | B2:1 C3:1 G2:1 C3:1 E2:1 C3:1 G2:1 C3:1 |
    C2:1 E2:1 G2:1 C3:1 E2:1 G2:1 C3:1 E3:1 | G2:1 C3:1 E3:1 G3:1 C3:1 E3:1 G3:1 C4:1 |
    F3:1 G#3:1 C4:1 F4:1 E4:1 F4:1 E4:1 F4:1 | E4:1 F4:1 C4:1 F4:1 G#3:1 F4:1 C4:1 F4:1 |
    F3:1 A3:1 C4:1 F4:1 A3:1 C4:1 F4:1 A4:1 | C4:1 F4:1 A4:1 C5:1 F4:1 A4:1 C5:1 F5:1 |
    A4:1 F5:1 E5:1 F5:1 A4:1 F5:1 A4:1 F5:1 | A4:1 F5:1 A#4:1 F5:1 C5:1 F5:1 C#5:1 F5:1 |
    C4:1 F4:1 G#4:1 C5:1 B4:1 C5:1 B4:1 C5:1 | C4:1 E4:1 G4:1 C5:1 C4:1 G4:1 A#4:1 C5:1`,
    'Fm Fm Fm C C7 C7 Fm Fm F7 F7 F7 A#m Fm C7'];
  const APA_R_OVER = `F4+G#4+C5:4 R:3 F5+G#5:1 | F5+G#5:4 R:3 F5+G#5:1 |
    F5+G#5:8 | E5+G5:2 R:6 |
    R:7 G5+A#5:1 | G5+A#5:4 R:3 G5+A#5:1 |
    G5+A#5:8 | F5+G#5:2 R:6 |
    R:7 C6+D#6:1 | C6+D#6:4 R:3 C6+D#6:1 |
    C6+D#6:8 | C6+D#6:2 A#5+C#6:2 G#5+C6:2 G5+A#5:2 |
    F5+G#5:4 R:3 F5+G#5:1 | G5+A#5:4 R:3 E5+G5:1`;
  const APA_F = [`F5:1 C5:1 F5:1 G#5:1 C6:1 C#6:1 C6:1 A#5:1 | G#5:1 A#5:1 G#5:1 G5:1 F5:1 G5:1 G#5:1 F5:1 |
    R:1 C5:1 F5:1 G#5:1 C6:1 C#6:1 C6:1 A#5:1 | G#5:1 A#5:1 G#5:1 G5:1 F5:1 G5:1 G#5:1 F5:1 |
    R:1 F5:1 B5:1 D6:1 F6:1 G6:1 F6:1 D#6:1 | D6:1 D#6:1 D6:1 C6:1 B5:1 C6:1 D6:1 B5:1 |
    R:1 F5:1 B5:1 D6:1 F6:1 G6:1 F6:1 D#6:1 | D6:1 D#6:1 D6:1 C6:1 B5:1 C6:1 D6:1 B5:1 |
    R:1 G5:1 C6:1 D#6:1 G6:1 G#6:1 G6:1 F6:1 | D#6:1 F6:1 D#6:1 D6:1 C6:1 D6:1 D#6:1 C6:1 |
    R:1 G5:1 C6:1 D#6:1 G6:1 G#6:1 G6:1 F6:1 | D#6:1 F6:1 D#6:1 D6:1 C6:1 D6:1 D#6:1 C6:1`,
    'Fm Fm Fm Fm G7 G7 G7 G7 Cm Cm Cm C7'];

  // Sinfonía n.º 15 de Bach: una cadena por voz.
  const BACH = [`B4:2 F#4:2 F#4:2 G4:2 F#4:2 F#4:2 B4:2 F#4:2 F#4:2 | C#5:2 F#4:2 F#4:2 G4:2 F#4:2 F#4:2 C#5:2 F#4:2 F#4:2 | D5:1 B4:1 D5:1 F#5:1 B5:1 F#5:1 D5:1 F#5:1 D5:1 B4:1 D5:1 B4:1 F#4:1 B4:1 F#4:1 D4:1 F#4:1 D4:1 |
    B3:2 R:6 B4:2 C#5:2 D5:2 C#5:2 B4:2 | A#4:8 B4:2 C#5:2 B4:2 C#5:2 A#4:2 | B4:1 F#4:1 B4:1 D5:1 F#5:1 D5:1 B4:1 D5:1 B4:1 F#4:1 B4:1 F#4:1 D4:1 F#4:1 D4:1 B3:1 D4:1 B3:1 |
    D5:18 | R:2 B4:2 B4:2 C#5:2 B4:2 B4:2 E5:2 B4:2 B4:2 | C#5:18 |
    R:2 A4:2 A4:2 B4:2 A4:2 A4:2 D5:2 A4:2 A4:2 | B4:1 D5:1 B4:1 G4:1 B4:1 G4:1 E4:6 E5:1 G5:1 E5:1 C#5:1 E5:1 C#5:1 | A4:1 C#5:1 A4:1 F#4:1 A4:1 F#4:1 D4:6 D5:1 F#5:1 D5:1 B4:1 D5:1 B4:1 |
    G4:1 B4:1 G4:1 E4:1 G4:1 E4:1 C#4:1 E4:1 C#4:1 A3:1 C#4:1 A3:1 A4:2 F#4:2 G4:2 | F#4:6 R:12 | R:18 |
    R:18 | A4:2 E4:2 E4:2 F#4:2 E4:2 E4:2 A4:2 E4:2 E4:2 | B4:2 E4:2 E4:2 F#4:2 E4:2 E4:2 B4:2 E4:2 E4:2 |
    C#5:1 A4:1 C#5:1 E5:1 A5:1 F#5:1 D#5:1 F#5:1 D#5:1 B4:1 D#5:1 B4:1 F#4:1 B4:1 F#4:1 D#4:1 F#4:1 D#4:1 | E4:6 R:6 G4:6 | R:2 E4:2 E4:2 F#4:2 E4:2 E4:2 A4:2 E4:2 E4:2 |
    F#4:18 | R:2 D4:2 D4:2 E4:2 D4:2 D4:2 G4:2 D4:2 D4:2 | E4:18 |
    R:2 C#4:2 C#4:2 D4:2 C#4:2 C#4:2 F#4:2 C#4:2 C#4:2 | D4:1 B3:1 D4:1 F#4:1 D4:1 F#4:1 B4:1 F#4:1 B4:1 D5:1 B4:1 D5:1 G5:6 | C#4:1 A3:1 C#4:1 E4:1 C#4:1 E4:1 A4:1 E4:1 A4:1 C#5:1 A4:1 C#5:1 F#5:6 |
    B3:1 G3:1 B3:1 D4:1 B3:1 D4:1 G4:1 D4:1 G4:1 B4:1 G4:1 B4:1 E5:6 | R:2 F#4:2 F#4:2 G4:2 F#4:2 F#4:2 E5:2 F#4:2 F#4:2 | D5:18 |
    R:2 B4:2 B4:2 C5:2 B4:2 B4:2 G5:2 B4:2 B4:2 | A#4:6 F#5:12 | R:1 B4:1 D5:1 F#5:1 B5:1 F#5:1 D5:1 F#5:1 D5:1 B4:1 D5:1 B4:1 F#4:1 B4:1 F#4:1 D4:1 F#4:1 D4:1 |
    D5:18 | R:2 C#5:2 C#5:2 G#5:2 C#5:2 C#5:2 D5:2 C#5:2 C#5:2 | E5:2 C#5:2 C#5:2 A#5:2 C#5:2 D5:2 E5:2 D5:2 C#5:2 |
    F#5:2 G5:2 E5:2 D5:6 D5:1 D5:1 C#5:2 B4:2 | B4:18`,
  `R:18 | R:18 | R:18 |
    R:18 | R:18 | R:18 |
    B4:2 F#4:2 F#4:2 G4:2 F#4:2 F#4:2 B4:2 F#4:2 F#4:2 | G#4:18 | A4:2 E4:2 E4:2 F#4:2 E4:2 E4:2 A4:2 E4:2 E4:2 |
    F#4:18 | G4:2 R:16 | R:18 |
    R:18 | D4:2 A3:2 A3:2 B3:2 A3:2 A3:2 D4:2 A3:2 A3:2 | E4:2 A3:2 A3:2 B3:2 A3:2 A3:2 E4:2 A3:2 A3:2 |
    F#4:1 D4:1 F#4:1 A4:1 D5:1 A4:1 G#4:1 B4:1 G#4:1 E4:1 G#4:1 E4:1 B3:1 E4:1 B3:1 G#3:1 B3:1 G#3:1 | E3:6 R:2 A3:2 B3:2 C#4:2 B3:2 A3:2 | G#3:8 A3:2 B3:2 A3:2 B3:2 G#3:2 |
    A3:8 B3:2 C4:2 B3:2 C4:2 A3:2 | E4:2 B3:2 B3:2 C4:2 B3:2 B3:2 E4:2 B3:2 B3:2 | C#4:18 |
    R:2 A3:2 A3:2 B3:2 A3:2 A3:2 D4:2 A3:2 A3:2 | B3:18 | R:2 G#3:2 G#3:2 A3:2 G#3:2 G#3:2 C#4:2 G#3:2 G#3:2 |
    A#3:18 | B3:2 R:16 | R:18 |
    R:18 | R:18 | F#4:2 B3:2 B3:2 D4:2 B3:2 B3:2 F#4:2 B3:2 B3:2 |
    G4:18 | F#4:6 A#4:12 | R:18 |
    B4:18 | R:18 | A#4:6 R:2 A#4:2 B4:2 C#5:2 B4:2 A#4:2 |
    B4:12 A#4:6 | B4:18`,
  `B2:6 R:2 B3:2 C#4:2 D4:2 C#4:2 B3:2 | A#3:8 B3:2 C#4:2 B3:2 C#4:2 A#3:2 | B3:6 R:12 |
    B3:2 F#3:2 F#3:2 G3:2 F#3:2 F#3:2 B3:2 F#3:2 F#3:2 | C#4:2 F#3:2 F#3:2 G3:2 F#3:2 F#3:2 C#4:2 F#3:2 F#3:2 | D4:1 B3:1 D4:1 F#4:1 B4:1 F#4:1 D4:1 F#4:1 D4:1 B3:1 D4:1 B3:1 F#3:1 B3:1 F#3:1 D3:1 F#3:1 D3:1 |
    B2:6 R:2 B3:2 C#4:2 D4:2 C#4:2 B3:2 | E4:6 R:2 E3:2 F#3:2 G#3:2 F#3:2 E3:2 | A3:6 R:2 A2:2 B2:2 C#3:2 B2:2 A2:2 |
    D3:6 R:2 D2:2 E2:2 F#2:2 E2:2 D2:2 | G2:6 G3:1 B3:1 G3:1 E3:1 G3:1 E3:1 C#3:1 E3:1 C#3:1 A2:1 C#3:1 A2:1 | F#2:6 F#3:1 A3:1 F#3:1 D3:1 F#3:1 D3:1 B2:1 D3:1 B2:1 G2:1 B2:1 G2:1 |
    E2:6 E3:1 G3:1 E3:1 C#3:1 E3:1 C#3:1 A2:1 C#3:1 A2:1 F#2:1 A2:1 F#2:1 | D2:6 R:2 D2:2 E2:2 F#2:2 E2:2 D2:2 | C#2:6 R:2 A2:2 B2:2 C#3:2 B2:2 A2:2 |
    D3:8 E3:2 F#3:2 E3:2 F#3:2 D3:2 | C#3:6 R:12 | E3:6 R:12 |
    A2:6 F#3:12 | G3:6 R:2 E3:2 F#3:2 G3:2 F#3:2 E3:2 | A3:6 R:2 A2:2 B2:2 C#3:2 B2:2 A2:2 |
    D3:6 R:2 D3:2 E3:2 F#3:2 E3:2 D3:2 | G3:6 R:2 G3:2 F#3:2 E3:2 F#3:2 G3:2 | C#3:6 R:2 C#3:2 B2:2 A#2:2 B2:2 C#3:2 |
    F#2:6 R:2 F#3:2 E3:2 D3:2 E3:2 F#3:2 | B2:6 D3:1 B2:1 D3:1 F#3:1 D3:1 F#3:1 B3:1 G3:1 B3:1 E4:1 B3:1 E4:1 | A4:6 C#3:1 A2:1 C#3:1 E3:1 C#3:1 E3:1 A3:1 F#3:1 A3:1 D4:1 A3:1 D4:1 |
    G4:1 B4:1 G4:1 D4:1 G4:1 D4:1 B3:1 D4:1 B3:1 G3:1 B3:1 G3:1 E3:1 G3:1 E3:1 C#3:1 E3:1 C#3:1 | A#2:8 B2:2 C#3:2 F#2:2 B2:2 A#2:2 | B2:6 R:6 B2:6 |
    E3:18 | R:18 | D3:4 R:14 |
    B3:1 G3:1 B3:1 D4:1 G4:1 D4:1 B3:1 D4:1 B3:1 G3:1 B3:1 G3:1 D3:1 G3:1 D3:1 B2:1 D3:1 B2:1 | F2:6 R:12 | F#2:6 R:2 E3:2 F#3:2 G3:2 F#3:2 E3:2 |
    D3:4 E3:2 F#3:4 E3:2 F#3:4 F#2:2 | B2:18`];

  const TRACKS = {
    tunnel: { bpm: 144, bar: 16, style: 'arp', parts: [[TUNNEL_A], [TUNNEL_A], [TUNNEL_B], [TUNNEL_A], [TUNNEL_B, { up: 12 }]] },
    bach: { bpm: 172, bar: 18, style: 'score', parts: [[[BACH[0]], { over: BACH[1], low: BACH[2] }]] },
    montana: {
      bpm: 122, bar: 16, style: 'sneak',
      parts: [[MONT_A], [MONT_A], [MONT_B, { speed: 1.05 }], [MONT_A, { speed: 1.1 }], [MONT_A, { up: 12, speed: 1.17 }], [MONT_A, { up: 12, speed: 1.24, full: 1 }], [MONT_B, { up: 12, speed: 1.32, full: 1 }], [MONT_A, { up: 12, speed: 1.42, full: 1 }]],
    },
    luna: { bpm: 150, bar: 16, style: 'drive', parts: [[LUNA_A], [LUNA_B], [LUNA_C], [LUNA_D], [LUNA_E]] },
    appassionata: {
      bpm: 132, bar: 8, style: 'drive',
      parts: [[APA_T], [APA_T2, { over: APA_T2_OVER }], [APA_M, { over: APA_M_OVER }], [APA_R, { over: APA_R_OVER }], [APA_F]],
    },
    turca: {
      bpm: 126, bar: 8, style: 'march',
      parts: [[TURCA_A], [TURCA_A2], [TURCA_B], [end(TURCA_C, 'E5:2 F5:2')], [TURCA_B], [end(TURCA_C, 'A5:2 B5:2')], [end(TURCA_D, 'A5:2 B5:2')], [end(TURCA_D, 'B4:1 A4:1 G#4:1 A4:1')]],
    },
  };

  // Convierte las partes en una lista de sonidos por semicorchea: [voz, midi, duración, volumen]
  function compile(track) {
    const steps = [], add = (at, ...note) => (steps[at] ??= []).push(note), speeds = [];
    let at = 0;
    for (const [[melody, chords], { up = 0, speed = 1, full = 0, over, low } = {}] of track.parts) {
      const from = at;
      const voices = [[melody, 'lead'], [over, chords ? 'lead' : 'second'], [low, 'low']].filter(v => v[0]).map(([v, kind]) => [v.split('|'), kind]);
      melody.split('|').forEach((bar, n) => {
        for (const [bars, kind] of voices) {
          const voice = bars[n];
          let p = 0;
          for (const x of voice.trim().split(/\s+/)) {
            const [names, len] = x.split(':'), chord = names === 'R' ? [] : names.split('+');
            for (const name of chord) {
              add(at + p, kind, midi(name) + up, +len, chord.length ** -0.6);      // un acorde no suena más fuerte que una nota
              if (full) add(at + p, 'pad', midi(name) + up - 12, +len, 0.6);
            }
            p += +len;
          }
          if (p !== track.bar) throw new Error(`compás de ${p} en vez de ${track.bar}: ${voice}`);
        }
        if (!chords) {                                  // a varias voces: solo se marca el pulso de 9/16
          for (let i = 0; i < track.bar; i += 2) add(at + i, 'hat', 0, 1, i % 6 ? 0.2 : 0.5);
          add(at, 'kick', 0, 1, 0.6);
          at += track.bar;
          return;
        }
        const names = chords.split(' ')[n].split('/'), span = track.bar / names.length;
        names.forEach((name, h) => accompany(track.style, chord(name), at + h * span, span, add, full));
        at += track.bar;
      });
      for (let i = from; i < at; i++) speeds[i] = speed;
    }
    return { steps, speeds, length: at };
  }
  function accompany(style, { root, tones }, at, span, add, full) {
    for (let i = 0; i < span; i++) {
      const t = at + i;
      if (style === 'arp') {
        if (i % 2 === 0) add(t, 'bass', root + (i % 4 === 2 ? 12 : 0), 2, 1);
        add(t, 'pad', root + 24 + tones[[0, 1, 2, 1][i % 4]], 1, 0.5);
        if (i % 8 === 0) add(t, 'kick', 0, 1, 1);
        if (i % 8 === 4) add(t, 'snare', 0, 1, 0.8);
        if (i % 2 === 0) add(t, 'hat', 0, 1, i % 4 === 2 ? 0.6 : 0.3);
      } else if (style === 'drive') {                 // galope de corcheas, como la mano izquierda de Beethoven
        if (i % 2 === 0) add(t, 'bass', root + (i % 4 === 2 ? 12 : 0), 2, 0.9);
        if (i % 4 === 2) for (const n of tones.slice(1)) add(t, 'pad', root + 24 + n, 1, 0.35);
        if (i % 8 === 0) add(t, 'kick', 0, 1, 0.9);
        if (i % 8 === 4) add(t, 'snare', 0, 1, 0.6);
        if (i % 2 === 0) add(t, 'hat', 0, 1, i % 4 === 2 ? 0.45 : 0.25);
      } else if (style === 'march') {
        if (i % 8 === 0) { add(t, 'bass', root + 12, 2, 1); add(t, 'kick', 0, 1, 0.8); }
        else if (i % 2 === 0) { for (const n of tones) add(t, 'pad', root + 24 + n, 1, 0.4); add(t, 'hat', 0, 1, 0.3); }
        if (i % 8 === 4) add(t, 'snare', 0, 1, 0.4);
      } else {
        if (i % 4 === 0) add(t, 'bass', root + (i % 8 === 4 ? 7 : 0), 2, 1);
        if (i % 4 === 2) for (const n of tones) add(t, 'pad', root + 24 + n, 1, 0.3);
        if (full && i % 8 === 0) add(t, 'kick', 0, 1, 1);
        if (full && i % 8 === 4) add(t, 'snare', 0, 1, 0.8);
        if (full && i % 2 === 0) add(t, 'hat', 0, 1, 0.4);
      }
    }
  }

  const songs = {};
  const song = k => (songs[k] ??= compile(TRACKS[k]));

  T.music = {
    tracks: TRACKS, song, ctx: null, volume: 0.45, playing: null, pos: 0, next: 0,

    // Toca un sonido en el instante `t`. Sirve para cualquier contexto, también para generar un archivo.
    voice(ctx, out, [kind, note, len, vol], t, step) {
      const g = ctx.createGain(), dur = Math.max(0.05, len * step * 0.92);
      const env = (peak, hold) => { g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(peak, t + 0.006); g.gain.setTargetAtTime(peak * hold, t + 0.01, 0.07); g.gain.setTargetAtTime(0, t + dur, 0.025); };
      let src;
      if (kind === 'hat' || kind === 'snare') {
        src = ctx.createBufferSource();
        src.buffer = this.noise(ctx);
        const f = ctx.createBiquadFilter();
        f.type = 'highpass';
        f.frequency.value = kind === 'hat' ? 7500 : 1800;
        g.gain.setValueAtTime(vol * (kind === 'hat' ? 0.09 : 0.2), t);
        g.gain.exponentialRampToValueAtTime(0.0005, t + (kind === 'hat' ? 0.04 : 0.13));
        src.connect(f).connect(g);
        src.start(t);
        src.stop(t + 0.15);
      } else {
        src = ctx.createOscillator();
        src.frequency.value = 440 * 2 ** ((note - 69) / 12);
        if (kind === 'kick') {
          src.frequency.setValueAtTime(140, t);
          src.frequency.exponentialRampToValueAtTime(42, t + 0.11);
          g.gain.setValueAtTime(0.38 * vol, t);
          g.gain.exponentialRampToValueAtTime(0.0005, t + 0.14);
        } else {
          if (kind === 'bass' || kind === 'low') src.type = 'triangle';
          else src.setPeriodicWave(this.pulse(ctx, kind === 'lead' ? 0.25 : kind === 'second' ? 0.5 : 0.125));
          env(vol * { lead: 0.15, second: 0.1, pad: 0.08, bass: 0.27, low: 0.3 }[kind], kind === 'bass' || kind === 'low' ? 0.75 : 0.5);
        }
        src.connect(g);
        src.start(t);
        src.stop(t + dur + 0.16);
      }
      g.connect(out);
    },
    // Onda de pulso, la de las consolas de 8 bits.
    pulse(ctx, duty) {
      const c = (ctx.__waves ??= {});
      if (!c[duty]) {
        const im = new Float32Array(24), re = new Float32Array(24);
        for (let n = 1; n < 24; n++) re[n] = (2 / (n * Math.PI)) * Math.sin(n * Math.PI * duty);
        c[duty] = ctx.createPeriodicWave(re, im);
      }
      return c[duty];
    },
    noise(ctx) {
      if (!ctx.__noise) {
        ctx.__noise = ctx.createBuffer(1, ctx.sampleRate * 0.2, ctx.sampleRate);
        const d = ctx.__noise.getChannelData(0);
        for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      }
      return ctx.__noise;
    },

    // Se llama en cada fotograma: programa las notas de los próximos 200 ms.
    update(name, on, level, match, loop) {
      const { ctx } = this;
      if (!ctx || ctx.state !== 'running') return;
      // Al elegir una suena esa. En bucle, cada partida nueva sigue con la siguiente para que se oigan todas.
      const other = name !== this.name, again = match !== this.match;
      if (other || again || (!loop && this.cur !== name)) {
        this.cur = loop && !other && this.heard ? this.after(this.cur) : name;
        Object.assign(this, { name, match, pos: 0, heard: false });
        this.hush();
      }
      if (!on || !TRACKS[this.cur] || !this.volume) { this.hush(); return; }
      if (!this.playing) {
        this.playing = ctx.createGain();
        this.playing.gain.value = this.volume;
        this.playing.connect(ctx.destination);
        this.next = ctx.currentTime + 0.08;
      }
      this.playing.gain.value = this.volume;
      if (this.next < ctx.currentTime) this.next = ctx.currentTime + 0.03;       // la pestaña se quedó atrás
      while (this.next < ctx.currentTime + 0.2) {
        const { steps, speeds, length } = song(this.cur);
        const step = 15 / (TRACKS[this.cur].bpm * speeds[this.pos] * (1 + 0.012 * Math.min(level - 1, 20)));
        for (const n of steps[this.pos] ?? []) this.voice(ctx, this.playing, n, this.next, step);
        this.next += step;
        this.heard = true;
        this.pos = (this.pos + 1) % length;
        if (!this.pos && loop) { this.cur = this.after(this.cur); this.next += 0.7; }
      }
    },
    after(name) { const all = Object.keys(TRACKS); return all[(all.indexOf(name) + 1) % all.length]; },
    // Calla enseguida, pero recuerda por dónde iba.
    hush() {
      const g = this.playing;
      if (!g) return;
      this.playing = null;
      g.gain.setTargetAtTime(0, this.ctx.currentTime, 0.03);
      setTimeout(() => g.disconnect(), 250);
    },
  };
})();
