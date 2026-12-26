// Aspecto en VR, para mirarlo. node looks.js salida "forma,estilo,redondo,colores,modo,reglas[,suceso]" ...
const { chromium } = require('/opt/node-tools/node_modules/playwright'),[,,out,...list]=process.argv;
(async()=>{const b=await chromium.launch({args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']}),p=await b.newPage({viewport:{width:900,height:900}});
await p.addInitScript({path:'/tmp/work/npm/node_modules/iwer/build/iwer.min.js'});
await p.addInitScript(()=>{const d=new IWER.XRDevice(IWER.metaQuest3,{stereoEnabled:false});d.installRuntime({forceInstall:true});d.position.set(0,1.5,0);window.dev=d;});
p.on('pageerror',e=>console.log(e.stack));p.on('console',m=>/error|warning/.test(m.type())&&!/ReadPixels/.test(m.text())&&console.log(m.text().slice(0,600)));
await p.goto('file:///tmp/work/tubularix.html');await p.waitForTimeout(400);
const r=await p.evaluate(async list=>{const D=Tubularix.debug,V=D.vr,w=ms=>new Promise(r=>setTimeout(r,ms));await V.enter();await w(300);V.buttons=()=>{};const out=[];
let want=null;const old=V.frame.bind(V);V.frame=f=>{old(f);if(want){const g=V.gl,W=g.drawingBufferWidth,H=g.drawingBufferHeight,n=W,a=new Uint8Array(n*n*4);g.bindFramebuffer(g.FRAMEBUFFER,null);g.readPixels(0,0,n,n,g.RGBA,g.UNSIGNED_BYTE,a);const c=document.createElement('canvas');c.width=c.height=n;const x=c.getContext('2d'),i=x.createImageData(n,n);i.data.set(a);for(let y=0;y<n;y++)i.data.set(a.subarray((n-1-y)*n*4,(n-y)*n*4),y*n*4);x.putImageData(i,0,0);const k=want;want=null;k(c.toDataURL().split(',')[1]);}};
for(const l of list){const [shape,look,round,preset,mode,rules,ev]=l.split(','),c=D.cfg;Object.assign(c.video,{shape,look,round:round==='1'});c.colors.preset=preset;Object.assign(c.game,{mode:+mode,rules,custom:false,players:ev==='coop'?2:1,team:'coop'});window.dispatchEvent(new KeyboardEvent('keydown',{code:'KeyR'}));V.host.again();await w(1900);
const seat=D.seats[0],s=D.match.boards[0].s,{rows,cols}=s;for(let r=rows-6;r<rows;r++)for(let q=0;q<cols;q++)s.grid[r*cols+q]=(q*7+r*3)%5&&(q+r)%6?1+(q+r)%7:0;
if(ev==='luz'){for(let q=0;q<cols;q++)s.grid[(rows-1)*cols+q]=1+q%7;const v=seat.view;v.react({type:'clear',cells:[...Array(cols).keys()].map(q=>(rows-1)*cols+q),n:1,points:40});v.react({type:'remove',cells:[...Array(cols).keys()].map(q=>(rows-1)*cols+q),fall:s.grid.map(()=>0)});v.react({type:'drop',from:0,to:9});}
await w(ev==='luz'?130:350);out.push(await new Promise(r=>want=r));}
return out;},list);
r.forEach((d,i)=>require('fs').writeFileSync(`${out}${i}.png`,Buffer.from(d,'base64')));await b.close();})();
