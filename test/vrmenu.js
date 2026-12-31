// Menú de la VR: joystick, puntero, gatillo, partida nueva y salir. Capturas en /tmp/work/mn*.png.
const { chromium } = require('/opt/node-tools/node_modules/playwright');
(async()=>{const b=await chromium.launch({args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']}),p=await b.newPage({viewport:{width:1100,height:1000},locale:'es-ES'});
const ok=(n,v,x='')=>console.log(v?'ok  ':'FALLO',n,x);
await p.addInitScript({path:'/tmp/work/npm/node_modules/iwer/build/iwer.min.js'});
await p.addInitScript(()=>{const d=new IWER.XRDevice(IWER.metaQuest3,{stereoEnabled:false});d.installRuntime({forceInstall:true});d.position.set(0,1.5,0);window.dev=d;});
p.on('pageerror',e=>console.log(e.stack));p.on('console',m=>/error|warning/.test(m.type())&&!/ReadPixels/.test(m.text())&&console.log(m.text().slice(0,600)));
await p.goto('file:///tmp/work/tubularix.html');await p.waitForTimeout(400);
const btn=async(i)=>{await p.evaluate(i=>dev.controllers.right.updateButtonValue(i,1),i);await p.waitForTimeout(130);await p.evaluate(i=>dev.controllers.right.updateButtonValue(i,0),i);await p.waitForTimeout(130);};
const stick=async(x,y)=>{await p.evaluate(([x,y])=>dev.controllers.right.updateAxes('thumbstick',x,y),[x,y]);await p.waitForTimeout(110);await p.evaluate(()=>dev.controllers.right.updateAxes('thumbstick',0,0));await p.waitForTimeout(110);};
const get=e=>p.evaluate(`(()=>{const D=Tubularix.debug,V=D.vr,c=D.cfg;return ${e}})()`);
await p.evaluate(()=>{Tubularix.debug.vr.enter();dev.controllers.right.position.set(.3,1.2,-.2);dev.controllers.left.position.set(-.3,1.2,-.2);dev.controllers.left.quaternion.set(0,0,0,1);});await p.waitForTimeout(2300);
await p.evaluate(()=>{const s=Tubularix.debug.match.boards[0].s,{rows,cols}=s;for(let r=rows-5;r<rows;r++)for(let q=0;q<cols;q++)s.grid[r*cols+q]=(q*7+r*3)%5?1+(q+r)%7:0;});
await btn('squeeze');ok('pausa con menú',await get('D.match.paused&&V.showing'));await p.waitForTimeout(200);await p.screenshot({path:'/tmp/work/mn0.png'});
await stick(0,1);await stick(-1,0);ok('cambia la forma',await get('c.video.shape')==='morph',await get('c.video.shape'));
await stick(0,1);for(let i=0;i<5;i++)await stick(1,0);ok('cambia los colores',await get('c.colors.preset')==='neon',await get('c.colors.preset'));await p.waitForTimeout(200);await p.screenshot({path:'/tmp/work/mn1.png'});
// apuntar con el mando a la fila 3 (estilo)
await p.evaluate(()=>{const V=Tubularix.debug.vr,m=V.board,r=V.plan.spots[3],h=V.menu.high,y=(.5-(r[1]+r[3]/2)/760)*h,t=[0,1,2].map(i=>m[12+i]+m[4+i]*y),c=dev.controllers.right,o=[.1,-.3,-.1],d=t.map((v,i)=>v-o[i]),l=Math.hypot(...d),u=d.map(v=>v/l);o[1]+=0;c.position.set(o[0],o[1]+1.6,o[2]);const w=1-u[2],q=[u[1],-u[0],0,w],k=Math.hypot(...q);c.quaternion.set(q[0]/k,q[1]/k,0,w/k);});
await p.waitForTimeout(250);ok('apuntar elige la fila',await get('V.row')===3,await get('V.row+" "+V.aimed'));await btn('trigger');ok('gatillo en la mitad izquierda: estilo anterior',await get('c.video.look')==='classic');await p.waitForTimeout(150);await p.screenshot({path:'/tmp/work/mn2.png'});
await p.evaluate(()=>dev.controllers.right.quaternion.set(0,0,0,1));await p.waitForTimeout(100);
const go=async id=>{for(let i=0;i<24&&!await get(`V.list()[V.row]?.label===${JSON.stringify(id)}`);i++)await stick(0,1);};
await go('Música');ok('música: se oye al elegirla',await get('V.tuning'));await stick(1,0);ok('música cambia',await get('c.sound.music')!=='tunnel');
await go('Tipo de juego');await btn('trigger');await go('Modo de juego');await stick(1,0);ok('modo',await get('c.game.mode')==1);await go('Empezar una nueva');const was=await get('(window.m0=D.match,1)');await btn('trigger');ok('partida nueva',await get('D.match!==window.m0&&!D.match.paused&&D.match.boards[0].s.mode===1'));
await p.waitForTimeout(1700);await btn('squeeze');await btn('trigger');ok('gatillo sigue continuando',await get('!D.match.paused'));
await p.evaluate(()=>{const D=Tubularix.debug,s=D.match.boards[0].s;for(let i=0;i<s.grid.length;i++)s.grid[i]=(i%s.cols)?1+i%7:0;});for(let i=0;i<30&&!await get('V.host.over');i++){await btn('trigger');}
await p.waitForTimeout(900);ok('fin',await get('V.host.over'));await p.screenshot({path:'/tmp/work/mn3.png'});await btn('squeeze');ok('menú al terminar',await get('V.showing'));
ok('se guarda',(await p.evaluate(()=>JSON.parse(localStorage['tubularix.settings']))).video.shape==='morph');
await go('Salir de la realidad virtual');await btn('trigger');ok('salir',await get('!V.on'));await b.close();})();
