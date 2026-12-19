import * as THREE from 'three';
import {
  scene, RB, BOX, CYL, SPH, CAP, TOR, LATHE, TUBE, std, canvasTex,
  screenMat, glowMat, neonMat
} from './core.js';
import { M, floorTex } from './materiais.js';
import { makeCanvas, rr, fitText, clamp, smoothPath, rand, redrawFns, TAU, hhmmss, ddmmyyyy } from './utils.js';
import { PAINEL_KAYLA, AGENTES, STATION_COUNT, EQUIPES } from './config.js';
import { TEX, execOrder, execCounts, EXEC_STATUS } from './telas.js';

export const room=new THREE.Group(); scene.add(room);
export const ROOM_W=22, ROOM_D=16, WALL_H=6;

const plinth=new THREE.Mesh(RB(ROOM_W+1.6,.34,ROOM_D+1.6,.08),M.plinth);
plinth.position.y=-.17; plinth.receiveShadow=true; room.add(plinth);
[[0,-ROOM_D/2-.72],[0,ROOM_D/2+.72]].forEach(([x,z])=>{
  const s=new THREE.Mesh(BOX(ROOM_W+1.5,.03,.05),neonMat); s.position.set(x,.005,z); room.add(s); });
[[-ROOM_W/2-.72,0],[ROOM_W/2+.72,0]].forEach(([x,z])=>{
  const s=new THREE.Mesh(BOX(.05,.03,ROOM_D+1.5),neonMat); s.position.set(x,.005,z); room.add(s); });

export const backdropMat=std({color:0x161b27,roughness:1});
const backdrop=new THREE.Mesh(new THREE.CircleGeometry(78,40),backdropMat);
backdrop.rotation.x=-Math.PI/2; backdrop.position.y=-.35; backdrop.receiveShadow=true; scene.add(backdrop);

/* ---------- piso bonito, SEM reflexo espelhado ---------- */
export const floorMat=std({map:floorTex,roughness:.28,metalness:.14,envMapIntensity:.85});
const floor=new THREE.Mesh(new THREE.PlaneGeometry(ROOM_W,ROOM_D),floorMat);
floor.rotation.x=-Math.PI/2; floor.position.y=.012; floor.receiveShadow=true; room.add(floor);
{
  const inlay=new THREE.Mesh(TOR(3.05,.014,TAU,56),std({color:0x8a6a2c,metalness:1,roughness:.3,envMapIntensity:1}));
  inlay.rotation.x=Math.PI/2; inlay.scale.set(1.08,.78,1); inlay.position.set(-5.2,.016,5.2); room.add(inlay);
}

function wall(w,h,d,x,y,z){
  const m=new THREE.Mesh(RB(w,h,d,.02),M.wall);
  m.position.set(x,y,z); m.receiveShadow=true; room.add(m);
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
wallPanel(2.4,3.2,-ROOM_W/2+.05,2.6,-6.0,Math.PI/2);
for(let i=0;i<6;i++){
  const s=new THREE.Mesh(BOX(.09,4.4,.06),M.trim);
  s.position.set(9.4+i*.18,2.7,-ROOM_D/2+.05); room.add(s);
}

/* ===================== TELÃO GRANDE (12 × 4,2 m) ===================== */
const [panelC,panelX]=makeCanvas(1280,448); const panelTex=canvasTex(panelC);
const TW=12, TH=4.2, TX=-3.4, TY=3.25;
export function drawPanel(t=0){
  const x=panelX,W=1280,H=448;
  const g=x.createLinearGradient(0,0,0,H); g.addColorStop(0,'#0a1120'); g.addColorStop(1,'#101e33');
  x.fillStyle=g; x.fillRect(0,0,W,H);
  x.strokeStyle='rgba(245,185,66,.5)'; x.lineWidth=3; rr(x,6,6,W-12,H-12,16); x.stroke();
  const pul=.5+.5*Math.sin(t*3);
  const now=new Date();

  /* cabeçalho com data/hora REAIS */
  x.textAlign='left'; x.fillStyle='#ffd47e'; x.font='800 32px Unbounded, Arial';
  x.fillText('CENTRAL DE OPERAÇÕES',26,48);
  x.fillStyle=`rgba(52,211,153,${.45+.55*pul})`; x.beginPath(); x.arc(30,72,6,0,TAU); x.fill();
  x.fillStyle='#93a0b8'; x.font='600 17px "Space Grotesk", Arial';
  x.fillText('AO VIVO · horário do seu sistema',46,78);
  x.textAlign='right'; x.fillStyle='#ffffff'; x.font='700 44px "Space Grotesk", Arial';
  x.fillText(hhmmss(now),W-26,52);
  x.fillStyle='#93a0b8'; x.font='600 19px "Space Grotesk", Arial';
  x.fillText(ddmmyyyy(now)+' · '+now.toLocaleDateString('pt-BR',{weekday:'long'}),W-26,80);
  x.textAlign='left';
  x.strokeStyle='rgba(255,255,255,.1)'; x.lineWidth=2; x.beginPath(); x.moveTo(24,94); x.lineTo(W-24,94); x.stroke();

  /* bloco A — leitura DATADA do Kayla */
  const AX=26, AW=372;
  x.fillStyle='rgba(245,185,66,.09)'; rr(x,AX,106,AW,318,12); x.fill();
  x.strokeStyle='rgba(245,185,66,.4)'; x.lineWidth=2; rr(x,AX,106,AW,318,12); x.stroke();
  x.fillStyle='#f5b942'; x.font='700 17px "Space Grotesk", Arial'; x.fillText('KAYLA · LEITURA DATADA',AX+16,132);
  x.fillStyle='#c9a24b'; x.font='600 14px "Space Grotesk", Arial'; x.fillText(PAINEL_KAYLA.leituraEm,AX+16,152);
  x.fillStyle='#8a93a6'; x.font='500 12px "Space Grotesk", Arial'; x.fillText('retrato congelado · não é tempo real',AX+16,170);
  x.fillStyle='#93a0b8'; x.font='600 16px "Space Grotesk", Arial'; x.fillText('RECEITA CONFIRMADA',AX+16,200);
  x.fillStyle='#ffffff'; x.font='700 56px "Space Grotesk", Arial';
  fitText(x,PAINEL_KAYLA.receita,AW-32); x.fillText(PAINEL_KAYLA.receita,AX+16,252);
  const rows=[['SITE',PAINEL_KAYLA.site,'#60a5fa'],['APP',PAINEL_KAYLA.app,'#f5b942'],
    ['CADASTROS',PAINEL_KAYLA.cadastros,'#e879f9'],['PLANOS ATIVOS',{atual:PAINEL_KAYLA.planosAtivos,meta:null},'#34d399']];
  rows.forEach(([n,s,c],i)=>{
    const y=282+i*36;
    x.fillStyle='#93a0b8'; x.font='600 15px "Space Grotesk", Arial'; x.fillText(n,AX+16,y);
    x.textAlign='right'; x.fillStyle='#ffffff'; x.font='700 22px "Space Grotesk", Arial';
    x.fillText(s.meta?`${s.atual} / ${s.meta}`:String(s.atual),AX+AW-16,y+2); x.textAlign='left';
    if(s.meta){ x.fillStyle='rgba(255,255,255,.1)'; rr(x,AX+16,y+8,AW-32,5,3); x.fill();
      x.fillStyle=c; rr(x,AX+16,y+8,Math.max(5,(AW-32)*clamp(s.atual/s.meta,0,1)),5,3); x.fill(); }
  });

  /* bloco B — gráfico da leitura */
  const BX=418, BW=390, PY=150, PH=232;
  x.fillStyle='#93a0b8'; x.font='600 17px "Space Grotesk", Arial'; x.fillText('RECEITA NO PERÍODO',BX,132);
  x.fillStyle='#34d399'; rr(x,BX+214,120,16,9,3); x.fill();
  x.fillStyle='#c6d0e2'; x.font='500 14px "Space Grotesk", Arial'; x.fillText('receita',BX+236,130);
  x.strokeStyle='#f5b942'; x.lineWidth=3; x.setLineDash([7,5]);
  x.beginPath(); x.moveTo(BX+300,125); x.lineTo(BX+320,125); x.stroke(); x.setLineDash([]);
  x.fillStyle='#c6d0e2'; x.fillText('tendência',BX+326,130);
  const d=PAINEL_KAYLA.grafico, maxV=Math.max(...d,1), niceMax=Math.max(10,Math.ceil(maxV/10)*10);
  const PX=BX+46, PW=BW-56;
  for(let i=0;i<=3;i++){
    const y=PY+PH*i/3, val=niceMax*(1-i/3);
    x.strokeStyle='rgba(255,255,255,.08)'; x.lineWidth=1; x.beginPath(); x.moveTo(PX,y); x.lineTo(PX+PW,y); x.stroke();
    x.textAlign='right'; x.fillStyle='#6e7a92'; x.font='500 14px "Space Grotesk", Arial';
    x.fillText('R$ '+Math.round(val),PX-10,y+5); x.textAlign='left';
  }
  const pts=d.map((v,i)=>[PX+10+(PW-20)*i/(d.length-1),PY+PH-12-(PH-26)*v/niceMax]);
  const ag=x.createLinearGradient(0,PY,0,PY+PH);
  ag.addColorStop(0,'rgba(52,211,153,.45)'); ag.addColorStop(1,'rgba(52,211,153,0)');
  x.beginPath(); smoothPath(x,pts); x.lineTo(pts[pts.length-1][0],PY+PH); x.lineTo(pts[0][0],PY+PH);
  x.closePath(); x.fillStyle=ag; x.fill();
  const n=d.length; let sx=0,sy=0,sxy=0,sxx=0;
  d.forEach((v,i)=>{ sx+=i; sy+=v; sxy+=i*v; sxx+=i*i; });
  const slope=(n*sxy-sx*sy)/(n*sxx-sx*sx||1), inter=(sy-slope*sx)/n;
  const ty=i=>PY+PH-12-(PH-26)*clamp(inter+slope*i,0,niceMax)/niceMax;
  x.strokeStyle='rgba(245,185,66,.85)'; x.lineWidth=3; x.setLineDash([9,6]);
  x.beginPath(); x.moveTo(pts[0][0],ty(0)); x.lineTo(pts[n-1][0],ty(n-1)); x.stroke(); x.setLineDash([]);
  x.beginPath(); smoothPath(x,pts); x.strokeStyle='#34d399'; x.lineWidth=4.5;
  x.lineJoin='round'; x.lineCap='round'; x.stroke();
  pts.forEach((p,i)=>{ x.fillStyle=i===n-1?'#d1fae5':'#6ee7b7';
    x.beginPath(); x.arc(p[0],p[1],i===n-1?6:3.4,0,TAU); x.fill(); });
  const lp=pts[n-1];
  x.font='700 18px "Space Grotesk", Arial';
  const tw=x.measureText(PAINEL_KAYLA.receita).width+22;
  const tagX=clamp(lp[0]-tw-12,PX,PX+PW-tw), tagY=clamp(lp[1]-38,PY+2,PY+PH-36);
  rr(x,tagX,tagY,tw,28,8); x.fillStyle='rgba(6,26,20,.95)'; x.fill();
  x.strokeStyle='rgba(52,211,153,.75)'; x.lineWidth=2; rr(x,tagX,tagY,tw,28,8); x.stroke();
  x.fillStyle='#a7f3d0'; x.textAlign='center'; x.fillText(PAINEL_KAYLA.receita,tagX+tw/2,tagY+20);
  x.textAlign='left'; x.fillStyle='#6e7a92'; x.font='500 14px "Space Grotesk", Arial';
  const xl=PAINEL_KAYLA.eixoX;
  x.fillText(xl[0],PX,PY+PH+22);
  x.textAlign='center'; x.fillText(xl[1],PX+PW/2,PY+PH+22);
  x.textAlign='right'; x.fillText(xl[2],PX+PW,PY+PH+22); x.textAlign='left';

  /* bloco C — execuções ao vivo */
  const CX=830, CW=W-CX-26;
  x.fillStyle='rgba(79,216,255,.07)'; rr(x,CX,106,CW,318,12); x.fill();
  x.strokeStyle='rgba(79,216,255,.35)'; x.lineWidth=2; rr(x,CX,106,CW,318,12); x.stroke();
  x.fillStyle='#8fe8f5'; x.font='700 17px "Space Grotesk", Arial'; x.fillText('EXECUÇÕES AGORA',CX+16,132);
  const c=execCounts();
  x.textAlign='right'; x.fillStyle='#93a0b8'; x.font='600 14px "Space Grotesk", Arial';
  x.fillText(`${c.ex} ativas · ${c.fi} fila`,CX+CW-16,132); x.textAlign='left';
  execOrder().slice(0,5).forEach((e,i)=>{
    const y=148+i*54, st=EXEC_STATUS[e.status], cor=EQUIPES[e.equipe].cor;
    x.fillStyle='rgba(255,255,255,.045)'; rr(x,CX+14,y,CW-28,46,8); x.fill();
    x.fillStyle=cor; rr(x,CX+14,y,4,46,2); x.fill();
    x.fillStyle=cor; x.font='700 15px "Space Grotesk", Arial'; x.fillText(e.nome,CX+28,y+18);
    x.textAlign='right'; x.fillStyle=st.cor; x.font='700 12px "Space Grotesk", Arial';
    x.fillText(st.txt.toUpperCase(),CX+CW-28,y+18); x.textAlign='left';
    x.fillStyle='#dbe3f0'; x.font='500 15px "Space Grotesk", Arial';
    fitText(x,e.titulo,CW-70); x.fillText(e.titulo,CX+28,y+37);
    x.fillStyle='rgba(255,255,255,.1)'; rr(x,CX+CW-140,y+28,110,6,3); x.fill();
    x.fillStyle=st.cor; rr(x,CX+CW-140,y+28,Math.max(4,110*e.prog),6,3); x.fill();
  });
  x.fillStyle='#6e7a92'; x.font='500 14px "Space Grotesk", Arial';
  x.fillText(`${AGENTES.length} agentes · ${STATION_COUNT} estações · ${PAINEL_KAYLA.rodape}`,26,H-16);
  panelTex.needsUpdate=true;
}
{
  const frame=new THREE.Mesh(RB(TW+.34,TH+.34,.16,.04),M.dark);
  frame.position.set(TX,TY,-ROOM_D/2+.09); room.add(frame);
  const inner=new THREE.Mesh(RB(TW+.1,TH+.1,.06,.02),std({color:0x14181f,roughness:.5,metalness:.4}));
  inner.position.set(TX,TY,-ROOM_D/2+.15); room.add(inner);
  const scr=new THREE.Mesh(new THREE.PlaneGeometry(TW,TH),screenMat(panelTex));
  scr.position.set(TX,TY,-ROOM_D/2+.185); room.add(scr);
  [[0,TH/2+.1],[0,-TH/2-.1]].forEach(([dx,dy])=>{
    const m=new THREE.Mesh(BOX(TW+.4,.04,.04),neonMat); m.position.set(TX+dx,TY+dy,-ROOM_D/2+.16); room.add(m); });
  [[-TW/2-.1],[TW/2+.1]].forEach(([dx])=>{
    const m=new THREE.Mesh(BOX(.04,TH+.34,.04),neonMat); m.position.set(TX+dx,TY,-ROOM_D/2+.16); room.add(m); });
}
drawPanel(); redrawFns.push(()=>drawPanel(0));

/* ===================== PAINEL DIGITAL DE EXECUÇÕES (substitui o quadro negro) ===================== */
{
  const PW2=3.3, PH2=1.86, PX2=7.0, PY2=1.92;
  const f=new THREE.Mesh(RB(PW2+.2,PH2+.2,.1,.03),M.dark);
  f.position.set(PX2,PY2,-ROOM_D/2+.08); room.add(f);
  const s=new THREE.Mesh(new THREE.PlaneGeometry(PW2,PH2),screenMat(TEX.execWall));
  s.position.set(PX2,PY2,-ROOM_D/2+.14); room.add(s);
  const bar=new THREE.Mesh(BOX(PW2+.24,.035,.035),glowMat(0x4fd8ff,2.2));
  bar.position.set(PX2,PY2-PH2/2-.11,-ROOM_D/2+.14); room.add(bar);
  const post=new THREE.Mesh(BOX(.06,PY2-PH2/2,.06),M.trim);
  post.position.set(PX2,(PY2-PH2/2)/2,-ROOM_D/2+.1); room.add(post);
}

/* ===================== PAREDE ESQUERDA ===================== */
{
  const g=new THREE.Group(); g.position.set(-ROOM_W/2+.06,0,7.1); g.rotation.y=Math.PI/2; room.add(g);
  const fr=new THREE.Mesh(RB(1.4,2.8,.14,.02),M.trim); fr.position.y=1.4; g.add(fr);
  const pn=new THREE.Mesh(RB(1.16,2.56,.08,.02),std({color:0x4c5566,roughness:.6,metalness:.2}));
  pn.position.set(0,1.36,.04); g.add(pn);
  const hd=new THREE.Mesh(CAP(.025,.16),M.gold); hd.rotation.z=Math.PI/2; hd.position.set(.4,1.3,.12); g.add(hd);
  const sign=new THREE.Mesh(RB(.5,.18,.06,.02),std({color:0x123322,emissive:0x34d399,emissiveIntensity:1.5}));
  sign.position.set(0,2.98,.05); g.add(sign);
}
{
  const g=new THREE.Group(); g.position.set(-ROOM_W/2+.22,5.0,-6.0); g.rotation.y=Math.PI/2; room.add(g);
  const body=new THREE.Mesh(RB(1.6,.44,.36,.09),M.white); g.add(body);
  for(let i=0;i<3;i++){ const s=new THREE.Mesh(BOX(1.4,.02,.02),M.trim); s.position.set(0,-.09+i*.07,.19); g.add(s); }
  const led=new THREE.Mesh(SPH(.015,8,6),glowMat(0x34d399,2.5)); led.position.set(.62,.05,.19); g.add(led);
}
const [clockC,clockX]=makeCanvas(512,512); const clockTex=canvasTex(clockC);
function drawClockFace(){
  const x=clockX,c=256; x.clearRect(0,0,512,512);
  const g=x.createRadialGradient(c,c-40,30,c,c,252); g.addColorStop(0,'#ffffff'); g.addColorStop(1,'#e6eaf1');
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
  x.fillStyle='#c9a24b'; x.font='600 17px "Space Grotesk", Arial'; x.fillText('HORA DO SEU SISTEMA',c,c+112);
  x.textBaseline='alphabetic'; clockTex.needsUpdate=true;
}
drawClockFace(); redrawFns.push(drawClockFace);
export const clockHands={};
{
  const g=new THREE.Group(); g.position.set(-ROOM_W/2+.1,4.2,-3.4); g.rotation.y=Math.PI/2; room.add(g);
  const rim=new THREE.Mesh(TOR(.34,.04),M.gold); g.add(rim);
  const body=new THREE.Mesh(CYL(.34,.34,.06,32),M.dark); body.rotation.x=Math.PI/2; body.position.z=-.03; g.add(body);
  const face=new THREE.Mesh(new THREE.CircleGeometry(.325,40),std({map:clockTex,roughness:.5}));
  face.position.z=.012; g.add(face);
  const mk=(w,l,cor,z,tail=0)=>{ const h=new THREE.Group(); h.userData.dynamic=true;
    const m=new THREE.Mesh(BOX(w,l,.012),std({color:cor,roughness:.35})); m.position.y=l/2-.02; h.add(m);
    if(tail){ const t=new THREE.Mesh(BOX(w*1.5,tail,.012),std({color:cor,roughness:.35})); t.position.y=-tail/2; h.add(t); }
    h.position.z=z; g.add(h); return h; };
  clockHands.h=mk(.036,.16,0x232833,.03);
  clockHands.m=mk(.026,.245,0x232833,.045);
  clockHands.s=mk(.009,.27,0xd0343f,.06,.065);
  const pin=new THREE.Mesh(SPH(.021,10,8),M.gold); pin.position.z=.075; g.add(pin);
}
function artFrame(w,h,z,y,draw){
  const [c,x]=makeCanvas(256,Math.round(256*h/w)); draw(x,c.width,c.height);
  const t=canvasTex(c); redrawFns.push(()=>{draw(x,c.width,c.height); t.needsUpdate=true;});
  const g=new THREE.Group(); g.position.set(-ROOM_W/2+.08,y,z); g.rotation.y=Math.PI/2; room.add(g);
  const f=new THREE.Mesh(RB(w+.12,h+.12,.07,.02),M.gold); g.add(f);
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

const [tvC,tvX]=makeCanvas(384,216); const tvTex=canvasTex(tvC);
const TV_HEADLINES=['Kayla cresce: 6 lojas ativas no app','Conselho debate expansão multi-cliente',
  'DJC Notícias: boletim especial das 21h','Automação de e-mails ganha novos agentes'];
export function drawTV(t){
  const x=tvX,W=384,H=216;
  const hue=(t*6)%360;
  const g=x.createLinearGradient(0,0,W,H);
  g.addColorStop(0,`hsl(${hue},52%,26%)`); g.addColorStop(1,`hsl(${(hue+70)%360},58%,16%)`);
  x.fillStyle=g; x.fillRect(0,0,W,H);
  x.textAlign='left';
  x.fillStyle='#fff'; x.font='800 30px Unbounded, Arial'; x.fillText('DJC',22,56);
  x.fillStyle='#f5b942'; x.font='600 17px "Space Grotesk", Arial'; x.fillText('NOTÍCIAS',24,78);
  const pul=.5+.5*Math.sin(t*4);
  x.fillStyle=`rgba(239,68,68,${.5+.5*pul})`; rr(x,W-100,20,80,26,6); x.fill();
  x.fillStyle='#fff'; x.font='700 14px "Space Grotesk", Arial'; x.fillText('● AO VIVO',W-92,38);
  x.textAlign='right'; x.fillStyle='rgba(255,255,255,.85)'; x.font='600 15px "Space Grotesk", Arial';
  x.fillText(hhmmss(),W-20,78); x.textAlign='left';
  x.fillStyle='rgba(10,14,22,.82)'; x.fillRect(0,H-44,W,44);
  x.fillStyle='#f5b942'; x.fillRect(0,H-44,84,44);
  x.fillStyle='#12151d'; x.font='700 15px "Space Grotesk", Arial'; x.fillText('ÚLTIMA',10,H-26); x.fillText('HORA',10,H-9);
  const msg=TV_HEADLINES[Math.floor(t/6)%TV_HEADLINES.length]+'   •   '+TV_HEADLINES[(Math.floor(t/6)+1)%TV_HEADLINES.length]+'   •   ';
  x.font='600 18px "Space Grotesk", Arial'; const mw=x.measureText(msg).width, off=(t*60)%mw;
  x.fillStyle='#f2f5fa'; x.fillText(msg,94-off,H-16); x.fillText(msg,94-off+mw,H-16);
  tvTex.needsUpdate=true;
}
drawTV(0);
{
  const g=new THREE.Group(); g.position.set(-ROOM_W/2+.1,3.05,1.6); g.rotation.y=Math.PI/2; room.add(g);
  const f=new THREE.Mesh(RB(2.2,1.32,.09,.03),M.dark); g.add(f);
  const s=new THREE.Mesh(new THREE.PlaneGeometry(2.06,1.16),screenMat(tvTex)); s.position.z=.055; g.add(s);
  const sb=new THREE.Mesh(RB(1.3,.11,.09,.04),M.dark); sb.position.set(0,-.8,.055); g.add(sb);
  const sbg=new THREE.Mesh(BOX(1.1,.018,.018),neonMat); sbg.position.set(0,-.8,.11); g.add(sbg);
}

/* ===================== PLANTAS ===================== */
const LEAF_GEO=(()=>{
  const s=new THREE.Shape();
  s.moveTo(0,0);
  s.bezierCurveTo(.11,.07,.17,.21,.10,.35);
  s.bezierCurveTo(.06,.43,.02,.47,0,.52);
  s.bezierCurveTo(-.02,.47,-.06,.43,-.10,.35);
  s.bezierCurveTo(-.17,.21,-.11,.07,0,0);
  [[.058,.17,.022,.046],[-.058,.21,.020,.043],[.050,.29,.017,.036]].forEach(([hx,hy,rx,ry])=>{
    const h=new THREE.Path(); h.absellipse(hx,hy,rx,ry,0,TAU,false); s.holes.push(h); });
  return new THREE.ExtrudeGeometry(s,{depth:.006,bevelEnabled:false,curveSegments:10});
})();
export function plant(x,z,s=1,y=0){
  const g=new THREE.Group(); g.position.set(x,y,z); g.scale.setScalar(s); room.add(g);
  const pot=new THREE.Mesh(LATHE([[.13,0],[.168,.02],[.20,.28],[.175,.31],[.185,.33]],20),
    std({color:0x3d4757,roughness:.55,metalness:.22,envMapIntensity:.5}));
  pot.castShadow=true; pot.receiveShadow=true; g.add(pot);
  const band=new THREE.Mesh(TOR(.183,.013,TAU,20),M.gold); band.rotation.x=Math.PI/2; band.position.y=.285; g.add(band);
  const soil=new THREE.Mesh(new THREE.CircleGeometry(.165,14),std({color:0x241a12,roughness:1}));
  soil.rotation.x=-Math.PI/2; soil.position.y=.305; g.add(soil);
  for(let i=0;i<7;i++){
    const a=i/7*TAU+rand(-.22,.22), r=rand(.26,.44), h=rand(.55,.98), sc=rand(.9,1.35);
    const stem=new THREE.Mesh(TUBE([[0,.30,0],[Math.cos(a)*r*.35,.30+h*.55,Math.sin(a)*r*.35],
      [Math.cos(a)*r,.30+h,Math.sin(a)*r]],.012,10),M.stem); g.add(stem);
    const leaf=new THREE.Mesh(LEAF_GEO,i%2?M.leaf:M.leaf2);
    leaf.scale.setScalar(sc);
    leaf.position.set(Math.cos(a)*r,.30+h,Math.sin(a)*r);
    leaf.rotation.y=-a+Math.PI/2; leaf.rotation.x=-.55+rand(-.18,.18); leaf.rotation.z=rand(-.2,.2);
    leaf.castShadow=true; g.add(leaf);
  }
  const a=rand(0,TAU);
  const shoot=new THREE.Mesh(TUBE([[0,.30,0],[Math.cos(a)*.07,.52,Math.sin(a)*.07],
    [Math.cos(a)*.05,.62,Math.sin(a)*.05]],.009,8),M.stem); g.add(shoot);
  const baby=new THREE.Mesh(LEAF_GEO,M.leaf); baby.scale.setScalar(.5);
  baby.position.set(Math.cos(a)*.05,.62,Math.sin(a)*.05); baby.rotation.y=-a; baby.rotation.x=-.3; g.add(baby);
  return g;
}
export function bottle(x,y,z,cor,h=.24){
  const g=new THREE.Group(); g.position.set(x,y,z); room.add(g);
  const mat=new THREE.MeshPhysicalMaterial({color:cor,roughness:.08,metalness:0,transparent:true,opacity:.55,envMapIntensity:1.4});
  const b=new THREE.Mesh(CYL(.045,.05,h,12),mat); b.position.y=h/2; g.add(b);
  const neck=new THREE.Mesh(CYL(.016,.03,.07,8),mat); neck.position.y=h+.03; g.add(neck);
  const cap=new THREE.Mesh(CYL(.018,.018,.025,8),M.gold); cap.position.y=h+.075; g.add(cap);
}

/* ===================== PRATELEIRAS ===================== */
{
  [1.86,2.66].forEach(y=>{
    const b=new THREE.Mesh(RB(.32,.05,2.4,.015),M.wood);
    b.position.set(-ROOM_W/2+.2,y,-6.0); b.receiveShadow=true; room.add(b);
    [-7.05,-4.95].forEach(z=>{ const br=new THREE.Mesh(BOX(.26,.04,.05),M.trim);
      br.position.set(-ROOM_W/2+.18,y-.05,z); room.add(br); }); });
  const bookGeo=BOX(.2,.3,.046), bookMat=std({color:0xffffff,roughness:.75});
  const palette=[0xc9a24b,0x2dd4bf,0xd0343f,0x3f8ef7,0xe8e0cf,0x39445c,0xe879f9,0x4ade80];
  const books=new THREE.InstancedMesh(bookGeo,bookMat,40);
  const dm=new THREE.Object3D(), col=new THREE.Color(); let bi=0;
  const row=(y,z0,n)=>{ for(let i=0;i<n;i++){ const hg=rand(.8,1.15);
    dm.position.set(-ROOM_W/2+.2,y+.025+.15*hg,z0+i*.055);
    dm.scale.set(1,hg,rand(.8,1.1)); dm.rotation.set(i===n-1?-.14:0,0,0); dm.updateMatrix();
    books.setMatrixAt(bi,dm.matrix); books.setColorAt(bi,col.setHex(palette[(bi*3+1)%palette.length])); bi++; } };
  row(1.86,-7.1,18); row(2.66,-7.1,15);
  for(let i=0;i<7;i++){ dm.position.set(-ROOM_W/2+.2,2.66+.025+.024+i*.048,-5.5);
    dm.scale.set(1,.8,1); dm.rotation.set(Math.PI/2,0,rand(-.06,.06)); dm.updateMatrix();
    books.setMatrixAt(bi,dm.matrix); books.setColorAt(bi,col.setHex(palette[(bi*5)%palette.length])); bi++; }
  books.count=bi; books.instanceMatrix.needsUpdate=true;
  if(books.instanceColor) books.instanceColor.needsUpdate=true;
  room.add(books);
  const tr=new THREE.Group(); tr.position.set(-ROOM_W/2+.2,2.685,-5.05); room.add(tr);
  const base=new THREE.Mesh(RB(.2,.06,.2,.015),M.dark); base.position.y=.03; tr.add(base);
  const cup=new THREE.Mesh(LATHE([[.09,0],[.09,.02],[.03,.05],[.028,.12],[.075,.16],[.1,.26],[.085,.33],[.095,.35]],20),M.gold);
  cup.position.y=.06; tr.add(cup);
  bottle(-ROOM_W/2+.2,2.685,-5.85,0x9a6b2f,.2);
  bottle(-ROOM_W/2+.24,1.885,-5.4,0x2f6b3a,.22);
  plant(-ROOM_W/2+.24,-5.0,.4,1.885);
}