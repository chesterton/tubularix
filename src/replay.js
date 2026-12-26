/* La cinta de una partida: lo que hace falta para rebobinarla y seguir desde cualquier punto.
   Guarda copias del estado de los tableros, no órdenes, así que ir a un momento es inmediato.
   Las piezas que quedan por salir dependen de la semilla, que va en el estado: son siempre las mismas. */
(() => {
  const T = Tubularix;
  const LIMIT = 30000, CUT = 5000;            // unos 50 minutos de partida; si se pasa, ya no se puede rebobinar hasta el principio

  // Lo que cambia a la vista; los relojes no cuentan.
  const piece = s => [s.serial, s.cur.x, s.cur.y, s.cur.rot].join();
  const look = s => [s.mate && piece(s.mate), s.serial, s.cur.x, s.cur.y, s.cur.rot, s.score, s.lines, s.pending, s.clearStep, s.anim.on, s.state === 'stopped'].join();
  const copy = (s, old) => ({ ...T.copyState(s, old), state: s.state === 'stopped' ? 'stopped' : 'started' });

  class Tape {
    constructor(limit = LIMIT) { this.frames = []; this.limit = limit; }

    // `watch`: los jugadores cuyas piezas sirven de marca para saltar de una a otra.
    record(match, watch) {
      const last = this.frames.at(-1), looks = match.boards.map(b => look(b.s)).join(';'), { over } = match.s;
      if (last && last.looks === looks && last.over === over) return;
      const s = match.boards.map((b, i) => copy(b.s, last?.s[i]));
      const mark = !over && watch.some(i => { const k = match.cfg.coop ? 0 : i, own = b => (match.cfg.coop && i ? b.mate : b).serial; return s[k].state !== 'stopped' && own(s[k]) !== (last && own(last.s[k])); });
      this.frames.push({ tick: match.s.tick, orders: match.log?.length ?? 0, looks, over, mark, s });
      if (this.frames.length > this.limit) this.frames.splice(0, CUT);
    }

    get start() { return this.frames[0].tick; }
    get end() { return this.frames.at(-1).tick; }
    get marks() { return this.frames.filter(f => f.mark).map(f => f.tick); }

    // Último fotograma guardado hasta ese momento.
    index(tick) {
      let a = 0, b = this.frames.length - 1;
      while (a < b) { const m = (a + b + 1) >> 1; if (this.frames[m].tick <= tick) a = m; else b = m - 1; }
      return a;
    }
    // Comienzo de la pieza anterior (dir = -1) o de la siguiente.
    jump(tick, dir) {
      const { marks } = this;
      return dir < 0 ? marks.findLast(m => m < tick) ?? this.start : marks.find(m => m > tick) ?? this.end;
    }

    show(match, tick) { const f = this.frames[this.index(tick)]; match.boards.forEach((b, i) => { b.s = f.s[i]; }); return f; }

    // Pone la partida en ese punto, con copias que ya se pueden modificar. Devuelve cuántas órdenes iban dadas.
    load(match, i) {
      const f = this.frames[i];
      match.boards.forEach((b, k) => { b.s = structuredClone(f.s[k]); b.events = []; });
      match.s = { tick: f.tick, over: f.over, result: null };
      match.debt = 0;
      return f.orders;
    }

    // Deja la partida lista para seguir desde ahí y borra de la cinta lo que venía después.
    resume(match, tick) {
      let i = this.index(tick);
      if (this.frames[i].over) i = Math.max(0, this.frames.findLastIndex(f => f.mark));
      this.frames.length = i + 1;
      const orders = this.load(match, i);
      if (match.log) match.log.length = orders;
      for (let k = 0; k < match.players; k++) match.order(k, 'restoreSpeed');      // nadie tiene pulsada la tecla de bajar
    }
  }

  T.Tape = Tape;
})();
