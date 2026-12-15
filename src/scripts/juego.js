import { PHOTOS } from './fotos.js';

// Puntos de enganche para el modo en línea (ver online.js). Sin sala no hacen nada.
export const hooks={guest:false,canGrab:()=>true,grab(){},moving(){},release:()=>false,dropped(){},busy:()=>false,color:()=>null,changed(){},newGame(){}};
const $=id=>document.getElementById(id),cv=$('mesa'),ctx=cv.getContext('2d');
let cur=0,amb=[];
const KEY=()=>'encaja-v3-'+cur;
let img=new Image(),target=128,cols,rows,BW,BH,cw,ch,hz,vt,pieces=[],W,H,bx,by;
let view={k:1,x:0,y:0},vw=0,vh=0,drag=null,pan=null,pinch=null,pointers=new Map(),elapsed=0,running=false,done=false,fx=[],sound=true,ac=null,doneAt=0,msgStep=0,askAgain=0;

const fmt=t=>Math.floor(t/60)+':'+String(t%60).padStart(2,'0');
const say=t=>$('msg').textContent=t;

function path(e){const p=new Path2D(),c=[[0,0],[cw,0],[cw,ch],[0,ch]];p.moveTo(0,0);
 for(let i=0;i<4;i++){const a=c[i],b=c[(i+1)%4],dx=b[0]-a[0],dy=b[1]-a[1],k=e[i];
  if(!k){p.lineTo(b[0],b[1]);continue}
  const q=(t,v)=>[a[0]+dx*t+dy*v*k,a[1]+dy*t-dx*v*k];
  [[[.35,0],[.45,.02],[.4,.09]],[[.3,.26],[.7,.26],[.6,.09]],[[.55,.02],[.65,0],[1,0]]].forEach(z=>p.bezierCurveTo(...q(...z[0]),...q(...z[1]),...q(...z[2])))}
 p.closePath();return p}

function dims(){const a=img.width/img.height,ca=Math.max(.5,Math.min(2.2,a));
 rows=Math.max(2,Math.round(Math.sqrt(target/ca)));cols=Math.max(2,Math.ceil(target/rows));
 document.querySelectorAll('[data-n]').forEach(b=>{const t=+b.dataset.n,r=Math.max(2,Math.round(Math.sqrt(t/ca))),n=r*Math.max(2,Math.ceil(t/r));b.textContent=n});
 BW=Math.sqrt(720000*ca);BH=BW/ca;cw=BW/cols;ch=BH/rows}

function cut(){
 const m=Math.max(cw,ch)*.3,ca=BW/BH;let sw=img.width,sh=img.height;if(sw/sh>ca)sw=sh*ca;else sh=sw/ca;
 const sx=(img.width-sw)/2,sy=(img.height-sh)/2;
 pieces=[];
 for(let r=0;r<rows;r++)for(let c=0;c<cols;c++){
  const e=[r?-hz[r-1][c]:0,c<cols-1?vt[r][c]:0,r<rows-1?hz[r][c]:0,c?-vt[r][c-1]:0],p=path(e);
  const o=document.createElement('canvas');o.width=Math.ceil((cw+2*m)*2);o.height=Math.ceil((ch+2*m)*2);
  const g=o.getContext('2d');g.scale(2,2);g.translate(m,m);
  g.save();g.clip(p);g.drawImage(img,sx,sy,sw,sh,-c*cw,-r*ch,BW,BH);g.restore();
  g.lineWidth=1.2;g.strokeStyle='rgba(0,0,0,.55)';g.stroke(p);
  g.save();g.clip(p);g.translate(1,1);g.strokeStyle='rgba(255,255,255,.5)';g.stroke(p);g.restore();
  const i=pieces.length;pieces.push({i,r,c,m,p,o,x:0,y:0,g:i,locked:false,z:i})}}

function world(){
 const ar=Math.max(.55,Math.min(1.8,vw/vh)),cell=Math.max(cw,ch),A=(BW+80)*(BH+80)+rows*cols*(cell*1.6)**2*1.1;
 W=Math.max(BW+100,Math.sqrt(A*ar));H=Math.max(BH+100,A/W);bx=(W-BW)/2;by=ar<1?40:(H-BH)/2}

function scatter(list){
 let st=Math.max(cw,ch)*1.7,slots;
 do{slots=[];const nx=Math.floor((W-20)/st),ny=Math.floor((H-20)/st),gx=(W-20)/nx,gy=(H-20)/ny;
  for(let j=0;j<ny;j++)for(let i=0;i<nx;i++){const x=10+i*gx+(gx-cw)/2,y=10+j*gy+(gy-ch)/2;
   if(x+cw<bx-ch*.3||x>bx+BW+cw*.3||y+ch<by-ch*.3||y>by+BH+ch*.3)slots.push([x,y])}
  st*=.96}while(slots.length<list.length&&st>20);
 slots.sort(()=>Math.random()-.5);list.forEach((p,i)=>{[p.x,p.y]=slots[i]})}

const newEdges=(a,b)=>Array.from({length:a},()=>Array.from({length:b},()=>Math.random()<.5?1:-1));

function start(){
 dims();hz=newEdges(rows-1,cols);vt=newEdges(rows,cols-1);cut();world();scatter(pieces);
 pieces.forEach(p=>p.z=Math.random());elapsed=0;running=false;done=false;doneAt=0;fx=[];amb=[];msgStep=0;drag=null;
 $('win').hidden=true;say('Une piezas donde quieras o llévalas al tablero. La rueda o dos dedos acercan la mesa.');fit();update();hooks.newGame();save()}

function save(){if(hooks.guest)return;hooks.changed();if(cur<0||!pieces.length)return;try{localStorage.setItem('encaja-cur',cur);localStorage.setItem(KEY(),JSON.stringify({target,hz,vt,W,H,bx,by,elapsed,done,p:pieces.map(p=>[Math.round(p.x*10)/10,Math.round(p.y*10)/10,p.g,p.locked?1:0])}))}catch(e){}}
function restore(){try{const s=JSON.parse(localStorage.getItem(KEY()));if(!s||s.done)return false;
 target=s.target;dims();hz=s.hz;vt=s.vt;cut();if(s.p.length!==pieces.length)return false;
 ({W,H,bx,by,elapsed}=s);s.p.forEach((a,i)=>Object.assign(pieces[i],{x:a[0],y:a[1],g:a[2],locked:!!a[3]}));
 running=false;done=false;fx=[];amb=[];drag=null;$('win').hidden=true;
 const n=pieces.filter(p=>p.locked).length;msgStep=Math.min(3,Math.floor(4*n/pieces.length));
 fit();update();say('Seguimos donde te quedaste.');hooks.newGame();return true}catch(e){return false}}

function fit(){const k=Math.min(vw/W,vh/H);view={k,x:(vw-W*k)/2,y:(vh-H*k)/2}}
function zoomAt(f,sx,sy){const min=Math.min(vw/W,vh/H)*.8,k=Math.max(min,Math.min(3,view.k*f)),r=k/view.k;view={k,x:sx-(sx-view.x)*r,y:sy-(sy-view.y)*r}}
function resize(){const w=$('wrap').clientWidth,top=$("wrap").getBoundingClientRect().top+scrollY,h=Math.max(420,innerHeight-top-12);
 if(w===vw&&h===vh)return;vw=w;vh=h;const d=devicePixelRatio||1;cv.width=w*d;cv.height=h*d;cv.style.width=w+'px';cv.style.height=h+'px';if(W)fit()}

function update(){const n=pieces.filter(p=>p.locked).length;$('count').textContent=n+'/'+pieces.length;$('fill').style.width=100*n/pieces.length+'%';$('time').textContent=fmt(Math.floor(elapsed));
 document.querySelectorAll('[data-n]').forEach(b=>b.setAttribute('aria-pressed',+b.dataset.n===target));$('sound').setAttribute('aria-pressed',sound)}

function tone(f,t,d,v,type){if(!sound)return;try{ac=ac||new AudioContext();ac.resume();const o=ac.createOscillator(),g=ac.createGain(),a=ac.currentTime+t;o.type=type||'sine';o.frequency.value=f;g.gain.setValueAtTime(v,a);g.gain.exponentialRampToValueAtTime(.001,a+d);o.connect(g).connect(ac.destination);o.start(a);o.stop(a+d)}catch(e){}}
function burst(x,y,n,sp){for(let i=0;i<n;i++){const a=Math.random()*7,v=sp*(.3+Math.random());fx.push({x,y,vx:Math.cos(a)*v,vy:Math.sin(a)*v-sp*.4,t:1,c:['#ffc857','#f0599c','#fff','#8ce9ff'][i%4],s:3+Math.random()*5})}}

function draw(now){
 const d=devicePixelRatio||1;ctx.setTransform(d,0,0,d,0,0);ctx.clearRect(0,0,vw,vh);
 if(!pieces.length)return;
 ctx.translate(view.x,view.y);ctx.scale(view.k,view.k);
 ctx.fillStyle='rgba(0,0,0,.28)';ctx.fillRect(bx,by,BW,BH);
 ctx.strokeStyle='rgba(255,200,87,.8)';ctx.lineWidth=3;ctx.strokeRect(bx,by,BW,BH);
 const lifted=drag?pieces[drag.id0].g:-1;
 [...pieces].sort((a,b)=>(b.locked-a.locked)||(a.z-b.z)).forEach(p=>{const up=p.g===lifted;
  if(!p.locked){ctx.fillStyle=up?'rgba(0,0,0,.35)':'rgba(0,0,0,.25)';const o=up?10:3;ctx.translate(p.x+o,p.y+o);ctx.fill(p.p);ctx.translate(-p.x-o,-p.y-o)}
  ctx.drawImage(p.o,p.x-p.m,p.y-p.m,p.o.width/2,p.o.height/2);
  if(p.flash>0){ctx.translate(p.x,p.y);ctx.fillStyle=`rgba(255,240,180,${p.flash*.6})`;ctx.fill(p.p);ctx.translate(-p.x,-p.y);p.flash-=.035}
  const col=hooks.color(p.i);if(col){ctx.translate(p.x,p.y);ctx.strokeStyle=col;ctx.lineWidth=3;ctx.stroke(p.p);ctx.translate(-p.x,-p.y)}});
 if(done&&cur>=0)ambient(now);
 fx=fx.filter(f=>f.t>0);fx.forEach(f=>{f.x+=f.vx;f.y+=f.vy;f.vy+=.12;f.t-=.016;ctx.globalAlpha=Math.max(0,f.t);ctx.fillStyle=f.c;ctx.fillRect(f.x,f.y,f.s,f.s)});ctx.globalAlpha=1;
 if(done&&now-doneAt<6000&&Math.random()<.08)burst(bx+Math.random()*BW,by+Math.random()*BH*.6,30,5)}

function ambient(now){const k=PHOTOS[cur][2],r=Math.random;
 if(amb.length<(k==='mist'?40:k==='rain'?140:70))amb.push({x:r(),y:k==='drops'?.72:k==='mist'?.72+r()*.2:r()*.2,vx:(r()-.5)*.004,vy:k==='drops'?-.004-r()*.006:k==='rain'?.02+r()*.01:k==='mist'?-.0006-r()*.001:.0015+r()*.002,t:r()*7,life:1});
 ctx.save();ctx.beginPath();ctx.rect(bx,by,BW,BH);ctx.clip();
 amb=amb.filter(a=>{a.x+=a.vx+(k==='leaves'||k==='snow'?Math.sin(now/600+a.t)*.0012:0);a.y+=a.vy;if(k==='drops'){a.vy+=.00025;a.life-=.018}if(k==='mist')a.life-=.006;
  const X=bx+(k==='drops'?.55+a.x*.45:a.x)*BW,Y=by+a.y*BH;ctx.beginPath();
  if(k==='rain'){ctx.strokeStyle='rgba(210,225,255,.45)';ctx.lineWidth=1.5;ctx.moveTo(X,Y);ctx.lineTo(X-3,Y+16);ctx.stroke()}
  else if(k==='leaves'){ctx.fillStyle=a.t>3.5?'#d99a3d':'#a8702c';ctx.ellipse(X,Y,6,3,now/500+a.t,0,7);ctx.fill()}
  else if(k==='mist'){ctx.fillStyle=`rgba(255,255,255,${.1*Math.sin(a.life*3.14)})`;ctx.arc(X,Y,45,0,7);ctx.fill()}
  else{ctx.fillStyle='rgba(255,255,255,.85)';ctx.arc(X,Y,k==='drops'?2+a.t/3:1.5+a.t/3,0,7);ctx.fill()}
  return a.y<1&&a.life>0});ctx.restore()}

let last=performance.now();
function loop(now){const dt=Math.min(1,(now-last)/1000);last=now;
 if(running){const a=Math.floor(elapsed);elapsed+=dt;if(Math.floor(elapsed)!==a)$('time').textContent=fmt(a+1)}
 draw(now);requestAnimationFrame(loop)}

const NEAR=()=>Math.min(cw,ch)*.25;
function move(g,dx,dy){pieces.forEach(p=>{if(p.g===g){p.x+=dx;p.y+=dy}})}
function neighbours(p){return[[0,1],[0,-1],[1,0],[-1,0]].map(([dr,dc])=>{const r=p.r+dr,c=p.c+dc;return r>=0&&r<rows&&c>=0&&c<cols?pieces[r*cols+c]:null}).filter(Boolean)}
function join(a,b){const from=b.g,locked=a.locked||b.locked;pieces.forEach(p=>{if(p.g===from)p.g=a.g});pieces.forEach(p=>{if(p.g===a.g)p.locked=locked})}

function release(){
 const i=drag.id0;drag=null;if(hooks.release(i))return;settle(i)}
function settle(i){
 const lead=pieces[i];let g=lead.g,joined=false;
 const tx=bx+lead.c*cw,ty=by+lead.r*ch;
 if(Math.hypot(lead.x-tx,lead.y-ty)<NEAR()){move(g,tx-lead.x,ty-lead.y);pieces.forEach(p=>{if(p.g===g){p.locked=true;p.flash=1}});joined=true}
 let again=true;
 while(again){again=false;
  for(const p of pieces.filter(q=>q.g===lead.g))for(const q of neighbours(p)){
   if(q.g===p.g||hooks.busy(q.g))continue;
   const ex=q.x-(q.c-p.c)*cw-p.x,ey=q.y-(q.r-p.r)*ch-p.y;
   if(Math.hypot(ex,ey)<NEAR()){
    if(p.locked&&!q.locked)move(q.g,-ex,-ey);else move(p.g,ex,ey);
    p.flash=q.flash=1;join(p,q);joined=again=true}}}
 if(joined){tone(660,0,.12,.2,'triangle');tone(990,.07,.18,.15,'triangle');burst(lead.x+cw/2,lead.y+ch/2,18,3);check()}
 update();save()}

function check(){
 const size={};pieces.forEach(p=>size[p.g]=(size[p.g]||0)+1);
 const n=pieces.filter(p=>p.locked).length,frac=n/pieces.length,biggest=Math.max(...Object.values(size));
 if(n===pieces.length){done=true;running=false;doneAt=performance.now();$('wintext').textContent='¡Armaste '+n+' piezas en '+fmt(Math.floor(elapsed))+'!';$('win').hidden=false;fit();
  say(cur<0?'Rompecabezas completo.':'¡Completo! La foto cobra vida.');
  [330,415,370,247,330,370,415,330].forEach((f,i)=>tone(f,i*.55+(i>3?.4:0),1.4,.22));return}
 const facts=cur<0?['¡Vas un cuarto!','¡Ya es la mitad!','¡Falta poco!']:PHOTOS[cur][3];
 if(msgStep<3&&frac>=(msgStep+1)/4){say(facts[msgStep]);msgStep++;burst(bx+BW/2,by+BH/2,80,8)}
 else say(biggest>n?'¡Encajó! Tu grupo más grande tiene '+biggest+' piezas.':'¡Encajó!')}

const pos=e=>{const b=cv.getBoundingClientRect();return[e.clientX-b.left,e.clientY-b.top]};
function hit(sx,sy){const x=(sx-view.x)/view.k,y=(sy-view.y)/view.k;let best=null;
 ctx.save();ctx.setTransform(1,0,0,1,0,0);
 for(const p of pieces)if(!p.locked&&(!best||p.z>best.z)&&ctx.isPointInPath(p.p,x-p.x,y-p.y))best=p;
 ctx.restore();return best}

cv.addEventListener('pointerdown',e=>{
 const s=pos(e);pointers.set(e.pointerId,s);cv.setPointerCapture(e.pointerId);
 if(pointers.size===2){if(drag)release();pan=null;const[a,b]=[...pointers.values()];pinch={d:Math.hypot(a[0]-b[0],a[1]-b[1]),m:[(a[0]+b[0])/2,(a[1]+b[1])/2]};return}
 if(pointers.size>2)return;
 const p=done?null:hit(...s);
 if(p&&hooks.canGrab(p.i)){const z=Math.max(...pieces.map(q=>q.z))+1;pieces.forEach(q=>{if(q.g===p.g)q.z=z});drag={id0:p.i,last:s,pid:e.pointerId};running=true;tone(220,0,.06,.1);hooks.grab(p.i)}
 else pan={last:s}});
cv.addEventListener('pointermove',e=>{
 if(!pointers.has(e.pointerId))return;const s=pos(e);pointers.set(e.pointerId,s);
 if(pinch&&pointers.size>=2){const[a,b]=[...pointers.values()],d=Math.hypot(a[0]-b[0],a[1]-b[1]),m=[(a[0]+b[0])/2,(a[1]+b[1])/2];
  view.x+=m[0]-pinch.m[0];view.y+=m[1]-pinch.m[1];zoomAt(d/pinch.d,...m);pinch={d,m}}
 else if(drag&&e.pointerId===drag.pid){const p=pieces[drag.id0],nx=Math.max(0,Math.min(W-cw,p.x+(s[0]-drag.last[0])/view.k)),ny=Math.max(0,Math.min(H-ch,p.y+(s[1]-drag.last[1])/view.k));move(p.g,nx-p.x,ny-p.y);drag.last=s;hooks.moving(p.i,p.x,p.y)}
 else if(pan){view.x+=s[0]-pan.last[0];view.y+=s[1]-pan.last[1];pan.last=s}});
function up(e){pointers.delete(e.pointerId);if(pointers.size<2)pinch=null;if(drag&&e.pointerId===drag.pid)release();if(!pointers.size)pan=null}
cv.addEventListener('pointerup',up);cv.addEventListener('pointercancel',up);
cv.addEventListener('wheel',e=>{e.preventDefault();zoomAt(Math.exp(-e.deltaY*.0015),...pos(e))},{passive:false});

$('in').onclick=()=>zoomAt(1.4,vw/2,vh/2);$('out').onclick=()=>zoomAt(1/1.4,vw/2,vh/2);$('fit').onclick=fit;
$('full').onclick=()=>{const el=document.documentElement;const no=()=>say('Aquí no se puede usar pantalla completa.');if(document.fullscreenElement)document.exitFullscreen();else if(el.requestFullscreen)el.requestFullscreen().catch(no);else no()};
function guard(btn,fn){const busy=!done&&pieces.some(p=>p.locked||pieces.some(q=>q!==p&&q.g===p.g));
 if(busy&&Date.now()-askAgain>4000){askAgain=Date.now();say('Perderás el avance. Pulsa otra vez para confirmar.');return}askAgain=0;fn()}
document.querySelectorAll('[data-n]').forEach(b=>b.onclick=()=>guard(b,()=>{target=+b.dataset.n;start()}));
$('again').onclick=()=>guard($('again'),start);$('replay').onclick=start;
$('order').onclick=()=>{if(done)return;const size={};pieces.forEach(p=>size[p.g]=(size[p.g]||0)+1);scatter(pieces.filter(p=>!p.locked&&size[p.g]===1&&!hooks.busy(p.g)));fit();save();say('Piezas sueltas ordenadas alrededor del tablero.')};
$('sound').onclick=()=>{sound=!sound;update();try{localStorage.setItem('encaja-sound',sound?1:0)}catch(e){}};
function thumbs(){[...$('imgs').children].forEach((b,i)=>b.setAttribute('aria-pressed',i===cur))}
function open_(i){save();cur=i;pieces=[];const n=new Image();n.onload=()=>{if(cur!==i)return;img=n;if(!restore())start();try{localStorage.setItem('encaja-cur',i)}catch(e){}};n.src=PHOTOS[i][1];thumbs();say('Cargando foto…')}
PHOTOS.forEach(([name,src],i)=>{const b=document.createElement('button');b.className='thumb';b.title=name;b.setAttribute('aria-label',name);const t=document.createElement('img');t.src=src;t.alt='';b.append(t);
 b.onclick=()=>{if(i===cur)return;if(cur<0)guard(b,()=>open_(i));else open_(i)};$('imgs').append(b)});
$('file').onchange=e=>{const f=e.target.files[0];if(!f)return;const i=new Image(),u=URL.createObjectURL(f);
 i.onload=()=>{save();img=i;cur=-1;thumbs();URL.revokeObjectURL(u);start()};i.onerror=()=>say('No se pudo abrir esa imagen. Prueba con un JPG o PNG.');i.src=u;e.target.value=''};
document.addEventListener('visibilitychange',()=>{if(document.hidden)save()});
addEventListener('pagehide',save);addEventListener('resize',resize);
try{localStorage.removeItem('encaja-v2');sound=localStorage.getItem('encaja-sound')!=='0'}catch(e){}
resize();new ResizeObserver(resize).observe($('wrap'));requestAnimationFrame(loop);
let first=0;try{first=+localStorage.getItem('encaja-cur')||0}catch(e){}
cur=-1;if(new URLSearchParams(location.search).has('sala'))say('Entrando a la sala…');else open_(PHOTOS[first]?first:0);

// ---- Lo que usa online.js ----
const pack=()=>pieces.map(p=>[Math.round(p.x*10)/10,Math.round(p.y*10)/10,p.g,p.locked?1:0]);
const unpack=(p,a)=>Object.assign(p,{x:a[0],y:a[1],g:a[2],locked:!!a[3]});
function ownPhoto(){const k=Math.min(1,1600/Math.max(img.width,img.height)),c=document.createElement('canvas');c.width=img.width*k;c.height=img.height*k;c.getContext('2d').drawImage(img,0,0,c.width,c.height);return c.toDataURL('image/jpeg',.8)}
export const api={
 say,
 ready:()=>pieces.length>0,
 count:()=>pieces.length,
 group:i=>pieces[i]?.g,
 pos:i=>[pieces[i].x,pieces[i].y],
 dragging:()=>drag?drag.id0:null,
 cancelDrag(){drag=null},
 state:()=>({p:pack(),running,elapsed,done}),
 snapshot:()=>({cur,target,hz,vt,W,H,bx,by,src:cur<0?ownPhoto():null,...api.state()}),
 moveTo(i,x,y){const p=pieces[i];if(!p||p.locked)return;running=true;move(p.g,x-p.x,y-p.y);const z=Math.max(...pieces.map(q=>q.z))+1;pieces.forEach(q=>{if(q.g===p.g)q.z=z})},
 settle,
 async load(s){
  cur=s.cur;target=s.target;pieces=[];thumbs();
  const n=new Image();n.src=s.src||PHOTOS[cur][1];await n.decode();img=n;
  dims();hz=s.hz;vt=s.vt;cut();({W,H,bx,by,elapsed,running}=s);s.p.forEach((a,i)=>unpack(pieces[i],a));
  done=false;fx=[];amb=[];drag=null;$('win').hidden=true;
  msgStep=Math.min(3,Math.floor(4*pieces.filter(p=>p.locked).length/pieces.length));
  fit();update();if(s.done)check()},
 apply(s){
  if(s.p.length!==pieces.length)return;
  const own=drag?pieces[drag.id0].g:null,tally=()=>pieces.filter(p=>p.locked).length*1000-new Set(pieces.map(p=>p.g)).size,before=tally(),old=pack();
  s.p.forEach((a,i)=>{if(pieces[i].g!==own)unpack(pieces[i],a)});
  running=s.running;elapsed=s.elapsed;
  if(tally()>before){let at;pieces.forEach((p,i)=>{if(p.g!==old[i][2]||p.locked!==!!old[i][3]){p.flash=1;at=p}});
   tone(660,0,.12,.2,'triangle');tone(990,.07,.18,.15,'triangle');if(at)burst(at.x+cw/2,at.y+ch/2,18,3);if(!done)check()}
  update()}
};
