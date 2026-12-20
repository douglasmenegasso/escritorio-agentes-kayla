import * as THREE from 'three';
import { scene, camera, state, RB, BOX, CYL, SPH, CAP, TOR, std, canvasTex, glowMat } from './core.js';
import { M } from './materiais.js';
import { makeCanvas, rr, fitText, hexA, wrap2, rand, clamp, lerp, redrawFns } from './utils.js';
import { AGENTES, EQUIPES } from './config.js';
import { chairByAgent } from './estacoes.js';
import { mergeRigidParts } from './otimizar.js';

export const robotsGroup=new THREE.Group(); scene.add(robotsGroup);
export const robots=[];
const HIPS_STAND=.86;
const jointMat=M.joint, goldMat=M.gold;
const ringMat=glowMat(0xf5b942,2.4);

/* alturas conferidas com o assento de cada cadeira:
   gamer  -> topo do assento ≈ 0,562  -> quadril 0,62
   conselho -> topo do assento ≈ 0,535 -> quadril 0,60
   coxa -1.25 / joelho +1.45 deixam os pés apoiados no piso. */
const SEAT={ desk:{hips:.62,thigh:-1.25,knee:1.45}, meet:{hips:.60,thigh:-1.25,knee:1.45} };

function facePanelGeo(w,h,sag){
  const g=new THREE.PlaneGeometry(w,h,14,1);
  const R=(w*w)/(8*sag)+sag/2,p=g.attributes.position;
  for(let i=0;i<p.count;i++){ const px=p.getX(i); p.setZ(i,-(R-Math.sqrt(Math.max(0,R*R-px*px)))); }
  g.computeVertexNormals(); return g;
}
const FACE_SCR=facePanelGeo(.175,.105,.038), FACE_BEZ=facePanelGeo(.192,.122,.048);

/* =====================================================================
   ETIQUETAS E BALÕES EM DOM (não em WebGL)
   ---------------------------------------------------------------------
   • Texto nítido SEMPRE: o navegador renderiza na resolução nativa da tela,
     independente da escala do 3D (qualidade Leve usa 0,65–0,85×).
   • Tamanho fixo em pixels de tela (12–13 px): legível com pouco zoom,
     nunca cresce nem encolhe com o zoom.
   • Zero textura, zero sprite, zero haste: só um elemento posicionado
     por transform a cada frame (16 pills = custo desprezível).
===================================================================== */
const labelsEl=document.getElementById('labels');
function makeTag(a){
  const el=document.createElement('div'); el.className='tag';
  el.style.setProperty('--team',EQUIPES[a.equipe].cor);
  const n=document.createElement('b'); n.textContent=a.nome;
  const c=document.createElement('span'); c.textContent=a.cargo;
  el.append(n,c); labelsEl.appendChild(el);
  return {el,wF:0,hF:0,wM:0,hM:0,vis:false,mini:false,sel:false,px:0,py:0,tx:NaN,ty:NaN};
}
function makeBubbleEl(a){
  const el=document.createElement('div'); el.className='bub';
  const col=EQUIPES[a.equipe].cor==='#f5b942'?'#9a6b12':EQUIPES[a.equipe].cor;
  el.style.setProperty('--team',col);
  const nm=document.createElement('small'); nm.textContent=a.nome;
  const tx=document.createElement('p');
  el.append(nm,tx); labelsEl.appendChild(el);
  return {el,tx,on:false,w:0,h:0,x:NaN,y:NaN,px:0,py:0,text:''};
}
function showBubble(r,text){
  const b=r.bubble; b.tx.textContent=text; b.text=text;
  b.el.classList.add('on'); b.on=true; b.x=NaN;
  b.w=b.el.offsetWidth; b.h=b.el.offsetHeight;
}
function hideBubble(r){
  const b=r.bubble; if(!b.on) return;
  b.on=false; b.el.classList.remove('on'); b.x=NaN;
}
export function measureTags(){
  robots.forEach(r=>{
    const t=r.tag, el=t.el;
    el.classList.remove('mini'); t.wF=el.offsetWidth; t.hF=el.offsetHeight;
    el.classList.add('mini');    t.wM=el.offsetWidth; t.hM=el.offsetHeight;
    if(!t.mini) el.classList.remove('mini');
  });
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
  [88,168].forEach(cx=>{
    x.fillStyle=hexA(col,.15); rr(x,cx-31,74-openH/2,62,openH,Math.min(24,openH/2)); x.fill();
    x.strokeStyle=hexA(col,.38); x.lineWidth=2; rr(x,cx-31,74-openH/2,62,openH,Math.min(24,openH/2)); x.stroke();
    const px=cx+e.lx*13, py=74+e.ly*10;
    x.fillStyle=col; rr(x,px-pw/2,py-ph/2,pw,ph,Math.min(15,ph/2)); x.fill();
    if(ph>12){ x.fillStyle='rgba(255,255,255,.85)';
      x.beginPath(); x.arc(px-pw*.2,py-ph*.22,Math.max(2,ph*.1),0,Math.PI*2); x.fill(); }
  });
  if(speaker){ for(let i=0;i<5;i++){ const h=5+Math.abs(Math.sin(t*9+i*.9))*15;
      x.fillStyle=hexA(col,.8); rr(x,104+i*12,128-h/2,7,h,3); x.fill(); } }
  else { x.fillStyle=hexA(col,.22); rr(x,112,126,32,4,2); x.fill(); }
  r.face.tex.needsUpdate=true;
}

function buildRobot(a){
  const armor=std({color:a.cor,roughness:.32,metalness:.85,envMapIntensity:.9});
  const eyeColor='#'+new THREE.Color(a.visor||0x7fd8ff).getHexString();
  const visorMat=std({color:0x0a141c,emissive:a.visor||0x7fd8ff,emissiveIntensity:2,roughness:.3,side:THREE.DoubleSide});
  const reactorMat=std({color:0x1a0c0a,emissive:a.reator||0x63e7ff,emissiveIntensity:3.2,roughness:.3});
  const root=new THREE.Group(); root.position.set(a.pos[0],0,a.pos[1]); root.rotation.y=a.rot;
  root.userData.aid=a.id; root.userData.dynamic=true; robotsGroup.add(root);

  const chair=chairByAgent[a.id]||null;
  const wantsSit=(a.pose==='desk'||a.pose==='meet');
  const seated=wantsSit&&!!chair;                 /* nunca senta sem cadeira */
  const seatCfg=a.pose==='meet'?SEAT.meet:SEAT.desk;
  const hipsSeat=seated?seatCfg.hips:HIPS_STAND;

  const hips=new THREE.Group(); hips.position.y=seated?hipsSeat:HIPS_STAND; root.add(hips);
  { const hb=new THREE.Mesh(RB(.175,.12,.13,.045),armor); hb.castShadow=true; hips.add(hb); }
  const abdomen=new THREE.Mesh(SPH(1,16,10),jointMat);
  abdomen.scale.set(.112,.115,.085); abdomen.position.y=.09; hips.add(abdomen);
  const torso=new THREE.Mesh(SPH(1,20,14),armor);
  torso.scale.set(.152,.30,.104); torso.position.y=.28; torso.castShadow=true; hips.add(torso);
  const st=new THREE.Mesh(BOX(.175,.009,.006),jointMat); st.position.set(0,.40,.093); hips.add(st);
  const sl=new THREE.Mesh(BOX(.135,.008,.006),jointMat); sl.position.set(0,.19,.098); hips.add(sl);
  [-1,1].forEach(s=>{ const c=new THREE.Mesh(BOX(.055,.008,.006),jointMat);
    c.position.set(s*.075,.455,.078); c.rotation.z=-s*.22; hips.add(c); });
  const core=new THREE.Mesh(CYL(.019,.019,.012,12),reactorMat);
  core.rotation.x=Math.PI/2; core.position.set(0,.31,.104); hips.add(core);
  const pack=new THREE.Mesh(RB(.15,.22,.06,.028),jointMat); pack.position.set(0,.28,-.132); hips.add(pack);
  const slit=new THREE.Mesh(BOX(.10,.014,.006),visorMat); slit.position.set(0,.31,-.166); hips.add(slit);
  const neck=new THREE.Mesh(CYL(.032,.042,.07,10),jointMat); neck.position.y=.52; hips.add(neck);
  const head=new THREE.Group(); head.position.y=.57; hips.add(head);
  const helmet=new THREE.Mesh(SPH(1,20,14),armor);
  helmet.scale.set(.105,.12,.108); helmet.position.y=.08; helmet.castShadow=true; head.add(helmet);
  const crest=new THREE.Mesh(BOX(.02,.055,.10),jointMat); crest.position.set(0,.175,-.01); head.add(crest);
  const [fc,fx]=makeCanvas(256,152); const faceTex=canvasTex(fc);
  const faceMat=std({color:0x000000,emissive:0xffffff,emissiveMap:faceTex,emissiveIntensity:1.7,roughness:.28,metalness:0});
  const bez=new THREE.Mesh(FACE_BEZ,jointMat); bez.position.set(0,.08,.114); head.add(bez);
  const scr=new THREE.Mesh(FACE_SCR,faceMat); scr.position.set(0,.08,.1185); head.add(scr);
  [-1,1].forEach(s=>{ const ear=new THREE.Mesh(CYL(.023,.023,.014,10),goldMat);
    ear.rotation.z=Math.PI/2; ear.position.set(s*.106,.08,-.005); head.add(ear); });
  function arm(side){
    const sh=new THREE.Group(); sh.position.set(side*.178,.42,0); hips.add(sh);
    const pad=new THREE.Mesh(SPH(1,14,10),armor); pad.scale.set(.072,.062,.072);
    pad.position.set(side*.014,.014,0); sh.add(pad);
    const up=new THREE.Mesh(CAP(.037,.18),jointMat); up.position.y=-.12; sh.add(up);
    const el=new THREE.Group(); el.position.y=-.24; sh.add(el);
    el.add(new THREE.Mesh(SPH(.035,12,8),armor));
    const fo=new THREE.Mesh(CAP(.031,.16),armor); fo.position.y=-.10; el.add(fo);
    const hand=new THREE.Group(); hand.position.y=-.22; el.add(hand);
    hand.add(new THREE.Mesh(RB(.055,.07,.038,.014),jointMat));
    const th=new THREE.Mesh(CAP(.010,.022),jointMat); th.position.set(side*.033,0,.013); th.rotation.z=side*.6; hand.add(th);
    return {sh,el,hand};
  }
  const armL=arm(-1),armR=arm(1);
  function leg(side){
    const th=new THREE.Group(); th.position.set(side*.082,-.05,0); hips.add(th);
    const tm=new THREE.Mesh(CAP(.049,.24),armor); tm.position.y=-.16; tm.castShadow=true; th.add(tm);
    const kn=new THREE.Group(); kn.position.y=-.36; th.add(kn);
    kn.add(new THREE.Mesh(SPH(.044,12,8),jointMat));
    const sh=new THREE.Mesh(CAP(.04,.28),armor); sh.position.y=-.18; sh.castShadow=true; kn.add(sh);
    const ft=new THREE.Mesh(RB(.078,.05,.16,.02),jointMat); ft.position.set(0,-.42,.03); kn.add(ft);
    return {th,kn};
  }
  const legL=leg(-1),legR=leg(1);
  const seatBase=a.pose==='desk'?{shL:-.95,shR:-.95,elL:-.5,elR:-.5}
    :a.pose==='meet'?{shL:-.55,shR:-.55,elL:-.55,elR:-.55}
    :{shL:-.1,shR:-.35,elL:-.15,elR:-.5};
  if(a.pose==='point'){ seatBase.shR=-2.15; seatBase.elR=-.25; seatBase.shL=-.12; }

  const labelY=seated?1.66:1.90;
  const tag=makeTag(a), bubble=makeBubbleEl(a);
  const ring=new THREE.Mesh(TOR(.32,.018,Math.PI*2,28),ringMat);
  ring.rotation.x=Math.PI/2; ring.position.y=.03; ring.visible=false; root.add(ring);
  root.traverse(o=>{ o.userData.aid=a.id; });
  const r={a,root,hips,head,armL,armR,legL,legR,tag,labelY,bubble,ring,visorMat,reactorMat,faceMat,sx:0,sy:0,onScreen:true,
    face:{c:fc,x:fx,tex:faceTex},eyeColor,
    eye:{blink:0,blinkT:rand(1.2,4.5),blinkPhase:0,lx:0,ly:0,tx:0,ty:0,sacT:rand(.4,2)},
    faceAcc:rand(0,.07),
    seatBase,standBase:{shL:-.12,shR:-.12,elL:-.25,elR:-.25},
    home:{x:a.pos[0],z:a.pos[1],rot:a.rot,seated,hipsSeat},
    seatCfg, chair,
    poseT:seated?0:1,mode:'home',
    path:null,pathIdx:0,walkPh:rand(0,Math.PI*2),group:null,
    phase:rand(0,Math.PI*2)};
  mergeRigidParts(hips,a.id,()=>true);   /* ~37 malhas → ~20 por robô */
  const dyn=new Set([ring]);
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
function clear(x1,z1,x2,z2){ return !OBST.some(o=>hitsObst(x1,z1,x2,z2,o)); }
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
/* volta para casa sem nunca "sentar no vazio" */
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
  const free=SPOTS.map((s,i)=>i).filter(i=>!spotBusy[i]); if(!free.length) return;
  const si=free[Math.floor(Math.random()*free.length)],spot=SPOTS[si];
  const deskAway=robots.filter(r=>r.a.pose==='desk'&&r.mode!=='home').length;
  let cands=robots.filter(r=>r.mode==='home'&&state.faceView!==r);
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
  if(members.length<2){ members.forEach(r=>{ r.mode='home'; r.path=null; }); return; }
  spotBusy[si]=true;
  const lines=DIALOGOS[Math.floor(Math.random()*DIALOGOS.length)];
  const g={si,spot:spot.p,members,state:'gather',lines,lineIdx:0,lineTimer:0,timer:lines.length*3.1+1.2,speaker:-1};
  members.forEach(r=>r.group=g); groups.push(g);
}
function showLine(g,i){
  g.members.forEach(hideBubble);
  const r=g.members[i%g.members.length];
  showBubble(r,g.lines[i]);
  g.speaker=i%g.members.length;
}
export function updateGroups(dt,t){
  if(t>nextConvo&&groups.length<2){ tryStartConvo(); nextConvo=t+rand(7,13); }
  for(let i=groups.length-1;i>=0;i--){
    const g=groups[i];
    if(g.state==='gather'){ if(g.members.every(r=>r.mode==='talk')){ g.state='chat'; g.lineTimer=3.1; showLine(g,0); } }
    else{
      g.timer-=dt*state.speed; g.lineTimer-=dt*state.speed;
      if(g.lineTimer<=0){ g.lineIdx++;
        if(g.lineIdx<g.lines.length){ showLine(g,g.lineIdx); g.lineTimer=3.1; }
        else g.members.forEach(hideBubble); }
      if(g.timer<=0){
        g.members.forEach(r=>{ hideBubble(r); r.group=null; goHome(r); });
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
    r.root.rotation.y=angleLerp(r.root.rotation.y,Math.atan2(camLocal.x,camLocal.z),Math.min(1,dt*2.6));
    r.head.rotation.y=lerp(r.head.rotation.y,0,Math.min(1,dt*3));
  } else if(r.mode==='walk'||r.mode==='return'){
    const wp=r.path[r.pathIdx],pos=r.root.position;
    const dx=wp[0]-pos.x,dz=wp[1]-pos.z,dist=Math.hypot(dx,dz);
    if(dist<.07){ r.pathIdx++;
      if(r.pathIdx>=r.path.length){ r.path=null; r.mode=r.mode==='walk'?'talk':'home'; } }
    else{ moving=true; const step=Math.min(dist,1.35*dt*sp);
      pos.x+=dx/dist*step; pos.z+=dz/dist*step;
      r.root.rotation.y=angleLerp(r.root.rotation.y,Math.atan2(dx,dz),Math.min(1,dt*7));
      r.walkPh+=dt*sp*7.4; }
    swing=moving?.42:0;
  } else if(r.mode==='talk'&&r.group){
    const [sx,sz]=r.group.spot;
    r.root.rotation.y=angleLerp(r.root.rotation.y,Math.atan2(sx-r.root.position.x,sz-r.root.position.z),Math.min(1,dt*4));
  } else if(r.mode==='home'){
    /* garantia: em casa, o robô converge exatamente para o assento da sua cadeira */
    const pos=r.root.position;
    const dx=r.home.x-pos.x, dz=r.home.z-pos.z;
    if(dx*dx+dz*dz>1e-5){ const k=Math.min(1,dt*6); pos.x+=dx*k; pos.z+=dz*k; }
    else { pos.x=r.home.x; pos.z=r.home.z; }
    r.root.rotation.y=angleLerp(r.root.rotation.y,r.home.rot,Math.min(1,dt*3));
  }
  if(r.chair){
    const near=Math.hypot(r.root.position.x-r.home.x,r.root.position.z-r.home.z)<.35;
    if(near){ r.chair.position.x=r.home.x; r.chair.position.z=r.home.z; r.chair.rotation.y=r.root.rotation.y; }
  }
  const away=r.mode!=='home';
  const canSit=r.home.seated&&!!r.chair;
  const target=(away||!canSit)?1:0;
  r.poseT=lerp(r.poseT,target,Math.min(1,dt*3));
  const pose=r.poseT;
  const seatHips=canSit?r.home.hipsSeat:HIPS_STAND;
  const bob=Math.sin(t*1.3*sp+ph)*.012;
  r.hips.position.y=lerp(seatHips,HIPS_STAND,pose)+bob+(moving?Math.abs(Math.sin(r.walkPh))*.025:0);
  const sT=canSit?r.seatCfg.thigh:0, sK=canSit?r.seatCfg.knee:0;
  r.legL.th.rotation.x=lerp(sT,Math.sin(r.walkPh)*swing,pose);
  r.legR.th.rotation.x=lerp(sT,-Math.sin(r.walkPh)*swing,pose);
  r.legL.kn.rotation.x=lerp(sK,Math.max(0,-Math.sin(r.walkPh))*.55*swing,pose);
  r.legR.kn.rotation.x=lerp(sK,Math.max(0,Math.sin(r.walkPh))*.55*swing,pose);
  const sb=r.seatBase,tb=r.standBase;
  let shL=lerp(sb.shL,tb.shL,pose),shR=lerp(sb.shR,tb.shR,pose);
  let elL=lerp(sb.elL,tb.elL,pose),elR=lerp(sb.elR,tb.elR,pose);
  if(moving){ shL+=-Math.sin(r.walkPh)*.3; shR+=Math.sin(r.walkPh)*.3; }
  const talking=r.mode==='talk'&&r.group&&r.group.state==='chat';
  const isSpeaker=talking&&r.group.members[r.group.speaker]===r;
  if(frozen){ shL=-.22+Math.sin(t*1.1+ph)*.05; shR=-.22+Math.cos(t*1.2+ph)*.05; elL=-.42; elR=-.42;
    r.head.rotation.x=Math.sin(t*1.6+ph)*.03; }
  else if(isSpeaker){ shR=-1.15+Math.sin(t*2.2+ph)*.18; elR=-.55+Math.sin(t*2.6+ph)*.12;
    shL=-.25+Math.sin(t*1.4+ph)*.06; r.head.rotation.x=Math.sin(t*3+ph)*.05; }
  else if(talking){ r.head.rotation.x=Math.sin(t*2.4+ph)*.07; r.head.rotation.y=Math.sin(t*.6+ph)*.1; }
  else { r.head.rotation.x=0; if(r.mode==='home') r.head.rotation.y=Math.sin(t*.45*sp+ph)*.22; }
  if(!frozen&&r.mode==='home'&&r.a.pose==='desk'&&pose<.5){
    elL=sb.elL+Math.sin(t*9*sp+ph)*.07; elR=sb.elR+Math.cos(t*9.6*sp+ph)*.07; }
  r.armL.sh.rotation.x=shL; r.armR.sh.rotation.x=shR;
  r.armL.el.rotation.x=elL; r.armR.el.rotation.x=elR;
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
  const near=(camera.zoom>1.3&&r.onScreen)||frozen;
  const fi=near?.075:(r.onScreen?1.2:4);
  if(r.faceAcc>fi){ r.faceAcc=0; drawFace(r,t); }
  if(r.ring.visible){ const s=1+Math.sin(t*4)*.08; r.ring.scale.set(s,s,1); }
}

/* ===================== LAYOUT DAS ETIQUETAS (por frame) ===================== */
const _pv=new THREE.Vector3(); const placed=[];
const GAP=7;                         /* px entre a etiqueta e o topo da cabeça */
function overlaps(a,b){ return !(a.x+a.w+4<b.x||b.x+b.w+4<a.x||a.y+a.h+3<b.y||b.y+b.h+3<a.y); }
function setVis(t,on){ if(t.vis!==on){ t.vis=on; t.el.classList.toggle('vis',on); } }
function place(el,o,x,y){
  x=Math.round(x); y=Math.round(y);
  if(o.tx!==x||o.ty!==y){ o.tx=x; o.ty=y; el.style.transform='translate3d('+x+'px,'+y+'px,0)'; }
  o.px=x; o.py=y;
}
let wasOff=false, tagsMeasured=false;
export function markLabelsDirty(){ tagsMeasured=false; }
export function updateLabels(){
  const W=innerWidth,H=innerHeight;
  camera.updateMatrixWorld();
  /* projeção de todos (também alimenta o "está na tela?" do rosto) */
  for(let i=0;i<robots.length;i++){
    const r=robots[i], p=r.root.position;
    _pv.set(p.x,p.y+(r.bubble.on?(r.home.seated?1.58:1.80):r.labelY),p.z).project(camera);
    r.sx=(_pv.x*.5+.5)*W; r.sy=(-_pv.y*.5+.5)*H;
    r.onScreen=_pv.z<=1&&r.sx>-90&&r.sx<W+90&&r.sy>-40&&r.sy<H+160;
  }
  if(!state.labels){
    if(!wasOff){ wasOff=true; labelsEl.classList.add('off'); }
    return;
  }
  if(wasOff){ wasOff=false; labelsEl.classList.remove('off'); }
  if(!tagsMeasured){ measureTags(); tagsMeasured=true; }
  placed.length=0;

  /* 1) balões de fala têm prioridade absoluta */
  for(let i=0;i<robots.length;i++){
    const r=robots[i], b=r.bubble;
    if(!b.on) continue;
    if(!r.onScreen||r.sy<64){ b.el.style.visibility='hidden'; continue; }
    b.el.style.visibility='';
    const x=r.sx-b.w/2, y=r.sy-GAP-b.h;
    place(b.el,b,x,y);
    placed.push({x,y,w:b.w,h:b.h});
  }

  /* 2) etiquetas: líder > selecionado > hover > demais (da frente p/ trás) */
  const order=robots.slice().sort((A,B)=>{
    const pa=A.a.lead?0:state.selected===A?1:state.hovered===A?2:3;
    const pb=B.a.lead?0:state.selected===B?1:state.hovered===B?2:3;
    return pa-pb||(B.sy-A.sy);
  });
  for(let i=0;i<order.length;i++){
    const r=order[i], t=r.tag;
    const hide=r.bubble.on||!r.onScreen||r.sy<64||r.sy>H-14||(state.faceView===r&&camera.zoom>3);
    if(hide){ setVis(t,false); continue; }
    const sel=state.selected===r||state.hovered===r;
    if(sel!==t.sel){ t.sel=sel; t.el.classList.toggle('sel',sel); }
    let shown=false;
    for(let v=0;v<2&&!shown;v++){
      const w=v?t.wM:t.wF, h=v?t.hM:t.hF;
      const rect={x:r.sx-w/2,y:r.sy-GAP-h,w,h};
      if(r.a.lead||!placed.some(o=>overlaps(rect,o))){
        const mini=!!v;
        if(mini!==t.mini){ t.mini=mini; t.el.classList.toggle('mini',mini); }
        place(t.el,t,rect.x,rect.y); t.cw=w; t.ch=h;
        placed.push(rect); shown=true;
      }
    }
    setVis(t,shown);
  }
}

/* PNG exportado leva as etiquetas junto (elas são DOM, não pixels do 3D) */
export function drawLabelsOnto(x,kx,ky){
  if(!state.labels) return;
  const rr_=(X,Y,W,H,R)=>{ x.beginPath(); x.moveTo(X+R,Y); x.arcTo(X+W,Y,X+W,Y+H,R); x.arcTo(X+W,Y+H,X,Y+H,R);
    x.arcTo(X,Y+H,X,Y,R); x.arcTo(X,Y,X+W,Y,R); x.closePath(); };
  x.save(); x.scale(kx,ky); x.textBaseline='alphabetic';
  robots.forEach(r=>{
    const b=r.bubble;
    if(b.on&&b.el.style.visibility!=='hidden'){
      rr_(b.px,b.py,b.w,b.h,12); x.fillStyle='rgba(248,250,254,.97)'; x.fill();
      x.fillStyle=getComputedStyle(b.el).getPropertyValue('--team')||'#9a6b12';
      x.font='700 11px "Space Grotesk", Arial'; x.fillText(r.a.nome,b.px+11,b.py+17);
      x.fillStyle='#131a28'; x.font='600 13px "Space Grotesk", Arial';
      wrap2(x,b.text,b.w-22).forEach((l,i)=>x.fillText(l,b.px+11,b.py+34+i*16));
      return;
    }
    const t=r.tag; if(!t.vis) return;
    const cor=EQUIPES[r.a.equipe].cor;
    rr_(t.px,t.py,t.cw,t.ch,8); x.fillStyle='rgba(8,11,18,.88)'; x.fill();
    x.strokeStyle=hexA(cor,.7); x.lineWidth=1; x.stroke();
    x.fillStyle=cor; rr_(t.px,t.py+1,3,t.ch-2,1.5); x.fill();
    x.fillStyle='#fff'; x.font=(t.mini?'700 11.5px':'700 12.5px')+' "Space Grotesk", Arial';
    x.fillText(r.a.nome,t.px+11,t.py+(t.mini?t.ch-6:15));
    if(!t.mini){ x.fillStyle='#c9d3e6'; x.font='500 10.5px "Space Grotesk", Arial'; x.fillText(r.a.cargo,t.px+11,t.py+t.ch-7); }
  });
  x.restore();
}
