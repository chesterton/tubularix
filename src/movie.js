/* Repeticiones. Una partida cabe en muy poco: la configuración con su semilla y las órdenes de cada jugador.
   Para verla se vuelve a jugar entera. Lo que llega de fuera se revisa valor a valor antes de usarlo. */
(() => {
  const T = Tubularix;
  const NAME = 'TUBULARIX1', OPS = Object.keys(T.ORDERS);
  const MAX_TICKS = 3600 * 1000 / T.TICK, MAX_ORDERS = 150000, WHO = ['human', 'normal', 'fast', 'remote'];
  const int = (v, a, b) => Number.isInteger(v) && v >= a && v <= b;

  const toText = bytes => { let s = ''; for (let i = 0; i < bytes.length; i += 8192) s += String.fromCharCode(...bytes.slice(i, i + 8192)); return btoa(s).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, ''); };
  const fromText = text => Uint8Array.from(atob(text.replaceAll('-', '+').replaceAll('_', '/')), c => c.charCodeAt(0));

  /* Órdenes: pasos desde la anterior (7 bits por byte), orden y jugador, y el valor si lo lleva. */
  function encode(log) {
    const out = [];
    let last = 0;
    for (const [t, p, op, arg] of log) {
      let d = t - last;
      last = t;
      while (d > 127) { out.push((d & 127) | 128); d >>>= 7; }
      out.push(d, OPS.indexOf(op) | (p << 4));
      const [lo, hi] = T.ORDERS[op];
      if (hi > lo) out.push(arg - lo);
    }
    return out;
  }
  function decode(bytes, players) {
    const log = [];
    for (let i = 0, t = 0; i < bytes.length;) {
      let d = 0, shift = 0, b;
      do { b = bytes[i++]; d += (b & 127) * 2 ** shift; shift += 7; } while (b & 128 && shift < 28);
      const code = bytes[i++], op = OPS[code & 15], p = code >> 4;
      t += d;
      if (!op || p >= players || !(t <= MAX_TICKS) || log.length >= MAX_ORDERS) return null;
      const [lo, hi] = T.ORDERS[op], arg = hi > lo ? lo + bytes[i++] : 0;
      if (!int(arg, lo, hi)) return null;
      log.push([t, p, op, arg]);
    }
    return log;
  }

  const sum = match => ({ ticks: match.s.tick, scores: match.boards.map(b => b.s.score), lines: match.boards.map(b => b.s.lines), level: Math.max(...match.boards.map(b => b.s.level)) });

  // Texto de una partida acabada. null si es demasiado larga para guardarla.
  function pack(match, log, { me = 0, at = Date.now() } = {}) {
    if (match.s.tick > MAX_TICKS || log.length > MAX_ORDERS) return null;
    const head = { cfg: T.safeConfig(match.cfg), who: match.who, me, at, epi: !!match.epilogue, winner: match.s.result?.winner ?? null, ...sum(match) };
    return `${NAME}.${toText(new TextEncoder().encode(JSON.stringify(head)))}.${toText(encode(log))}`;
  }
  // Solo la ficha, para la lista.
  function info(text) {
    try {
      const [name, head] = text.replace(/\s+/g, '').split('.');
      if (name !== NAME) return null;
      const h = JSON.parse(new TextDecoder().decode(fromText(head))), cfg = T.safeConfig(h.cfg), nums = (a, n) => Array.isArray(a) && a.length === n && a.every(v => int(v, 0, 1e12));
      if (!cfg) return null;
      const boards = T.boardsOf(cfg);
      if (!nums(h.scores, boards) || !nums(h.lines, boards) || !int(h.level, 1, 1e6) || !int(h.ticks, 0, MAX_TICKS) || !int(h.at, 0, 8e15) || !int(h.me, 0, 1)) return null;
      if (!Array.isArray(h.who) || h.who.length < cfg.players || !h.who.every(w => WHO.includes(w))) return null;
      return { cfg, who: h.who.slice(0, 2), me: h.me, at: h.at, epi: !!h.epi, winner: h.winner === 0 || h.winner === 1 ? h.winner : null, scores: h.scores, lines: h.lines, level: h.level, ticks: h.ticks };
    } catch { return null; }
  }

  // Vuelve a jugar la partida entera y deja la cinta lista para verla. Devuelve null si los datos no valen
  // y { old: true } si el resultado no sale igual, que es lo que pasa si las reglas han cambiado.
  function load(text) {
    const head = info(text);
    let log = null;
    try { log = head && decode(fromText(text.replace(/\s+/g, '').split('.')[2] ?? ''), head.cfg.players); } catch { /* texto cortado o cambiado */ }
    if (!log) return null;
    const match = new T.Match(head.cfg), tape = new T.Tape(Infinity), watch = [...Array(match.players).keys()];
    const mine = watch.filter(i => head.who[i] === 'human');
    match.who = head.who;
    match.log = [];
    match.onOrder = (...o) => match.log.push(o);
    tape.record(match, mine.length ? mine : watch);
    let next = 0;
    while (!match.s.over && match.s.tick <= head.ticks) {
      while (log[next]?.[0] === match.s.tick) { const [, p, op, a] = log[next++]; match.order(p, op, a); }
      match.step();
      match.boards.forEach(b => { b.events = []; });
      tape.record(match, mine.length ? mine : watch);
    }
    const s = sum(match), good = match.s.over && s.ticks === head.ticks && s.scores.join() === head.scores.join();
    return good ? { head, match, tape, log: match.log } : { old: true };
  }

  T.Movie = { pack, info, load, encode, decode };
})();
