/* Entrada: teclado, mandos (Gamepad API) y DualSense directo por WebHID.
   Todo acaba en press(jugador, acción) / release(jugador, acción). */
(() => {
  const T = Tubularix;
  const ACTIONS = ['left', 'right', 'down', 'drop', 'rotateCC', 'rotateC'];

  const DEFAULT_KEYS = {
    pause: 'KeyP', restart: 'KeyR', music: 'KeyM', epilogue: 'KeyE',
    p1: { left: 'ArrowLeft', right: 'ArrowRight', down: 'ArrowDown', drop: 'KeyB', rotateCC: 'ArrowUp', rotateC: 'Space' },
    p2: { left: 'KeyA', right: 'KeyD', down: 'KeyS', drop: 'KeyX', rotateCC: 'KeyW', rotateC: 'KeyQ' },
  };
  // Índices del mapa "standard" de la Gamepad API.
  const DEFAULT_PAD = { left: [14], right: [15], down: [13], drop: [2, 3], rotateCC: [1, 12, 4], rotateC: [0, 5], pause: [9], restart: [8], epilogue: [6] };
  const SONY_NAMES = ['✕', '○', '□', '△', 'L1', 'R1', 'L2', 'R2', 'Create', 'Options', 'L3', 'R3', '↑', '↓', '←', '→', 'PS', 'Touchpad'];
  const XBOX_NAMES = ['A', 'B', 'X', 'Y', 'LB', 'RB', 'LT', 'RT', 'View', 'Menu', 'L3', 'R3', '↑', '↓', '←', '→', 'Xbox', ''];
  const DECK_NAMES = ['A', 'B', 'X', 'Y', 'L1', 'R1', 'L2', 'R2', 'View', 'Menu', 'L3', 'R3', '↑', '↓', '←', '→', 'Steam', ''];
  const namesOf = id => (/28de|steam/i.test(id) ? DECK_NAMES : /045e|x-?box|xinput/i.test(id) ? XBOX_NAMES : SONY_NAMES);

  const keyName = code => ({ Space: '␣', ArrowLeft: '←', ArrowRight: '→', ArrowUp: '↑', ArrowDown: '↓' })[code] ?? code.replace(/^(Key|Digit)/, '').replace('Numpad', 'Num ');

  /* La repetición del original: solo se repite la última tecla pulsada entre mover y girar,
     tras `delay` ms y luego `rate` veces por segundo. */
  class Hands {
    constructor(settings) { this.cfg = settings; this.held = null; this.wait = 0; }
    repeats(a) { return a === 'left' || a === 'right' ? this.cfg.repeatMove : this.cfg.repeatRotate; }
    do(b, a) { a === 'left' ? b.move(-1) : a === 'right' ? b.move(1) : b.rotate(a === 'rotateC' ? 1 : -1); }
    press(b, a) {
      if (b.s.state !== 'started') return;
      if (a === 'down') b.speedUp();
      else if (a === 'drop') b.drop();
      else { this.held = a; this.wait = this.cfg.repeatDelay; this.do(b, a); }
    }
    release(b, a) {
      if (a === 'down') b.restoreSpeed();
      else if (a === this.held) this.held = null;
    }
    tick(b, ms) {
      if (!this.held || !this.repeats(this.held) || b.s.state !== 'started') return;
      this.wait -= ms;
      while (this.wait <= 0) { this.wait += 1000 / this.cfg.repeatRate; this.do(b, this.held); }
    }
    clear() { this.held = null; }
  }

  /* ---------- DualSense por WebHID ----------
     Chrome no sabe hacer vibrar el DualSense en todos los sistemas, así que se puede hablar
     con él directamente. Formato de los informes: drivers/hid/hid-playstation.c de Linux. */
  const SONY = 0x054c, DUALSENSE = [0x0ce6, 0x0df2];

  const crc32 = bytes => {
    let c = ~0;
    for (const b of bytes) { c ^= b; for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (0xedb88320 & -(c & 1)); }
    return ~c >>> 0;
  };

  const rumbleReport = (bluetooth, strong, weak, seq = 0) => {
    const common = new Uint8Array(47);
    common[0] = 0x03;                                   // vibración compatible + selección de hápticos
    common[2] = weak;                                   // motor derecho
    common[3] = strong;                                 // motor izquierdo
    if (!bluetooth) return { id: 0x02, data: common };
    const data = new Uint8Array(77);
    data[0] = (seq & 15) << 4;
    data[1] = 0x10;
    data.set(common, 2);
    const crc = crc32([0xa2, 0x31, ...data.subarray(0, 73)]);
    new DataView(data.buffer).setUint32(73, crc, true);
    return { id: 0x31, data };
  };

  // Informe de entrada → botones y ejes con el mapa "standard".
  const parseReport = (id, v) => {
    let at, simple = false;
    if (id === 0x31) at = 1;
    else if (id === 0x01 && v.byteLength >= 40) at = 0;
    else if (id === 0x01) { at = 0; simple = true; }
    else return null;
    const u = i => v.getUint8(at + i), axis = i => u(i) / 127.5 - 1;
    const [b0, b1, b2] = simple ? [u(4), u(5), u(6)] : [u(7), u(8), u(9)];
    const [l2, r2] = simple ? [u(7), u(8)] : [u(4), u(5)], hat = b0 & 15, on = x => !!x;
    return {
      axes: [axis(0), axis(1), axis(2), axis(3)],
      buttons: [b0 & 0x20, b0 & 0x40, b0 & 0x10, b0 & 0x80, b1 & 1, b1 & 2, l2 > 40, r2 > 40, b1 & 0x10, b1 & 0x20, b1 & 0x40, b1 & 0x80,
        hat === 7 || hat <= 1, hat >= 3 && hat <= 5, hat >= 5 && hat <= 7, hat >= 1 && hat <= 3, b2 & 1, b2 & 2].map(on),
    };
  };

  class HidPad {
    constructor(device) {
      this.device = device;
      this.name = 'DualSense';
      this.direct = true;
      this.state = { axes: [0, 0, 0, 0], buttons: Array(18).fill(false) };
      this.seq = 0;
      // Por Bluetooth el mando anuncia el informe de salida 0x31.
      this.bluetooth = device.collections.some(c => c.outputReports?.some(r => r.reportId === 0x31));
      device.addEventListener('inputreport', e => { this.state = parseReport(e.reportId, e.data) ?? this.state; });
    }
    async send(strong, weak) {
      const r = rumbleReport(this.bluetooth, strong, weak, this.seq++);
      try { await this.device.sendReport(r.id, r.data); return true; } catch { return false; }
    }
    rumble(strong, weak, ms) {
      clearTimeout(this.stop);
      this.stop = setTimeout(() => this.send(0, 0), ms);
      return this.send(Math.round(strong * 255), Math.round(weak * 255));
    }
  }

  class Pads {
    constructor() {
      this.hid = [];
      this.before = new Map();
      this.onChange = () => {};
      for (const e of ['gamepadconnected', 'gamepaddisconnected']) addEventListener(e, () => this.onChange(e));
      if (this.canDirect) {
        navigator.hid.getDevices().then(d => d.forEach(x => this.open(x))).catch(() => {});
        navigator.hid.addEventListener('disconnect', e => { this.hid = this.hid.filter(p => p.device !== e.device); this.onChange('gamepaddisconnected'); });
      }
    }
    get canDirect() { return !!navigator.hid; }

    async open(device) {
      if (device.vendorId !== SONY || !DUALSENSE.includes(device.productId) || this.hid.some(p => p.device === device)) return false;
      if (!device.collections.some(c => c.usagePage === 1 && c.usage === 5)) return false;
      if (!device.opened) await device.open();
      this.hid.push(new HidPad(device));
      this.onChange('gamepadconnected');
      return true;
    }
    // Hay que llamarla desde un clic: el navegador pregunta qué mando usar.
    async askDirect() {
      const found = await navigator.hid.requestDevice({ filters: DUALSENSE.map(productId => ({ vendorId: SONY, productId })) });
      let ok = false;
      for (const d of found) ok = (await this.open(d)) || ok;
      return ok;
    }

    // Mandos en orden de conexión. Si un DualSense se usa por WebHID, se ignora su copia de la Gamepad API.
    list() {
      let api = [];
      try { api = [...navigator.getGamepads()].filter(p => p?.connected); } catch { /* bloqueado por la página que nos incrusta */ }
      if (this.hid.length) api = api.filter(p => !/(054c|sony).*(0ce6|0df2|dualsense)|dualsense/i.test(p.id));
      return [
        ...this.hid.map((p, i) => ({ key: `hid${i}`, name: p.name, names: SONY_NAMES, state: p.state, rumble: (...a) => p.rumble(...a), canRumble: true })),
        ...api.map(p => ({
          key: `pad${p.index}`, names: namesOf(p.id), name: p.id.replace(/\s*\(.*$/, '') || p.id, canRumble: !!p.vibrationActuator?.playEffect,
          state: { axes: p.axes, buttons: p.buttons.map(b => b.pressed) },
          rumble: (strong, weak, ms) => p.vibrationActuator?.playEffect?.('dual-rumble', { startDelay: 0, duration: ms, strongMagnitude: strong, weakMagnitude: weak })
            .then(r => r === 'complete' || r === 'preempted', () => false) ?? Promise.resolve(false),
        })),
      ];
    }

    // Compara con el fotograma anterior y avisa de lo que cambia. Los joysticks valen como cruceta.
    poll(emit) {
      const list = this.list();
      list.forEach((pad, n) => {
        const { axes, buttons } = pad.state, now = buttons.slice(), dead = 0.55, was = this.before.get(pad.key) ?? [];
        const stick = i => (was[i] ? 0.4 : dead);
        now[14] ||= axes[0] < -stick(14); now[15] ||= axes[0] > stick(15);
        now[12] ||= axes[1] < -0.7; now[13] ||= axes[1] > stick(13);
        for (let i = 0; i < now.length; i++) if (!!now[i] !== !!was[i]) emit(n, i, !!now[i], pad);
        this.before.set(pad.key, now);
      });
      return list;
    }
  }

  Object.assign(T, { ACTIONS, DEFAULT_KEYS, DEFAULT_PAD, PAD_NAMES: SONY_NAMES, keyName, Hands, Pads, dualsense: { crc32, rumbleReport, parseReport } });
})();
