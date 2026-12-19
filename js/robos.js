import * as THREE from 'three';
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

function facePanelGeo(w,h,sag){
  const g=new THREE.PlaneGeometry(w,h,14,1);
  const R=(w*w)/(8*sag)+sag/2,p=g.attributes.position;
  for(let i=0;i<p.count;i++){ const px=p.getX(i); p.setZ(i,-(R-Math.sqrt(Math.max(0,R*R-px*px)))); }
  g.computeVertexNormals(); return g;
}
const FACE_SCR=facePanelGeo(.175,.105,.038), FACE_BEZ=facePanelGeo(.192,.122,.048);

function labelSprite(a,mini){
  const W=mini?320:448,H=mini?96:160;
  const [c,x]=makeCanvas(W,H);
  const draw=()=>{
    x.clearRect(0,0,W,H);
    x.shadowColor='rgba(0,0,0,.65)'; x.shadowBlur=14; x.shadowOffsetY=3;
    rr(x,6,6,W-12,H-14,mini?22:26); x.fillStyle='rgba(6,9,15,.94)'; x.fill();
    x.shadowBlur=0; x.shadowOffsetY=0;
    x.strokeStyle=hexA(EQUIPES[a.equipe].cor,.75); x.lineWidth=3; rr(x,6,6,W-12,H-14,mini?22:26); x.stroke();
    x.fillStyle=EQUIPES[a.equipe].cor; rr(x,10,12,9,H-26,5); x.fill();
    x.textAlign='left';
    x.fillStyle='#f6f9ff'; x.font=(mini?'700 44px':'700 46px')+' "Space Grotesk", Arial';
    fitText(x,a.nome,W-56); x.fillText(a.nome,32,mini?60:66);
    if(!mini){ x.fillStyle='#c2cddf'; x.font='500 28px "Space Grotesk", Arial';
      fitText(x,a.cargo,W-56); x.fillText(a.cargo,32,112); }
    tex.needsUpdate=true;
  };
  const tex=canvasTex(c); draw(); redrawFns.push(draw);
  const sp=new THREE.Sprite(new THREE.SpriteMaterial({map:tex,transparent:true,depthTest:false,depthWrite:false}));
  sp.center.set(.5,0); sp.renderOrder=mini?60:61; sp.visible=false; sp.userData.aid=a.id;
  sp.userData.px=mini?{w:98,h:98*H/W}:{w:142,h:142*H/W};
  return sp;
}
function makeBubble(){
  const [c,x]=makeCanvas(384,140); const tex=canvasTex(c);
  const sp=new THREE.Sprite(new THREE.SpriteMaterial({map:tex,transparent:true,depthTest:false,depthWrite:false}));
  sp.center.set(.5,0); sp.renderOrder=62; sp.visible=false; sp.userData.px={w:238,h:238*140/384};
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
  const seated=a.pose==='desk'||a.pose==='meet';
  const hipsSeat=a.pose==='meet'?.56:.58;
  const hips=new THREE.Group(); hips.position.y=seated?hipsSeat:HIPS_STAND; root.add(hips);
  hips.add(new THREE.Mesh(RB(.175,.12,.13,.045),armor));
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
    pad.position.set(side*.014,.014,0); pad.castShadow=true; sh.add(pad);
    const up=new THREE.Mesh(CAP(.037,.18),jointMat); up.position.y=-.12; sh.add(up);
    const el=new THREE.Group(); el.position.y=-.24; sh.add(el);
    el.add(new THREE.Mesh(SPH(.035,12,8),armor));
    const fo=new THREE.Mesh(CAP(.031,.16),armor); fo.position.y=-.10; fo.castShadow=true; el.add(fo);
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
    const ft=new THREE.Mesh(RB(.078,.05,.16,.02),jointMat); ft.position.set(0,-.42,.03); ft.castShadow=true; kn.add(ft);
    return {th,kn};
  }
  const legL=leg(-1),legR=leg(1);
  const seatBase=a.pose==='desk'?{shL:-.95,shR:-.95,elL:-.5,elR:-.5}
    :a.pose==='meet'?{shL:-.55,shR:-.55,elL:-.55,elR:-.55}
    :{shL:-.1,shR:-.35,elL:-.15,elR:-.5};
  if(a.pose==='point'){ seatBase.shR=-2.15; seatBase.elR=-.25; seatBase.shL=-.12; }

  let flash=null,flashCone=null,flashHand=null,flashBelt=null,flashLensMat=null;
  if(a.pose==='guard'){
    flashHand=new THREE.Group(); armR.hand.add(flashHand);
    const body=new THREE.Mesh(CYL(.02,.025,.13,10),M.dark);
    body.rotation.x=Math.PI/2; body.position.set(0,-.015,.075); flashHand.add(body);
    const grip=new THREE.Mesh(TOR(.024,.005,Math.PI*2,12),jointMat); grip.position.set(0,-.015,.06); flashHand.add(grip);
    flashLensMat=std({color:0x443311,emissive:0xffe9b0,emissiveIntensity:3.5});
    const lens=new THREE.Mesh(CYL(.023,.023,.01,10),flashLensMat);
    lens.rotation.x=Math.PI/2; lens.position.set(0,-.015,.145); flashHand.add(lens);
    flash=new THREE.SpotLight(0xfff0c8,46,15,.46,.5,1.6); flash.position.set(0,-.015,.155); flashHand.add(flash);
    const ft=new THREE.Object3D(); ft.position.set(0,.3,3.2); root.add(ft); flash.target=ft;
    flashCone=new THREE.Mesh(new THREE.ConeGeometry(.7,2.8,18,1,true),
      new THREE.MeshBasicMaterial({color:0xffe9b0,transparent:true,opacity:.08,
        blending:THREE.AdditiveBlending,side:THREE.DoubleSide,depthWrite:false}));
    flashCone.rotation.x=-Math.PI/2; flashCone.position.set(0,-.015,1.5); flashHand.add(flashCone);
    flashBelt=new THREE.Group(); hips.add(flashBelt);
    const pouch=new THREE.Mesh(RB(.05,.075,.045,.012),jointMat); pouch.position.set(.115,-.035,.02); flashBelt.add(pouch);
    const bb=new THREE.Mesh(CYL(.018,.022,.10,10),M.dark); bb.position.set(.115,-.02,.045); bb.rotation.x=.25; flashBelt.add(bb);
    const bl=new THREE.Mesh(CYL(.021,.021,.008,10),std({color:0x1a1d24,roughness:.5,metalness:.3}));
    bl.position.set(.115,-.068,.058); bl.rotation.x=.25; flashBelt.add(bl);
    const clip=new THREE.Mesh(BOX(.012,.03,.008),goldMat); clip.position.set(.115,.005,.004); flashBelt.add(clip);
    flashBelt.visible=false;
  }

  const labelFull=labelSprite(a,false), labelMini=labelSprite(a,true);
  const labelY=seated?1.60:1.90;
  labelFull.position.y=labelY; labelMini.position.y=labelY;
  root.add(labelFull,labelMini);
  const bubble=makeBubble(); bubble.sp.position.y=seated?1.52:1.80; root.add(bubble.sp);
  const ring=new THREE.Mesh(TOR(.32,.018,Math.PI*2,28),ringMat);
  ring.rotation.x=Math.PI/2; ring.position.y=.03; ring.visible=false; root.add(ring);
  root.traverse(o=>{ o.userData.aid=a.id; });
  const r={a,root,hips,head,armL,armR,legL,legR,labelFull,labelMini,labelY,bubble,ring,visorMat,reactorMat,faceMat,
    face:{c:fc,x:fx,tex:faceTex},eyeColor,
    eye:{blink:0,blinkT:rand(1.2,4.5),blinkPhase:0,lx:0,ly:0,tx:0,ty:0,sacT:rand(.4,2)},
    faceAcc:rand(0,.07),
    seatBase,standBase:{shL:-.12,shR:-.12,elL:-.25,elR:-.25},
    home:{x:a.pos[0],z:a.pos[1],rot:a.rot,seated,hipsSeat},
    chair:chairByAgent[a.id]||null,
    poseT:seated?0:1,mode:a.pose==='guard'?'patrol':'home',
    path:null,pathIdx:0,walkPh:rand(0,Math.PI*2),group:null,
    phase:rand(0,Math.PI*2),flash,flashCone,flashHand,flashBelt,flashLensMat,patrol:{idx:0,pause:0}};
  /* peças fixas do robô não recalculam matriz local (mesmo visual, menos CPU) */
  const dyn=new Set([ring,labelFull,labelMini,bubble.sp]);
  root.traverse(o=>{ if(o.isMesh&&!dyn.has(o)){ o.updateMatrix(); o.matrixAutoUpdate=false; } });
  drawFace(r,0); robots.push(r);
}
AGENTES.forEach(buildRobot);
export const guard=robots.find(r=>r.a.pose==='guard');
export const bambino=robots.find(r=>r.a.id==='bambino');
const PATROL=[[0.6,7.0],[10.1,7.0],[10.1,-1.6],[2.6,-2.8]];
const GUARD_POST=[0.6,7.0];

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
  let cands=robots.filter(r=>r.mode==='home'&&r.a.pose!=='guard'&&state.faceView!==r);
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
  g.members.forEach(r=>{ r.bubble.sp.visible=false; r.bubble.scale=0; });
  const r=g.members[i%g.members.length];
  drawBubble(r.bubble,r.a,g.lines[i]); r.bubble.sp.visible=true; r.bubble.scale=.5;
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
        else g.members.forEach(r=>{ r.bubble.sp.visible=false; r.bubble.scale=0; }); }
      if(g.timer<=0){
        g.members.forEach(r=>{ r.bubble.sp.visible=false; r.bubble.scale=0; r.group=null;
          if(!sendTo(r,r.home.x,r.home.z,'return')) r.mode='home'; });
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
  } else if(r.mode==='patrol'){
    const P=r.patrol;
    if(state.night){
      if(P.pause>0) P.pause-=dt*sp;
      else{
        const wp=PATROL[P.idx],pos=r.root.position;
        const dx=wp[0]-pos.x,dz=wp[1]-pos.z,dist=Math.hypot(dx,dz);
        if(dist<.08){ P.idx=(P.idx+1)%PATROL.length; P.pause=1.4; }
        else{ moving=true; const step=Math.min(dist,1.15*dt*sp);
          pos.x+=dx/dist*step; pos.z+=dz/dist*step;
          r.root.rotation.y=angleLerp(r.root.rotation.y,Math.atan2(dx,dz),Math.min(1,dt*6));
          r.walkPh+=dt*sp*7.2; } }
      if(!moving) r.head.rotation.y=Math.sin(t*.9)*.6;
    } else {
      const pos=r.root.position;
      pos.x+=(GUARD_POST[0]-pos.x)*Math.min(1,dt*1.8);
      pos.z+=(GUARD_POST[1]-pos.z)*Math.min(1,dt*1.8);
      r.root.rotation.y=angleLerp(r.root.rotation.y,Math.PI/2,Math.min(1,dt*2.4));
      r.head.rotation.y=Math.sin(t*.5)*.4;
    }
    swing=moving?.42:0; r.poseT=1;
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
    r.root.rotation.y=angleLerp(r.root.rotation.y,r.home.rot,Math.min(1,dt*2));
  }
  const nearHome=Math.hypot(r.root.position.x-r.home.x,r.root.position.z-r.home.z)<.4;
  if(r.chair&&nearHome) r.chair.rotation.y=r.root.rotation.y;
  const away=r.mode!=='home'&&r.mode!=='patrol';
  const target=(away||r.mode==='patrol')?1:(r.home.seated?0:1);
  r.poseT=lerp(r.poseT,target,Math.min(1,dt*3));
  const pose=r.poseT,seatHips=r.home.seated?r.home.hipsSeat:HIPS_STAND;
  const bob=Math.sin(t*1.3*sp+ph)*.012;
  r.hips.position.y=lerp(seatHips,HIPS_STAND,pose)+bob+(moving?Math.abs(Math.sin(r.walkPh))*.025:0);
  const sT=r.home.seated?-1.45:0,sK=r.home.seated?1.45:0;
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
  if(!frozen&&r.mode==='patrol'&&state.night){ shR=-1.15+Math.sin(t*2)*.03; elR=-.15; }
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
  const near=camera.zoom>1.3||frozen;
  const fi=near?.075:1.2;
  if(r.faceAcc>fi){ r.faceAcc=0; drawFace(r,t); }
  if(r.bubble.sp.visible){ r.bubble.scale=lerp(r.bubble.scale,1,Math.min(1,dt*7)); }
  if(r.ring.visible){ const s=1+Math.sin(t*4)*.08; r.ring.scale.set(s,s,1); }
}

/* ===================== ETIQUETAS LEGÍVEIS ===================== */
const _pv=new THREE.Vector3(); const placedRects=[];
function overlaps(a,b){ return !(a.x+a.w+5<b.x||b.x+b.w+5<a.x||a.y+a.h+4<b.y||b.y+b.h+4<a.y); }
export function layoutLabels(){
  const px2w=(2*state.frustum)/(innerHeight*camera.zoom);
  placedRects.length=0;
  const order=robots.slice().sort((a,b)=>{
    const pa=(a.a.lead?0:state.selected===a?1:state.hovered===a?2:a.bubble.sp.visible?3:4);
    const pb=(b.a.lead?0:state.selected===b?1:state.hovered===b?2:b.bubble.sp.visible?3:4);
    return pa-pb;
  });
  order.forEach(r=>{
    r.labelFull.visible=false; r.labelMini.visible=false;
    if(!state.labels) return;
    if(state.faceView===r&&camera.zoom>3) return;
    r.root.getWorldPosition(_pv); _pv.y+=r.bubble.sp.visible?(r.home.seated?1.52:1.80):r.labelY;
    _pv.project(camera);
    const sx=(_pv.x*.5+.5)*innerWidth, sy=(-_pv.y*.5+.5)*innerHeight;
    if(_pv.z>1||sx<-80||sx>innerWidth+80||sy<64||sy>innerHeight-14) return;
    if(r.bubble.sp.visible){
      const pw=r.bubble.sp.userData.px, s=r.bubble.scale;
      placedRects.push({x:sx-pw.w*s/2,y:sy-pw.h*s,w:pw.w*s,h:pw.h*s}); return;
    }
    const cands=r.a.lead?[r.labelFull,r.labelMini]:[r.labelFull,r.labelMini];
    for(const sp of cands){
      const pw=sp.userData.px;
      const rect={x:sx-pw.w/2,y:sy-pw.h,w:pw.w,h:pw.h};
      if(r.a.lead||!placedRects.some(o=>overlaps(rect,o))){
        sp.visible=true; sp.scale.set(pw.w*px2w,pw.h*px2w,1);
        placedRects.push(rect); break;
      }
    }
  });
  robots.forEach(r=>{ if(r.bubble.sp.visible){ const pw=r.bubble.sp.userData.px,s=r.bubble.scale;
    r.bubble.sp.scale.set(pw.w*px2w*s,pw.h*px2w*s,1); } });
}