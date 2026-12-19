import * as THREE from 'three';
import {
  RB, BOX, CYL, SPH, TOR, LATHE, TUBE, std, mesh, canvasTex, screenMat,
  glowMat, ledMats, keyGlowMats, stats, collapseLocal
} from './core.js';
import { M } from './materiais.js';
import { makeCanvas, rr, fitText, rand, redrawFns, TAU } from './utils.js';
import { WORKSTATIONS, AGENTES } from './config.js';
import { TEX } from './telas.js';
import { room } from './sala.js';

WORKSTATIONS.forEach(w=>{ w.texL=TEX[w.texKeyL]; w.texR=TEX[w.texKeyR]; });

function curvedGeo(w,h,sag){
  const g=new THREE.PlaneGeometry(w,h,20,1);
  const R=(w*w)/(8*sag)+sag/2,p=g.attributes.position;
  for(let i=0;i<p.count;i++){ const px=p.getX(i); p.setZ(i,R-Math.sqrt(Math.max(0,R*R-px*px))); }
  g.computeVertexNormals(); return g;
}
export { curvedGeo };
const SCR_GEO=curvedGeo(.70,.315,.052), BEZ_GEO=curvedGeo(.775,.375,.058);
const innerMat=std({color:0x14181f,roughness:.42,metalness:.5});
const cableMat=std({color:0x14161c,roughness:.75});

function curvedMonitorLocal(parent,lx,ly,lz,tex,accent,yaw){
  const g=new THREE.Group(); g.position.set(lx,ly,lz); g.rotation.y=yaw; g.rotation.x=-.085; parent.add(g);
  const shell=new THREE.Mesh(RB(.79,.385,.032,.012),M.dark); shell.position.z=-.03; shell.castShadow=true; g.add(shell);
  const bez=new THREE.Mesh(BEZ_GEO,innerMat); bez.position.z=-.013; g.add(bez);
  const scr=new THREE.Mesh(SCR_GEO,screenMat(tex)); scr.position.z=-.003; g.add(scr);
  const chin=new THREE.Mesh(BOX(.70,.028,.014),M.dark); chin.position.set(0,-.178,-.026); g.add(chin);
  const logo=new THREE.Mesh(BOX(.085,.009,.008),glowMat(accent,2.2)); logo.position.set(-.24,-.178,-.017); g.add(logo);
  const neck=new THREE.Mesh(TUBE([[0,-.17,-.03],[0,-.28,-.075],[0,-.36,-.13]],.019,10),M.chrome); g.add(neck);
  const base=new THREE.Mesh(LATHE([[.14,0],[.145,.012],[.10,.022],[.045,.03],[.04,.038]],16),M.dark);
  base.position.set(0,-.383,-.13); g.add(base);
  g.add(new THREE.Mesh(TUBE([[0,-.16,-.05],[.06,-.32,-.11],[.09,-.38,-.16]],.008,8),cableMat));
  stats.monitors++;
}
function flatMonitorLocal(parent,lx,ly,lz,tex,accent,yaw){
  const g=new THREE.Group(); g.position.set(lx,ly,lz); g.rotation.y=yaw; g.rotation.x=-.07; parent.add(g);
  const f=new THREE.Mesh(RB(.78,.45,.035,.012),M.dark); f.castShadow=true; g.add(f);
  const lip=new THREE.Mesh(RB(.735,.405,.012,.006),innerMat); lip.position.z=.018; g.add(lip);
  const s=new THREE.Mesh(new THREE.PlaneGeometry(.71,.385),screenMat(tex)); s.position.z=.026; g.add(s);
  const logo=new THREE.Mesh(BOX(.08,.008,.008),glowMat(accent,2.2)); logo.position.set(-.24,-.208,.02); g.add(logo);
  const st=new THREE.Mesh(CYL(.018,.018,.18,8),M.chrome); st.position.set(0,-.3,-.03); g.add(st);
  const b=new THREE.Mesh(LATHE([[.12,0],[.125,.012],[.085,.022],[.04,.03]],14),M.dark); b.position.set(0,-.39,-.03); g.add(b);
  stats.monitors++;
}

const keyGeo=RB(.046,.016,.046,.006,1), keyMat=std({color:0xffffff,roughness:.55,metalness:.15});
const keyDummy=new THREE.Object3D(), keyCol=new THREE.Color();
function keyboardLocal(parent,lx,lz,accent){
  const base=new THREE.Mesh(RB(.84,.028,.3,.01),M.dark); base.position.set(lx,.803,lz); parent.add(base);
  const gm=std({color:0x11141c,emissive:accent,emissiveIntensity:1.8,roughness:.5}); keyGlowMats.push(gm);
  const glow=new THREE.Mesh(BOX(.8,.006,.26),gm); glow.position.set(lx,.819,lz); parent.add(glow);
  const keys=new THREE.InstancedMesh(keyGeo,keyMat,70); parent.add(keys);
  let n=0;
  for(let r=0;r<5;r++)for(let c=0;c<14;c++){
    keyDummy.position.set(lx+(c-6.5)*.055,.828,lz+(r-2)*.055);
    keyDummy.rotation.set(0,0,0); keyDummy.scale.set(1,1,1); keyDummy.updateMatrix();
    keys.setMatrixAt(n,keyDummy.matrix);
    const acc=(r===1&&c>=1&&c<=4)||(r===0&&c===0);
    keys.setColorAt(n,keyCol.setHex(acc?accent:0x3a4150)); n++; }
  keys.instanceMatrix.needsUpdate=true; if(keys.instanceColor) keys.instanceColor.needsUpdate=true;
  const sp=new THREE.Mesh(RB(.26,.016,.046,.006,1),std({color:0x3a4150,roughness:.55}));
  sp.position.set(lx,.828,lz+.11); parent.add(sp);
}
function mouseLocal(parent,lx,lz,accent){
  const pad=new THREE.Mesh(RB(.42,.008,.3,.02),std({color:0x181c24,roughness:.92})); pad.position.set(lx,.799,lz); parent.add(pad);
  const m=new THREE.Mesh(SPH(.05,12,8),std({color:0x2c313a,roughness:.34,metalness:.3,envMapIntensity:.85}));
  m.scale.set(1,.6,1.55); m.position.set(lx,.822,lz); parent.add(m);
  const wheel=new THREE.Mesh(CYL(.011,.011,.018,8),glowMat(accent,1.8));
  wheel.rotation.z=Math.PI/2; wheel.position.set(lx,.84,lz-.035); parent.add(wheel);
}
function mugLocal(parent,lx,lz,cor){
  const g=new THREE.Group(); g.position.set(lx,.8,lz); parent.add(g);
  const cup=new THREE.Mesh(CYL(.05,.044,.1,12),std({color:cor,roughness:.4,envMapIntensity:.6}));
  cup.position.y=.05; g.add(cup);
  const cof=new THREE.Mesh(new THREE.CircleGeometry(.042,12),std({color:0x2a1a10,roughness:.28}));
  cof.rotation.x=-Math.PI/2; cof.position.y=.095; g.add(cof);
  const h=new THREE.Mesh(TOR(.032,.01,Math.PI,12),cup.material); h.position.set(.052,.055,0); h.rotation.z=-Math.PI/2; g.add(h);
}
function headsetLocal(parent,lx,lz){
  const g=new THREE.Group(); g.position.set(lx,.8,lz); parent.add(g);
  const base=new THREE.Mesh(CYL(.08,.1,.02,12),M.dark); base.position.y=.01; g.add(base);
  const rod=new THREE.Mesh(CYL(.012,.012,.3,8),M.chrome); rod.position.y=.16; g.add(rod);
  const hook=new THREE.Mesh(RB(.1,.026,.045,.01),M.dark); hook.position.y=.31; g.add(hook);
  const band=new THREE.Mesh(TOR(.09,.016,3.8,16),std({color:0x2c313a,roughness:.5}));
  band.position.y=.24; band.rotation.z=Math.PI/2+(TAU-3.8)/2; g.add(band);
  [-1,1].forEach(s=>{ const cup=new THREE.Mesh(CYL(.045,.045,.03,10),std({color:0x39445c,roughness:.4,metalness:.3}));
    cup.rotation.z=Math.PI/2; cup.position.set(s*.018,.165,s*.086); g.add(cup); });
}
function papersLocal(parent,lx,lz){
  for(let i=0;i<3;i++){ const p=new THREE.Mesh(BOX(.26,.007,.34),M.paper);
    p.position.set(lx,.805+i*.008,lz); p.rotation.y=rand(-.14,.14); parent.add(p); }
}
function succulentLocal(parent,lx,lz){
  const g=new THREE.Group(); g.position.set(lx,.8,lz); parent.add(g);
  const pot=new THREE.Mesh(CYL(.055,.045,.07,10),std({color:0x39445c,roughness:.6})); pot.position.y=.035; g.add(pot);
  for(let i=0;i<5;i++){ const a=i/5*TAU; const l=new THREE.Mesh(SPH(1,8,6),M.leaf); l.scale.set(.026,.05,.026);
    l.position.set(Math.cos(a)*.03,.1,Math.sin(a)*.03); l.rotation.z=Math.cos(a)*.45; l.rotation.x=-Math.sin(a)*.45; g.add(l); }
}
function namePlate(parent,lx,lz,text,cor){
  const [c,x]=makeCanvas(384,80);
  const draw=()=>{ x.clearRect(0,0,384,80);
    x.fillStyle='#0d1119'; rr(x,2,2,380,76,12); x.fill();
    x.strokeStyle=cor; x.lineWidth=3; rr(x,2,2,380,76,12); x.stroke();
    x.textAlign='left'; x.fillStyle='#f2f6fc'; x.font='700 32px "Space Grotesk", Arial';
    fitText(x,text,348); x.fillText(text,18,51);
    tex.needsUpdate=true; };
  const tex=canvasTex(c); draw(); redrawFns.push(draw);
  const g=new THREE.Group(); g.position.set(lx,.805,lz); g.rotation.x=-.55; parent.add(g);
  const holder=new THREE.Mesh(RB(.52,.02,.11,.008),M.dark); g.add(holder);
  const face=new THREE.Mesh(new THREE.PlaneGeometry(.5,.104),
    new THREE.MeshBasicMaterial({map:tex,transparent:true,toneMapped:false}));
  face.rotation.x=-Math.PI/2; face.position.y=.012; g.add(face);
}

function buildWorkstation(cfg){
  const {x,z,ry=0,w,d,accent,led,texL,texR,seats=1,flat=false,prop='mug',plate,lead=false}=cfg;
  const g=new THREE.Group(); g.position.set(x,0,z); g.rotation.y=ry; room.add(g);
  const top=new THREE.Mesh(RB(w,.055,d,.025),M.carbon);
  top.position.y=.77; top.castShadow=true; top.receiveShadow=true; g.add(top);
  const edge=new THREE.Mesh(BOX(w-.12,.022,.02),glowMat(accent,1.7)); edge.position.set(0,.752,d/2-.015); g.add(edge);
  [-1,1].forEach(s=>{ const lx=s*(w/2-.15);
    g.add(mesh(TUBE([[lx,.03,-d/2+.1],[lx,.72,-d/2+.18],[lx,.72,d/2-.18],[lx,.03,d/2-.1]],.03,12),M.dark)); });
  const lm=std({color:0x0c1016,emissive:led,emissiveIntensity:2.6,roughness:.5}); ledMats.push(lm);
  const ls=new THREE.Mesh(BOX(w-.3,.02,.028),lm); ls.position.set(0,.708,d/2-.05); g.add(ls);
  const seatXs=seats===2?[-w/4,w/4]:[0];
  seatXs.forEach((sx,i)=>{
    if(flat) flatMonitorLocal(g,sx,1.2,-d/2+.2,i?texR:texL,accent,i?-.17:.17);
    else{
      curvedMonitorLocal(g,sx-.38,1.24,-d/2+.19,texL,accent,.30);
      curvedMonitorLocal(g,sx+.38,1.24,-d/2+.19,texR,accent,-.30);
    }
    keyboardLocal(g,sx-.04,d/2-.34,accent);
    mouseLocal(g,sx+(seats===2?.52:.6),d/2-.34,accent);
  });
  if(prop==='headset') headsetLocal(g,-w/2+.2,-.05);
  if(prop==='mug') mugLocal(g,w/2-.24,.08,accent);
  if(prop==='papers') papersLocal(g,-w/2+.26,.05);
  if(prop==='plant') succulentLocal(g,w/2-.22,.05);
  if(plate) namePlate(g,-w/2+.42,d/2-.1,plate.txt,plate.cor);
  g.add(new THREE.Mesh(TUBE([[-.38,.76,-d/2+.2],[-.2,.4,-d/2+.05],[-.1,.03,-d/2-.05],[.2,.03,-d/2-.3]],.012,12),cableMat));
  if(lead){
    const mark=new THREE.Mesh(TOR(1.02,.02,TAU,40),glowMat(0xf5b942,2.2));
    mark.rotation.x=Math.PI/2; mark.position.set(0,.02,.72); g.add(mark);
  }
  return g;
}
WORKSTATIONS.forEach(buildWorkstation);

/* ===================== CADEIRAS ===================== */
export const chairByAgent={};
const armGeo=RB(.045,.035,.27,.012), wheelGeo=SPH(.04,10,8);
/* materiais compartilhados entre cadeiras (menos troca de estado na GPU) */
const backMat=std({color:0x2a2f39,roughness:.75,side:THREE.DoubleSide});
const stripeCache=new Map();
function stripeMat(color){
  if(!stripeCache.has(color)) stripeCache.set(color,std({color,roughness:.6,side:THREE.DoubleSide}));
  return stripeCache.get(color);
}
const accCache=new Map();
function accMat(color){
  if(!accCache.has(color)) accCache.set(color,std({color,roughness:.6,envMapIntensity:.4}));
  return accCache.get(color);
}
function gamerChair(x,z,ry,accent,lead=false){
  const g=new THREE.Group(); g.position.set(x,0,z); g.rotation.y=ry;
  g.userData.dynamic=true; room.add(g);
  const col=lead?0xc9a24b:accent;
  const acc=accMat(col);
  const arms=new THREE.InstancedMesh(armGeo,M.dark,5);
  const wheels=new THREE.InstancedMesh(wheelGeo,M.joint,5);
  const d=new THREE.Object3D();
  for(let i=0;i<5;i++){ const a=i/5*TAU;
    d.position.set(Math.sin(a)*.15,.05,Math.cos(a)*.15); d.rotation.set(0,a,0); d.scale.set(1,1,1); d.updateMatrix();
    arms.setMatrixAt(i,d.matrix);
    d.position.set(Math.sin(a)*.28,.04,Math.cos(a)*.28); d.rotation.set(0,0,0); d.updateMatrix();
    wheels.setMatrixAt(i,d.matrix); }
  arms.instanceMatrix.needsUpdate=true; wheels.instanceMatrix.needsUpdate=true;
  g.add(arms,wheels);
  const gas=new THREE.Mesh(CYL(.028,.028,.3,10),M.chrome); gas.position.y=.23; g.add(gas);
  const seat=new THREE.Mesh(RB(.48,.085,.46,.03),M.chairSeat); seat.position.y=.51; seat.castShadow=true; g.add(seat);
  const sa=new THREE.Mesh(RB(.4,.02,.38,.01),acc); sa.position.y=.552; g.add(sa);
  const back=new THREE.Mesh(CYL(.4,.4,.7,16,1,true,Math.PI-.72,1.44),backMat);
  back.position.set(0,.92,-.22); back.castShadow=true; g.add(back);
  [0,1.24].forEach(o=>{ const st=new THREE.Mesh(CYL(.405,.405,.66,10,1,true,Math.PI-.72+o,.2),stripeMat(col));
    st.position.set(0,.92,-.22); g.add(st); });
  const head=new THREE.Mesh(RB(.24,.11,.085,.04),acc); head.position.set(0,1.26,-.17); g.add(head);
  const lum=new THREE.Mesh(RB(.28,.13,.075,.04),acc); lum.position.set(0,.7,-.15); g.add(lum);
  [-1,1].forEach(s=>{ const v=new THREE.Mesh(RB(.045,.18,.055,.012),M.dark); v.position.set(s*.28,.6,0); g.add(v);
    const p=new THREE.Mesh(RB(.075,.028,.22,.01),M.dark); p.position.set(s*.28,.7,.02); g.add(p); });
  collapseLocal(g);            /* 13 peças → ~8 draw calls, mesmo visual */
  return g;
}
AGENTES.filter(a=>a.pose==='desk').forEach(a=>{ chairByAgent[a.id]=gamerChair(a.pos[0],a.pos[1],a.rot,a.cor,!!a.lead); });

const confBackMat=std({color:0x2e343d,roughness:.8,side:THREE.DoubleSide});
function confChair(x,z,ry){
  const g=new THREE.Group(); g.position.set(x,0,z); g.rotation.y=ry;
  g.userData.dynamic=true; room.add(g);
  const seat=new THREE.Mesh(RB(.46,.07,.44,.03),M.chairSeat); seat.position.y=.5; seat.castShadow=true; g.add(seat);
  const back=new THREE.Mesh(curvedGeo(.44,.5,.05),confBackMat);
  back.position.set(0,.82,-.21); back.castShadow=true; g.add(back);
  [-1,1].forEach(s=>{ g.add(new THREE.Mesh(TUBE([[s*.2,.02,.2],[s*.22,.02,-.2],[s*.22,.48,-.22],[s*.2,.5,-.1]],.018,12),M.chrome)); });
  collapseLocal(g);
  return g;
}
AGENTES.filter(a=>a.pose==='meet').forEach(a=>{ chairByAgent[a.id]=confChair(a.pos[0],a.pos[1],a.rot); });

{
  const g=new THREE.Group(); g.position.set(3.2,0,-4.9); room.add(g);
  const bin=new THREE.Mesh(LATHE([[.13,0],[.155,.02],[.175,.34],[.165,.35]],16),
    std({color:0x39445c,roughness:.5,metalness:.5,side:THREE.DoubleSide})); g.add(bin);
  const p1=new THREE.Mesh(new THREE.IcosahedronGeometry(.05,0),M.paper); p1.position.set(0,.3,0); g.add(p1);
  const p2=new THREE.Mesh(new THREE.IcosahedronGeometry(.045,0),M.paper); p2.position.set(.28,.045,.12); g.add(p2);
}