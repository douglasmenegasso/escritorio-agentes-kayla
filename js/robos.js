import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { scene, camera, state, RB, BOX, CYL, SPH, CAP, TOR, std, canvasTex, glowMat } from './core.js';
import { M } from './materiais.js';
import { makeCanvas, rr, fitText, hexA, wrap2, rand, clamp, lerp, redrawFns } from './utils.js';
import { AGENTES, EQUIPES } from './config.js';
import { chairByAgent } from './estacoes.js';

export const robotsGroup=new THREE.Group(); scene.add(robotsGroup);
export const robots=[];
const HIPS_STAND=.86;
const jointMat=M.joint, goldMat=M.gold;
const ringMat=glowMat(0xf5b942,2.4);
const SEAT={ desk:{hips:.62,thigh:-1.25,knee:1.45}, meet:{hips:.60,thigh:-1.25,knee:1.45} };

function facePanelGeo(w,h,sag){
  const g=new THREE.PlaneGeometry(w,h,14,1);
  const R=(w*w)/(8*sag)+sag/2,p=g.attributes.position;
  for(let i=0;i<p.count;i++){ const px=p.getX(i); p.setZ(i,-(R-Math.sqrt(Math.max(0,R*R-px*px)))); }
  g.computeVertexNormals(); return g;
}
const FACE_SCR=facePanelGeo(.175,.105,.038), FACE_BEZ=facePanelGeo(.192,.122,.048);

/* =====================================================================
   FUSÃO DE PEÇAS ESTÁTICAS (mesmo material, mesmo pai)
   Visual idêntico, mas ~16 objetos/draw calls a menos POR ROBÔ.
   As geometrias fundidas são construídas UMA vez e compartilhadas.
===================================================================== */
const _m=new THREE.Matrix4(), _q=new THREE.Quaternion(), _e=new THREE.Euler(),
      _p=new THREE.Vector3(), _s=new THREE.Vector3();
function fuse(parts){
  const gs=[];
  for(let i=0;i<parts.length;i++){
    const p=parts[i];
    let g=p.g.clone();
    if(g.index) g=g.toNonIndexed();
    for(const k in g.attributes) if(k!=='position'&&k!=='normal'&&k!=='uv') g.deleteAttribute(k);
    if(!g.attributes.uv){
      const n=g.attributes.position.count;
      g.setAttribute('uv',new THREE.BufferAttribute(new Float32Array(n*2),2));
    }
    const r=p.r||[0,0,0], s=p.s||[1,1,1];
    _e.set(r[0],r[1],r[2]); _q.setFromEuler(_e);
    _p.set(p.p[0],p.p[1],p.p[2]); _s.set(s[0],s[1],s[2]);
    _m.compose(_p,_q,_s);
    g.applyMatrix4(_m);
    gs.push(g);
  }
  const out=mergeGeometries(gs,false);
  for(let i=0;i<gs.length;i++) gs[i].dispose();
  return out;
}
const G_HIPS_JOINT=fuse([
  {g:SPH(1,16,10),p:[0,.09,0],s:[.112,.115,.085]},
  {g:BOX(.175,.009,.006),p:[0,.40,.093]},
  {g:BOX(.135,.008,.006),p:[0,.19,.098]},
  {g:BOX(.055,.008,.006),p:[-.075,.455,.078],r:[0,0,.22]},
  {g:BOX(.055,.008,.006),p:[.075,.455,.078],r:[0,0,-.22]},
  {g:RB(.15,.22,.06,.028),p:[0,.28,-.132]},
  {g:CYL(.032,.042,.07,10),p:[0,.52,0]}
]);
const G_HIPS_ARMOR=fuse([
  {g:RB(.175,.12,.13,.045),p:[0,0,0]},
  {g:SPH(1,20,14),p:[0,.28,0],s:[.152,.30,.104]}
]);
const G_HEAD_JOINT=fuse([
  {g:BOX(.02,.055,.10),p:[0,.175,-.01]},
  {g:FACE_BEZ,p:[0,.08,.114]}
]);
const G_EARS=fuse([
  {g:CYL(.023,.023,.014,10),p:[-.106,.08,-.005],r:[0,0,Math.PI/2]},
  {g:CYL(.023,.023,.014,10),p:[.106,.08,-.005],r:[0,0,Math.PI/2]}
]);
const G_ELBOW=fuse([
  {g:SPH(.035,12,8),p:[0,0,0]},
  {g:CAP(.031,.16),p:[0,-.10,0]}
]);
const G_KNEE=fuse([
  {g:SPH(.044,12,8),p:[0,0,0]},
  {g:RB(.078,.05,.16,.02),p:[0,-.42,.03]}
]);
function handGeo(side){
  return fuse([
    {g:RB(.055,.07,.038,.014),p:[0,0,0]},
    {g:CAP(.010,.022),p:[side*.033,0,.013],r:[0,0,side*.6]}
  ]);
}
const G_HAND_L=handGeo(-1), G_HAND_R=handGeo(1);
const G_PAD=SPH(1,14,10), G_UP=CAP(.037,.18), G_THIGH=CAP(.049,.24), G_SHIN=CAP(.04,.28);
const G_HELMET=SPH(1,20,14), G_CORE=CYL(.019,.019,.012,12), G_SLIT=BOX(.10,.014,.006);
const G_RING=TOR(.32,.018,Math.PI*2,28);

/* =====================================================================
   ETIQUETAS — menores e proporcionais, ainda legíveis.
   Canvas/textura em cache; tamanho em pixels de tela (não encolhe ao
   afastar). SEM haste/fio: a etiqueta fica junto do robô.
===================================================================== */
function labelSprite(a,mini){
  const W=mini?288:384, H=mini?82:146;
  const team=EQUIPES[a.equipe].cor;
  const [c,x]=makeCanvas(W,H);
  let nameFont=null, roleFont=null;
  const draw=()=>{
    x.clearRect(0,0,W,H);
    const pad=mini?8:9, tail=mini?9:11, rad=mini?15:18;
    const bx=pad, by=pad, bw=W-pad*2, bh=H-pad*2-tail;
    x.shadowColor='rgba(0,0,0,.85)'; x.shadowBlur=11; x.shadowOffsetY=3;
    rr(x,bx,by,bw,bh,rad); x.fillStyle='rgba(5,8,14,.96)'; x.fill();
    x.shadowBlur=0; x.shadowOffsetY=0;
    x.strokeStyle='rgba(255,255,255,.13)'; x.lineWidth=8; rr(x,bx,by,bw,bh,rad); x.stroke();
    x.strokeStyle='rgba(0,0,0,.92)'; x.lineWidth=5; rr(x,bx,by,bw,bh,rad); x.stroke();
    x.strokeStyle=team; x.lineWidth=3; rr(x,bx+2,by+2,bw-4,bh-4,rad-2); x.stroke();
    x.fillStyle=team; rr(x,bx+8,by+9,7,bh-18,4); x.fill();
    x.beginPath();
    x.moveTo(W/2-10,by+bh-2); x.lineTo(W/2+10,by+bh-2); x.lineTo(W/2,by+bh+tail);
    x.closePath();
    x.fillStyle='rgba(5,8,14,.96)'; x.fill();
    x.strokeStyle=team; x.lineWidth=2; x.stroke();
    x.textAlign='left'; x.lineJoin='round'; x.miterLimit=2;
    const tx=bx+25;
    if(nameFont===null){ x.font=(mini?'800 44px':'800 48px')+' "Space Grotesk", Arial'; fitText(x,a.nome,bw-42); nameFont=x.font; }
    else x.font=nameFont;
    x.lineWidth=6; x.strokeStyle='rgba(0,0,0,.95)'; x.strokeText(a.nome,tx,mini?by+47:by+55);
    x.fillStyle='#ffffff'; x.fillText(a.nome,tx,mini?by+47:by+55);
    if(!mini){
      if(roleFont===null){ x.font='600 32px "Space Grotesk", Arial'; fitText(x,a.cargo,bw-42); roleFont=x.font; }
      else x.font=roleFont;
      x.lineWidth=5; x.strokeStyle='rgba(0,0,0,.95)'; x.strokeText(a.cargo,tx,by+99);
      x.fillStyle='#dde5f3'; x.fillText(a.cargo,tx,by+99);
    }
    tex.needsUpdate=true;
  };
  const tex=canvasTex(c); draw(); redrawFns.push(draw);
  const sp=new THREE.Sprite(new THREE.SpriteMaterial({map:tex,transparent:true,depthTest:false,depthWrite:false}));
  sp.center.set(.5,0); sp.renderOrder=mini?60:61; sp.visible=false; sp.userData.aid=a.id;
  /* ~23% menor que antes: nome ≈ 16,5 px, cargo ≈ 11 px na tela */
  sp.userData.px=mini?{w:100,h:100*H/W}:{w:132,h:132*H/W};
  return sp;
}
function makeBubble(){
  const [c,x]=makeCanvas(384,140); const tex=canvasTex(c);
  const sp=new THREE.Sprite(new THREE.SpriteMaterial({map:tex,transparent:true,depthTest:false,depthWrite:false}));
  sp.center.set(.5,0); sp.renderOrder=62; sp.visible=false; sp.userData.px={w:220,h:220*140/384};
  return {sp,c,x,tex,scale:0};
}
function drawBubble(b,a,text){
  const x=b.x; x.clearRect(0,0,384,140);
  x.shadowColor='rgba(0,0,0,.5)'; x.shadowBlur=12; x.shadowOffsetY=3;
  rr(x,6,6,372,106,22); x.fillStyle='rgba(248,250,254,.98)'; x.fill();
  x.shadowBlur=0; x.shadowOffsetY=0;
  x.strokeStyle='rgba(18,24,38,.3)'; x.lineWidth=2; rr(x,6,6,372,106,22); x.stroke();
  x.beginPath(); x.moveTo(64,110); x.lineTo(94,110); x.lineTo(70,134); x.closePath();
  x.fillStyle='rgba(248,250,254,.98)'; x.fill();
  x.textAlign='left';
  x.fillStyle=EQUIPES[a.equipe].cor==='#f5b942'?'#9a6b12':EQUIPES[a.equipe].cor;
  x.font='700 19px "Space Grotesk", Arial'; x.fillText(a.nome,26,34);
  x.fillStyle='#131a28'; x.font='600 26px "Space Grotesk", Arial';
  wrap2(x,text,330).forEach((l,i)=>x.fillText(l,26,66+i*30));
  b.tex.needsUpdate=true;
}
function drawFace(r,t){
  const x=r.face.x,W=256,H=152,col=r.eyeColor,e=r.eye;
  x.clearRect(0,0,W,H);
  x.fillStyle='#04070d'; x.fillRect(0,0,W,H);
  x.fillStyle='rgba(255,255,255,.022)';
  for(let y=0;y<H;y+=6) x.fillRect(0,y,W,2);
  x.strokeStyle=hexA(col,.10); x.lineWidth=2; rr(x,8,8,W-16,H-16,14); x.stroke();
  const talking=r.mode==='talk'&&r.group&&r.group.state==='chat';
  const speaker=talking&&r.group.members[r.group.speaker]===r;
  const openH=Math.max(5,72*(1-e.blink*.95));
  const pw=speaker?38:34, ph=Math.max(4,openH*.62);
  for(let i=0;i<2;i++){
    const cx=i?168:88;
    x.fillStyle=hexA(col,.15); rr(x,cx-31,74-openH/2,62,openH,Math.min(24,openH/2)); x.fill();
    x.strokeStyle=hexA(col,.38); x.lineWidth=2; rr(x,cx-31,74-openH/2,62,openH,Math.min(24,openH/2)); x.stroke();
    const px=cx+e.lx*13, py=74+e.ly*10;
    x.fillStyle=col; rr(x,px-pw/2,py-ph/2,pw,ph,Math.min(15,ph/2)); x.fill();
    if(ph>12){ x.fillStyle='rgba(255,255,255,.85)';
      x.beginPath(); x.arc(px-pw*.2,py-ph*.22,Math.max(2,ph*.1),0,Math.PI*2); x.fill(); }
  }
  if(speaker){ for(let i=0;i<5;i++){ const h=5+Math.abs(Math.sin(t*9+i*.9))*15;
      x.fillStyle=hexA(col,.8); rr(x,104+i*12,128-h/2,7,h,3); x.fill(); } }
  else { x.fillStyle=hexA(col,.22); rr(x,112,126,32,4,2); x.fill(); }
  r.face.tex.needsUpdate=true;
}
/* escrita com guarda: não suja matriz/uniform quando o valor não muda */
function setRY(o,v){ if(Math.abs(o.rotation.y-v)>1e-4) o.rotation.y=v; }
function setRX(o,v){ if(Math.abs(o.rotation.x-v)>1e-4) o.rotation.x=v; }
function setPY(o,v){ if(Math.abs(o.position.y-v)>1e-5) o.position.y=v; }

function buildRobot(a){
  const armor=std({color:a.cor,roughness:.32,metalness:.85,envMapIntensity:.9});
  const eyeColor='#'+new THREE.Color(a.visor||0x7fd8ff).getHexString();
  const visorMat=std({color:0x0a141c,emissive:a.visor||0x7fd8ff,emissiveIntensity:2,roughness:.3,side:THREE.DoubleSide});
  const reactorMat=std({color:0x1a0c0a,emissive:a.reator||0x63e7ff,emissiveIntensity:3.2,roughness:.3});
  const root=new THREE.Group(); root.position.set(a.pos[0],0,a.pos[1]); root.rotation.y=a.rot;
  root.userData.aid=a.id; root.userData.dynamic=true; robotsGroup.add(root);

  const chair=chairByAgent[a.id]||null;
  const seated=(a.pose==='desk'||a.pose==='meet')&&!!chair;
  const seatCfg=a.pose==='meet'?SEAT.meet:SEAT.desk;
  const hipsSeat=seated?seatCfg.hips:HIPS_STAND;

  const hips=new THREE.Group(); hips.position.y=seated?hipsSeat:HIPS_STAND; root.add(hips);
  const body=new THREE.Mesh(G_HIPS_ARMOR,armor); body.castShadow=true; hips.add(body);
  hips.add(new THREE.Mesh(G_HIPS_JOINT,jointMat));
  const core=new THREE.Mesh(G_CORE,reactorMat); core.rotation.x=Math.PI/2; core.position.set(0,.31,.104); hips.add(core);
  const slit=new THREE.Mesh(G_SLIT,visorMat); slit.position.set(0,.31,-.166); hips.add(slit);

  const head=new THREE.Group(); head.position.y=.57; hips.add(head);
  const helmet=new THREE.Mesh(G_HELMET,armor);
  helmet.scale.set(.105,.12,.108); helmet.position.y=.08; helmet.castShadow=true; head.add(helmet);
  head.add(new THREE.Mesh(G_HEAD_JOINT,jointMat));
  head.add(new THREE.Mesh(G_EARS,goldMat));
  const [fc,fx]=makeCanvas(256,152); const faceTex=canvasTex(fc);
  const faceMat=std({color:0x000000,emissive:0xffffff,emissiveMap:faceTex,emissiveIntensity:1.7,roughness:.28,metalness:0});
  const scr=new THREE.Mesh(FACE_SCR,faceMat); scr.position.set(0,.08,.1185); head.add(scr);

  function arm(side){
    const sh=new THREE.Group(); sh.position.set(side*.178,.42,0); hips.add(sh);
    const pad=new THREE.Mesh(G_PAD,armor); pad.scale.set(.072,.062,.072);
    pad.position.set(side*.014,.014,0); sh.add(pad);
    const up=new THREE.Mesh(G_UP,jointMat); up.position.y=-.12; sh.add(up);
    const el=new THREE.Group(); el.position.y=-.24; sh.add(el);
    const fore=new THREE.Mesh(G_ELBOW,armor); fore.castShadow=true; el.add(fore);
    const hand=new THREE.Group(); hand.position.y=-.22; el.add(hand);
    hand.add(new THREE.Mesh(side<0?G_HAND_L:G_HAND_R,jointMat));
    return {sh,el,hand};
  }
  const armL=arm(-1),armR=arm(1);
  function leg(side){
    const th=new THREE.Group(); th.position.set(side*.082,-.05,0); hips.add(th);
    const tm=new THREE.Mesh(G_THIGH,armor); tm.position.y=-.16; tm.castShadow=true; th.add(tm);
    const kn=new THREE.Group(); kn.position.y=-.36; th.add(kn);
    const lower=new THREE.Mesh(G_SHIN,armor); lower.position.y=-.18; lower.castShadow=true; kn.add(lower);
    const knee=new THREE.Mesh(G_KNEE,jointMat); knee.castShadow=true; kn.add(knee);
    return {th,kn};
  }
  const legL=leg(-1),legR=leg(1);
  const seatBase=a.pose==='desk'?{shL:-.95,shR:-.95,elL:-.5,elR:-.5}
    :a.pose==='meet'?{shL:-.55,shR:-.55,elL:-.55,elR:-.55}
    :{shL:-.1,shR:-.35,elL:-.15,elR:-.5};
  if(a.pose==='point'){ seatBase.shR=-2.15; seatBase.elR=-.25; seatBase.shL=-.12; }

  const labelFull=labelSprite(a,false), labelMini=labelSprite(a,true);
  const labelY=seated?1.62:1.86;
  labelFull.position.y=labelY; labelMini.position.y=labelY;
  root.add(labelFull,labelMini);
  const bubble=makeBubble(); bubble.sp.position.y=seated?1.56:1.78; root.add(bubble.sp);
  const ring=new THREE.Mesh(G_RING,ringMat);
  ring.rotation.x=Math.PI/2; ring.position.y=.03; ring.visible=false; root.add(ring);
  root.traverse(o=>{ o.userData.aid=a.id; });
  const r={a,idx:robots.length,root,hips,head,armL,armR,legL,legR,labelFull,labelMini,labelY,bubble,ring,
    visorMat,reactorMat,faceMat,
    face:{c:fc,x:fx,tex:faceTex},eyeColor,
    eye:{blink:0,blinkT:rand(1.2,4.5),blinkPhase:0,lx:0,ly:0,tx:0,ty:0,sacT:rand(.4,2)},
    faceAcc:rand(0,.07),animAcc:0,
    seatBase,standBase:{shL:-.12,shR:-.12,elL:-.25,elR:-.25},
    home:{x:a.pos[0],z:a.pos[1],rot:a.rot,seated,hipsSeat},
    seatCfg, chair,
    poseT:seated?0:1,mode:'home',
    path:null,pathIdx:0,walkPh:rand(0,Math.PI*2),group:null,
    phase:rand(0,Math.PI*2),
    lab:{sx:0,sy:0,onScreen:true,screenH:120,lx:a.pos[0],lz:a.pos[1],lm:'home'}};
  const dyn=new Set([ring,labelFull,labelMini,bubble.sp]);
  root.traverse(o=>{ if(o.isMesh&&!dyn.has(o)){ o.updateMatrix(); o.matrixAutoUpdate=false; } });
  drawFace(r,0); robots.push(r);
}
AGENTES.forEach(buildRobot);
export const bambino=robots.find(r=>r.a.id==='bambino');

/* ===================== NAVEGAÇÃO ===================== */
const OBST=[
  {t:'r',x1:-8.4,z1:-6.9,x2:2.75,z2:-5.6},
  {t:'r',x1:4.65,z1:-6.9,x2:8.55,z2:-5.6},
  {t:'r',x1:-10.8,z1:-1.45,x2:-9.5,z2:3.45},
  {t:'e',cx:-5.2,cz:.6,rx:1.12,rz:1.12},
  {t:'e',cx:5.6,cz:1.6,rx:2.95,rz:1.65},
  {t:'r',x1:-7.2,z1:3.2,x2:-2.4,z2:7.3},
  {t:'r',x1:2.55,z1:4.75,x2:5.45,z2:6.45},
  {t:'r',x1:5.5,z1:6.2,x2:6.3,z2:6.95},
  {t:'r',x1:6.9,z1:4.45,x2:9.5,z2:6.0},
  {t:'e',cx:-10.35,cz:4.95,rx:.55,rz:.55},
  {t:'e',cx:10.45,cz:-3.3,rx:.5,rz:.5},
  {t:'e',cx:-10.35,cz:-3.3,rx:.45,rz:.45}
];
const MARG=.28;
const AISLES=[[0.9,-2.6],[0.2,3.8],[-2.6,-2.6],[-7.6,-2.6],[9.4,-2.6],[-1.6,-2.6]];
const SPOTS=[{p:[0.2,3.8],r:.8},{p:[1.8,-2.4],r:.8},{p:[9.2,-2.9],r:.7},{p:[-7.6,-2.6],r:.7},{p:[-5.2,.6],r:1.8}];
const spotBusy=SPOTS.map(()=>false);
function hitsObst(x1,z1,x2,z2,o){
  if(o.t==='r'){
    const a=o.x1-MARG,b=o.x2+MARG,c=o.z1-MARG,d=o.z2+MARG;
    let t0=0,t1=1; const dx=x2-x1,dz=z2-z1;
    const p=[-dx,dx,-dz,dz],q=[x1-a,b-x1,z1-c,d-z1];
    for(let i=0;i<4;i++){
      if(Math.abs(p[i])<1e-9){ if(q[i]<0) return false; }
      else{ const t=q[i]/p[i];
        if(p[i]<0){ if(t>t1) return false; if(t>t0) t0=t; }
        else{ if(t<t0) return false; if(t<t1) t1=t; } } }
    return true;
  }
  const rx=o.rx+MARG,rz=o.rz+MARG;
  for(let i=0;i<=16;i++){ const t=i/16,px=x1+(x2-x1)*t,pz=z1+(z2-z1)*t;
    const nx=(px-o.cx)/rx,nz=(pz-o.cz)/rz; if(nx*nx+nz*nz<1) return true; }
  return false;
}
function clear(x1,z1,x2,z2){ for(let i=0;i<OBST.length;i++) if(hitsObst(x1,z1,x2,z2,OBST[i])) return false; return true; }
function findPath(fx,fz,tx,tz){
  if(clear(fx,fz,tx,tz)) return [[tx,tz]];
  for(const v of AISLES) if(clear(fx,fz,v[0],v[1])&&clear(v[0],v[1],tx,tz)) return [v,[tx,tz]];
  for(const v1 of AISLES) for(const v2 of AISLES){
    if(v1===v2) continue;
    if(clear(fx,fz,v1[0],v1[1])&&clear(v1[0],v1[1],v2[0],v2[1])&&clear(v2[0],v2[1],tx,tz)) return [v1,v2,[tx,tz]]; }
  return null;
}
function sendTo(r,tx,tz,mode){
  const p=findPath(r.root.position.x,r.root.position.z,tx,tz);
  if(!p) return false;
  r.path=p; r.pathIdx=0; r.mode=mode; return true;
}
function goHome(r){
  if(sendTo(r,r.home.x,r.home.z,'return')) return;
  r.root.position.set(r.home.x,r.root.position.y,r.home.z);
  r.root.rotation.y=r.home.rot;
  r.path=null; r.pathIdx=0; r.mode='home';
}

/* ===================== VIDA SOCIAL ===================== */
const DIALOGOS=[
  ['O lote de pedidos travou de novo?','Não, era fila do WhatsApp. Já normalizei.','Boa. Avisa o pessoal da verificação.'],
  ['Fechou a arte da capa?','Falta só o logo em alta resolução.','Te mando em dois minutos, calma.'],
  ['A reunião do conselho é agora?','Daqui a pouco, na mesa grande.','Então vamos agilizar por aqui.'],
  ['O relatório de custos ficou pronto?','Ficou, caiu doze por cento esse mês.','Excelente. Leva direto pro conselho.'],
  ['Alguém viu o pessoal do atendimento?','Está na estação do meio, respondendo tickets.','Depois eu passo lá pra ajudar.'],
  ['Bora um pingue-pongue rápido?','Só depois que eu fechar essa pauta.','Fechado, eu espero aqui.'],
  ['O painel de execuções atualizou?','Atualizou, está tudo na tela da parede.','Ótimo, então seguimos a fila.'],
  ['Como está a fila do AutoMail?','Três e-mails classificados agora.','Ótimo, mantém o roteador de reserva.'],
  ['Sua estação travou também?','Não, só a minha tava com o build antigo.','Atualiza aí e me avisa.'],
];
const groups=[]; let nextConvo=5;
function tryStartConvo(){
  const free=[]; for(let i=0;i<SPOTS.length;i++) if(!spotBusy[i]) free.push(i);
  if(!free.length) return;
  const si=free[Math.floor(Math.random()*free.length)],spot=SPOTS[si];
  let deskAway=0; for(const r of robots) if(r.a.pose==='desk'&&r.mode!=='home') deskAway++;
  const cands=[]; for(const r of robots) if(r.mode==='home'&&state.faceView!==r) cands.push(r);
  cands.sort(()=>Math.random()-.5);
  const want=Math.random()<.4?3:2; const members=[]; let away=deskAway;
  for(const r of cands){
    if(members.length>=want) break;
    if(r.a.pose==='desk'&&away>=2) continue;
    const ang=(members.length/want)*Math.PI*2+rand(-.3,.3);
    const tx=spot.p[0]+Math.cos(ang)*spot.r, tz=spot.p[1]+Math.sin(ang)*spot.r;
    const p=findPath(r.root.position.x,r.root.position.z,tx,tz); if(!p) continue;
    r.path=p; r.pathIdx=0; r.mode='walk'; members.push(r); if(r.a.pose==='desk') away++;
  }
  if(members.length<2){ for(const r of members){ r.mode='home'; r.path=null; } return; }
  spotBusy[si]=true;
  const lines=DIALOGOS[Math.floor(Math.random()*DIALOGOS.length)];
  const g={si,spot:spot.p,members,state:'gather',lines,lineIdx:0,lineTimer:0,timer:lines.length*3.1+1.2,speaker:-1};
  for(const r of members) r.group=g;
  groups.push(g);
}
function showLine(g,i){
  for(const r of g.members){ r.bubble.sp.visible=false; r.bubble.scale=0; }
  const r=g.members[i%g.members.length];
  drawBubble(r.bubble,r.a,g.lines[i]); r.bubble.sp.visible=true; r.bubble.scale=.5;
  g.speaker=i%g.members.length;
}
export function updateGroups(dt,t){
  if(t>nextConvo&&groups.length<2){ tryStartConvo(); nextConvo=t+rand(7,13); }
  for(let i=groups.length-1;i>=0;i--){
    const g=groups[i];
    if(g.state==='gather'){
      let all=true; for(const r of g.members) if(r.mode!=='talk'){ all=false; break; }
      if(all){ g.state='chat'; g.lineTimer=3.1; showLine(g,0); }
    } else {
      g.timer-=dt*state.speed; g.lineTimer-=dt*state.speed;
      if(g.lineTimer<=0){ g.lineIdx++;
        if(g.lineIdx<g.lines.length){ showLine(g,g.lineIdx); g.lineTimer=3.1; }
        else for(const r of g.members){ r.bubble.sp.visible=false; r.bubble.scale=0; } }
      if(g.timer<=0){
        for(const r of g.members){ r.bubble.sp.visible=false; r.bubble.scale=0; r.group=null; goHome(r); }
        spotBusy[g.si]=false; groups.splice(i,1);
      }
    }
  }
}
function angleLerp(a,b,k){ let d=b-a; while(d>Math.PI)d-=Math.PI*2; while(d<-Math.PI)d+=Math.PI*2; return a+d*k; }
const camWorld=new THREE.Vector3(),camLocal=new THREE.Vector3();
export function updateRobot(r,dt,t){
  const sp=state.speed,ph=r.phase,frozen=state.faceView===r;
  let moving=false,swing=0;
  if(frozen){
    camera.getWorldPosition(camWorld); camLocal.copy(camWorld); r.root.worldToLocal(camLocal);
    setRY(r.root,angleLerp(r.root.rotation.y,Math.atan2(camLocal.x,camLocal.z),Math.min(1,dt*2.6)));
    r.head.rotation.y=lerp(r.head.rotation.y,0,Math.min(1,dt*3));
  } else if(r.mode==='walk'||r.mode==='return'){
    const wp=r.path[r.pathIdx],pos=r.root.position;
    const dx=wp[0]-pos.x,dz=wp[1]-pos.z,dist=Math.hypot(dx,dz);
    if(dist<.07){ r.pathIdx++;
      if(r.pathIdx>=r.path.length){ r.path=null; r.mode=r.mode==='walk'?'talk':'home'; } }
    else{ moving=true; const step=Math.min(dist,1.35*dt*sp);
      pos.x+=dx/dist*step; pos.z+=dz/dist*step;
      setRY(r.root,angleLerp(r.root.rotation.y,Math.atan2(dx,dz),Math.min(1,dt*7)));
      r.walkPh+=dt*sp*7.4; }
    swing=moving?.42:0;
  } else if(r.mode==='talk'&&r.group){
    const sx=r.group.spot[0],sz=r.group.spot[1];
    setRY(r.root,angleLerp(r.root.rotation.y,Math.atan2(sx-r.root.position.x,sz-r.root.position.z),Math.min(1,dt*4)));
  } else if(r.mode==='home'){
    const pos=r.root.position;
    const dx=r.home.x-pos.x, dz=r.home.z-pos.z;
    if(dx*dx+dz*dz>1e-5){ const k=Math.min(1,dt*6); pos.x+=dx*k; pos.z+=dz*k; }
    else if(pos.x!==r.home.x||pos.z!==r.home.z){ pos.x=r.home.x; pos.z=r.home.z; }
    setRY(r.root,angleLerp(r.root.rotation.y,r.home.rot,Math.min(1,dt*3)));
  }
  if(r.chair){
    const dx=r.root.position.x-r.home.x, dz=r.root.position.z-r.home.z;
    if(dx*dx+dz*dz<.1225){
      if(r.chair.position.x!==r.home.x) r.chair.position.x=r.home.x;
      if(r.chair.position.z!==r.home.z) r.chair.position.z=r.home.z;
      setRY(r.chair,r.root.rotation.y);
    }
  }
  const away=r.mode!=='home';
  const canSit=r.home.seated&&!!r.chair;
  r.poseT=lerp(r.poseT,(away||!canSit)?1:0,Math.min(1,dt*3));
  const pose=r.poseT;
  const seatHips=canSit?r.home.hipsSeat:HIPS_STAND;
  const bob=Math.sin(t*1.3*sp+ph)*.012;
  setPY(r.hips,lerp(seatHips,HIPS_STAND,pose)+bob+(moving?Math.abs(Math.sin(r.walkPh))*.025:0));
  const sT=canSit?r.seatCfg.thigh:0, sK=canSit?r.seatCfg.knee:0;
  setRX(r.legL.th,lerp(sT,Math.sin(r.walkPh)*swing,pose));
  setRX(r.legR.th,lerp(sT,-Math.sin(r.walkPh)*swing,pose));
  setRX(r.legL.kn,lerp(sK,Math.max(0,-Math.sin(r.walkPh))*.55*swing,pose));
  setRX(r.legR.kn,lerp(sK,Math.max(0,Math.sin(r.walkPh))*.55*swing,pose));
  const sb=r.seatBase,tb=r.standBase;
  let shL=lerp(sb.shL,tb.shL,pose),shR=lerp(sb.shR,tb.shR,pose);
  let elL=lerp(sb.elL,tb.elL,pose),elR=lerp(sb.elR,tb.elR,pose);
  if(moving){ shL+=-Math.sin(r.walkPh)*.3; shR+=Math.sin(r.walkPh)*.3; }
  const talking=r.mode==='talk'&&r.group&&r.group.state==='chat';
  const isSpeaker=talking&&r.group.members[r.group.speaker]===r;
  if(frozen){ shL=-.22+Math.sin(t*1.1+ph)*.05; shR=-.22+Math.cos(t*1.2+ph)*.05; elL=-.42; elR=-.42;
    setRX(r.head,Math.sin(t*1.6+ph)*.03); }
  else if(isSpeaker){ shR=-1.15+Math.sin(t*2.2+ph)*.18; elR=-.55+Math.sin(t*2.6+ph)*.12;
    shL=-.25+Math.sin(t*1.4+ph)*.06; setRX(r.head,Math.sin(t*3+ph)*.05); }
  else if(talking){ setRX(r.head,Math.sin(t*2.4+ph)*.07); setRY(r.head,Math.sin(t*.6+ph)*.1); }
  else { setRX(r.head,0); if(r.mode==='home') setRY(r.head,Math.sin(t*.45*sp+ph)*.22); }
  if(!frozen&&r.mode==='home'&&r.a.pose==='desk'&&pose<.5){
    elL=sb.elL+Math.sin(t*9*sp+ph)*.07; elR=sb.elR+Math.cos(t*9.6*sp+ph)*.07; }
  setRX(r.armL.sh,shL); setRX(r.armR.sh,shR);
  setRX(r.armL.el,elL); setRX(r.armR.el,elR);
  const hi=(state.hovered===r||state.selected===r)?1:0;
  const glowBase=state.glow?1:.45;
  r.visorMat.emissiveIntensity=clamp((2+Math.sin(t*2.3+ph)*.22+hi)*glowBase,0,4);
  r.reactorMat.emissiveIntensity=clamp(3.2*(1+.18*Math.sin(t*3+ph))*Math.max(.25,state.neon)*glowBase,0,6.5);
  r.faceMat.emissiveIntensity=clamp((1.65*Math.max(.4,state.neon)+hi*.45)*glowBase,0,3.2);
  const e=r.eye;
  e.blinkT-=dt;
  if(e.blinkT<=0&&e.blinkPhase<=0){ e.blinkPhase=.15; e.blinkT=rand(2.2,6)+(Math.random()<.2?.18:0); }
  if(e.blinkPhase>0){ e.blinkPhase-=dt; e.blink=clamp(1-Math.abs(e.blinkPhase/.15*2-1),0,1); } else e.blink=0;
  e.sacT-=dt;
  if(e.sacT<=0){
    if(frozen){ e.tx=rand(-.3,.3); e.ty=rand(-.15,.15); }
    else if(moving){ e.tx=rand(-.25,.25); e.ty=-.1; }
    else if(talking){ e.tx=rand(-.75,.75); e.ty=rand(-.2,.25); }
    else { e.tx=rand(-1,1)*(Math.random()<.35?1:.4); e.ty=rand(-.35,.35); }
    e.sacT=rand(.7,2.4);
  }
  e.lx=lerp(e.lx,e.tx,Math.min(1,dt*9)); e.ly=lerp(e.ly,e.ty,Math.min(1,dt*9));
  r.faceAcc+=dt;
  const fi=frozen?.07:(r.lab.onScreen?(r.lab.screenH>170?.1:1.5):6);
  if(r.faceAcc>fi){ r.faceAcc=0; drawFace(r,t); }
  if(r.bubble.sp.visible&&r.bubble.scale<1) r.bubble.scale=lerp(r.bubble.scale,1,Math.min(1,dt*7));
  if(r.ring.visible){ const s=1+Math.sin(t*4)*.08; r.ring.scale.set(s,s,1); }
}

/* =====================================================================
   LAYOUT DAS ETIQUETAS — sem haste, deslocamento mínimo.
   Só recalcula quando câmera/robôs/estado mudam; nada por frame.
===================================================================== */
const _pv=new THREE.Vector3();
const S={x:0,y:0,z:0};
const OCC=[]; let occN=0;
const SCR=[]; let scrN=0;
const SCREEN_ZONES=[
  {t:'back', z:-7.80, x1:-9.45,x2:2.65, y1:1.10,y2:5.40},
  {t:'back', z:-7.84, x1:5.30,x2:8.70, y1:0.95,y2:2.90},
  {t:'left', x:-10.82, z1:-2.20,z2:2.90, y1:2.10,y2:5.00}
];
const ZP=[[0,0,0],[0,0,0],[0,0,0],[0,0,0]];
const orderIdx=[], rankArr=[], pendIdx=[]; let pendN=0;
for(let i=0;i<robots.length;i++){ orderIdx.push(i); rankArr.push(4); }
function cmpOrder(a,b){ return (rankArr[a]-rankArr[b])||(a-b); }
function pushOcc(x,y,w,h){ let r=OCC[occN]; if(!r) r=OCC[occN]={x:0,y:0,w:0,h:0};
  r.x=x;r.y=y;r.w=w;r.h=h; occN++; }
function pushScr(x,y,w,h){ let r=SCR[scrN]; if(!r) r=SCR[scrN]={x:0,y:0,w:0,h:0};
  r.x=x;r.y=y;r.w=w;r.h=h; scrN++; }
function toScreen(x,y,z){
  _pv.set(x,y,z).project(camera);
  S.x=(_pv.x*.5+.5)*innerWidth; S.y=(-_pv.y*.5+.5)*innerHeight; S.z=_pv.z;
  return S;
}
function hits(x,y,w,h,list,n){
  for(let i=0;i<n;i++){ const o=list[i];
    if(!(x+w+4<o.x||o.x+o.w+4<x||y+h+3<o.y||o.y+o.h+3<y)) return true; }
  return false;
}
function zoneRect(zn){
  if(zn.t==='back'){
    if(camera.position.z<=zn.z) return;
    ZP[0][0]=zn.x1;ZP[0][1]=zn.y1;ZP[0][2]=zn.z;
    ZP[1][0]=zn.x2;ZP[1][1]=zn.y1;ZP[1][2]=zn.z;
    ZP[2][0]=zn.x1;ZP[2][1]=zn.y2;ZP[2][2]=zn.z;
    ZP[3][0]=zn.x2;ZP[3][1]=zn.y2;ZP[3][2]=zn.z;
  } else {
    if(camera.position.x<=zn.x) return;
    ZP[0][0]=zn.x;ZP[0][1]=zn.y1;ZP[0][2]=zn.z1;
    ZP[1][0]=zn.x;ZP[1][1]=zn.y1;ZP[1][2]=zn.z2;
    ZP[2][0]=zn.x;ZP[2][1]=zn.y2;ZP[2][2]=zn.z1;
    ZP[3][0]=zn.x;ZP[3][1]=zn.y2;ZP[3][2]=zn.z2;
  }
  let minX=1e9,maxX=-1e9,minY=1e9,maxY=-1e9;
  for(let i=0;i<4;i++){
    const s=toScreen(ZP[i][0],ZP[i][1],ZP[i][2]);
    if(s.z>1) return;
    if(s.x<minX)minX=s.x; if(s.x>maxX)maxX=s.x;
    if(s.y<minY)minY=s.y; if(s.y>maxY)maxY=s.y;
  }
  if(maxX<0||minX>innerWidth||maxY<0||minY>innerHeight) return;
  pushScr(minX,minY,maxX-minX,maxY-minY);
}
function placeLabel(r,sp,sx,sy,px2w,k,avoidScreens){
  const w=sp.userData.px.w*k, h=sp.userData.px.h*k, step=h+4;
  for(let lvl=0;lvl<3;lvl++){
    const dy=lvl*step, rx=sx-w/2, ry=sy-h-dy;
    if(ry<70) break;
    if(rx<-8||rx+w>innerWidth+8) continue;
    if(hits(rx,ry,w,h,OCC,occN)) continue;
    if(avoidScreens&&hits(rx,ry,w,h,SCR,scrN)) continue;
    sp.visible=true;
    const py=r.labelY+dy*px2w;
    if(Math.abs(sp.position.y-py)>1e-5) sp.position.y=py;
    sp.scale.set(w*px2w,h*px2w,1);
    pushOcc(rx,ry,w,h);
    return true;
  }
  return false;
}
export function layoutLabels(){
  const px2w=(2*state.frustum)/(innerHeight*camera.zoom);
  const k=clamp(innerHeight/900,1,1.15);
  occN=0; scrN=0; pendN=0;
  for(let i=0;i<robots.length;i++){
    const r=robots[i];
    r.labelFull.visible=false; r.labelMini.visible=false; r.lab.onScreen=false;
  }
  if(!state.labels) return;
  for(let i=0;i<SCREEN_ZONES.length;i++) zoneRect(SCREEN_ZONES[i]);
  for(let i=0;i<robots.length;i++){
    const r=robots[i];
    r.head.getWorldPosition(_pv);
    const s=toScreen(_pv.x,_pv.y+.08,_pv.z);
    if(s.z>1) continue;
    pushOcc(s.x-20*k,s.y-24*k,40*k,48*k);
  }
  for(let i=0;i<robots.length;i++){
    const r=robots[i];
    if(!r.bubble.sp.visible) continue;
    r.root.getWorldPosition(_pv);
    const s=toScreen(_pv.x,_pv.y+(r.home.seated?1.56:1.78),_pv.z);
    if(s.z>1) continue;
    const pw=r.bubble.sp.userData.px, sc=r.bubble.scale;
    const w=pw.w*k*sc, h=pw.h*k*sc;
    r.bubble.sp.scale.set(pw.w*k*px2w*sc,pw.h*k*px2w*sc,1);
    pushOcc(s.x-w/2,s.y-h,w,h);
  }
  for(let i=0;i<robots.length;i++){
    const r=robots[i];
    rankArr[i]=r.a.lead?0:state.selected===r?1:state.hovered===r?2:r.bubble.sp.visible?3:4;
    orderIdx[i]=i;
  }
  orderIdx.sort(cmpOrder);
  for(let oi=0;oi<orderIdx.length;oi++){
    const r=robots[orderIdx[oi]];
    if(r.bubble.sp.visible) continue;
    if(state.faceView===r&&camera.zoom>3) continue;
    r.root.getWorldPosition(_pv);
    const base=toScreen(_pv.x,_pv.y+r.labelY,_pv.z);
    const sx=base.x, sy=base.y, sz=base.z;
    const top=toScreen(_pv.x,_pv.y+r.labelY+1.0,_pv.z);
    r.lab.screenH=Math.abs(top.y-sy);
    r.lab.sx=sx; r.lab.sy=sy;
    r.lab.lx=r.root.position.x; r.lab.lz=r.root.position.z; r.lab.lm=r.mode;
    if(sz>1||sx<-90||sx>innerWidth+90||sy<64||sy>innerHeight-14) continue;
    r.lab.onScreen=true;
    if(placeLabel(r,r.labelFull,sx,sy,px2w,k,true)) continue;
    if(placeLabel(r,r.labelMini,sx,sy,px2w,k,true)) continue;
    pendIdx[pendN++]=orderIdx[oi];
  }
  for(let i=0;i<pendN;i++){
    const r=robots[pendIdx[i]];
    placeLabel(r,r.labelMini,r.lab.sx,r.lab.sy,px2w,k,false);
  }
}
const lastCam=new THREE.Vector3(1e9,1e9,1e9);
const lastQ=new THREE.Quaternion();
let lastZoom=-1, lastFrustum=-1, lastW=-1, lastH=-1, lastSig=-1, labAcc=0, labForce=true;
function stateSig(){
  let s=state.labels?1:0;
  s+=(state.selected?state.selected.idx+1:0)*16;
  s+=(state.hovered?state.hovered.idx+1:0)*256;
  s+=(state.faceView?state.faceView.idx+1:0)*4096;
  let mask=0;
  for(let i=0;i<robots.length;i++){
    const r=robots[i];
    if(r.bubble.sp.visible){ mask|=(1<<i); if(r.bubble.scale<.995) return -1; }
  }
  return s+mask*65536;
}
function relevantChange(){
  if(camera.position.distanceToSquared(lastCam)>1e-4) return true;
  if(Math.abs(camera.quaternion.dot(lastQ))<0.9999995) return true;
  if(camera.zoom!==lastZoom||state.frustum!==lastFrustum) return true;
  if(innerWidth!==lastW||innerHeight!==lastH) return true;
  for(let i=0;i<robots.length;i++){
    const r=robots[i], L=r.lab;
    if(r.mode!==L.lm) return true;
    const dx=r.root.position.x-L.lx, dz=r.root.position.z-L.lz;
    if(dx*dx+dz*dz>0.0036) return true;
  }
  return false;
}
export function markLabelsDirty(){ labForce=true; }
export function updateLabels(dt){
  labAcc+=dt;
  if(labAcc<0.15&&!labForce) return;
  const sig=stateSig();
  if(!labForce&&sig===lastSig&&!relevantChange()) return;
  labAcc=0; labForce=false; lastSig=sig;
  lastCam.copy(camera.position); lastQ.copy(camera.quaternion);
  lastZoom=camera.zoom; lastFrustum=state.frustum; lastW=innerWidth; lastH=innerHeight;
  layoutLabels();
}