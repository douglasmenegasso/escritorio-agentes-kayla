import * as THREE from 'three';
import { Reflector } from 'three/addons/objects/Reflector.js';
import {
  scene, RB, BOX, CYL, SPH, CAP, TOR, LATHE, TUBE, std, canvasTex,
  screenMat, glowMat, neonMat
} from './core.js';
import { M, floorTex, floorRough } from './materiais.js';
import { makeCanvas, rr, fitText, clamp, smoothPath, rand, redrawFns, TAU } from './utils.js';
import { PAINEL_KAYLA, AGENTES, STATION_COUNT } from './config.js';

export const room=new THREE.Group(); scene.add(room);
export const ROOM_W=22, ROOM_D=16, WALL_H=6;

/* ---------- base de exposição ---------- */
const plinth=new THREE.Mesh(RB(ROOM_W+1.6,.34,ROOM_D+1.6,.08),M.plinth);
plinth.position.y=-.17; plinth.receiveShadow=true; room.add(plinth);
[[0,-ROOM_D/2-.72],[0,ROOM_D/2+.72]].forEach(([x,z])=>{
  const s=new THREE.Mesh(BOX(ROOM_W+1.5,.03,.05),neonMat); s.position.set(x,.005,z); room.add(s); });
[[-ROOM_W/2-.72,0],[ROOM_W/2+.72,0]].forEach(([x,z])=>{
  const s=new THREE.Mesh(BOX(.05,.03,ROOM_D+1.5),neonMat); s.position.set(x,.005,z); room.add(s); });

export const backdropMat=std({color:0x151a25,roughness:1});
const backdrop=new THREE.Mesh(new THREE.CircleGeometry(76,48),backdropMat);
backdrop.rotation.x=-Math.PI/2; backdrop.position.y=-.35; backdrop.receiveShadow=true; scene.add(backdrop);

/* ---------- piso com reflexo real ---------- */
export const reflector=new Reflector(new THREE.PlaneGeometry(ROOM_W,ROOM_D),
  {clipBias:.003,textureWidth:768,textureHeight:768,color:0x9aa1ac});
reflector.rotation.x=-Math.PI/2; reflector.position.y=.006; room.add(reflector);
export const floorMat=std({map:floorTex,roughnessMap:floorRough,roughness:.34,metalness:.08,
  envMapIntensity:.5,transparent:true,opacity:.84});
const floor=new THREE.Mesh(new THREE.PlaneGeometry(ROOM_W,ROOM_D),floorMat);
floor.rotation.x=-Math.PI/2; floor.position.y=.016; floor.receiveShadow=true; room.add(floor);
{
  const inlay=new THREE.Mesh(TOR(3.05,.014,TAU,64),std({color:0x8a6a2c,metalness:1,roughness:.3,envMapIntensity:1}));
  inlay.rotation.x=Math.PI/2; inlay.scale.set(1.08,.78,1); inlay.position.set(-5.2,.019,5.2); room.add(inlay);
}

/* ---------- paredes claras + neon dourado ---------- */
function wall(w,h,d,x,y,z){
  const m=new THREE.Mesh(RB(w,h,d,.02),M.wall);
  m.position.set(x,y,z); m.receiveShadow=true; m.castShadow=true; room.add(m);
}
wall(ROOM_W+.3,WALL_H,.3,0,WALL_H/2,-ROOM_D/2-.15);
wall(.3,WALL_H,ROOM_D+.3,-ROOM_W/2-.15,WALL_H/2,0);
function strip(w,h,d,x,y,z,mat){ const m=new THREE.Mesh(BOX(w,h,d),mat); m.position.set(x,y,z); room.add(m); }
strip(ROOM_W,.22,.06,0,.11,-ROOM_D/2+.03,M.base);
strip(.06,.22,ROOM_D,-ROOM_W/2+.03,.11,0,M.base);
strip(ROOM_W,.14,.08,0,WALL_H-.07,-ROOM_D/2+.04,M.trim);
strip(.08,.14,ROOM_D,-ROOM_W/2+.04,WALL_H-.07,0,M.trim);
strip(ROOM_W-.2,.035,.035,0,.3,-ROOM_D/2+.045,neonMat);
strip(.035,.035,ROOM_D-.2,-ROOM_W/2+.045,.3,0,neonMat);
strip(ROOM_W-.2,.03,.03,0,WALL_H-.22,-ROOM_D/2+.045,neonMat);
strip(.03,.03,ROOM_D-.2,-ROOM_W/2+.045,WALL_H-.22,0,neonMat);
strip(.04,WALL_H-.5,.04,-ROOM_W/2+.05,WALL_H/2-.1,-ROOM_D/2+.05,neonMat);
function wallPanel(w,h,x,y,z,ry=0){
  const g=new THREE.Group();
  const p=new THREE.Mesh(RB(w,h,.06,.02),M.panel); p.receiveShadow=true; g.add(p);
  const t=.05;
  [[0,h/2-t/2,w,t],[0,-h/2+t/2,w,t]].forEach(([px,py,pw,ph])=>{
    const m=new THREE.Mesh(BOX(pw,ph,.08),M.trim); m.position.set(px,py,0); g.add(m); });
  [[-w/2+t/2,0],[w/2-t/2,0]].forEach(([px,py])=>{
    const m=new THREE.Mesh(BOX(t,h,.08),M.trim); m.position.set(px,py,0); g.add(m); });
  g.position.set(x,y,z); g.rotation.y=ry; room.add(g);
}
wallPanel(2.0,3.4,3.6,2.6,-ROOM_D/2+.05);
wallPanel(2.4,3.2,-ROOM_W/2+.05,2.6,-6.0,Math.PI/2);
for(let i=0;i<7;i++){
  const s=new THREE.Mesh(BOX(.09,4.5,.06),M.trim);
  s.position.set(9.0+i*.17,2.7,-ROOM_D/2+.05); s.castShadow=true; room.add(s);
}

/* ===================== TELÃO KAYLA ===================== */
const [panelC,panelX]=makeCanvas(1536,600); const panelTex=canvasTex(panelC);
const PA={x:44,w:400},PB={x:484,w:330},PC={x:864},PLOT={x:920,y:210,w:572,h:262},RIGHT=1492;
export function drawPanel(t=0){
  const x=panelX,W=1536,H=600;
  const g=x.createLinearGradient(0,0,0,H); g.addColorStop(0,'#0a1120'); g.addColorStop(1,'#0f1d31');
  x.fillStyle=g; x.fillRect(0,0,W,H);
  x.strokeStyle='rgba(245,185,66,.5)'; x.lineWidth=3; rr(x,8,8,W-16,H-16,20); x.stroke();
  const pul=.5+.5*Math.sin(t*3);
  x.fillStyle='#f5b942'; x.beginPath();
  x.moveTo(66,38); x.lineTo(88,51); x.lineTo(88,75); x.lineTo(66,88); x.lineTo(44,75); x.lineTo(44,51); x.closePath(); x.fill();
  x.fillStyle='#0a1120'; x.font='800 24px Unbounded, Arial'; x.textAlign='center'; x.textBaseline='alphabetic'; x.fillText('K',66,72);
  x.textAlign='left'; x.fillStyle='#ffd47e'; x.font='800 40px Unbounded, Arial'; x.fillText('PAINEL KAYLA',108,62);
  x.fillStyle='#93a0b8'; x.font='500 17px "Space Grotesk", Arial'; x.fillText('MONITORAMENTO EM TEMPO REAL',110,90);
  x.textAlign='right'; x.fillStyle='#93a0b8'; x.font='600 16px "Space Grotesk", Arial'; x.fillText('LEITURA DO PAINEL',RIGHT,46);
  x.fillStyle='#f4f7fc'; x.font='700 32px "Space Grotesk", Arial';
  const dtTxt=PAINEL_KAYLA.atualizadoEm, dtW=x.measureText(dtTxt).width;
  x.fillText(dtTxt,RIGHT,86);
  x.fillStyle=`rgba(52,211,153,${.45+.55*pul})`; x.beginPath(); x.arc(RIGHT-dtW-24,78,7+pul*2,0,TAU); x.fill();
  x.textAlign='left';
  x.strokeStyle='rgba(255,255,255,.1)'; x.lineWidth=2; x.beginPath(); x.moveTo(44,116); x.lineTo(RIGHT,116); x.stroke();

  x.fillStyle='#93a0b8'; x.font='600 20px "Space Grotesk", Arial'; x.fillText('RECEITA CONFIRMADA',PA.x,168);
  x.fillStyle='#ffffff'; x.font='700 78px "Space Grotesk", Arial';
  fitText(x,PAINEL_KAYLA.receita,PA.w); x.fillText(PAINEL_KAYLA.receita,PA.x,254);
  const rw=Math.min(x.measureText(PAINEL_KAYLA.receita).width,PA.w);
  x.fillStyle='rgba(52,211,153,.22)'; rr(x,PA.x,272,rw,10,5); x.fill();
  x.fillStyle='#34d399'; rr(x,PA.x,272,Math.max(40,rw*.32),10,5); x.fill();
  rr(x,PA.x,306,PA.w,104,18); x.fillStyle='rgba(52,211,153,.1)'; x.fill();
  x.strokeStyle='rgba(52,211,153,.58)'; x.lineWidth=2; rr(x,PA.x,306,PA.w,104,18); x.stroke();
  x.fillStyle='#a5ecd2'; x.font='600 19px "Space Grotesk", Arial'; x.fillText('PLANOS ATIVOS',PA.x+28,340);
  x.fillStyle='#34d399'; x.font='700 46px "Space Grotesk", Arial';
  const np=String(PAINEL_KAYLA.planosAtivos); x.fillText(np,PA.x+28,392);
  const npW=x.measureText(np).width;
  x.fillStyle='#93a0b8'; x.font='500 17px "Space Grotesk", Arial'; x.fillText('assinaturas em produção',PA.x+28+npW+22,388);
  rr(x,PA.x,440,PA.w,44,12); x.fillStyle='rgba(255,255,255,.05)'; x.fill();
  x.strokeStyle='rgba(245,185,66,.38)'; x.lineWidth=1.5; rr(x,PA.x,440,PA.w,44,12); x.stroke();
  x.fillStyle=`rgba(52,211,153,${.5+.5*pul})`; x.beginPath(); x.arc(PA.x+26,462,6,0,TAU); x.fill();
  x.fillStyle='#d6ddec'; x.font='600 17px "Space Grotesk", Arial'; x.fillText('AO VIVO · painel sincronizado',PA.x+46,468);

  const stats=[['SITE',PAINEL_KAYLA.site,'#60a5fa'],['APP',PAINEL_KAYLA.app,'#f5b942'],['CADASTROS',PAINEL_KAYLA.cadastros,'#e879f9']];
  stats.forEach(([nome,s,cor],i)=>{
    const y=176+i*116;
    x.fillStyle='#93a0b8'; x.font='600 19px "Space Grotesk", Arial'; x.textAlign='left'; x.fillText(nome,PB.x,y);
    x.fillStyle='#ffffff'; x.font='700 44px "Space Grotesk", Arial';
    const aTxt=String(s.atual); x.fillText(aTxt,PB.x,y+50);
    const aW=x.measureText(aTxt).width;
    x.fillStyle='#93a0b8'; x.font='600 26px "Space Grotesk", Arial'; x.fillText('/ '+s.meta,PB.x+aW+12,y+50);
    const pct=s.meta>0?(s.atual/s.meta*100):0;
    x.textAlign='right'; x.fillStyle=cor; x.font='600 18px "Space Grotesk", Arial';
    x.fillText(pct.toLocaleString('pt-BR',{minimumFractionDigits:1,maximumFractionDigits:1})+'%',PB.x+PB.w,y+50);
    x.textAlign='left';
    x.fillStyle='rgba(255,255,255,.11)'; rr(x,PB.x,y+68,PB.w,9,5); x.fill();
    x.fillStyle=cor; rr(x,PB.x,y+68,Math.max(9,PB.w*clamp(s.atual/s.meta,0,1)),9,5); x.fill();
  });

  x.fillStyle='#93a0b8'; x.font='600 20px "Space Grotesk", Arial'; x.textAlign='left';
  x.fillText('RECEITA — ÚLTIMOS 12 DIAS',PC.x,168);
  x.fillStyle='#34d399'; rr(x,1198,155,18,10,3); x.fill();
  x.fillStyle='#c6d0e2'; x.font='500 16px "Space Grotesk", Arial'; x.fillText('receita',1224,166);
  x.strokeStyle='#f5b942'; x.lineWidth=3; x.setLineDash([7,5]);
  x.beginPath(); x.moveTo(1310,160); x.lineTo(1332,160); x.stroke(); x.setLineDash([]);
  x.fillStyle='#c6d0e2'; x.fillText('tendência',1340,166);
  x.textAlign='right'; x.fillStyle='#6e7a92'; x.font='500 16px "Space Grotesk", Arial';
  x.fillText(PAINEL_KAYLA.periodo,RIGHT,192); x.textAlign='left';

  const d=PAINEL_KAYLA.grafico,maxV=Math.max(...d,1),niceMax=Math.max(10,Math.ceil(maxV/10)*10);
  x.font='500 17px "Space Grotesk", Arial';
  for(let i=0;i<=3;i++){
    const y=PLOT.y+PLOT.h*i/3,val=niceMax*(1-i/3);
    x.strokeStyle='rgba(255,255,255,.085)'; x.lineWidth=1;
    x.beginPath(); x.moveTo(PLOT.x,y); x.lineTo(PLOT.x+PLOT.w,y); x.stroke();
    x.fillStyle='#6e7a92'; x.textAlign='right'; x.fillText('R$ '+Math.round(val),PLOT.x-14,y+5);
  }
  x.textAlign='left';
  const pts=d.map((v,i)=>[PLOT.x+18+(PLOT.w-36)*i/(d.length-1),PLOT.y+PLOT.h-16-(PLOT.h-34)*v/niceMax]);
  const ag=x.createLinearGradient(0,PLOT.y,0,PLOT.y+PLOT.h);
  ag.addColorStop(0,'rgba(52,211,153,.45)'); ag.addColorStop(1,'rgba(52,211,153,0)');
  x.beginPath(); smoothPath(x,pts); x.lineTo(pts[pts.length-1][0],PLOT.y+PLOT.h);
  x.lineTo(pts[0][0],PLOT.y+PLOT.h); x.closePath(); x.fillStyle=ag; x.fill();
  const n=d.length; let sx=0,sy=0,sxy=0,sxx=0;
  d.forEach((v,i)=>{ sx+=i; sy+=v; sxy+=i*v; sxx+=i*i; });
  const slope=(n*sxy-sx*sy)/(n*sxx-sx*sx||1), inter=(sy-slope*sx)/n;
  const ty=i=>PLOT.y+PLOT.h-16-(PLOT.h-34)*clamp(inter+slope*i,0,niceMax)/niceMax;
  x.strokeStyle='rgba(245,185,66,.85)'; x.lineWidth=3; x.setLineDash([9,6]);
  x.beginPath(); x.moveTo(pts[0][0],ty(0)); x.lineTo(pts[n-1][0],ty(n-1)); x.stroke(); x.setLineDash([]);
  x.beginPath(); smoothPath(x,pts);
  x.strokeStyle='#34d399'; x.lineWidth=5; x.lineJoin='round'; x.lineCap='round';
  x.shadowColor='#34d399'; x.shadowBlur=14; x.stroke(); x.shadowBlur=0;
  pts.forEach((p,i)=>{ x.fillStyle=i===n-1?'#d1fae5':'#6ee7b7';
    x.beginPath(); x.arc(p[0],p[1],i===n-1?7:4,0,TAU); x.fill(); });
  const lp=pts[n-1];
  x.strokeStyle=`rgba(52,211,153,${1-pul})`; x.lineWidth=3;
  x.beginPath(); x.arc(lp[0],lp[1],9+pul*15,0,TAU); x.stroke();
  x.font='700 21px "Space Grotesk", Arial';
  const tw=x.measureText(PAINEL_KAYLA.receita).width+26;
  const tagX=clamp(lp[0]-tw-16,PLOT.x+4,PLOT.x+PLOT.w-tw-4), tagY=clamp(lp[1]-46,PLOT.y+4,PLOT.y+PLOT.h-40);
  rr(x,tagX,tagY,tw,32,9); x.fillStyle='rgba(6,26,20,.95)'; x.fill();
  x.strokeStyle='rgba(52,211,153,.75)'; x.lineWidth=2; rr(x,tagX,tagY,tw,32,9); x.stroke();
  x.fillStyle='#a7f3d0'; x.textAlign='center'; x.fillText(PAINEL_KAYLA.receita,tagX+tw/2,tagY+22);
  const mi=d.indexOf(maxV), mp=pts[mi];
  const mxTxt='pico '+maxV; x.font='600 16px "Space Grotesk", Arial';
  const mw=x.measureText(mxTxt).width+18, mxX=clamp(mp[0]-mw/2,PLOT.x+4,PLOT.x+PLOT.w-mw-4), mxY=mp[1]-34;
  if(mxY>PLOT.y+2 && !(mxX<tagX+tw+8 && mxX+mw>tagX-8 && mxY<tagY+40 && mxY+26>tagY-8)){
    rr(x,mxX,mxY,mw,24,7); x.fillStyle='rgba(20,28,44,.9)'; x.fill();
    x.strokeStyle='rgba(255,255,255,.2)'; x.lineWidth=1.5; rr(x,mxX,mxY,mw,24,7); x.stroke();
    x.fillStyle='#cbd5e6'; x.textAlign='center'; x.fillText(mxTxt,mxX+mw/2,mxY+17);
    x.strokeStyle='rgba(255,255,255,.35)'; x.lineWidth=2; x.beginPath(); x.arc(mp[0],mp[1],8,0,TAU); x.stroke();
  }
  x.fillStyle='#6e7a92'; x.font='500 17px "Space Grotesk", Arial';
  const xl=PAINEL_KAYLA.eixoX, ly=PLOT.y+PLOT.h+30;
  x.textAlign='left'; x.fillText(xl[0],PLOT.x,ly);
  x.textAlign='center'; x.fillText(xl[1],PLOT.x+PLOT.w/2,ly);
  x.textAlign='right'; x.fillText(xl[2],PLOT.x+PLOT.w,ly);
  x.strokeStyle='rgba(255,255,255,.08)'; x.lineWidth=2; x.beginPath(); x.moveTo(44,528); x.lineTo(RIGHT,528); x.stroke();
  x.textAlign='left'; x.fillStyle='#f5b942'; x.font='600 20px "Space Grotesk", Arial'; x.fillText(PAINEL_KAYLA.rodape,44,562);
  x.textAlign='right'; x.fillStyle='#6e7a92'; x.font='500 17px "Space Grotesk", Arial';
  x.fillText(`SISTEMA OPERACIONAL · ${AGENTES.length} AGENTES ONLINE · ${STATION_COUNT} ESTAÇÕES`,RIGHT,562);
  x.textAlign='left';
  panelTex.needsUpdate=true;
}
{
  const frame=new THREE.Mesh(RB(9.5,3.72,.16,.04),M.dark);
  frame.position.set(-4.5,3.05,-ROOM_D/2+.09); frame.castShadow=true; room.add(frame);
  const inner=new THREE.Mesh(RB(9.16,3.6,.06,.02),std({color:0x14181f,roughness:.5,metalness:.4}));
  inner.position.set(-4.5,3.05,-ROOM_D/2+.15); room.add(inner);
  const scr=new THREE.Mesh(new THREE.PlaneGeometry(9,3.5),screenMat(panelTex));
  scr.position.set(-4.5,3.05,-ROOM_D/2+.185); room.add(scr);
  [[0,1.88],[0,-1.88]].forEach(([dx,dy])=>{
    const m=new THREE.Mesh(BOX(9.56,.04,.04),neonMat); m.position.set(-4.5+dx,3.05+dy,-ROOM_D/2+.16); room.add(m); });
  [[-4.78],[4.78]].forEach(([dx])=>{
    const m=new THREE.Mesh(BOX(.04,3.72,.04),neonMat); m.position.set(-4.5+dx,3.05,-ROOM_D/2+.16); room.add(m); });
}
drawPanel(); redrawFns.push(()=>drawPanel(0));

/* ===================== QUADRO BRANCO DJC ===================== */
const [boardC,boardX]=makeCanvas(512,352); const boardTex=canvasTex(boardC);
function drawBoard(){
  const x=boardX;
  x.fillStyle='#f0f2f4'; x.fillRect(0,0,512,352); x.textAlign='left';
  x.fillStyle='#1f2733'; x.font='700 30px "Space Grotesk", Arial'; x.fillText('PAUTA — DJC NOTÍCIAS',26,46);
  x.fillStyle='#ef4444'; rr(x,392,20,96,34,8); x.fill();
  x.fillStyle='#fff'; x.font='700 19px "Space Grotesk", Arial'; x.fillText('AO VIVO 21h',400,43);
  ['Fechamento do mercado em alta','Kayla: 6 lojas testando o app','Clima: alerta para o fim de semana',
   'Esportes: rodada decisiva hoje','Tecnologia: IA nos pequenos negócios']
  .forEach((s,i)=>{ const y=96+i*44;
    x.fillStyle='#4f8df9'; x.beginPath(); x.arc(36,y-7,6,0,TAU); x.fill();
    x.fillStyle='#2a3342'; x.font='500 21px "Space Grotesk", Arial'; x.fillText(s,54,y); });
  x.fillStyle='#f5b942'; x.fillRect(330,290,64,44); x.fillStyle='#e879f9'; x.fillRect(404,282,64,44);
  x.fillStyle='#1f2733'; x.font='600 14px "Space Grotesk", Arial'; x.fillText('capa?',344,316); x.fillText('arte OK',414,308);
  boardTex.needsUpdate=true;
}
drawBoard(); redrawFns.push(drawBoard);
{
  const f=new THREE.Mesh(RB(3.2,2.2,.08,.02),M.trim); f.position.set(6.6,3.15,-ROOM_D/2+.07); f.castShadow=true; room.add(f);
  const b=new THREE.Mesh(new THREE.PlaneGeometry(3.0,2.0),std({map:boardTex,roughness:.7}));
  b.position.set(6.6,3.15,-ROOM_D/2+.12); room.add(b);
  const tray=new THREE.Mesh(RB(1.1,.05,.12,.02),M.trim); tray.position.set(6.6,2.0,-ROOM_D/2+.14); room.add(tray);
  [[-.2,0x3f8ef7],[.05,0xef4444]].forEach(([dx,cor])=>{
    const m=new THREE.Mesh(CYL(.018,.018,.16,10),std({color:cor,roughness:.5}));
    m.rotation.z=Math.PI/2; m.position.set(6.6+dx,2.05,-ROOM_D/2+.15); room.add(m); });
}

/* ===================== PAREDE ESQUERDA =====================
   prateleiras -7.2..-4.8 · relógio -3.4 · TV 0.5..2.7 · quadros 3.8..5.7 · porta 6.4..7.8 */
{
  const g=new THREE.Group(); g.position.set(-ROOM_W/2+.06,0,7.1); g.rotation.y=Math.PI/2; room.add(g);
  const fr=new THREE.Mesh(RB(1.4,2.8,.14,.02),M.trim); fr.position.y=1.4; g.add(fr);
  const pn=new THREE.Mesh(RB(1.16,2.56,.08,.02),std({color:0x4c5566,roughness:.6,metalness:.2}));
  pn.position.set(0,1.36,.04); pn.castShadow=true; g.add(pn);
  const hd=new THREE.Mesh(CAP(.025,.16),M.gold); hd.rotation.z=Math.PI/2; hd.position.set(.4,1.3,.12); g.add(hd);
  const sign=new THREE.Mesh(RB(.5,.18,.06,.02),std({color:0x123322,emissive:0x34d399,emissiveIntensity:1.4}));
  sign.position.set(0,2.98,.05); g.add(sign);
}
{
  const g=new THREE.Group(); g.position.set(-ROOM_W/2+.22,5.0,-6.0); g.rotation.y=Math.PI/2; room.add(g);
  const body=new THREE.Mesh(RB(1.6,.44,.36,.09),M.white); body.castShadow=true; g.add(body);
  for(let i=0;i<4;i++){ const s=new THREE.Mesh(BOX(1.4,.02,.02),M.trim); s.position.set(0,-.1+i*.05,.19); g.add(s); }
  const led=new THREE.Mesh(SPH(.015,10,8),std({color:0x0a2018,emissive:0x34d399,emissiveIntensity:2.5}));
  led.position.set(.62,.05,.19); g.add(led);
}

/* ---------- relógio de parede (hora real) ---------- */
const [clockC,clockX]=makeCanvas(512,512); const clockTex=canvasTex(clockC);
function drawClockFace(){
  const x=clockX,c=256; x.clearRect(0,0,512,512);
  const g=x.createRadialGradient(c,c-40,30,c,c,252); g.addColorStop(0,'#ffffff'); g.addColorStop(1,'#e4e8ef');
  x.fillStyle=g; x.beginPath(); x.arc(c,c,250,0,TAU); x.fill();
  x.strokeStyle='#2a3038';
  for(let i=0;i<60;i++){ const a=i/60*TAU,big=i%5===0; x.lineWidth=big?7:2.5;
    x.beginPath(); x.moveTo(c+Math.sin(a)*(big?206:222),c-Math.cos(a)*(big?206:222));
    x.lineTo(c+Math.sin(a)*236,c-Math.cos(a)*236); x.stroke(); }
  x.fillStyle='#232833'; x.textAlign='center'; x.textBaseline='middle';
  for(let i=1;i<=12;i++){ const a=i/12*TAU,major=i%3===0,r=172;
    x.font=(major?'700 60px':'600 42px')+' "Space Grotesk", Arial';
    x.fillText(String(i),c+Math.sin(a)*r,c-Math.cos(a)*r+3); }
  x.fillStyle='#9aa3b2'; x.font='600 21px "Space Grotesk", Arial'; x.fillText('J.A.R.V.I.S.',c,c+86);
  x.fillStyle='#c9a24b'; x.font='600 17px "Space Grotesk", Arial'; x.fillText('QUARTZ · LIVE',c,c+112);
  x.textBaseline='alphabetic'; clockTex.needsUpdate=true;
}
drawClockFace(); redrawFns.push(drawClockFace);
export const clockHands={};
{
  const g=new THREE.Group(); g.position.set(-ROOM_W/2+.1,4.2,-3.4); g.rotation.y=Math.PI/2; room.add(g);
  const rim=new THREE.Mesh(TOR(.34,.04),M.gold); g.add(rim);
  const body=new THREE.Mesh(CYL(.34,.34,.06,40),M.dark); body.rotation.x=Math.PI/2; body.position.z=-.03; g.add(body);
  const face=new THREE.Mesh(new THREE.CircleGeometry(.325,48),std({map:clockTex,roughness:.5}));
  face.position.z=.012; g.add(face);
  const mk=(w,l,cor,z,tail=0)=>{ const h=new THREE.Group();
    const m=new THREE.Mesh(BOX(w,l,.012),std({color:cor,roughness:.35})); m.position.y=l/2-.02; h.add(m);
    if(tail){ const t=new THREE.Mesh(BOX(w*1.5,tail,.012),std({color:cor,roughness:.35})); t.position.y=-tail/2; h.add(t); }
    h.position.z=z; g.add(h); return h; };
  clockHands.h=mk(.036,.16,0x232833,.03);
  clockHands.m=mk(.026,.245,0x232833,.045);
  clockHands.s=mk(.009,.27,0xd0343f,.06,.065);
  const pin=new THREE.Mesh(SPH(.021,12,10),M.gold); pin.position.z=.075; g.add(pin);
  const glass=new THREE.Mesh(new THREE.CircleGeometry(.325,40),
    new THREE.MeshPhysicalMaterial({color:0xffffff,roughness:.05,metalness:0,transparent:true,opacity:.10,envMapIntensity:1.6}));
  glass.position.z=.08; g.add(glass);
}

/* ---------- quadros ---------- */
function artFrame(w,h,z,y,draw){
  const [c,x]=makeCanvas(256,Math.round(256*h/w)); draw(x,c.width,c.height);
  const t=canvasTex(c); redrawFns.push(()=>{draw(x,c.width,c.height); t.needsUpdate=true;});
  const g=new THREE.Group(); g.position.set(-ROOM_W/2+.08,y,z); g.rotation.y=Math.PI/2; room.add(g);
  const f=new THREE.Mesh(RB(w+.12,h+.12,.07,.02),M.gold); f.castShadow=true; g.add(f);
  const mt=new THREE.Mesh(new THREE.PlaneGeometry(w+.02,h+.02),std({color:0xf2f4f8,roughness:.85})); mt.position.z=.04; g.add(mt);
  const a=new THREE.Mesh(new THREE.PlaneGeometry(w-.1,h-.1),std({map:t,roughness:.8})); a.position.z=.046; g.add(a);
}
artFrame(.85,1.1,4.2,3.4,(x,w,h)=>{ x.fillStyle='#1d2330'; x.fillRect(0,0,w,h);
  x.strokeStyle='#f5b942'; x.lineWidth=10; x.beginPath(); x.arc(w*.4,h*.55,w*.34,Math.PI*.9,Math.PI*1.9); x.stroke();
  x.strokeStyle='#2dd4bf'; x.lineWidth=6; x.beginPath(); x.arc(w*.62,h*.4,w*.3,Math.PI*1.6,Math.PI*2.6); x.stroke();
  x.fillStyle='#e879f9'; x.beginPath(); x.arc(w*.7,h*.72,12,0,TAU); x.fill(); });
artFrame(.85,1.1,5.3,3.4,(x,w,h)=>{ x.fillStyle='#141a26'; x.fillRect(0,0,w,h);
  x.fillStyle='#f5b942'; x.font='800 120px Unbounded, Arial'; x.textAlign='center'; x.fillText('K',w/2,h*.55);
  x.fillStyle='#9aa5ba'; x.font='600 26px "Space Grotesk", Arial'; x.fillText('KAYLA',w/2,h*.78);
  x.strokeStyle='rgba(245,185,66,.5)'; x.lineWidth=4; x.strokeRect(14,14,w-28,h-28); });

/* ---------- TV DJC (entre o relógio e os quadros) ---------- */
const [tvC,tvX]=makeCanvas(512,288); const tvTex=canvasTex(tvC);
const TV_HEADLINES=['Kayla cresce: 6 lojas ativas no app','Conselho debate expansão multi-cliente',
  'DJC Notícias: boletim especial às 21h','Automação de e-mails ganha novos agentes'];
export function drawTV(t){
  const x=tvX,W=512,H=288;
  const hue=(t*6)%360;
  const g=x.createLinearGradient(0,0,W,H);
  g.addColorStop(0,`hsl(${hue},52%,24%)`); g.addColorStop(1,`hsl(${(hue+70)%360},58%,15%)`);
  x.fillStyle=g; x.fillRect(0,0,W,H);
  x.fillStyle='rgba(255,255,255,.06)';
  for(let i=0;i<5;i++){ x.beginPath(); x.arc(90+i*90,120+Math.sin(t*.8+i)*24,34+i*6,0,TAU); x.fill(); }
  x.textAlign='left';
  x.fillStyle='#fff'; x.font='800 40px Unbounded, Arial'; x.fillText('DJC',30,74);
  x.fillStyle='#f5b942'; x.font='600 22px "Space Grotesk", Arial'; x.fillText('NOTÍCIAS',32,102);
  const pul=.5+.5*Math.sin(t*4);
  x.fillStyle=`rgba(239,68,68,${.5+.5*pul})`; rr(x,W-128,26,100,34,8); x.fill();
  x.fillStyle='#fff'; x.font='700 19px "Space Grotesk", Arial'; x.fillText('● AO VIVO',W-118,49);
  x.fillStyle='rgba(10,14,22,.82)'; x.fillRect(0,H-58,W,58);
  x.fillStyle='#f5b942'; x.fillRect(0,H-58,110,58);
  x.fillStyle='#12151d'; x.font='700 20px "Space Grotesk", Arial'; x.fillText('ÚLTIMA',14,H-34); x.fillText('HORA',14,H-12);
  const msg=TV_HEADLINES[Math.floor(t/6)%TV_HEADLINES.length]+'   •   '+TV_HEADLINES[(Math.floor(t/6)+1)%TV_HEADLINES.length]+'   •   ';
  x.font='600 24px "Space Grotesk", Arial'; const mw=x.measureText(msg).width, off=(t*70)%mw;
  x.fillStyle='#f2f5fa'; x.fillText(msg,124-off,H-22); x.fillText(msg,124-off+mw,H-22);
  tvTex.needsUpdate=true;
}
drawTV(0);
{
  const g=new THREE.Group(); g.position.set(-ROOM_W/2+.1,3.05,1.6); g.rotation.y=Math.PI/2; room.add(g);
  const f=new THREE.Mesh(RB(2.2,1.32,.09,.03),M.dark); f.castShadow=true; g.add(f);
  const s=new THREE.Mesh(new THREE.PlaneGeometry(2.06,1.16),screenMat(tvTex)); s.position.z=.055; g.add(s);
  const sb=new THREE.Mesh(RB(1.3,.11,.09,.04),M.dark); sb.position.set(0,-.8,.055); g.add(sb);
  const sbg=new THREE.Mesh(BOX(1.1,.018,.018),neonMat); sbg.position.set(0,-.8,.11); g.add(sbg);
  const mount=new THREE.Mesh(BOX(.3,.3,.06),M.trim); mount.position.set(0,0,-.06); g.add(mount);
}

/* ===================== PLANTAS ===================== */
const LEAF_GEO=(()=>{
  const s=new THREE.Shape();
  s.moveTo(0,0);
  s.bezierCurveTo(.11,.07,.17,.21,.10,.35);
  s.bezierCurveTo(.06,.43,.02,.47,0,.52);
  s.bezierCurveTo(-.02,.47,-.06,.43,-.10,.35);
  s.bezierCurveTo(-.17,.21,-.11,.07,0,0);
  [[.058,.17,.022,.046],[-.058,.21,.020,.043],[.050,.29,.017,.036],[-.048,.32,.015,.030]].forEach(([hx,hy,rx,ry])=>{
    const h=new THREE.Path(); h.absellipse(hx,hy,rx,ry,0,TAU,false); s.holes.push(h); });
  return new THREE.ExtrudeGeometry(s,{depth:.006,bevelEnabled:false,curveSegments:14});
})();
export function plant(x,z,s=1,y=0){
  const g=new THREE.Group(); g.position.set(x,y,z); g.scale.setScalar(s); room.add(g);
  const pot=new THREE.Mesh(LATHE([[.13,0],[.168,.02],[.20,.28],[.175,.31],[.185,.33]]),
    std({color:0x3a4453,roughness:.55,metalness:.22,envMapIntensity:.5}));
  pot.castShadow=true; pot.receiveShadow=true; g.add(pot);
  const band=new THREE.Mesh(TOR(.183,.013),M.gold); band.rotation.x=Math.PI/2; band.position.y=.285; g.add(band);
  const saucer=new THREE.Mesh(CYL(.19,.17,.022,22),std({color:0x2c333f,roughness:.6})); saucer.position.y=.011; g.add(saucer);
  const soil=new THREE.Mesh(new THREE.CircleGeometry(.165,18),std({color:0x241a12,roughness:1}));
  soil.rotation.x=-Math.PI/2; soil.position.y=.305; g.add(soil);
  for(let i=0;i<5;i++){ const p=new THREE.Mesh(SPH(.018,8,6),std({color:0x59616e,roughness:.9}));
    const a=rand(0,TAU),r=rand(.03,.13); p.position.set(Math.cos(a)*r,.312,Math.sin(a)*r); p.scale.y=.6; g.add(p); }
  const N=9;
  for(let i=0;i<N;i++){
    const a=i/N*TAU+rand(-.22,.22), r=rand(.26,.46), h=rand(.55,1.0), sc=rand(.85,1.35);
    const stem=new THREE.Mesh(TUBE([[0,.30,0],[Math.cos(a)*r*.35,.30+h*.55,Math.sin(a)*r*.35],
      [Math.cos(a)*r,.30+h,Math.sin(a)*r]],.012,14),M.stem);
    stem.castShadow=true; g.add(stem);
    const leaf=new THREE.Mesh(LEAF_GEO,i%2?M.leaf:M.leaf2);
    leaf.scale.setScalar(sc);
    leaf.position.set(Math.cos(a)*r,.30+h,Math.sin(a)*r);
    leaf.rotation.y=-a+Math.PI/2; leaf.rotation.x=-.55+rand(-.18,.18); leaf.rotation.z=rand(-.2,.2);
    leaf.castShadow=true; g.add(leaf);
    const rib=new THREE.Mesh(BOX(.008,.005,.44*sc),M.stem);
    rib.position.copy(leaf.position); rib.rotation.copy(leaf.rotation); rib.translateY(.24*sc); g.add(rib);
  }
  for(let i=0;i<2;i++){ const a=rand(0,TAU);
    const shoot=new THREE.Mesh(TUBE([[0,.30,0],[Math.cos(a)*.07,.52,Math.sin(a)*.07],
      [Math.cos(a)*.05,.62,Math.sin(a)*.05]],.009,10),M.stem); g.add(shoot);
    const baby=new THREE.Mesh(LEAF_GEO,M.leaf); baby.scale.setScalar(.5);
    baby.position.set(Math.cos(a)*.05,.62,Math.sin(a)*.05);
    baby.rotation.y=-a; baby.rotation.x=-.3; g.add(baby); }
  return g;
}
export function bottle(x,y,z,cor,h=.24){
  const g=new THREE.Group(); g.position.set(x,y,z); room.add(g);
  const mat=new THREE.MeshPhysicalMaterial({color:cor,roughness:.07,metalness:0,transparent:true,opacity:.5,envMapIntensity:1.5});
  const b=new THREE.Mesh(CYL(.045,.05,h,14),mat); b.position.y=h/2; b.castShadow=true; g.add(b);
  const neck=new THREE.Mesh(CYL(.016,.03,.07,10),mat); neck.position.y=h+.03; g.add(neck);
  const cap=new THREE.Mesh(CYL(.018,.018,.025,10),M.gold); cap.position.y=h+.075; g.add(cap);
  const lbl=new THREE.Mesh(CYL(.0465,.0465,h*.34,14,1,true),std({color:0xe8e2d4,roughness:.85,side:THREE.DoubleSide}));
  lbl.position.y=h*.45; g.add(lbl);
}

/* ===================== PRATELEIRAS ===================== */
{
  [1.86,2.66].forEach(y=>{
    const b=new THREE.Mesh(RB(.32,.05,2.4,.015),M.wood);
    b.position.set(-ROOM_W/2+.2,y,-6.0); b.castShadow=true; b.receiveShadow=true; room.add(b);
    [-7.05,-4.95].forEach(z=>{ const br=new THREE.Mesh(BOX(.26,.04,.05),M.trim);
      br.position.set(-ROOM_W/2+.18,y-.05,z); room.add(br); }); });
  const bookGeo=BOX(.2,.3,.046), bookMat=std({color:0xffffff,roughness:.75});
  const palette=[0xc9a24b,0x2dd4bf,0xd0343f,0x3f8ef7,0xe8e0cf,0x39445c,0xe879f9,0x4ade80];
  const books=new THREE.InstancedMesh(bookGeo,bookMat,52); books.castShadow=true;
  const dm=new THREE.Object3D(), col=new THREE.Color(); let bi=0;
  const row=(y,z0,n)=>{ for(let i=0;i<n;i++){ const hg=rand(.8,1.15);
    dm.position.set(-ROOM_W/2+.2,y+.025+.15*hg,z0+i*.052);
    dm.scale.set(1,hg,rand(.8,1.1)); dm.rotation.set(i===n-1?-.14:0,0,0); dm.updateMatrix();
    books.setMatrixAt(bi,dm.matrix); books.setColorAt(bi,col.setHex(palette[(bi*3+1)%palette.length])); bi++; } };
  row(1.86,-7.1,22); row(2.66,-7.1,18);
  for(let i=0;i<8;i++){ dm.position.set(-ROOM_W/2+.2,2.66+.025+.024+i*.048,-5.5);
    dm.scale.set(1,.8,1); dm.rotation.set(Math.PI/2,0,rand(-.06,.06)); dm.updateMatrix();
    books.setMatrixAt(bi,dm.matrix); books.setColorAt(bi,col.setHex(palette[(bi*5)%palette.length])); bi++; }
  books.count=bi; books.instanceMatrix.needsUpdate=true;
  if(books.instanceColor) books.instanceColor.needsUpdate=true;
  room.add(books);
  const tr=new THREE.Group(); tr.position.set(-ROOM_W/2+.2,2.685,-5.05); room.add(tr);
  const base=new THREE.Mesh(RB(.2,.06,.2,.015),M.dark); base.position.y=.03; tr.add(base);
  const cup=new THREE.Mesh(LATHE([[.09,0],[.09,.02],[.03,.05],[.028,.12],[.075,.16],[.1,.26],[.085,.33],[.095,.35]]),M.gold);
  cup.position.y=.06; cup.castShadow=true; tr.add(cup);
  [-1,1].forEach(s=>{ const h=new THREE.Mesh(TOR(.05,.012,Math.PI,20),M.gold);
    h.position.set(s*.1,.27,0); h.rotation.z=s*Math.PI/2; tr.add(h); });
  bottle(-ROOM_W/2+.2,2.685,-5.85,0x9a6b2f,.2);
  bottle(-ROOM_W/2+.24,1.885,-5.4,0x2f6b3a,.22);
  plant(-ROOM_W/2+.24,-5.0,.4,1.885);
}

/* ===================== POEIRA ATMOSFÉRICA ===================== */
export const DUST=110;
export const dustGeo=new THREE.BufferGeometry();
const dustArr=new Float32Array(DUST*3);
for(let i=0;i<DUST;i++){ dustArr[i*3]=rand(-10,10); dustArr[i*3+1]=rand(.3,5.5); dustArr[i*3+2]=rand(-7,7); }
dustGeo.setAttribute('position',new THREE.BufferAttribute(dustArr,3));
export const dustMat=new THREE.PointsMaterial({color:0xffe9c0,size:2,sizeAttenuation:false,
  transparent:true,opacity:.4,blending:THREE.AdditiveBlending,depthWrite:false});
scene.add(new THREE.Points(dustGeo,dustMat));