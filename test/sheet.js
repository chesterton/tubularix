const { chromium } = require('/opt/node-tools/node_modules/playwright'), fs = require('fs');
(async () => { const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1500, height: 1290 } });
  const im = process.argv.slice(3).map(f => `<img style="width:740px" src="data:image/png;base64,${fs.readFileSync(f).toString('base64')}">`).join(' ');
  await p.setContent(`<body style="margin:0;background:#888">${im}`); await p.screenshot({ path: process.argv[2] }); await b.close(); })();
