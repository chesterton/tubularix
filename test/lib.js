const { chromium } = require('/opt/node-tools/node_modules/playwright');
exports.run = async (opts, fn) => {
  const b = await chromium.launch(), c = await b.newContext({ viewport: { width: 1280, height: 720 }, locale: 'es-ES', ...opts }), p = await c.newPage(), errs = [];
  p.on('pageerror', e => errs.push(e.stack)); p.on('console', m => m.type() === 'error' && errs.push(m.text()));
  p.setDefaultTimeout(5000);
  if (opts.init) await p.addInitScript(opts.init);
  await p.goto('file:///tmp/work/tubularix.html');
  const ok = (name, v, extra = '') => console.log(v ? 'ok  ' : 'FALLO', name, extra);
  p.set = f => p.evaluate(f);
  await fn(p, ok); console.log(errs.length ? 'ERRORES ' + errs.join('\n') : 'sin errores de consola'); await b.close();
};
