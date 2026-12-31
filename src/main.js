/* Une todo: ajustes, partidas, menús y bucle de dibujo. */
(() => {
  const T = Tubularix, { t } = T, $ = (q, el = document) => el.querySelector(q), $$ = (q, el = document) => [...el.querySelectorAll(q)];
  const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt()};`);

  /* ---------- Ajustes guardados ---------- */
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const defaults = () => ({
    v: 5,
    lang: Object.keys(T.LANGS).find(l => navigator.language?.startsWith(l)) ?? 'en',
    game: { players: 1, rules: 'tetris', mode: 0, custom: false, rows: 18, cols: 12, startLevel: 1, gemColors: 6, team: 'versus', samePieces: true, sendLines: true, who: ['human', 'human'] },
    play: { map: true, ghost: true, gradual: true, style: 0, view: 'piece' },
    input: { keys: structuredClone(T.DEFAULT_KEYS), repeatMove: true, repeatRotate: false, repeatDelay: 205, repeatRate: 25, mouse: 0 },
    pad: { map: structuredClone(T.DEFAULT_PAD), devices: ['auto', 'auto'], rumble: 100 },
    colors: { preset: 'tunnel', custom: T.PRESETS.tunnel.slice(), deg: { empty: [100, 0], grid: [100, 0], piece: [100, 0] } },
    video: { look: 'modern', shake: !calm, effects: !calm, tilt: !calm, smooth: true, round: true, shape: 'round', fps: 0, volume: 60 },
    stereo: { format: 'sbs', depth: 40, swap: false, volume: true, ghost: 'off', inpage: true },
    vr: { distance: 110, depth: 100, animate: false, sharp: 'auto' },
    sound: { on: true, music: 'tunnel', loop: true, volume: 40 },
    name: '',
  });
  const merge = (base, saved) => {
    if (saved === undefined || saved === null || typeof saved !== typeof base || Array.isArray(base) !== Array.isArray(saved)) return base;
    if (Array.isArray(base) || typeof base !== 'object') return saved;
    return Object.fromEntries(Object.keys(base).map(k => [k, merge(base[k], saved[k])]));
  };
  const store = {
    get(k) { try { return JSON.parse(localStorage.getItem(`tubularix.${k}`)); } catch { return null; } },
    set(k, v) { try { localStorage.setItem(`tubularix.${k}`, JSON.stringify(v)); } catch { /* sin almacenamiento: se juega igual */ } },
  };
  // Ajustes guardados por versiones anteriores: lo que seguía en su valor de fábrica pasa al nuevo; lo cambiado a mano se respeta.
  const upgrade = old => {
    if (!old || old.v >= 4) return old;
    // Una tecla nueva, en una que esté libre.
    const used = JSON.stringify(old.input?.keys ?? {}), free = list => list.find(k => !used.includes(`"${k}"`)) ?? 'F9';
    if (old.input?.keys) old.input.keys.epilogue = free(['KeyE', 'KeyT', 'KeyY', 'KeyZ', 'KeyI', 'F8']);
    if (old.pad?.map) old.pad.map.epilogue = [[6, 7, 10, 11].find(b => !Object.values(old.pad.map).flat().includes(b)) ?? 17];
    if (old.v === 3) { old.v = 4; return old; }
    if (!old.v) {
      if (old.video?.volume === 40) delete old.video.volume;
      if (old.sound?.volume === 45) delete old.sound.volume;
      if (old.video?.effects === false) old.video.tilt = false;        // antes iban en la misma casilla
    }
    if (old.game?.who) old.game.who = old.game.who.map(w => (w === 'human' ? w : 'normal'));
    if (old.sound?.music === 'none') Object.assign(old.sound, { music: 'tunnel', on: false });
    if (old.input?.keys) old.input.keys.music = free(['KeyM', 'KeyN', 'KeyU', 'KeyO', 'KeyK', 'F9']);
    old.v = 4;
    return old;
  };
  // La nitidez de fábrica en realidad virtual pasó de alta a automática.
  const sharpen = old => { if (old && !(old.v >= 5)) { if (old.vr?.sharp === 'high') delete old.vr.sharp; old.v = 5; } return old; };
  let cfg = merge(defaults(), sharpen(upgrade(store.get('settings'))));
  let scores = store.get('scores') ?? {};
  const save = () => store.set('settings', cfg);

  /* ---------- Estado de la partida ---------- */
  // En pantallas táctiles hay botones en pantalla y los avisos no hablan de teclas.
  const touch = matchMedia('(pointer: coarse)').matches, tap = (text, key) => (padIn ? t(text, padName({ resume: 0, restart: 0, onAgain: 0, onWants: 0 }[text] ?? cfg.pad.map.epilogue[0])) : touch ? t(`${text}T`) : t(text, T.keyName(key)));
  // Lo último que se ha usado es el mando: los avisos hablan de sus botones.
  let padIn = false;
  const padName = b => T.PAD_NAMES[b] ?? '?';
  const usePad = on => { if (padIn !== on) { padIn = on; document.body.classList.toggle('padded', on); } };
  document.body.classList.toggle('touch', touch);
  const stage = $('#stage'), pads = new T.Pads(), back = $('#back');
  let match, seats = [], demo = true, shake = 0, demoTimer, padList = [];
  const stereo = new T.Stereo();
  stereo.changed = () => { backKey = ''; if ($('#options').open && tab === '3d') openOptions(); };
  const vr = new T.VR({
    get seats() { return seats; }, get match() { return match; }, get cfg() { return cfg; }, get me() { return mine(); }, get over() { return !demo && match.s.over; }, get demo() { return demo; }, get ink() { return getInk(); }, menu: () => vrMenu(),
    step, messages,
    // `other`: el mando izquierdo, cuando los dos jugadores son personas en este equipo.
    press: (a, other) => press(other ? 1 : mine(), a), release: (a, other) => release(other ? 1 : mine(), a),
    get pair() { return !live() && match.players === 2 && humans().length === 2; },
    get ended() { return live() && !!net.why; }, get asked() { return live() ? (net.again[net.me] ? t('onAsked') : t(net.again[1 - net.me] ? 'vrAccept' : 'vrRematch')) : t('vrAgain'); },
    pause: on => pause(on),
    // Epílogo.
    get rewinding() { return !!rewind && !rewind.movie; }, canRewind: () => canRewind(), openRewind: () => openRewind(), scrub: d => scrub(d), unscrub: d => unscrub(d), playOn: () => playOn(), leaveRewind: () => leaveRewind(),
    tape: () => ({ where: whereIs(), at: tape.end > tape.start ? (rewind.at - tape.start) / (tape.end - tape.start) : 1 }),
    // Al cerrar el menú se vuelve a la primera página y, si nadie ha llegado, se cancela la partida online.
    shut() { vrPage = 'main'; if (net && !net.session) dropNet(); },
    // Al entrar se cierran los menús y se juega; con cuenta atrás, para ponerse cómodo.
    entered() {
      fromHome = false;
      vrPage = net && !net.session ? 'online' : 'main';
      if (demo) { demo = false; opened()?.close(); start(); } else opened()?.close();
      if (rewind && !rewind.movie) leaveRewind();
      if (vrPage === 'online') pause(true);
      else if (!match.s.over) { pause(false); if (!live()) count = 1500; }
      T.sound.unlock();
      last = performance.now();
    },
    get placed() { return match.placed ? t('vrRecord', match.placed, scores.last.name) : ''; },
    again() { start(); if (!live()) count = 1500; },
    left() { last = performance.now(); pause(true); hands.forEach(h => h.clear()); if (net && !net.session) openOnline(); else if (vr.failed) { tab = '3d'; openOptions(); } },
  });
  let vrPage = 'main', typed = '';             // página del menú de las gafas y código que se está escribiendo
  const hands = [new T.Hands(cfg.input), new T.Hands(cfg.input)];
  const bots = [null, null];
  const opened = () => $$('dialog[open]').pop();
  let net = null, pilots = [];                 // partida online; tableros tal como los maneja cada jugador
  const live = () => !!net?.session;
  const mine = () => (live() ? net.me : 0);    // de quién son los botones táctiles
  let tape, rewind = null, count = 0;         // la cinta de la partida, el rebobinado en marcha y la cuenta atrás para seguir

  const isCoop = g => +g.players === 2 && g.team === 'coop';
  const size = g => (g.custom ? { rows: g.rows, cols: g.cols } : T.defaultSize(g.mode, g.rules, isCoop(g)));
  const everyone = () => [...Array(match.players).keys()];         // jugadores; en cooperativo comparten tablero
  const within = (i, fn) => match.board(i).as(i, fn);
  const modeName = (g, m = g.mode) => t(`m${m}`, t(g.rules === 'columns' ? 'rulesColumns' : 'rulesTetris'));
  const who = i => (demo ? 'normal' : match.who[i] ?? 'human');
  const bot = i => {
    const w = who(i);
    if (w === 'human' || w === 'remote') return (bots[i] = null);
    if (bots[i]?.level !== w) bots[i] = new T.AI(w);
    return bots[i];
  };

  function start(asDemo = false) {
    if (live() && !asDemo) return askAgain();
    clearTimeout(demoTimer);
    const again = match && !demo && !asDemo && match.keep;
    const g = asDemo ? { ...cfg.game, players: 1 } : cfg.game;
    demo = asDemo;
    match = new T.Match(newConfig(g));
    match.who = cfg.game.who.slice();
    prepare(again);
  }
  const newConfig = g => ({ ...g, ...size(g), coop: isCoop(g), gradual: cfg.play.gradual, style: cfg.play.style, seed: (Math.random() * 2 ** 32) | 0 });
  function prepare(again) {
    tape = new T.Tape();
    rewind = null;
    count = 0;
    match.keep = again || { won: [0, 0], total: [0, 0] };
    if (!live()) { match.log = []; match.onOrder = (...o) => match.log.push(o); }
    pilots = everyone().map(i => match.pilot(i));
    hands.forEach(h => h.clear());
    bots.fill(null);
    build();
  }

  // Un hueco por jugador. El jugador 1 va a la derecha, como en el original.
  function build() {
    const n = match.boards.length, order = n === 1 ? [0] : (rewind?.movie ? rewind.movie.head.me : live() && net.me) ? [0, 1] : [1, 0], plan = `${order}${live()}${!!match.cfg.coop}${mine()}`;
    if (stage.dataset.plan !== plan) {
      stage.dataset.plan = plan;
      stage.className = n === 2 ? 'two' : '';
      stage.innerHTML = order.map(i => `<section class="seat${n === 1 ? ' big' : ''}${n === 1 || i === mine() ? ' own' : ''}" data-p="${i}">
        <div class="hole"><canvas class="well"></canvas><div class="msg" role="status"></div></div>
        <div class="hud tl">${live() && n === 2 ? `<strong class="tag" data-t="${i === net.me ? 'onYou' : 'onRival'}"></strong>` : ''}<div><b data-v="score"></b><small data-l="score"></small></div><div><b data-v="level"></b><small data-l="level"></small></div><div><b data-v="lines"></b><small data-l="lines"></small></div></div>
        <div class="hud tr"><small data-l="next"></small>${match.cfg.coop ? '<div class="pair"><i>1</i><canvas class="next" width="176" height="176"></canvas><i>2</i><canvas class="next" width="176" height="176"></canvas></div>' : '<canvas class="next" width="176" height="176"></canvas>'}</div>
        <div class="hud br"><canvas class="map"></canvas></div>
        ${n === 2 ? '<div class="hud bl"><div><b data-v="won"></b><small data-l="won"></small></div><div><b data-v="total"></b><small data-l="total"></small></div></div>' : ''}</section>`).join('');
      seats = match.boards.map((_, i) => {
        const el = $(`.seat[data-p="${i}"]`, stage), canvas = $('.well', el);
        const seat = { el, canvas, view: new T.View(canvas), next: $$('.next', el), map: $('.map', el), msg: $('.msg', el), hole: $('.hole', el) };
        mouse(seat, i);
        return seat;
      });
    }
    seats.forEach((s, i) => { s.view.reset(match.boards[i]); s.view.hand = match.cfg.coop ? (rewind?.movie ? rewind.movie.head.me : mine()) : 0; s.said = null; say(s, ''); });
    applyLook();
    labels();
  }

  function labels() {
    document.documentElement.lang = cfg.lang;
    $$('[data-t]').forEach(el => { el.textContent = t(el.dataset.t); });
    $$('[data-name]').forEach(el => { el.setAttribute('aria-label', t(el.dataset.name)); el.title = t(el.dataset.name); });
    $$('[data-l]', stage).forEach(el => { el.textContent = t(el.dataset.l === 'lines' && match.cfg.rules === 'columns' ? 'jewels' : el.dataset.l); });
  }

  function applyLook() {
    const c = cfg.colors, pal = c.preset === 'custom' ? c.custom : T.PRESETS[c.preset] ?? T.PRESETS.tunnel, root = document.documentElement;
    const lum = parseInt(pal[8].slice(1, 3), 16) * 0.3 + parseInt(pal[8].slice(3, 5), 16) * 0.59 + parseInt(pal[8].slice(5, 7), 16) * 0.11, light = lum > 140;
    root.classList.toggle('light', light);
    for (const [k, v] of Object.entries({ bg: pal[8], text: pal[10], card: light ? '#ffffff' : pal[11], ink: light ? '#16282b' : '#f2faf7', hot: c.preset === 'tunnel' ? '#ffb27a' : light ? '#d9740c' : pal[6] }))
      root.style.setProperty(`--${k}`, v);
    root.style.setProperty('--glow', c.preset === 'tunnel' ? '9%' : '0%');
    oldColors();
    for (const s of seats) {
      s.view.setColors(pal, c.deg);
      s.view.opts = { ghost: cfg.play.ghost, modern: cfg.video.look !== 'classic', gradient: cfg.video.look === 'gradient', effects: cfg.video.effects, tilt: cfg.video.tilt, smooth: cfg.video.smooth, round: cfg.video.round, turn: cfg.play.view === 'stage' && !(match.cfg.coop && !demo && !live() && everyone().every(i => who(i) === 'human')), shape: cfg.video.shape, small: seats.length > 1 };
      s.map.parentElement.hidden = !cfg.play.map;
    }
    stereo.set(stereo.on, cfg.stereo);
    root.style.setProperty('--far', `${cfg.stereo.depth * (cfg.stereo.swap ? -1 : 1)}px`);
    T.sound.volume = cfg.video.volume / 100;
    T.music.volume = cfg.sound.volume / 100;
    hands.forEach(h => { h.cfg = cfg.input; });
  }
  /* Navegadores sin color-mix() (Chrome anterior a 111, como el de las gafas PICO): sin esto los menús quedan transparentes
     y los textos se mezclan. Se añade una copia del estilo con esas mezclas ya calculadas. */
  let plain = null, plainKey = '';
  const css = CSS.supports('color', 'color-mix(in srgb, red, blue)') ? '' : $('style').textContent.replace(/@font-face\s*{[^}]*}/g, '');
  function oldColors() {
    if (!css) return;
    const root = document.documentElement, key = `${root.style.cssText}${root.classList.contains('light')}`;
    if (key === plainKey) return;
    plainKey = key;
    const all = getComputedStyle(root), color = name => { const v = all.getPropertyValue(name).trim(); return [1, 3, 5].map(i => parseInt(v.slice(i, i + 2), 16)); };
    // color-mix(in srgb, var(--a) 30%, transparent | var(--b)) y color-mix(in srgb, var(--a), var(--b) var(--n, 9%))
    const text = css.replace(/color-mix\(in srgb, var\((--\w+)\)(?: ([\d.]+)%)?, (?:transparent|var\((--\w+)\)(?: var\((--\w+), [\d.]+%\))?)\)/g, (_, a, part, b, other) => {
      const k = other ? 1 - parseFloat(all.getPropertyValue(other)) / 100 : part / 100, x = color(a), y = b && color(b);
      return y ? `rgb(${x.map((v, i) => Math.round(v * k + y[i] * (1 - k))).join()})` : `rgba(${x.join()},${k})`;
    });
    plain ??= document.head.appendChild(document.createElement('style'));
    plain.textContent = text;
  }

  function applyPlay() {
    if (demo || live() || rewind?.movie) return;                 // online valen los ajustes de quien crea la partida
    for (const k of ['style', 'gradual']) if (match.boards[0].s[k] !== cfg.play[k]) match.order(0, k, +cfg.play[k]);
  }

  // En pausa no se ve nada de la partida. Solo se destapa al cambiar colores o imagen, para ver cómo quedan.
  const covered = () => match.paused && !(opened()?.id === 'options' && ['colors', 'video', '3d'].includes(tab));

  const say = (seat, html) => { if (seat.said !== html) { seat.said = html; seat.msg.innerHTML = html; } };
  const SHARP = { auto: 'vrAuto', max: 'vrMax', high: 'vrHigh', normal: 'vrNormal' };
  // Con qué nitidez se ha visto en las gafas y a cuántas imágenes por segundo.
  const seen = r => [t('vrSeen', t(SHARP[r.chosen]), t(r.way), ...r.size, r.fps), r.good === null ? '' : t('vrPace', r.good), ...r.drops.map(([s, fps]) => t('vrDropped', t(SHARP[s]), fps)), r.note ? t(r.note) : ''].filter(Boolean).join(' ');
  const card = (title, sub, action) => `<strong>${title}</strong>${action ? `<button data-do="${action}">${sub}</button>` : `<span>${sub}</span>`}`;

  function messages() {
    const k = cfg.input.keys, [a, b] = match.boards, again = card(t(match.epilogue ? 'epiOver' : 'over'), tap('restart', k.restart), 'restart');
    seats.forEach((seat, i) => {
      const s = match.boards[i].s;
      let m = '';
      if (demo || rewind) m = '';
      else if (live() && netMessage(i) !== null) m = netMessage(i);
      else if (s.state === 'paused') m = opened() ? (covered() ? `<strong>${t('paused')}</strong>` : '') : card(t('paused'), tap('resume', k.pause), 'resume');
      else if (match.s.over) {
        const { winner } = match.s.result, re = tap('restart', k.restart);
        if (!b) m = again;
        else if (winner === null) m = card(t('draw'), re, 'restart');
        else m = card(t(winner === i ? 'win' : 'lose'), match.cfg.sendLines ? re : `${t('by', Math.abs(a.s.score - b.s.score))}<br>${re}`, 'restart');
        if (canRewind()) m += `<button data-do="epilogue">${tap(match.epilogue ? 'epiAgain' : 'epiOffer', k.epilogue)}</button>`;
        if (!b || i === mine()) m += filmed() ? `<button data-do="watchThis">${padIn ? t('reWatchPad', padName(3)) : t('reWatchThis')}</button>` : '';
      } else if (s.state === 'stopped') m = card(t('over'), t('waitOther'));
      if (padIn && !demo && !rewind && !opened() && (match.paused || match.s.over) && (seats.length < 2 || i === mine())) m += `<button data-do="home">${t('menuPad', padName(1))}</button>`;
      say(seat, m);
    });
  }

  function finished() {
    if (demo) { demoTimer = setTimeout(() => demo && start(true), 2500); return; }
    hands.forEach(h => h.clear());
    keepMovie();
    if (match.epilogue) return;               // ni récords ni marcador
    const { keep, boards, s } = match;
    boards.forEach((b, i) => { keep.total[i] += b.s.score; });
    if (s.result.winner !== null) keep.won[s.result.winner]++;
    const bots = everyone().every(i => who(i) !== 'human');
    if (bots) demoTimer = setTimeout(() => { if (!opened()) start(); }, 4000);
    else if (boards.length === 1) {
      const pos = rank(boards[0].s.score);
      const mine = match;
      // Con las gafas se apunta en el momento, con el último nombre usado; se puede cambiar desde el menú.
      if (pos && vr.on) { record(pos, cfg.name || 'VR'); match.placed = pos; }
      else if (pos) { match.pos = pos; setTimeout(() => match === mine && match.pos && !opened() && !vr.on && askName(), 700); }
    }
  }

  // El récord se apunta antes de pasar al epílogo.
  const askName = () => { const { pos } = match; match.pos = 0; showScores(pos); };

  /* ---------- Epílogo: rebobinar la partida perdida y seguir desde donde se quiera ---------- */
  const GLIDE = 70, HOLD = 230, TAPE = 1000 / T.TICK;
  const humans = () => everyone().filter(i => who(i) === 'human');
  const canRewind = () => !demo && !live() && !rewind && (match.s.over || match.epilogue) && !match.paused && humans().length > 0;

  function openRewind() {
    if (!canRewind()) return;
    if (match.pos) { askName(); match.then = true; return; }
    const at = tape.end, { marks } = tape;
    hands.forEach(h => h.clear());
    count = 0;
    // Empieza volviendo solo unas piezas atrás, que suele ser donde está el error.
    rewind = { at, goal: marks.at(match.epilogue ? -2 : -4) ?? tape.start, glide: 420, dir: 0, held: 0, index: -1 };
  }
  // Tocar salta una pieza; mantener rebobina cada vez más deprisa.
  const scrub = dir => { Object.assign(rewind, { dir, held: 0 }); };
  function unscrub(dir) {
    if (!rewind || !dir || rewind.dir !== dir) return;
    if (rewind.held < HOLD) skip(dir);
    rewind.dir = 0;
  }
  const skip = dir => { Object.assign(rewind, { goal: tape.jump(rewind.goal ?? rewind.at, dir), glide: GLIDE }); };

  // Ver una repetición: la partida se juega otra vez, con sus órdenes; si se mueve la barra, manda la cinta.
  function playMovie(ms) {
    const r = rewind, { log } = r.movie;
    if (r.dir || r.goal !== null || !r.playing) { r.next = -1; playTape(ms); return; }
    if (r.next < 0) {
      r.next = tape.load(match, tape.index(r.at));
      seats.forEach(({ view }) => view.settle());
      if (match.s.over) { r.playing = false; r.next = -1; return; }
    }
    match.advance(ms * r.speed, tick => { while (log[r.next]?.[0] === tick) { const [, p, op, a] = log[r.next++]; match.apply(p, op, a); } });
    r.at = match.s.tick;
    r.index = -1;
    if (match.s.over) { r.playing = false; r.next = -1; }
  }
  const togglePlay = () => { const r = rewind; r.playing = !r.playing; r.goal = null; if (r.playing && r.at >= tape.end) r.at = tape.start; };

  function playTape(ms) {
    const r = rewind, before = r.at;
    if (r.dir && (r.held += ms) >= HOLD) {
      r.goal = null;
      r.at += r.dir * (ms / 1000) * TAPE * Math.min(14, 2 + (r.held - HOLD) / 260);
    } else if (r.goal !== null) {
      r.at += (r.goal - r.at) * (cfg.video.smooth ? 1 - Math.exp(-ms / r.glide) : 1);
      if (Math.abs(r.goal - r.at) < 6) { r.at = r.goal; r.goal = null; }
    }
    r.at = Math.min(tape.end, Math.max(tape.start, r.at));
    const index = tape.index(r.at);
    if (index === r.index) return;
    const was = match.boards.map(b => b.s.serial);
    r.index = index;
    tape.show(match, r.at);
    seats.forEach(({ view }, i) => { const { x, y } = view; view.settle(); if (was[i] === match.boards[i].s.serial) Object.assign(view, { x, y }); });
    if (tape.marks.some(m => m > Math.min(before, r.at) && m <= Math.max(before, r.at))) T.sound.play('tape');
  }

  function playOn() {
    if (rewind.movie) {                        // seguir una repetición: el rival a distancia pasa a llevarlo la IA
      match.who = match.who.map(w => (w === 'remote' ? 'normal' : w));
      if (!match.who.includes('human')) match.who[0] = 'human';
      match.log = rewind.movie.log.slice();
    }
    tape.resume(match, rewind.goal ?? rewind.at);
    rewind = null;
    match.epilogue = true;
    bots.fill(null);
    applyPlay();
    seats.forEach(({ view }) => view.settle());
    count = 1500;
  }
  function leaveRewind() {
    if (rewind.movie) { start(true); openReplays(); return; }
    if (!tape.frames.at(-1).over) { rewind.at = tape.end; rewind.goal = null; playOn(); return; }
    tape.show(match, tape.end);
    rewind = null;
    seats.forEach(({ view }) => { view.settle(); view.overAt = view.time; });
  }
  function countdown(ms) {
    if (match.paused) return;
    const n = Math.ceil(count / 500);
    if (count === 1500 || Math.ceil((count - ms) / 500) < n) {
      const left = count === 1500 ? 3 : n - 1;
      if (left) seats.forEach(({ view }) => { view.popups = [{ note: String(left), at: view.time, size: 80 }]; });
      if (left) T.sound.play('tape');
    }
    count = Math.max(0, count - ms);
  }

  const arrow = d => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d < 0 ? 'M12 5v14L2 12zM22 5v14l-10-7z' : 'M12 5v14l10-7zM2 5v14l10-7z'}" fill="currentColor"/></svg>`;
  function epilogueBar() {
    const el = $('#epi'), k = cfg.input.keys, state = rewind?.movie ? 'movie' : rewind ? 'tape' : match.epilogue && !demo ? 'play' : '', key = `${state}${cfg.lang}${k.epilogue}${padIn}${T.PAD_NAMES[0]}`;
    if (el.dataset.key !== key) {
      el.dataset.key = key;
      el.hidden = !state;
      document.body.classList.toggle('rewinding', !!rewind);
      document.body.classList.toggle('faded', state === 'tape');
      const movie = state === 'movie';
      el.innerHTML = rewind ? `<div class="line"><b>${t(movie ? 'rePlaying' : 'epilogue')}</b><span id="epi-where" ${movie ? '' : 'role="status"'}></span><small>${padIn ? t(movie ? 'padMovie' : 'padEpi', padName(0), padName(1), padName(cfg.pad.map.pause[0])) : t(movie ? 'reHint' : 'epiHint')}</small></div>
        <div class="line"><button data-scrub="-1" aria-label="${t('epiPrev')}" title="${t('epiPrev')}">${arrow(-1)}</button><input type="range" id="epi-time" min="0" max="1000" aria-label="${t('epiTime')}"><button data-scrub="1" aria-label="${t('epiNext')}" title="${t('epiNext')}">${arrow(1)}</button>
        ${movie ? `<button class="second" id="movie-play" data-do="togglePlay" aria-label="${t('rePlay')}" title="${t('rePlay')}"></button><button class="second" id="movie-speed" data-do="speed" aria-label="${t('reSpeed')}" title="${t('reSpeed')}"></button>` : ''}
        <button class="main" data-do="playOn">${t('epiPlay')}</button><button class="second" data-do="leaveRewind">${t('epiExit')}</button></div>`
        : state ? `<div class="line"><span><b>${t('epilogue')}</b> · ${t('epiNote')}</span><button class="second" data-do="epilogue">${esc(tap('epiBack', k.epilogue))}</button></div>` : '';
    }
    if (!rewind) return;
    const { start, end } = tape, slider = $('#epi-time');
    slider.value = end > start ? ((rewind.at - start) / (end - start)) * 1000 : 1000;
    if (rewind.movie) {
      const clock = v => { const s = Math.floor((v * T.TICK) / 1000); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; }, play = $('#movie-play'), on = String(rewind.playing);
      if (play.dataset.on !== on) { play.dataset.on = on; play.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${rewind.playing ? 'M6 5h4v14H6zM14 5h4v14h-4z' : 'M7 4v16l13-8z'}" fill="currentColor"/></svg>`; }
      const text = `${clock(rewind.at)} / ${clock(end)}`, speed = `×${rewind.speed}`;
      if ($('#epi-where').textContent !== text) $('#epi-where').textContent = text;
      if ($('#movie-speed').textContent !== speed) $('#movie-speed').textContent = speed;
      return;
    }
    const where = whereIs();
    if ($('#epi-where').textContent !== where) $('#epi-where').textContent = where;
  }
  function whereIs() {
    const back = tape.marks.filter(m => m > rewind.at).length;
    return rewind.at >= tape.end ? t('epiEnd') : back === 0 ? t('epiLast') : back === 1 ? t('epiOne') : t('epiMany', back);
  }
  $('#epi').addEventListener('input', e => {
    if (!rewind) return;
    e.stopPropagation();
    Object.assign(rewind, { next: -1, index: -1, at: tape.start + (e.target.value / 1000) * (tape.end - tape.start), goal: null, dir: 0 });
  });
  $('#epi').addEventListener('pointerdown', e => {
    const b = e.target.closest('[data-scrub]');
    if (!b || !rewind || e.button) return;
    const dir = +b.dataset.scrub, done = () => { unscrub(dir); for (const n of ['pointerup', 'pointercancel']) removeEventListener(n, done); };
    scrub(dir);
    for (const n of ['pointerup', 'pointercancel']) addEventListener(n, done);
  });
  $('#epi').addEventListener('contextmenu', e => rewind && e.preventDefault());
  stage.addEventListener('wheel', e => { if (rewind && e.deltaY) { e.preventDefault(); skip(e.deltaY < 0 ? -1 : 1); } }, { passive: false });
  const scrubKey = code => (code === 'ArrowLeft' ? -1 : code === 'ArrowRight' ? 1 : { left: -1, right: 1 }[keyOwner(code)?.[1]] ?? 0);
  function rewindKey(e) {
    const dir = scrubKey(e.code), { epilogue, restart, music } = cfg.input.keys;
    if (/^F\d/.test(e.code) && ![epilogue, restart, music].includes(e.code) || e.code === 'Tab') return;
    if (e.code === 'Enter' || e.code === 'Space') { if (e.target.closest('#epi button, #bar button')) return; e.preventDefault(); if (!e.repeat) { if (rewind.movie && e.code === 'Space') togglePlay(); else playOn(); } return; }
    e.preventDefault();
    if (e.repeat) return;
    if (dir) scrub(dir);
    else if (e.code === 'Escape' || e.code === epilogue) leaveRewind();
    else if (e.code === restart) start();
    else if (e.code === music) toggleMusic();
    else if (e.code === 'KeyF') fullscreen();
  }

  const pause = on => { if (live()) { if (match.paused !== on) match.order(net.me, 'pause', +on); hands.forEach(h => h.clear()); } else if (!demo && !match.s.over && !rewind) { match.pause(on); hands.forEach(h => h.clear()); } };

  /* ---------- Bucle ---------- */
  let last = performance.now();
  // Cuándo toca dibujar. El juego, los controles y la conexión van aparte, a cada fotograma de la pantalla.
  // `beat` es lo que tarda la pantalla en refrescarse: se dibuja en el refresco más cercano al que toca.
  let beat = 16, due = 0, undrawn = 0, awake = 0, wasStill = false;
  for (const n of ['pointerdown', 'pointermove', 'keydown', 'input', 'change', 'wheel', 'resize', 'fullscreenchange']) addEventListener(n, () => { awake = performance.now() + 700; }, { capture: true, passive: true });
  function timeToDraw(now, ms) {
    beat += (Math.min(ms, 50) - beat) * 0.05;
    const still = !demo && !rewind && !count && match.paused;      // en pausa no se mueve nada
    if (still !== wasStill) { wasStill = still; awake = now + 700; }
    const limit = +cfg.video.fps || Infinity, fps = now < awake ? limit : still ? 8 : demo ? Math.min(limit, 60) : limit, step = 1000 / fps;
    if (step > beat * 1.1 && now < due - beat / 2) return false;
    due = Math.max(due, now - step) + step;
    return true;
  }
  function frame(now) {
    requestAnimationFrame(frame);
    if (vr.on) return;                          // con las gafas puestas, el ritmo lo marcan ellas
    const ms = step(now);
    if (ms === null) return;
    undrawn = Math.min(undrawn + ms, 125);
    if (!timeToDraw(now, ms)) return;
    paintAll(now, undrawn);
    undrawn = 0;
  }
  // Un paso del juego, sin dibujar. Devuelve los milisegundos que han pasado.
  function step(now) {
    const ms = Math.max(0, Math.min(now - last, 100)), dialog = opened();
    last = now;
    padList = pads.poll(onPad);
    if (held && now > held.at) { const d = opened(); if (vr.on && vr.showing && !rewind) { held.at = now + 130; vr.button(MENU_PAD[held.button], true, false, 'pad'); } else if (d && padIn) { held.at = now + 85; navigate(d, held.button); } else held = null; }
    if (!match) return null;
    const wasOver = match.s.over;
    if (live()) { netStep(ms); if (!dialog && human(net.me)) within(net.me, () => hands[net.me].tick(pilots[net.me], ms)); }
    else if (rewind) { if (!dialog) rewind.movie ? playMovie(ms) : playTape(ms); }
    else if (count > 0) { if (!dialog) countdown(ms); }
    else if (!dialog || demo) {
      match.advance(ms, () => everyone().forEach(i => { const ai = bot(i); if (ai) within(i, () => ai.tick(pilots[i])); }));
      if (!demo) everyone().forEach(i => who(i) === 'human' && within(i, () => hands[i].tick(pilots[i], ms)));
    }
    match.boards.forEach((b, i) => {
      for (const e of b.events.splice(0)) { seats[i].view.handle(e); react(e, i, b); }
    });
    if (!demo && !live() && !rewind && !count && !match.paused) tape.record(match, humans());
    if (live() ? net.session.settled && !match.done : match.s.over && !wasOver && !rewind) { match.done = true; finished(); }
    // La música acompaña a la partida; en Opciones > Sonido se oye la elegida.
    const wanted = vr.tuning || dialog?.id === 'options' && tab === 'sound' ? vr.tuning || preview : !dialog && !demo && (!rewind || rewind.playing) && !match.s.over && !match.paused;
    T.music.update(cfg.sound.music, wanted && cfg.sound.on, match.boards.reduce((a, b) => Math.max(a, b.s.level), 1), match, cfg.sound.loop);
    return ms;
  }

  function paintAll(now, ms) {
    seats.forEach((seat, i) => {
      const css = Math.floor(Math.min(seat.hole.clientWidth, seat.hole.clientHeight));
      if (seat.css !== css) { seat.css = css; seat.canvas.style.width = seat.canvas.style.height = `${css}px`; }
      const b = match.boards[i];
      const hidden = covered();
      if (stereo.on) stereo.paint(seat.view, ms, hidden, Math.min(1500, Math.round(css * Math.min(devicePixelRatio || 1, 2))));
      else { seat.view.resize(css); seat.view.draw(ms, hidden); }
      seat.next.forEach((el, k) => T.drawNext(el, seat.view, hidden, k));
      if (cfg.play.map) T.drawMap(seat.map, seat.view, hidden);
      stereo.also(...seat.next, seat.map);
      const v = { score: b.s.score, level: b.s.level, lines: b.s.lines, won: match.keep.won[i], total: match.keep.total[i] };
      for (const el of $$('[data-v]', seat.el)) if (el.textContent !== String(v[el.dataset.v])) el.textContent = v[el.dataset.v];
    });
    messages();
    epilogueBar();
    shake *= Math.exp(-ms / 130);
    const a = shake > 0.3 ? shake : 0;
    // En 3D dentro de la página, el lienzo no se puede mover: tiembla el dibujo.
    if (stereo.page) stereo.page.shift = [Math.sin(now / 17) * a, Math.cos(now / 13) * a].map(v => Math.round(v * Math.min(devicePixelRatio || 1, 2)));
    stage.style.transform = a && !stereo.page ? `translate(${Math.sin(now / 17) * a}px, ${Math.cos(now / 13) * a}px) rotate(${Math.sin(now / 21) * a * 0.045}deg)` : '';
    backdrop(now);
  }

  // Lo que se nota fuera del tablero: temblor, sonido y vibración.
  function react(e, i, b) {
    const { coop } = match.cfg;
    if (coop) i = e.p;
    if (who(i) === 'remote' && !demo && !(coop && ['clear', 'remove', 'level', 'over'].includes(e.type))) return;
    if (e.type === 'clear') {
      const force = b.s.rules === 'columns' ? Math.min(4, Math.ceil(e.n / 3) + e.chain - 1) : e.n;
      if (cfg.video.shake) shake = Math.max(shake, [0, 6, 10, 15, 24][force] * (demo ? 0.4 : 1));
      if (!demo) { T.sound.play('clear', force); for (const p of coop ? everyone() : [i]) vibrate(p, force); }
      return;
    }
    if (e.type === 'remove' && cfg.video.shake && !demo) shake = Math.max(shake, 4);
    if (!demo && !(e.type === 'lock' && b.s.fastHeight > 1)) T.sound.play(e.type);
  }

  function vibrate(player, force) {
    const n = [...padOwners()].find(([, p]) => p === player)?.[0], k = cfg.pad.rumble / 100;
    if (vr.on && player === mine()) vr.rumble([0, 0.45, 0.6, 0.8, 1][force] * k, [0, 180, 260, 360, 620][force]);
    if (n === undefined || !k) return;
    padList[n]?.rumble([0, 0.45, 0.6, 0.8, 1][force] * k, [0, 0.35, 0.5, 0.7, 1][force] * k, [0, 180, 260, 360, 620][force]);
  }

  // Los anillos del fondo van tan despacio que con 30 fotogramas por segundo no se nota la diferencia.
  let backKey = '';
  function backdrop(now) {
    const w = innerWidth, h = innerHeight, g = back.getContext('2d');
    const key = [w, h, getInk(), cfg.colors.preset, cfg.video.shape, cfg.video.round, match.boards[0].s.cols, cfg.video.effects && Math.floor((now + 4) / 33.3)].join();
    if (key === backKey) return;
    backKey = key;
    if (back.width !== w || back.height !== h) { back.width = w; back.height = h; }
    g.clearRect(0, 0, w, h);
    if (cfg.colors.preset === 'black') return;
    const max = Math.hypot(w, h) * 0.62, n = match.boards[0].s.cols, move = cfg.video.effects ? (now / 26000) % 1 : 0;
    g.lineWidth = 1.5;
    for (let i = 0; i < 9; i++) {
      const f = ((i + move * 9) / 9) % 1, r = max * f ** 1.7;
      g.strokeStyle = getInk();
      g.globalAlpha = 0.075 * Math.sin(f * Math.PI);
      g.beginPath();
      const wall = (T.SHAPES[cfg.video.shape] ?? T.SHAPES.round).f;
      if (cfg.video.round) for (let j = 0; j <= 120; j++) { const a = (j / 120) * Math.PI * 2, q = r * wall(a); g.lineTo(w / 2 + Math.cos(a) * q, h * 0.54 + Math.sin(a) * q); }
      else for (let j = 0; j <= n; j++) { const a = (j / n + 0.5 / n) * Math.PI * 2 - Math.PI / 2; g.lineTo(w / 2 + Math.cos(a) * r, h * 0.54 + Math.sin(a) * r); }
      g.stroke();
    }
    stereo.also(back);
  }
  const getInk = () => document.documentElement.style.getPropertyValue('--ink') || '#fff';

  /* ---------- Teclado y mandos ---------- */
  // Qué jugador lleva cada mando: primero lo elegido a mano y luego, por orden, los que están en automático.
  function padOwners() {
    if (live()) return new Map(padList.map((_, k) => [k, net.me]));
    const owners = new Map(), { devices } = cfg.pad, n = match.players, humans = [0, 1].slice(0, n).filter(i => who(i) === 'human');
    for (const i of humans) { const m = /^pad(\d)$/.exec(devices[i]); if (m && +m[1] < padList.length && !owners.has(+m[1])) owners.set(+m[1], i); }
    for (const i of humans) if (devices[i] === 'auto') { const k = padList.findIndex((_, k) => !owners.has(k)); if (k >= 0) owners.set(k, i); }
    return owners;
  }
  function keyOwner(code) {
    const { keys } = cfg.input;
    for (const i of [0, 1]) for (const a of T.ACTIONS) if (keys[`p${i + 1}`][a] === code) {
      if (live()) return [net.me, a];
      if (match.players === 1) return i === 0 ? [0, a] : null;
      // Si solo uno de los dos juega con teclado, las dos zonas del teclado son suyas.
      const withPad = new Set(padOwners().values());
      return [withPad.has(i) && !withPad.has(1 - i) && who(1 - i) === 'human' ? 1 - i : i, a];
    }
    return null;
  }
  const human = i => !demo && !rewind && !count && !match.s.over && i < match.players && who(i) === 'human';
  const press = (i, a) => human(i) && within(i, () => hands[i].press(pilots[i], a));
  const release = (i, a) => pilots[i] && within(i, () => hands[i].release(pilots[i], a));
  const togglePause = () => pause(!match.paused);

  const toggleMusic = () => {
    cfg.sound.on = !cfg.sound.on;
    save();
    seats.forEach(({ view }) => { view.popups = view.popups.filter(p => !p.note); view.popups.push({ note: t(cfg.sound.on ? 'musicOn' : 'musicOff'), at: view.time, size: 30 }); });
  };
  // Cada tecla sirve para una sola cosa: si ya estaba ocupada, las dos se intercambian.
  function setKey(path, code) {
    const all = ['pause', 'restart', 'music', 'epilogue', ...[1, 2].flatMap(p => T.ACTIONS.map(a => `p${p}.${a}`))].map(k => `input.keys.${k}`);
    const taken = all.find(k => k !== path && get(k) === code);
    if (taken) put(taken, get(path));
    put(path, code);
  }

  // El 3D no se guarda activado: al abrir el juego, la pantalla puede no estar en modo 3D.
  function toggle3d() {
    stereo.set(!stereo.on, cfg.stereo);
    if (stereo.split && !document.fullscreenElement) fullscreen();
    backKey = '';
    if ($('#options').open && tab === '3d') openOptions();
  }

  let capture = null;                         // esperando una tecla o un botón para reasignarlo
  addEventListener('keydown', e => {
    if (e.isTrusted) usePad(false);
    T.sound.unlock();
    if (capture?.key) { e.preventDefault(); if (e.code !== 'Escape') capture.key(e.code); else openOptions(); return; }
    // Intro en la pantalla de inicio: a jugar, a pantalla completa. En los demás botones hace lo que diga el botón.
    if (e.key === 'Enter' && !e.ctrlKey && !e.metaKey && !e.altKey && opened() === $('#home') && !e.target.closest('select, a, button:not(#play, #continue)')) {
      e.preventDefault();
      if (e.repeat) return;
      e.target.blur?.();                       // guarda el número que se esté escribiendo
      if (!document.fullscreenElement) fullscreen();
      ($('#continue') ?? $('#play')).click();
      return;
    }
    if (opened() || e.ctrlKey || e.metaKey || e.altKey) return;
    if (rewind) { rewindKey(e); return; }
    const { keys } = cfg.input, own = keyOwner(e.code);
    if (vr.on && (!own || vr.showing || match.s.over) && vr.key(e.code, true)) { e.preventDefault(); return; }
    if (own || e.code === 'Space' && !e.target.closest('button')) e.preventDefault();
    if (e.repeat) return;
    if (own) press(...own);
    else if (e.code === keys.pause) togglePause();
    else if (e.code === keys.restart) start();
    else if (e.code === keys.music) toggleMusic();
    else if (e.code === keys.epilogue && !vr.on) openRewind();
    else if (e.code === 'KeyF') fullscreen();
    else if (e.code === 'Digit3') toggle3d();
  });
  addEventListener('keyup', e => { if (rewind) { unscrub(scrubKey(e.code)); return; } if (vr.on && vr.key(e.code, false)) return; const own = match && keyOwner(e.code); if (own) release(...own); });
  addEventListener('pointerdown', () => { usePad(false); T.sound.unlock(); });
  addEventListener('blur', () => { if (vr.on) return; if (rewind) rewind.dir = 0; if (!live()) pause(true); });
  document.addEventListener('visibilitychange', () => document.hidden && !vr.on && pause(true));
  pads.onChange = type => {
    if (type === 'gamepaddisconnected') pause(true);
    if ($('#options').open && tab === 'pad') setTimeout(openOptions, 60);
  };

  const MENU_PAD = { 0: 'drop', 1: 'rotateCC', 3: 'rotateC', 9: 'pause', 12: 'up', 13: 'down', 14: 'left', 15: 'right' };
  let held = null;                            // cruceta mantenida en un menú
  function onPad(n, button, down, pad) {
    if (down) { T.PAD_NAMES = pad.names; usePad(true); T.sound.unlock(); }
    held = down && button >= 12 && button <= 15 ? { button, at: performance.now() + 380 } : held?.button === button ? null : held;
    if (capture?.button) { if (down) capture.button(button); return; }
    const dialog = opened();
    if (dialog) { if (down) navigate(dialog, button); return; }
    const action = Object.keys(cfg.pad.map).find(a => cfg.pad.map[a].includes(button));
    if (down && action === 'restart') return start();
    if (rewind) {
      const dir = { 14: -1, 4: -1, 15: 1, 5: 1 }[button];
      if (dir) return down ? scrub(dir) : unscrub(dir);
      if (down && rewind.movie && button === 0) togglePlay();
      else if (down && (button === 0 || action === 'pause')) playOn();
      else if (down && (button === 1 || action === 'epilogue')) leaveRewind();
      return;
    }
    // El menú de las gafas también se lleva con un mando normal: cruceta o joystick, ✕ elige y ○ vuelve.
    if (vr.on && down && !demo && (match.paused || match.s.over || vr.showing)) {
      const a = action === 'pause' ? 'pause' : MENU_PAD[button];
      if (a) vr.button(a === 'rotateCC' && !vr.list()?.back ? 'pause' : a, true, false, 'pad');
      return;
    }
    if (vr.on && (action === 'epilogue' || ((match.paused || match.s.over) && [1, 3].includes(button)))) return;      // esos menús no se ven con las gafas
    // En pausa o al acabar, estos botones llevan al menú y a la repetición.
    if (down && !demo && (match.paused || match.s.over) && (button === 1 || (button === 3 && match.s.over && filmed()))) return button === 1 ? openHome() : actions.watchThis();
    if (down && action === 'epilogue') return openRewind();
    if (down && (action === 'pause' || (button === 0 && match.paused))) return match.s.over ? start() : togglePause();
    if (down && match.s.over && button === 0) return start();
    const owner = padOwners().get(n);
    if (owner === undefined || !T.ACTIONS.includes(action)) return;
    down ? press(owner, action) : release(owner, action);
  }

  // Menús con el mando: cruceta para moverse, ✕ para elegir, ○ para volver.
  /* Menús con el mando: la cruceta va al elemento más cercano en esa dirección. */
  function navigate(dialog, button) {
    const now = document.activeElement;
    if (typing && typing !== now) typing = null;
    if (now.type === 'text' && write(now, button)) return;
    if (button === 1) return dialog.id !== 'home' || !demo ? close(dialog) : undefined;
    if (button === 0) return now.type === 'text' ? now.form.requestSubmit() : now.click();
    if (button === 9 && dialog.id === 'home') return ($('#continue') ?? $('#play')).click();
    if ((button === 4 || button === 5) && dialog.id === 'options') { const tabs = $$('[data-tab]', dialog), i = tabs.findIndex(x => x.dataset.tab === tab); tabs[(i + (button === 5 ? 1 : -1) + tabs.length) % tabs.length].click(); $(`#tab-${tab}`).focus({ focusVisible: true }); return; }
    const [dx, dy] = { 12: [0, -1], 13: [0, 1], 14: [-1, 0], 15: [1, 0] }[button] ?? [0, 0];
    if (!dx && !dy) return;
    if (dx && (now.type === 'range' || now.type === 'number' || now.tagName === 'SELECT')) {
      if (now.tagName === 'SELECT') now.selectedIndex = Math.min(now.length - 1, Math.max(0, now.selectedIndex + dx));
      else dx > 0 ? now.stepUp(now.type === 'range' ? 5 : 1) : now.stepDown(now.type === 'range' ? 5 : 1);
      now.dispatchEvent(new Event('input', { bubbles: true }));
      return;
    }
    // Lo que va pegado abajo cuenta como si estuviera al final.
    const spot = e => { const r = e.getBoundingClientRect(), y = e.closest('.foot') && getComputedStyle(e.closest('.foot')).position === 'sticky' ? 1e5 : 0; return { e, l: r.left, r: r.right, t: r.top + y, b: r.bottom + y }; };
    const list = $$('button, input, select, a[href]', dialog).filter(e => !e.disabled && e.offsetParent && !e.hidden).map(spot), me = list.find(o => o.e === now);
    const go = o => { o.e.focus({ focusVisible: true }); o.e.scrollIntoView({ block: 'nearest' }); };
    if (!me) return list.length && go(list[0]);
    const gap = (a, b, c, d) => Math.max(0, c - b, a - d), mid = (a, b) => (a + b) / 2;
    const near = list.filter(o => o !== me && (dx ? (dx > 0 ? o.l >= me.r - 3 : o.r <= me.l + 3) && gap(o.t, o.b, me.t, me.b) === 0 : dy > 0 ? o.t >= me.b - 3 : o.b <= me.t + 3))
      .map(o => ({ o, far: dx ? gap(o.l, o.r, me.l, me.r) + Math.abs(mid(o.t, o.b) - mid(me.t, me.b)) : gap(o.t, o.b, me.t, me.b) * 4 + gap(o.l, o.r, me.l, me.r) + Math.abs(mid(o.l, o.r) - mid(me.l, me.r)) / 20 })).sort((a, b) => a.far - b.far)[0]?.o;
    // Un texto largo se lee desplazándolo antes de saltar al siguiente botón.
    const room = dy > 0 ? dialog.scrollHeight - dialog.clientHeight - dialog.scrollTop : dialog.scrollTop, away = near && near.t < 9e4 && dy ? gap(near.t, near.b, me.t, me.b) : 0;
    if (dy && room > 1 && (!near || away > dialog.clientHeight * 0.7)) return void dialog.scrollBy({ top: dy * 90 });
    if (near) go(near);
    else if (dy) go(dy > 0 ? list[0] : list.at(-1));
  }
  // Escribir con el mando, como en las recreativas: arriba y abajo cambian la letra.
  let typing = null;
  function write(el, button) {
    const code = el.id === 'on-input', letters = code ? 'ABCDEFGHJKMNPQRSTUVWXYZ23456789' : 'ABCDEFGHIJKLMNÑOPQRSTUVWXYZ0123456789 ._-', max = code ? 6 : el.maxLength;
    if (typing !== el) {
      if (![2, 15].includes(button) && !(button === 0 && !el.value.trim())) return false;
      typing = el;
      if (el.value && !code) { el.setSelectionRange(el.value.length, el.value.length); return true; }
      el.value = 'A';
    } else if (button === 0) { typing = null; el.form.requestSubmit(); }
    else if (button === 1) typing = null;
    else if (button === 15) { if (el.value.length < max) el.value += 'A'; }
    else if (button === 14) el.value = el.value.slice(0, -1);
    else if (button === 12 || button === 13) {
      const last = el.value.slice(-1).toUpperCase(), i = letters.indexOf(last), n = letters.length;
      el.value = el.value.slice(0, -1) + letters[(Math.max(i, 0) + (button === 13 ? 1 : -1) + n) % n];
    }
    return true;
  }

  /* ---------- Ratón: los tres controles del original ---------- */
  function mouse(seat, place0) {
    const { canvas, view } = seat;
    let i = place0;
    // En cooperativo el ratón es de quien juega en este navegador.
    const on = (type, fn, opts) => canvas.addEventListener(type, e => { if (match.cfg.coop) i = view.hand; within(i, () => fn(e)); }, opts);
    let grabbed = null, slide = 0;
    const ready = () => human(i) && cfg.input.mouse && match.board(i).active;
    const column = e => {
      const r = canvas.getBoundingClientRect(), x = ((e.clientX - r.left) / r.width) * T.CANVAS, y = ((e.clientY - r.top) / r.height) * T.CANVAS, { cols } = match.board(i).s;
      if (view.tube) return view.columnAt(x, y);
      return Math.max(-4, Math.min(cols + 3, Math.floor((x - view.left) / view.sq)));
    };
    const place = x => { const b = pilots[i], { cols, mode } = b.s; b.moveTo(T.hasWalls(mode) ? x : ((x % cols) + cols) % cols); };
    canvas.addEventListener('contextmenu', e => cfg.input.mouse && e.preventDefault());
    on('pointerdown', e => {
      if (!ready() || e.pointerType === 'touch') return;
      e.preventDefault();
      const b = pilots[i], { cur, cols } = b.s, box = T.bounds(cur.m);
      if (e.button === 2) b.rotate(-1);
      else if (cfg.input.mouse === 2) {
        if (e.button === 1) b.drop();
        else if (e.button === 0) {
          slide = 0;
          const c = column(e);
          for (let j = box.l; j <= box.r; j++) if ((cur.x + j + cols) % cols === c) { grabbed = j; canvas.setPointerCapture(e.pointerId); }
        }
      } else if (e.button === 0) b.drop();
    });
    canvas.addEventListener('pointerup', () => { grabbed = null; });
    on('pointermove', e => {
      if (!ready() || e.pointerType === 'touch') return;
      const off = cfg.input.mouse === 1 ? 1 : cfg.input.mouse === 2 ? grabbed : null;
      if (off === null) return;
      // Con el escenario giratorio la pieza no se mueve de su sitio: cuenta cuánto se desplaza el ratón.
      if (view.tube && view.opts.turn) {
        slide += e.movementX;
        for (; Math.abs(slide) >= 26; slide -= Math.sign(slide) * 26) pilots[i].move(Math.sign(slide));
        return;
      }
      const b = pilots[i], x = column(e) - (b.s.cur.gems ? 0 : off);
      if (x !== b.s.cur.x) place(x);
    });
    on('wheel', e => {
      if (!ready()) return;
      e.preventDefault();
      if (cfg.input.mouse === 1 && e.deltaY > 0) pilots[i].moveDown();
      if (cfg.input.mouse === 3 && e.deltaY) pilots[i].move(e.deltaY < 0 ? -1 : 1);
    }, { passive: false });
    canvas.addEventListener('dblclick', () => !cfg.input.mouse && fullscreen());
  }

  // Botones en pantalla para móviles y tabletas.
  vr.onState = () => { if ($('#home').open) openHome(); if ($('#options').open && tab === '3d') openOptions(); };
  if (touch) {
    const bar = $('#touch');
    bar.hidden = false;
    // Mover y bajar, con el pulgar izquierdo; girar y soltar, con el derecho.
    const draw = { left: 'M15 5l-7 7 7 7', right: 'M9 5l7 7-7 7', down: 'M5 9l7 7 7-7', drop: 'M5 5l7 7 7-7M5 19h14', rotateCC: 'M5 5v5h5M5.5 10A7.5 7.5 0 1 1 5 14', rotateC: 'M19 5v5h-5M18.5 10A7.5 7.5 0 1 0 19 14' };
    bar.innerHTML = [['left', 'right', 'down'], ['rotateCC', 'rotateC', 'drop']].map(side => `<div>${side.map(a => `<button data-a="${a}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${draw[a]}"/></svg></button>`).join('')}</div>`).join('');
    $$('button', bar).forEach(b => {
      b.setAttribute('aria-label', t(b.dataset.a));
      b.addEventListener('pointerdown', e => { e.preventDefault(); press(mine(), b.dataset.a); });
      for (const n of ['pointerup', 'pointercancel', 'pointerleave']) b.addEventListener(n, () => release(mine(), b.dataset.a));
    });
  }

  $('#home').addEventListener('dblclick', e => { if (!e.target.closest('button, a, input, select, label')) { getSelection()?.removeAllRanges(); fullscreen(); } });
  function fullscreen() {
    if (document.fullscreenElement) document.exitFullscreen();
    else document.documentElement.requestFullscreen?.().catch(() => {});
  }
  addEventListener('pointermove', e => $('#bar').classList.toggle('show', e.clientY < 60));

  /* ---------- Menús ---------- */
  const show = (dialog, html) => {
    const fresh = !dialog.open, at = dialog.scrollTop, id = document.activeElement?.id;
    if (fresh) { opened()?.close(); if (rewind) rewind.dir = 0; pause(true); }
    dialog.innerHTML = html;
    if (fresh) { dialog.showModal(); dialog.scrollTop = 0; }
    else { dialog.scrollTop = at; if (id) document.getElementById(id)?.focus(); }
    sheets();
  };
  let fromHome = false;                       // lo abierto desde Tipo de juego vuelve allí al cerrarse
  const sheets = () => {
    document.body.classList.toggle('sheet-left', $('#home').open);
    document.body.classList.toggle('sheet-right', $('#options').open);
  };
  const close = dialog => { dialog.close(); };
  $$('dialog').forEach(d => {
    d.addEventListener('close', () => { if (d.id === 'online' && net && !net.session && !vr.on) dropNet(); capture = null; preview = false; sheets(); document.activeElement?.blur(); if ((demo || (fromHome && d.id !== 'home')) && !opened()) openHome(); else if (d.id === 'scores' && match.then && !opened()) { match.then = false; openRewind(); } });
    d.addEventListener('cancel', e => { if (d.id === 'home' && demo) e.preventDefault(); });
  });

  const icon = m => {
    const sides = cfg.video.round ? 48 : 12, inv = T.isInverted(m), line = 'fill="none" stroke="currentColor"';
    if (T.isTube(m)) {
      const poly = r => Array.from({ length: sides }, (_, i) => { const a = ((i + 0.5) / sides) * Math.PI * 2; return `${(24 + Math.cos(a) * r).toFixed(1)},${(24 + Math.sin(a) * r).toFixed(1)}`; }).join(' ');
      const f = [21, 13, 7.5, 4].map((r, i) => `<polygon points="${poly(r)}" ${line} stroke-width="${1.8 - i * 0.3}" opacity="${1 - i * 0.15}"/>`).join('');
      const arrow = inv ? 'M24 18V5m-4 4 4-4 4 4' : 'M24 3v13m-4-4 4 4 4-4';
      return `<svg viewBox="0 0 48 48" aria-hidden="true">${f}<path d="${arrow}" ${line} stroke-width="3"/></svg>`;
    }
    const wall = `<path d="M13 4v40M35 4v40" ${line} stroke-width="2.6" ${T.hasWalls(m) ? '' : 'stroke-dasharray="3 5"'}/>`;
    const blocks = inv ? 'M14 4h20v6H27v6h-7v-6h-6z' : 'M14 44h20v-6H27v-6h-7v6h-6z', arrow = inv ? 'M24 40V24m-5 5 5-5 5 5' : 'M24 8v16m-5-5 5 5 5-5';
    return `<svg viewBox="0 0 48 48" aria-hidden="true">${wall}<path d="${blocks}" fill="currentColor"/><path d="${arrow}" ${line} stroke-width="3"/></svg>`;
  };
  const get = path => path.split('.').reduce((o, k) => o[k], cfg);
  const put = (path, v) => { const k = path.split('.'), last = k.pop(); k.reduce((o, x) => o[x], cfg)[last] = v; };
  const id = path => `f-${path.replaceAll('.', '-')}`;
  const radios = (path, items, cls = '') => `<div class="pick ${cls}">${items.map(([v, label]) => `<label><input type="radio" id="${id(path)}-${v}" name="${path}" data-f="${path}" value="${v}" ${String(get(path)) === String(v) ? 'checked' : ''}>${label}</label>`).join('')}</div>`;
  const check = (path, label) => `<label class="row"><span>${label}</span><input type="checkbox" id="${id(path)}" data-f="${path}" ${get(path) ? 'checked' : ''}></label>`;
  const number = (path, label, min, max, step = 1) => `<label class="row"><span>${label}</span><input type="number" id="${id(path)}" data-f="${path}" min="${min}" max="${max}" step="${step}" value="${get(path)}"></label>`;
  const range = (path, label, min, max) => `<label class="row"><span>${label}</span><input type="range" id="${id(path)}" data-f="${path}" min="${min}" max="${max}" value="${get(path)}"><output>${get(path)}</output></label>`;
  const select = (path, label, items) => `<label class="row"><span>${label}</span><select id="${id(path)}" data-f="${path}">${items.map(([v, l]) => `<option value="${v}" ${String(get(path)) === String(v) ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select></label>`;
  const head = title => `<header><h2>${title}</h2><button class="second" data-do="close" id="close">${t('close')}</button></header>`;

  const whoList = () => [['human', t('human')], ['normal', t('aiNormal')], ['fast', t('aiFast')]];
  /* ---------- Versión web: instalable, sin conexión y con aviso de versión nueva ---------- */
  const WEB = '{{web}}', secure = WEB && /^https?:$/.test(location.protocol) && window.isSecureContext;
  const standalone = matchMedia('(display-mode: standalone), (display-mode: fullscreen)').matches || navigator.standalone === true;
  const ios = /iPhone|iPad/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  let offer = null, newer = false, askedAt = -Infinity;
  const canInstall = () => secure && !standalone && (!!offer || ios), rehome = () => { if ($('#home').open) openHome(); };
  if (secure) {
    navigator.serviceWorker?.register('sw.js').catch(() => { /* sin él, se juega igual con conexión */ });
    addEventListener('beforeinstallprompt', e => { e.preventDefault(); offer = e; rehome(); });
    addEventListener('appinstalled', () => { offer = null; rehome(); });
    document.addEventListener('visibilitychange', () => { if (!document.hidden) look(); });
  }
  // Para jugar online hace falta la misma versión: se pregunta al servidor si hay otra, sin interrumpir la partida.
  async function look(now) {
    if (!secure || newer || (!now && performance.now() - askedAt < 300000)) return;
    askedAt = performance.now();
    try { const { build } = await (await fetch('version.json', { cache: 'no-store' })).json(); if (/^[0-9a-f]{10}$/.test(build) && build !== WEB) { newer = true; rehome(); if ($('#online').open && !net?.link) openOnline(); } } catch { /* sin conexión */ }
  }

  function openHome() {
    look();
    fromHome = false;
    const going = !demo && (!match.s.over || rewind);
    const g = cfg.game, cols = g.rules === 'columns', players = whoList();
    if (!g.custom) Object.assign(g, size(g));
    show($('#home'), `<h1>Tubularix</h1>
      <fieldset><legend>${t('players')}</legend>${radios('game.players', [[1, t('one')], [2, t('two')]])}${+g.players === 2 ? `<br>${radios('game.team', [['versus', t('versus')], ['coop', t('coop')]])}${isCoop(g) ? `<p class="note">${t('coopHelp')}</p>` : ''}` : ''}</fieldset>
      <fieldset><legend>${t('rules')}</legend>${radios('game.rules', [['tetris', t('rulesTetris')], ['columns', t('rulesColumns')]])}</fieldset>
      <fieldset><legend>${t('mode')}</legend>${radios('game.mode', T.MODES.map((_, m) => [m, `${icon(m)}${modeName(g, m)}`]), 'modes')}</fieldset>
      <fieldset><legend>${t('who')}</legend>${select('game.who.0', t('player1'), players)}${+g.players === 2 ? select('game.who.1', t('player2'), players) : ''}</fieldset>
      ${+g.players === 2 && !isCoop(g) ? check('game.samePieces', t('same')) + check('game.sendLines', t('send')) : ''}
      ${number('game.startLevel', t('startLevel'), 1, 50)}
      ${cols ? select('game.gemColors', t('gems'), [[4, 4], [5, 5], [6, 6]]) : ''}
      ${check('game.custom', t('custom'))}
      ${g.custom ? number('game.rows', t('rows'), 8, 36) + number('game.cols', t('cols'), cols ? 6 : 8, 36) : ''}
      <div class="foot">${going ? `<p class="paused">${t('paused')}</p><button class="main" id="continue" data-do="resume" autofocus>${t('continueGame')}</button>` : ''}
      <button class="${going ? 'second' : 'main'}" id="play" data-do="play">${t(going ? 'startNew' : 'play')}</button>
      ${vr.state === 'yes' ? `<button class="second" data-do="vr" id="homevr">${t('vrEnter')}</button>` : ''}
      ${newer ? `<button class="second" data-do="update" id="update">${t('newVersion')}</button>` : ''}
      <div class="links">${['online', 'replays', 'options', 'scores', 'help', ...(standalone ? [] : ['fullscreen']), ...(canInstall() ? ['install'] : [])].map(k => `<button data-do="${k}">${t(k)}</button>`).join('')}</div></div>`);
  }

  let tab = 'game', preview = false;
  const DEG = [['empty', 'gEmpty'], ['grid', 'gGrid'], ['piece', 'gPiece']];
  function openOptions() {
    capture = null;
    if (!demo && !live()) match.who.forEach((w, i) => { cfg.game.who[i] = w; });
    const keyRow = (path, label) => `<div class="row"><span>${label}</span><button class="key" id="${id(path)}" data-key="${path}">${esc(T.keyName(get(path)))}</button></div>`;
    const pages = {
      game: () => select('lang', t('language'), Object.entries(T.LANGS)) + check('play.map', t('showMap')) + check('play.ghost', t('showGhost')) + check('play.gradual', t('gradual'))
        + `<h3>${t('view')}</h3>${radios('play.view', [['piece', t('vPiece')], ['stage', t('vStage')]])}<h3>${t('rotation')}</h3>${radios('play.style', [0, 1, 2, 3].map(i => [i, t(`r${i}`)]))}
        ${live() ? '' : `<h3>${t('who')}</h3>${everyone().map(i => select(`game.who.${i}`, t(`player${i + 1}`), whoList())).join('')}`}`,
      controls: () => `<h3>${t('general')}</h3>${keyRow('input.keys.pause', t('pause'))}${keyRow('input.keys.restart', t('restartKey'))}${keyRow('input.keys.music', t('musicKey'))}${keyRow('input.keys.epilogue', t('epiKey'))}`
        + [1, 2].map(p => `<h3>${t(`player${p}`)}</h3>${T.ACTIONS.map(a => keyRow(`input.keys.p${p}.${a}`, t(a))).join('')}`).join('')
        + `<h3>${t('repetition')}</h3>${check('input.repeatMove', t('repeatMove'))}${check('input.repeatRotate', t('repeatRotate'))}${range('input.repeatDelay', t('delay'), 100, 1000)}${range('input.repeatRate', t('rate'), 1, 50)}
        <h3>${t('mouse')}</h3>${select('input.mouse', t('mouse'), [0, 1, 2, 3].map(i => [i, t(`mouse${i}`)]))}<p class="note">${t('mouseHelp')}</p>`,
      pad: () => (padList.length ? padList.map((p, i) => `<div class="row"><span>${t('dPad', i + 1)}: ${esc(p.name)}<br><small class="note">${t(p.canRumble ? 'canRumble' : 'noRumble')}</small></span><button class="second" data-test="${i}" id="test${i}">${t('test')}</button></div>`).join('') : `<p>${t('noPads')}</p>`)
        + `<p class="note">${t('directHelp')}</p><button class="second" data-do="direct" id="direct" ${pads.canDirect ? '' : 'disabled'}>${t('direct')}</button><p class="note" id="direct-msg" role="status">${pads.canDirect ? '' : t('directNo')}</p>
        <h3>${t('device')}</h3>${[0, 1].map(i => select(`pad.devices.${i}`, t(`player${i + 1}`), [['auto', t('dAuto')], ['keys', t('dKeys')], ['pad0', t('dPad', 1)], ['pad1', t('dPad', 2)]])).join('')}
        ${range('pad.rumble', t('rumble'), 0, 100)}
        <h3>${t('tabControls')}</h3>${Object.keys(T.DEFAULT_PAD).map(a => `<div class="row"><span>${t({ restart: 'restartKey', epilogue: 'epiKey' }[a] ?? a)}</span><button class="key" id="pad-${a}" data-button="${a}">${cfg.pad.map[a].map(b => T.PAD_NAMES[b] ?? b).join(' ')}</button></div>`).join('')}`,
      colors: () => {
        const c = cfg.colors, pal = c.preset === 'custom' ? c.custom : T.PRESETS[c.preset];
        const row = (i, label) => `<label class="row"><span>${label}</span><input type="color" id="color${i}" data-color="${i}" value="${pal[i]}"></label>`;
        return select('colors.preset', t('preset'), [['tunnel', t('cTunnel')], ['original', t('cOriginal')], ['black', t('cBlack')], ['dark', t('cDark')], ['clear', t('cClear')], ['neon', t('cNeon')], ['print', t('cPrint')], ['custom', t('cCustom')]])
          + [1, 2, 3, 4, 5, 6, 7].map(i => row(i, t('piece', i))).join('') + [0, 8, 9, 10, 11].map(i => row(i, t(`k${i}`))).join('')
          + `<h3>${t('degradation')}</h3>${DEG.map(([k, l]) => `<div class="row"><b>${t(l)}</b></div>${number(`colors.deg.${k}.0`, t('degBase'), 0, 200, 2)}${number(`colors.deg.${k}.1`, t('degMult'), -20, 20, 0.5)}`).join('')}`;
      },
      video: () => `<h3>${t('look')}</h3>${radios('video.look', [['modern', t('lModern')], ['gradient', t('lGradient')], ['classic', t('lClassic')]])}<br>`
        + `<h3>${t('shape')}</h3>${radios('video.shape', Object.keys(T.SHAPES).map(k => [k, t(`s_${k}`)]))}<br>`
        + check('video.round', t('round')) + check('video.shake', t('shake')) + check('video.effects', t('effects')) + check('video.tilt', t('tilt')) + check('video.smooth', t('smooth')) + select('video.fps', t('fps'), [[30, 30], [60, 60], [120, 120], [0, t('fpsAll')]]) + `<p class="note">${t('fpsHelp')}</p>`,
      '3d': () => `<h3>${t('d3screen')}</h3><button class="main" id="go3d" data-do="stereo">${t(stereo.on ? 'd3off' : 'd3on', 3)}</button>${T.inPage() ? check('stereo.inpage', t('d3page')) + `<p class="note">${t(stereo.denied ? 'd3pageNo' : 'd3pageHelp')}</p>` : ''}<h3>${t('d3format')}</h3>${radios('stereo.format', [['sbs', t('d3sbs')], ['tab', t('d3tab')], ['ana', t('d3ana')]])}<br>`
        + range('stereo.depth', t('d3depth'), 0, 100) + check('stereo.volume', t('d3volume')) + check('stereo.swap', t('d3swap')) + select('stereo.ghost', t('d3ghost'), GHOST()) + `<p class="note">${t('d3ghostHelp')}</p><p class="note">${t('d3help')}</p><h3>${t('vr')}</h3>${vr.state === 'yes' ? `<button class="main" id="govr" data-do="vr">${t('vrEnter')}</button>` : `<p>${t({ wait: 'vrLooking', https: 'vrHttps', no: 'vrNone' }[vr.state])}</p>`}${vr.failed ? `<p class="bad" role="alert">${t('vrFail')}${vr.burnt ? ` ${t('vrRetry')}` : ''}</p>` : ''}`
        + range('vr.distance', t('vrSize'), 60, 250) + range('vr.depth', t('vrDepth'), 50, 200) + check('vr.animate', t('vrAnimate')) + `<p class="note">${t('vrAnimateHelp')}</p>` + select('vr.sharp', t('vrSharp'), Object.keys(SHARP).map(k => [k, t(SHARP[k])])) + `<p class="note">${t('vrSharpHelp')}${cfg.vr.sharp === 'high' && (vr.burnt || vr.tries > 1) ? ` ${t('vrPlain')}` : ''}</p>${Object.values(vr.reports ?? {}).map(r => `<p class="note">${seen(r)}</p>`).join('')}` + `<p class="note">${t('vrHelp')}</p><p class=\"note\">${t('vrKeys')}</p>`,
      sound: () => `${check('sound.on', t('playMusic', esc(T.keyName(cfg.input.keys.music))))}<h3>${t('music')}</h3>${radios('sound.music', Object.keys(T.music.tracks).map(k => [k, t(`mu_${k}`)]), 'tunes')}
        ${check('sound.loop', t('loop'))}${range('sound.volume', t('musicVolume'), 0, 100)}${range('video.volume', t('volume'), 0, 100)}<p class="note">${t('musicHelp')}</p>`,
    };
    const names = { game: 'tabGame', controls: 'tabControls', pad: 'tabPad', colors: 'tabColors', video: 'tabVideo', '3d': 'tab3d', sound: 'tabSound' };
    show($('#options'), `${head(t('options'))}<div class="tabs" role="tablist">${Object.keys(pages).map(k => `<button role="tab" id="tab-${k}" data-tab="${k}" aria-selected="${k === tab}">${t(names[k])}</button>`).join('')}</div>
      ${pages[tab]()}<p><button class="second" data-do="reset" id="reset">${t('reset')}</button></p>`);
  }

  /* El menú de la realidad virtual: las mismas opciones, por filas. `look` destapa el tablero para ver cómo queda. */
  const GHOST = () => [['off', t('vrOff')], ['soft', t('d3soft')], ['strong', t('d3strong')]];
  function vrMenu() {
    const over = match.s.over, off = t('vrOff');
    const pick = (path, label, items, more) => { const at = items.findIndex(([v]) => String(v) === String(get(path))); return { label, value: items[at]?.[1] ?? '', turn: d => set(path, items[(at + d + items.length) % items.length][0]), ...more }; };
    const flag = (path, label, more) => pick(path, label, [[false, off], [true, t('vrOn')]], more), look = { look: true };
    const tunes = Object.keys(T.music.tracks).map(k => [k, t(`mu_${k}`)]), tune = cfg.sound.on ? 1 + tunes.findIndex(([k]) => k === cfg.sound.music) : 0;
    const colors = [['tunnel', 'cTunnel'], ['original', 'cOriginal'], ['black', 'cBlack'], ['dark', 'cDark'], ['clear', 'cClear'], ['neon', 'cNeon'], ['print', 'cPrint'], ['custom', 'cCustom']].map(([k, l]) => [k, t(l)]);
    const again = { label: t('startNew'), close: true, act: () => vr.host.again() }, go = page => () => { vrPage = page; };
    const page = (name, title, rows, more) => Object.assign(rows, { page: name, title, back: name === 'main' ? null : go({ code: 'online', name: 'scores' }[name] ?? 'main'), ...more });
    const back = to => ({ label: t('vrBack'), act: go(to), gap: true }), g = cfg.game, two = +g.players === 2, columns = g.rules === 'columns';
    const kind = [
      pick('game.rules', t('rules'), [['tetris', t('rulesTetris')], ['columns', t('rulesColumns')]]),
      pick('game.mode', t('mode'), T.MODES.map((_, m) => [m, modeName(g, m)])),
    ], team = pick('game.team', t('team'), [['versus', t('versus')], ['coop', t('coop')]]);
    const extra = [
      ...(isCoop({ ...g, players: 2 }) ? [] : [flag('game.samePieces', t('same')), flag('game.sendLines', t('send'))]),
    ], level = [{ label: t('startLevel'), value: String(g.startLevel), turn: d => set('game.startLevel', ((+g.startLevel + d + 49) % 50) + 1) }, ...(columns ? [pick('game.gemColors', t('gems'), [4, 5, 6].map(n => [n, String(n)]))] : [])];

    if (live() && net.why) return page('ended', t('onEnd'), [{ label: t('startNew'), close: true, act: () => { dropNet(); vr.host.again(); } }, { label: t('vrExit'), id: 'exit', gap: true }], { text: [t(`why_${net.why}`)] });
    if (vrPage === 'scores') {
      const list = scores[board(match.cfg)] ?? [], at = list.indexOf(scores.last);
      return page('scores', t('scores'), [
        ...list.map((r, i) => ({ label: `${i + 1}. ${r.name}`, value: String(+r.score), act() {} })),
        { label: t('name'), value: cfg.name || 'VR', more: true, gap: true, act: () => { typed = cfg.name; vrPage = 'name'; } }, back('main'),
      ], { first: at < 0 ? list.length : at, text: [list.length ? modeName(match.cfg) : t('noScores')] });
    }
    // El nombre se escribe con las letras del menú, como el código. El récord recién hecho cambia con él.
    if (vrPage === 'name') {
      const type = c => { if (typed.length < 14) typed += /(^|[ -])$/.test(typed) ? c : c.toLowerCase(); };
      return page('name', t('enterName'), [...'ABCDEFGHIJKLMNÑOPQRSTUVWXYZ0123456789-'].map(c => ({ label: c, cell: true, act: () => type(c) })).concat(
        { label: '␣', cell: true, act: () => { if (typed && !typed.endsWith(' ')) type(' '); } }, { label: '←', cell: true, act: () => { typed = typed.slice(0, -1); } },
        { label: t('save'), act: () => { cfg.name = typed.trim() || 'VR'; save(); if (match.placed) { scores.last.name = cfg.name; store.set('scores', scores); } vrPage = 'scores'; } }, back('scores')), { big: typed.replace(/ /g, '\u2007') || '·' });
    }
    if (vrPage === 'game' && !live()) return page('game', t('gameType'), [
      { ...pick('game.players', t('players'), [[1, t('one')], [2, t('two')]]), turn() { if (!two && g.who.every(w => w === 'human')) g.who[1] = 'normal'; set('game.players', two ? 1 : 2); } },
      ...(two ? [team] : []), ...kind,
      pick('game.who.0', two ? t('player1') : t('who'), whoList(), { gap: true }), ...(two ? [pick('game.who.1', t('player2'), whoList()), ...extra] : []),
      ...level, { ...again, gap: true }, back('main'),
    ], { text: two && g.who.every(w => w === 'human') ? [t('vrPair')] : [] });
    if (vrPage === 'online' && !live()) {
      const state = net?.link?.state ?? 'new', cancel = { label: t('onCancel'), act: () => { dropNet(); } };
      if (framed) return page('online', t('online'), [back('main')], { text: [t('onBlocked')] });
      if (['opening', 'joining', 'open'].includes(state)) return page('online', t('online'), [cancel], { text: [t('onOpening')] });
      if (state === 'ready') return page('wait', t('online'), [cancel], { text: [...(net.stuck ? [t('onStuck')] : []), t('vrReady')], big: net.link.code });
      return page('online', t('online'), [
        { label: t('onCreate'), act: () => openNet(link => link.host()) }, { label: t('vrJoin'), act: () => { typed = ''; vrPage = 'code'; } },
        { ...team, gap: true }, ...kind, ...extra, ...level, back('main'),
      ], { text: [t(net?.why ? `why_${net.why}` : newer ? 'newVersion' : 'vrOnline')] });
    }
    if (vrPage === 'code' && !live()) {
      const type = c => { typed = (typed + c).slice(0, 6); if (typed.length === 6) { vrPage = 'online'; openNet(link => link.join(typed)); } };
      return page('code', t('onCode'), [...'ABCDEFGHJKMNPQRSTUVWXYZ23456789'].map(c => ({ label: c, cell: true, act: () => type(c) })).concat({ label: '←', cell: true, act: () => { typed = typed.slice(0, -1); } }, back('online')), { big: typed.padEnd(6, '·') });
    }
    return page('main', t(over ? 'over' : 'paused'), [
      over ? { ...again, label: live() ? vr.host.asked : t('startNew') } : { label: t('continueGame'), close: true, act: () => pause(false) },
      ...(!live() && (over || match.epilogue) && humans().length ? [{ label: t(match.epilogue ? 'epiAgainT' : 'epiOfferT'), close: true, act: () => { pause(false); openRewind(); } }] : []),
      pick('video.shape', t('shape'), Object.keys(T.SHAPES).map(k => [k, t(`s_${k}`)]), { ...look, gap: true }),
      pick('colors.preset', t('preset'), colors, look),
      pick('video.look', t('look'), [['modern', t('lModern')], ['gradient', t('lGradient')], ['classic', t('lClassic')]], look),
      flag('video.round', t('round'), look),
      flag('video.effects', t('effects'), look),
      flag('play.map', t('showMap'), look),
      flag('play.ghost', t('showGhost'), look),
      { label: t('vrSize'), value: `${(cfg.vr.distance / 100).toFixed(1)} m`, turn: d => set('vr.distance', Math.min(250, Math.max(60, cfg.vr.distance + d * 10))), ...look },
      { label: t('vrDepth'), value: `${cfg.vr.depth} %`, turn: d => set('vr.depth', Math.min(200, Math.max(50, cfg.vr.depth + d * 10))), ...look },
      flag('vr.animate', t('vrAnimate'), look),
      pick('stereo.ghost', t('d3ghost'), GHOST(), look),
      { label: t('music'), value: tune ? tunes[tune - 1][1] : off, music: true, turn: d => { const n = (tune + d + tunes.length + 1) % (tunes.length + 1); if (n) cfg.sound.music = tunes[n - 1][0]; set('sound.on', n > 0); } },
      ...(live() ? [{ label: t('onLeave'), gap: true, close: true, act: () => { dropNet(); vr.host.again(); } }]
        : [{ label: t('gameType'), more: true, gap: true, act: go('game') }, { label: t('online'), more: true, act: go('online') }]),
      { label: t('scores'), more: true, act: go('scores') },
      { label: t('vrExit'), id: 'exit', gap: true },
    ]);
  }
  // Cambia un ajuste desde fuera de los formularios.
  function set(path, v) {
    put(path, v);
    fit(path);
    save(); applyLook(); applyPlay();
  }
  // Al cambiar de reglas o de modo, el tamaño del tablero es el suyo.
  function fit(path) {
    if (/^game\.(rules|mode|players|team)$/.test(path)) { if (!cfg.game.custom) Object.assign(cfg.game, size(cfg.game)); }
    if (path === 'game.rules' && cfg.game.rules === 'tetris') cfg.game.cols = Math.max(8, cfg.game.cols);
  }

  function changed(el) {
    const path = el.dataset.f, old = get(path);
    let v = el.type === 'checkbox' ? el.checked : el.value;
    if (typeof old === 'number') {
      v = Number(v);
      if (el.value === '' || !Number.isFinite(v)) return;
      if (el.type === 'number') v = Math.min(+el.max, Math.max(+el.min, v));
    }
    put(path, v);
    if (path.startsWith('game.who.') && $('#options').open) match.who[path.at(-1)] = v;
    if (el.nextElementSibling?.tagName === 'OUTPUT') el.nextElementSibling.textContent = v;
    fit(path);
    if (path.startsWith('sound.')) preview = true;
    if (path === 'sound.music') { cfg.sound.on = true; $('#f-sound-on').checked = true; }
    if (path === 'vr.sharp') vr.retry();
    if (path === 'lang') { T.lang = v; labels(); }
    save(); applyLook(); applyPlay();
    if (['game.players', 'game.team', 'game.rules', 'game.custom'].includes(path)) openHome();
    if (['lang', 'colors.preset', 'vr.sharp'].includes(path)) openOptions();
    // La demostración de fondo enseña lo que se está eligiendo.
    if (demo && /^game\.(rules|mode|custom|gemColors)$/.test(path)) start(true);
  }
  document.addEventListener('input', e => {
    const el = e.target;
    if (el.dataset.f && !(el.type === 'number' && e.isTrusted && (+el.value < +el.min || +el.value > +el.max))) changed(el);
    if (el.dataset.color) {
      const c = cfg.colors;
      if (c.preset !== 'custom') { c.custom = T.PRESETS[c.preset].slice(); c.preset = 'custom'; $('#f-colors-preset').value = 'custom'; }
      c.custom[el.dataset.color] = el.value;
      save(); applyLook();
    }
  });
  document.addEventListener('change', e => { const el = e.target; if (el.type === 'number' && el.dataset.f) { changed(el); const now = $(`#${el.id}`); if (now) now.value = get(el.dataset.f); if (demo && /rows|cols/.test(el.id)) start(true); } });

  document.addEventListener('click', e => {
    const el = e.target.closest('button');
    if (!el) return;
    const d = el.dataset;
    if (el.id === 'logo') openHome();
    else if (d.tab) { tab = d.tab; preview = false; openOptions(); $('#options').scrollTop = 0; }
    else if (d.key || d.button) {
      openOptions();
      const now = document.getElementById(el.id);
      now.textContent = t(d.key ? 'pressKey' : 'pressButton');
      now.classList.add('wait');
      now.focus();
      const done = fn => v => { fn(v); save(); setTimeout(openOptions); };
      capture = d.key ? { key: done(v => setKey(d.key, v)) } : {
        button: done(v => { for (const a in cfg.pad.map) cfg.pad.map[a] = cfg.pad.map[a].filter(x => x !== v); cfg.pad.map[d.button] = [v]; }),
        key: () => openOptions(),
      };
    } else if (d.test) padList[d.test]?.rumble(0.9 * cfg.pad.rumble / 100, 0.9 * cfg.pad.rumble / 100, 400);
    else if (d.do) { const home = !!el.closest('#home') && ['options', 'scores', 'help', 'online', 'replays', 'install'].includes(d.do); actions[d.do](el); if (home) fromHome = true; }
  });

  const actions = {
    play() { if (live()) dropNet(); start(); close($('#home')); },
    online: openOnline,
    replays: () => openReplays(),
    togglePlay() { togglePlay(); document.activeElement?.blur(); },
    speed() { rewind.speed = { 1: 2, 2: 4, 4: 8 }[rewind.speed] ?? 1; document.activeElement?.blur(); },
    update() { location.reload(); },
    install() { if (offer) { offer.prompt(); offer = null; } else show($('#help'), `${head(t('install'))}<p>${t('installIos')}</p>`); },
    watchThis() { if (match.pos) askName(); else watch(match.movie); },
    reWatch: el => watch(movies[el.dataset.n].text),
    reShare: el => shareReplay(movies[el.dataset.n].text),
    reKeep(el) { const m = movies[el.dataset.n]; m.keep = !m.keep; saveMovies(); openReplays(); },
    reDelete(el) { movies.splice(el.dataset.n, 1); saveMovies(); openReplays(); },
    reBack: () => openReplays(),
    reFile: () => $('#re-file').click(),
    onCreate: () => openNet(link => link.host()),
    onCancel() { dropNet(); openOnline(); },
    onLeave() { dropNet(); start(true); openHome(); },
    onCopy: el => copy(net.link.code, el),
    onCopyLink: el => copy(inviteLink(), el),
    restart() { start(); document.activeElement?.blur(); },
    resume() { $('#home').close(); pause(false); },
    togglePause() { if (!demo && !rewind) togglePause(); document.activeElement?.blur(); },
    epilogue() { openRewind(); document.activeElement?.blur(); },
    playOn() { playOn(); document.activeElement?.blur(); },
    leaveRewind() { leaveRewind(); document.activeElement?.blur(); },
    stereo: toggle3d,
    async vr() { stereo.set(false, cfg.stereo); await vr.enter(); if (!vr.on && vr.failed) { tab = '3d'; openOptions(); } },
    home: openHome,
    options: openOptions,
    scores: () => showScores(),
    fullscreen,
    help: showHelp,
    close: el => close(el.closest('dialog')),
    async direct() {
      let msg = '';
      try { await pads.askDirect(); } catch { msg = t('directNo'); }
      setTimeout(() => { openOptions(); if (msg) $('#direct-msg').textContent = msg; }, 80);
    },
    reset() {
      const d = defaults(), keep = { game: ['play'], controls: ['input'], pad: ['pad'], colors: ['colors'], video: ['video'], '3d': ['stereo', 'vr'], sound: ['sound'] }[tab];
      for (const k of keep) cfg[k] = d[k];
      save(); applyLook(); applyPlay(); openOptions();
    },
  };

  /* ---------- Repeticiones ---------- */
  const LAST = 10;
  let movies = (store.get('replays') ?? []).filter(m => m && typeof m.text === 'string' && T.Movie.info(m.text));
  function saveMovies() {
    // Si el navegador no tiene sitio, se van las más antiguas que no estén guardadas a mano.
    for (;;) {
      try { localStorage.setItem('tubularix.replays', JSON.stringify(movies)); return true; } catch { const i = movies.findLastIndex(m => !m.keep); if (i < 1) return false; movies.splice(i, 1); }
    }
  }
  const filmed = () => !!match.movie;
  function keepMovie() {
    if (!match.who.some(w => w === 'human')) return;
    const log = live() ? net.session.record() : match.log, text = T.Movie.pack(match, log, { me: mine() });
    if (!text) return;
    match.movie = text;
    movies.unshift({ text, keep: false });
    let n = 0;
    movies = movies.filter(m => m.keep || ++n <= LAST);
    saveMovies();
  }
  function watch(text) {
    const m = T.Movie.load(text);
    if (!m || m.old) return openReplays(t(m ? 'reOld' : 'reBad'));
    if (live()) dropNet();
    clearTimeout(demoTimer);
    demo = false;
    count = 0;
    ({ match, tape } = m);
    match.keep = series();
    rewind = { movie: m, at: tape.start, goal: null, glide: GLIDE, dir: 0, held: 0, index: -1, next: -1, playing: true, speed: 1 };
    pilots = everyone().map(i => match.pilot(i));
    hands.forEach(h => h.clear());
    tape.show(match, tape.start);
    build();
    fromHome = false;
    opened()?.close();
  }
  const movieName = h => modeName(h.cfg) + (h.cfg.rules === 'columns' && T.isTube(h.cfg.mode) ? ` · ${t('rulesColumns')}` : '') + (h.cfg.coop ? ` · ${t('coop')}` : '') + (h.cfg.custom ? ` · ${h.cfg.rows}×${h.cfg.cols}` : '') + (h.epi ? ` · ${t('epilogue')}` : '');
  function openReplays(error = '') {
    const rows = movies.map((m, n) => {
      const h = T.Movie.info(m.text), secs = Math.round((h.ticks * T.TICK) / 1000);
      return `<li><div><b>${esc(movieName(h))}</b><small>${esc(new Date(h.at).toLocaleString(cfg.lang, { dateStyle: 'short', timeStyle: 'short' }))} · ${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, '0')} · ${h.scores.join(' – ')} ${t('score').toLowerCase()}</small></div>
        <div class="acts"><button class="second strong" data-do="reWatch" data-n="${n}">${t('reWatch')}</button>${[['reShare', 'reShare'], ['reKeep', m.keep ? 'reKept' : 'reKeep'], ['reDelete', 'reDelete']].map(([a, l]) => `<button data-do="${a}" data-n="${n}" ${a === 'reKeep' ? `aria-pressed="${m.keep}"` : ''}>${t(l)}</button>`).join('')}</div></li>`;
    }).join('');
    show($('#replays'), `${head(t('replays'))}${error ? `<p class="bad" role="alert">${error}</p>` : ''}${rows ? `<ul class="films">${rows}</ul><p class="note">${t('reNote', LAST)}</p>` : `<p>${t('reNone')}</p>`}
      <h3>${t('reOpen')}</h3><form id="re-form"><button type="button" class="second" data-do="reFile">${t('reFile')}</button><input type="file" id="re-file" accept=".tubularix,.txt,text/plain" hidden><input type="text" id="re-text" autocomplete="off" spellcheck="false" aria-label="${t('rePaste')}" placeholder="${t('rePaste')}"><button class="second">${t('reWatch')}</button></form>`);
    $('#re-form').addEventListener('submit', e => { e.preventDefault(); const text = $('#re-text').value.trim(); if (text) watch(text); });
    $('#re-file').addEventListener('change', async e => { const f = e.target.files[0]; if (f) watch(f.size < 2e6 ? await f.text() : ''); });
  }
  function shareReplay(text) {
    const h = T.Movie.info(text), name = `tubularix-${h.scores.join('-')}.tubularix`, file = () => new File([text], name, { type: 'text/plain' });
    const canSend = (() => { try { return navigator.canShare?.({ files: [file()] }); } catch { return false; } })();
    show($('#replays'), `${head(t('reShare'))}<p>${esc(movieName(h))}</p><p>${t('reShareHelp')}</p><textarea id="on-code" class="film" readonly rows="4" aria-label="${t('onCode')}">${esc(text)}</textarea>
      <div class="buttons">${framed ? '' : `<button class="main" id="re-down">${t('reDownload')}</button>`}${canSend ? `<button class="second" id="re-send">${t('reSend')}</button>` : ''}<button class="second" id="re-copy">${t('onCopy')}</button><button class="second" data-do="reBack">${t('replays')}</button></div>`);
    $('#re-copy').addEventListener('click', e => copy(text, e.currentTarget));
    $('#re-send')?.addEventListener('click', () => navigator.share({ files: [file()] }).catch(() => {}));
    $('#re-down')?.addEventListener('click', () => { const a = document.createElement('a'); a.href = URL.createObjectURL(file()); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); });
  }

  /* ---------- Online ---------- */
  const VERSION = '{{rules}}', RELEASE = '{{release}}', series = () => ({ won: [0, 0], total: [0, 0] });
  const framed = (() => { try { return window.top !== window; } catch { return true; } })();
  const inviteLink = () => (location.protocol.startsWith('http') && !framed ? `${location.href.split('#')[0]}#${net.link.code}` : '');
  const copy = async (text, el) => { try { await navigator.clipboard.writeText(text); el.textContent = t('onCopied'); } catch { const box = $('#on-code'); box.select ? box.select() : getSelection().selectAllChildren(box); } };

  function openNet(go) {
    dropNet();
    const n = (net = { me: 0, session: null, game: 0, key: '', again: [false, false], why: '' });
    const on = f => (...a) => { if (net === n) f(...a); };
    n.link = new T.Link({
      ready: on(refreshOnline),
      stuck: on(() => { n.stuck = true; refreshOnline(); }),
      // Quien se une se presenta; si ya estaba jugando, demuestra con la clave que es el mismo.
      open: on(() => { n.me = 1; n.link.send({ k: 'hi', v: VERSION, key: n.key, got: n.session?.got ?? 0 }); }),
      guest: m => (m.v !== VERSION ? 'version' : n.session && m.key !== n.key ? 'full' : ''),
      welcome: on(m => {
        if (!n.session) { n.key = T.randomKey(); n.keep = series(); propose(); return; }
        n.link.send({ k: 'back', got: n.session.got });
        n.session.resend(m.got);
        if (n.again[0]) n.link.send({ k: 'again', g: n.game });
      }),
      message: on(netReceive),
      lost: on(() => hands.forEach(h => h.clear())),
      dead: on(why => { n.why = why; if (!n.session) refreshOnline(); }),
    });
    go(n.link);
    refreshOnline();
  }
  function dropNet() { const n = net; net = null; n?.link?.close(); }

  // Quien crea la partida decide a qué se juega; la revancha es igual, con otras piezas.
  function propose() {
    const g = net.session ? match.cfg : newConfig({ ...cfg.game, players: 2 });
    const c = T.safeConfig({ ...g, mode: +g.mode, rows: +g.rows, cols: +g.cols, startLevel: +g.startLevel, style: +g.style, gemColors: +g.gemColors, seed: crypto.getRandomValues(new Int32Array(1))[0] });
    net.game++;
    net.link.send({ k: 'start', g: net.game, key: net.key, cfg: c });
    netStart(c);
  }
  function netStart(c) {
    const n = net, { game } = n;
    clearTimeout(demoTimer);
    demo = false;
    match = new T.Match(c);
    match.who = n.me ? ['remote', 'human'] : ['human', 'remote'];
    n.again = [false, false];
    n.session = new T.Session(match, n.me, { send: m => n.link.send({ ...m, g: game }), fail: why => n.link.die(why) });
    prepare(n.keep);
    count = 1500;
    fromHome = false;
    opened()?.close();
  }
  function netReceive(m) {
    const n = net;
    if (m.k === 'bye') return n.link.die('left');
    if (m.k === 'no') return n.link.die(['version', 'full'].includes(m.why) ? m.why : 'bad');
    if (n.me && m.k === 'start') {
      const c = T.safeConfig(m.cfg);
      if (!c || typeof m.key !== 'string' || m.key.length > 40 || m.g !== n.game + 1) return n.link.die('bad');
      if (!n.session) n.keep = series();
      Object.assign(n, { key: m.key, game: m.g });
      return netStart(c);
    }
    if (n.me && m.k === 'back') { if (n.session) n.session.resend(m.got); if (n.again[1]) n.link.send({ k: 'again', g: n.game }); return; }
    if (m.g !== n.game || !n.session) return;     // de la partida anterior
    if (m.k === 'again') { n.again[1 - n.me] = true; rematch(); } else n.session.receive(m);
  }
  function askAgain() {
    if (!net.session.settled || net.again[net.me] || net.why) return;
    net.again[net.me] = true;
    net.link.send({ k: 'again', g: net.game });
    rematch();
  }
  const rematch = () => { if (!net.me && net.again.every(Boolean)) propose(); };

  function netStep(ms) {
    if (net.why) return;
    if (count > 0) { countdown(ms); return; }
    net.session.lag = net.link.lag;
    net.session.advance(ms);
  }
  // En segundo plano no hay fotogramas: un reloj aparte mantiene la conexión y la partida.
  let beatAt = performance.now();
  setInterval(() => { const now = performance.now(), ms = now - beatAt; beatAt = now; if (live() && document.hidden && !vr.on) netStep(ms); }, 250);
  setInterval(() => net?.link.beat(), 1000);
  addEventListener('pagehide', () => net?.link.send({ k: 'bye' }));

  // Avisos propios del juego online sobre cada tablero; null si vale lo de siempre.
  function netMessage(i) {
    const { session, link, why, again } = net, me = match.cfg.coop ? 0 : net.me, ask = net.me;     // `me`: el tablero en el que juego
    if (why) return i === me ? card(t('onEnd'), t(`why_${why}`)) + `<button data-do="onLeave">${t('onBack')}</button>` : '';
    if (link.state === 'lost') return i === me ? card(t('onLost'), t('onRetry')) : '';
    if (session.settled) {
      const { winner } = match.s.result, title = match.cfg.coop ? 'over' : winner === null ? 'draw' : winner === i ? 'win' : 'lose';
      return i !== me ? '' : again[ask] ? card(t(title), t('onAsked')) : card(t(title), tap(again[1 - ask] ? 'onWants' : 'onAgain', cfg.input.keys.restart), 'restart');
    }
    if (match.s.over) return '';
    return session.waiting && !count ? (i === me && !match.cfg.coop ? '' : `<strong>${t('onWait')}</strong>`) : null;
  }

  function refreshOnline() { if (vr.on) { if (!net?.session) vrPage = 'online'; return; } if ($('#online').open || !net?.session) openOnline(); }
  function openOnline() {
    look(!net);
    const g = { ...cfg.game, mode: +cfg.game.mode }, state = net?.link?.state ?? 'new', name = modeName(g) + (g.rules === 'columns' && T.isTube(g.mode) ? ` · ${t('rulesColumns')}` : '') + (g.team === 'coop' ? ` · ${t('coop')}` : '');
    let body;
    if (live()) body = `<p>${t('onGame', name)}</p><button class="second" data-do="onLeave">${t('onLeave')}</button>`;
    else if (state === 'opening' || state === 'joining' || state === 'open') body = `<p class="big" role="status">${t('onOpening')}</p><button class="second" data-do="onCancel" id="on-cancel">${t('onCancel')}</button>`;
    else if (state === 'ready') body = `${net.stuck ? `<p class="bad" role="alert">${t('onStuck')}</p>` : ''}<p>${t('onReady')}</p><p id="on-code" class="code" aria-label="${t('onCode')}">${net.link.code}</p>
        <div class="buttons"><button class="main" data-do="onCopy">${t('onCopy')}</button>${inviteLink() ? `<button class="second" data-do="onCopyLink">${t('onCopyLink')}</button>` : ''}<button class="second" data-do="onCancel">${t('onCancel')}</button></div><p class="note">${t('onGame', name)}</p>`;
    else body = `${newer ? `<button class="main" data-do="update" id="update">${t('newVersion')}</button>` : ''}${net?.why ? `<p class="bad" role="alert">${t(`why_${net.why}`)}</p>` : ''}<p>${t(framed ? 'onBlocked' : 'onIntro')}</p>
        ${framed ? '' : `<div class="online"><div><button class="main" data-do="onCreate" id="on-create">${t('onCreate')}</button><p class="note">${t('onGame', name)}</p></div>
        <form id="on-join"><input id="on-input" type="text" maxlength="9" required autocomplete="off" autocapitalize="characters" spellcheck="false" aria-label="${t('onCode')}" placeholder="${t('onCode')}"><button class="main">${t('onJoin')}</button><p class="note padhint">${t('padType', padName(0))}</p></form></div>`}`;
    show($('#online'), `${head(t('online'))}${body}`);
    $('#on-join')?.addEventListener('submit', e => { e.preventDefault(); const code = $('#on-input').value; openNet(link => link.join(code)); });
  }

  function showHelp() {
    const k = cfg.input.keys, line = p => T.ACTIONS.map(a => `<tr><td>${t(a)}</td><td>${esc(T.keyName(k.p1[a]))}</td><td>${esc(T.keyName(k.p2[a]))}</td><td>${cfg.pad.map[a].map(b => T.PAD_NAMES[b] ?? b).join(' ')}</td></tr>`).join('');
    show($('#help'), `${head(t('help'))}<p>${t('helpTube')}</p><p>${t('helpColumns')}</p><p>${t('helpEpi')}</p>
      <div class="scroll"><table><tr><th></th><th>${t('player1')}</th><th>${t('player2')}</th><th>${t('pad')}</th></tr>${line()}
      <tr><td>${t('pause')}</td><td colspan="2">${esc(T.keyName(k.pause))}</td><td>${cfg.pad.map.pause.map(b => T.PAD_NAMES[b]).join(' ')}</td></tr>
      <tr><td>${t('restartKey')}</td><td colspan="2">${esc(T.keyName(k.restart))}</td><td>${cfg.pad.map.restart.map(b => T.PAD_NAMES[b]).join(' ')}</td></tr>
      <tr><td>${t('musicKey')}</td><td colspan="2">${esc(T.keyName(k.music))}</td><td></td></tr>
      <tr><td>${t('epiKey')}</td><td colspan="2">${esc(T.keyName(k.epilogue))}</td><td>${cfg.pad.map.epilogue.map(b => T.PAD_NAMES[b]).join(' ')}</td></tr></table></div>
      <p>${t('fsHelp')}</p><h3>${t('mouse')}</h3><p>${t('mouseHelp')}</p><h3>${t('about')}</h3><p>${t('version', RELEASE)}</p><p>${t('credits')}</p><p>${t('scoresFrom')}</p><p>${t('contact')}: <a href="mailto:tubularix@gmail.com">tubularix@gmail.com</a></p>
      <p>${t('webs')}:<br><a href="https://tubularix.sourceforge.net/" target="_blank" rel="noopener">tubularix.sourceforge.net</a><br><a href="https://github.com/chesterton/tubularix" target="_blank" rel="noopener">github.com/chesterton/tubularix</a></p>
      <h3>${t('privacy')}</h3><p>${t('privacyHelp')}</p><p class="dedication">${t('dedication')}<span>Miguel</span></p>`);
  }

  /* ---------- Puntuaciones: diez por modo, aparte las de tamaño personalizado ---------- */
  const board = g => `${g.rules}.${g.mode}${g.custom ? '.custom' : ''}${(g.coop ?? isCoop(g)) ? '.coop' : ''}`;
  const rank = score => { const l = scores[board(match.cfg)] ?? [], i = l.findIndex(x => score > x.score); return i >= 0 ? i + 1 : l.length < 10 ? l.length + 1 : 0; };
  function record(pos, name) {
    const { score, level, lines } = match.boards[0].s, key = board(match.cfg), list = (scores[key] ?? []).slice(), r = { name, score, level, lines, at: Date.now() };
    list.splice(pos - 1, 0, r);
    scores[key] = list.slice(0, 10);
    match.s.saved = true;
    store.set('scores', scores);
    Object.defineProperty(scores, 'last', { value: r, configurable: true, enumerable: false });
  }
  function showScores(pos) {
    const g = demo ? cfg.game : match.cfg, key = board(g), list = (scores[key] ?? []).slice(), entry = pos && !match.s.saved;
    const rows = list.map((r, i) => `<tr class="${r === scores.last ? 'me' : ''}"><td>${i + 1}</td><td>${esc(r.name)}</td><td>${+r.score}</td><td>${+r.level}</td><td>${+r.lines}</td><td>${esc(new Date(r.at).toLocaleString(cfg.lang, { dateStyle: 'short', timeStyle: 'short' }))}</td></tr>`).join('');
    show($('#scores'), `${head(t('scores'))}<p>${modeName(g)}${g.rules === 'columns' && T.isTube(g.mode) ? ` · ${t('rulesColumns')}` : ''}${g.custom ? ` · ${t('custom')}` : ''}${(g.coop ?? isCoop(g)) ? ` · ${t('coop')}` : ''}</p>
      ${entry ? `<form class="entry"><input id="hs-name" type="text" maxlength="14" required aria-label="${t('enterName')}" placeholder="${t('enterName')}" value="${esc(cfg.name)}"><button class="main">${t('save')}</button></form><p class="note padhint">${t('padType', padName(0))}</p>` : ''}
      ${list.length ? `<div class="scroll"><table><tr><th></th><th>${t('name')}</th><th>${t('score')}</th><th>${t('level')}</th><th>${t(g.rules === 'columns' ? 'jewels' : 'lines')}</th><th>${t('date')}</th></tr>${rows}</table></div>` : `<p class="note">${t('noScores')}</p>`}`);
    if (entry) {
      $('#hs-name').select();
      $('.entry').addEventListener('submit', e => {
        e.preventDefault();
        cfg.name = $('#hs-name').value.trim() || '?';
        record(pos, cfg.name);
        save();
        showScores();
      });
    }
  }

  /* ---------- Arranque ---------- */
  T.lang = cfg.lang;
  T.debug = { navigate, stereo, vr, get match() { return match; }, get cfg() { return cfg; }, get seats() { return seats; }, get tape() { return tape; }, get rewind() { return rewind; }, get net() { return net; }, get movies() { return movies; }, get scores() { return scores; }, pads, get shake() { return shake; } };
  start(true);
  openHome();
  // Enlace de invitación: tubularix.html#CÓDIGO
  if (/^#[A-Za-z0-9]{6}$/.test(location.hash) && !framed) { const code = location.hash.slice(1); history.replaceState(null, '', location.pathname + location.search); openOnline(); fromHome = true; openNet(link => link.join(code)); }
  requestAnimationFrame(frame);
})();
