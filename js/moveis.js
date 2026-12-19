import * as THREE from 'three';
import { RB, BOX, CYL, SPH, CAP, TOR, LATHE, TUBE, std, canvasTex, glowMat, neonMat, pendantMat } from './core.js';
import { M, rugTex } from './materiais.js';
import { makeCanvas, rand, TAU } from './utils.js';
import { AGENTES } from './config.js';
import { room, plant, bottle } from './sala.js';
import { curvedGeo } from './estacoes.js';

/* ===================== MESA DE GUERRA + HOLOGRAMA ===================== */
export const holoGroup=new THREE.Group();
export const holoMat=std({color:0x06222a,emissive:0x35e0ff,emissiveIntensity:2.2,wireframe:true});
{
  const g=new THREE.Group(); g.position.set(-5.2,0,.6); room.add(g);
  const top=new THREE.Mesh(LATHE([[0,.74],[1.0,.74],[1.1,.7],[1.1,.66],[1.0,.62],[.16,.6],[.14,.1],[.4,.05],[.44,0]]),
    std({color:0x303743,roughness:.4,metalness:.5,envMapIntensity:.7}));
  top.castShadow=true; top.receiveShadow=true; g.add(top);
  const ring=new THREE.Mesh(TOR(.55,.02),glowMat(0x35e0ff,2)); ring.rotation.x=Math.PI/2; ring.position.y=.745; g.add(ring);
  holoGroup.position.set(-5.2,1.55,.6);
  holoGroup.add(new THREE.Mesh(new THREE.IcosahedronGeometry(.42,1),holoMat));
  const r1=new THREE.Mesh(TOR(.58,.008),holoMat); r1.rotation.x=Math.PI/2.4; holoGroup.add(r1);
  const r2=new THREE.Mesh(TOR(.66,.006),holoMat); r2.rotation.x=Math.PI/1.7; r2.rotation.y=.6; holoGroup.add(r2);
  const pg=new THREE.BufferGeometry(),N=160,arr=new Float32Array(N*3);
  for(let i=0;i<N;i++){ const th=Math.acos(rand(-1,1)),ph=rand(0,TAU),r=.4;
    arr[i*3]=r*Math.sin(th)*Math.cos(ph); arr[i*3+1]=r*Math.cos(th); arr[i*3+2]=r*Math.sin(th)*Math.sin(ph); }
  pg.setAttribute('position',new THREE.BufferAttribute(arr,3));
  holoGroup.add(new THREE.Points(pg,new THREE.PointsMaterial({color:0x9ff0ff,size:2.4,
    sizeAttenuation:false,transparent:true,opacity:.9,depthWrite:false})));
}

/* ===================== MESA DO CONSELHO ===================== */
{
  const g=new THREE.Group(); g.position.set(5.6,0,1.6); room.add(g);
  const top=new THREE.Mesh(LATHE([[0,.75],[1.02,.75],[1.12,.71],[1.12,.66],[1.02,.62],[.2,.6],[.18,.12],[.44,.06],[.48,0]]),
    std({map:M.wood.map,color:0x8f6f4c,roughness:.44,envMapIntensity:.5}));
  top.scale.set(2.6,1,1.45); top.castShadow=true; top.receiveShadow=true; g.add(top);
  const inlay=new THREE.Mesh(TOR(.9,.012),glowMat(0xf5b942,.9));
  inlay.rotation.x=Math.PI/2; inlay.scale.set(2.6,1.45,1); inlay.position.y=.756; g.add(inlay);
  AGENTES.filter(a=>a.pose==='meet').forEach(a=>{
    const dx=(a.pos[0]-5.6)*.72, dz=(a.pos[1]-1.6)*.72;
    const tb=new THREE.Mesh(RB(.24,.015,.17,.008),M.dark); tb.position.set(dx,.765,dz);
    tb.rotation.y=Math.atan2(-dx,-dz); g.add(tb);
    const ts=new THREE.Mesh(new THREE.PlaneGeometry(.2,.13),std({color:0x0a1420,emissive:0x3f8ef7,emissiveIntensity:.7}));
    ts.rotation.x=-Math.PI/2; ts.rotation.z=tb.rotation.y; ts.position.set(dx,.774,dz); g.add(ts);
  });
  bottle(6.1,.756,1.3,0x2f6b3a,.2); bottle(4.9,.756,1.95,0x9a6b2f,.2); bottle(6.8,.756,1.8,0x3a5f8a,.2);
  for(let i=0;i<3;i++){ const p=new THREE.Mesh(BOX(.28,.006,.38),M.paper);
    p.position.set(-.2+i*.06,.76+i*.007,.1); p.rotation.y=rand(-.2,.2); g.add(p); }
}

/* ===================== LOUNGE ===================== */
function arcRing(rIn,rOut,a0,a1,depth,mat,y,bev=.04){
  const s=new THREE.Shape(); s.absarc(0,0,rOut,a0,a1,false); s.absarc(0,0,rIn,a1,a0,true); s.closePath();
  const g=new THREE.ExtrudeGeometry(s,{depth,bevelEnabled:true,bevelThickness:bev,bevelSize:bev,bevelSegments:3,curveSegments:44});
  g.rotateX(-Math.PI/2);
  const m=new THREE.Mesh(g,mat); m.position.y=y; m.castShadow=true; m.receiveShadow=true; return m;
}
{
  const rug=new THREE.Mesh(new THREE.CircleGeometry(1,56),std({map:rugTex,roughness:.96}));
  rug.scale.set(3.3,2.4,1); rug.rotation.x=-Math.PI/2; rug.position.set(-5.2,.03,5.2); rug.receiveShadow=true; room.add(rug);
  const sofa=new THREE.Group(); sofa.position.set(-4.4,0,5.2); room.add(sofa);
  sofa.add(arcRing(1.40,2.04,-.90,.90,.20,M.fabric,.13,.03));
  [[-.90,-.31],[-.29,.29],[.31,.90]].forEach(([a0,a1])=>{ sofa.add(arcRing(1.44,2.00,a0+.02,a1-.02,.17,M.fabric2,.31,.05)); });
  [[-.92,-.31],[-.29,.29],[.31,.92]].forEach(([a0,a1])=>{
    sofa.add(arcRing(1.80,2.06,a0+.015,a1-.015,.62,M.fabric,.44,.035));
    const mid=(a0+a1)/2;
    for(let k=-1;k<=1;k++){ const a=mid+k*.16, b=new THREE.Mesh(SPH(.022,10,8),std({color:0x1f4f4a,roughness:.8}));
      b.position.set(Math.cos(a)*1.845,.78,-Math.sin(a)*1.845); sofa.add(b); } });
  const pipe=new THREE.Mesh(TOR(2.02,.012,1.84,64),M.gold);
  pipe.rotation.x=Math.PI/2; pipe.rotation.z=-.92; pipe.position.y=.50; sofa.add(pipe);
  const pipe2=new THREE.Mesh(TOR(1.44,.010,1.84,64),std({color:0x8a6a2c,metalness:1,roughness:.35}));
  pipe2.rotation.x=Math.PI/2; pipe2.rotation.z=-.92; pipe2.position.y=.49; sofa.add(pipe2);
  [[-.38,0xf5b942,.34],[.36,0xe879f9,-.3],[.02,0x2f8f86,.1]].forEach(([a,cor,tilt])=>{
    const p=new THREE.Mesh(RB(.38,.38,.13,.06),std({color:cor,roughness:.92}));
    p.position.set(Math.cos(a)*1.80,.74,-Math.sin(a)*1.80);
    p.rotation.y=a; p.rotation.x=-.24; p.rotation.z=tilt; p.castShadow=true; sofa.add(p); });
  [-1.0,.99].forEach(a=>{ const arm=new THREE.Mesh(CAP(.135,.42),M.fabric);
    arm.rotation.z=Math.PI/2; arm.rotation.y=a;
    arm.position.set(Math.cos(a)*1.72,.56,-Math.sin(a)*1.72); arm.castShadow=true; sofa.add(arm); });
  {
    const bl=new THREE.PlaneGeometry(.52,.78,10,12);
    const p=bl.attributes.position;
    for(let i=0;i<p.count;i++){ const px=p.getX(i),py=p.getY(i);
      p.setZ(i,Math.sin(px*9)*.022+Math.sin(py*7)*.016-Math.max(0,(py+.1))*.30); }
    bl.computeVertexNormals();
    const bm=new THREE.Mesh(bl,std({color:0xd9a441,roughness:.95,side:THREE.DoubleSide}));
    bm.rotation.x=-Math.PI/2+.25; bm.rotation.z=.9;
    bm.position.set(Math.cos(.99)*1.74,.70,-Math.sin(.99)*1.74); bm.castShadow=true; sofa.add(bm);
  }
  for(let i=0;i<5;i++){ const a=-.8+i*.4;
    const ft=new THREE.Mesh(LATHE([[.035,0],[.04,.02],[.026,.10],[.03,.14]]),M.gold);
    ft.position.set(Math.cos(a)*1.86,0,-Math.sin(a)*1.86); sofa.add(ft); }

  const ct=new THREE.Group(); ct.position.set(-4.9,0,5.2); room.add(ct);
  const glass=new THREE.Mesh(CYL(.52,.52,.03,40),
    new THREE.MeshPhysicalMaterial({color:0xd3ecf3,roughness:.05,metalness:0,transparent:true,opacity:.34,envMapIntensity:1.6}));
  glass.position.y=.42; glass.castShadow=true; ct.add(glass);
  const rim=new THREE.Mesh(TOR(.52,.022),M.gold); rim.rotation.x=Math.PI/2; rim.position.y=.43; ct.add(rim);
  const shelf=new THREE.Mesh(CYL(.40,.40,.02,32),M.wood); shelf.position.y=.16; ct.add(shelf);
  for(let i=0;i<3;i++){ const a=i/3*TAU;
    ct.add(new THREE.Mesh(TUBE([[Math.cos(a)*.46,.42,Math.sin(a)*.46],[Math.cos(a)*.40,.20,Math.sin(a)*.40],
      [Math.cos(a)*.30,.02,Math.sin(a)*.30]],.016,14),M.gold)); }
  const bk=new THREE.Mesh(RB(.3,.05,.22,.01),std({color:0xd0343f,roughness:.7}));
  bk.position.set(-.1,.455,.05); bk.rotation.y=.3; ct.add(bk);
  const bk2=new THREE.Mesh(RB(.26,.04,.2,.01),std({color:0x39445c,roughness:.7}));
  bk2.position.set(-.08,.5,.03); bk2.rotation.y=.15; ct.add(bk2);
  bottle(-4.65,.435,5.05,0x9a6b2f,.18);

  const pouf=new THREE.Group(); pouf.position.set(-6.9,0,6.4); room.add(pouf);
  const pb=new THREE.Mesh(CYL(.34,.30,.30,26),std({color:0x8c5a3c,roughness:.95})); pb.position.y=.16; pb.castShadow=true; pouf.add(pb);
  const pt=new THREE.Mesh(SPH(.34,22,14),std({color:0x9c6644,roughness:.95}));
  pt.scale.set(1,.34,1); pt.position.y=.31; pt.castShadow=true; pouf.add(pt);
  const btn=new THREE.Mesh(SPH(.026,10,8),std({color:0x6b4227,roughness:.8})); btn.position.y=.40; pouf.add(btn);

  const lamp=new THREE.Group(); lamp.position.set(-2.2,0,6.9); lamp.rotation.y=.35; room.add(lamp);
  const lb=new THREE.Mesh(LATHE([[.22,0],[.24,.03],[.20,.05],[.05,.06]]),M.dark); lamp.add(lb);
  const arc=new THREE.Mesh(TUBE([[0,.05,0],[0,1.7,0],[-.5,2.3,0],[-1.2,2.42,0]],.024,36),M.gold); arc.castShadow=true; lamp.add(arc);
  const shade=new THREE.Mesh(CYL(.09,.17,.20,22,1,true),std({color:0x2a2f39,roughness:.5,metalness:.4,side:THREE.DoubleSide}));
  shade.position.set(-1.2,2.31,0); lamp.add(shade);
  const bulb=new THREE.Mesh(SPH(.065,14,10),std({color:0x554422,emissive:0xffd9a0,emissiveIntensity:3}));
  bulb.position.set(-1.2,2.25,0); lamp.add(bulb);

  plant(-9.9,7.3,1.55);
  plant(-8.0,3.6,.85);
}
plant(10.2,-6.9,1.2);

/* ===================== SINUCA ===================== */
{
  const g=new THREE.Group(); g.position.set(4.0,0,5.6); room.add(g);
  const frame=new THREE.Mesh(RB(2.7,.3,1.5,.05),std({map:M.wood.map,color:0x6d4728,roughness:.5,envMapIntensity:.4}));
  frame.position.y=.78; frame.castShadow=true; frame.receiveShadow=true; g.add(frame);
  const felt=new THREE.Mesh(BOX(2.4,.03,1.2),M.felt); felt.position.y=.93; felt.receiveShadow=true; g.add(felt);
  [[0,-.62,2.7,.12],[0,.62,2.7,.12]].forEach(([px,pz,w,d])=>{
    const r=new THREE.Mesh(RB(w,.09,d,.035),frame.material); r.position.set(px,.955,pz); g.add(r); });
  [[-1.29,0],[1.29,0]].forEach(([px,pz])=>{
    const r=new THREE.Mesh(RB(.12,.09,1.36,.035),frame.material); r.position.set(px,.955,pz); g.add(r); });
  [[-1.2,-.56],[0,-.58],[1.2,-.56],[-1.2,.56],[0,.58],[1.2,.56]].forEach(([px,pz])=>{
    const p=new THREE.Mesh(CYL(.07,.05,.06,14),std({color:0x0b0d11,roughness:.9})); p.position.set(px,.965,pz); g.add(p); });
  [[-1.1,-.55],[1.1,-.55],[-1.1,.55],[1.1,.55]].forEach(([px,pz])=>{
    const leg=new THREE.Mesh(LATHE([[.09,0],[.11,.04],[.07,.14],[.1,.32],[.07,.52],[.09,.64],[.11,.66]]),frame.material);
    leg.position.set(px,0,pz); leg.castShadow=true; g.add(leg); });
  const bc=[0xffc107,0x2563eb,0xef4444,0x7c3aed,0xf97316,0x16a34a,0x991b1b,0x111111,0xffc107,0x2563eb];
  let bi=0;
  for(let r=0;r<4;r++)for(let k=0;k<=r;k++){
    const b=new THREE.Mesh(SPH(.045,16,12),std({color:bc[bi%bc.length],roughness:.14,envMapIntensity:1.25}));
    b.position.set(.45+r*.082,.99,-.041*r+k*.082); b.castShadow=true; g.add(b); bi++; }
  const cue=new THREE.Mesh(SPH(.045,16,12),std({color:0xf7f4ec,roughness:.14,envMapIntensity:1.25}));
  cue.position.set(-.7,.99,.15); cue.castShadow=true; g.add(cue);
  const stray=new THREE.Mesh(SPH(.045,16,12),std({color:0x111111,roughness:.14})); stray.position.set(-.2,.99,-.35); g.add(stray);
  const tc=new THREE.Mesh(CYL(.012,.024,1.5,10),std({map:M.wood.map,color:0xd0a672,roughness:.5}));
  tc.rotation.z=Math.PI/2; tc.rotation.y=.22; tc.position.set(-.15,.975,.38); tc.castShadow=true; g.add(tc);
  const tip=new THREE.Mesh(CYL(.012,.012,.03,8),std({color:0x3f8ef7,roughness:.6})); tip.position.y=.765; tc.add(tip);
}
/* suporte de parede para os tacos */
{
  const rack=new THREE.Group(); rack.position.set(10.15,0,-7.86); room.add(rack);
  const board=new THREE.Mesh(RB(.6,1.5,.07,.02),M.wood); board.position.y=1.15; board.castShadow=true; rack.add(board);
  const shelf=new THREE.Mesh(RB(.6,.06,.18,.02),M.wood); shelf.position.set(0,.06,.06); rack.add(shelf);
  [-.15,.15].forEach(ox=>{
    [.45,1.55].forEach(y=>{ const r=new THREE.Mesh(TOR(.035,.008,TAU,16),M.gold);
      r.rotation.x=Math.PI/2; r.position.set(ox,y,.09); rack.add(r); });
    const c=new THREE.Mesh(CYL(.012,.024,1.5,10),std({map:M.wood.map,color:0xd0a672,roughness:.5}));
    c.position.set(ox,.81,.09); c.castShadow=true; rack.add(c);
    const t=new THREE.Mesh(CYL(.012,.012,.03,8),std({color:0x3f8ef7,roughness:.6})); t.position.set(ox,1.575,.09); rack.add(t);
  });
}

/* ===================== PINGUE-PONGUE ===================== */
{
  const g=new THREE.Group(); g.position.set(8.2,0,5.2); g.rotation.y=.12; room.add(g);
  const [c,x]=makeCanvas(256,140);
  x.fillStyle='#1d4ed8'; x.fillRect(0,0,256,140);
  x.strokeStyle='#f2f5fa'; x.lineWidth=5; x.strokeRect(4,4,248,132);
  x.lineWidth=3; x.beginPath(); x.moveTo(128,4); x.lineTo(128,136); x.stroke();
  const top=new THREE.Mesh(RB(2.4,.06,1.3,.02),std({map:canvasTex(c),roughness:.5,envMapIntensity:.5}));
  top.position.y=.76; top.castShadow=true; top.receiveShadow=true; g.add(top);
  [[-1,-.5],[1,-.5],[-1,.5],[1,.5]].forEach(([sx,sz])=>{
    const leg=new THREE.Mesh(RB(.06,.74,.06,.015),M.dark);
    leg.position.set(sx*1.02,.37,sz*.52); leg.rotation.z=sx*.08; leg.castShadow=true; g.add(leg); });
  const [nc,nx]=makeCanvas(128,24); nx.clearRect(0,0,128,24);
  nx.strokeStyle='rgba(240,244,250,.9)'; nx.lineWidth=1.4;
  for(let i=0;i<=16;i++){ nx.beginPath(); nx.moveTo(i*8,4); nx.lineTo(i*8,24); nx.stroke(); }
  for(let j=0;j<=3;j++){ nx.beginPath(); nx.moveTo(0,4+j*7); nx.lineTo(128,4+j*7); nx.stroke(); }
  nx.fillStyle='#f2f5fa'; nx.fillRect(0,0,128,4);
  const net=new THREE.Mesh(new THREE.PlaneGeometry(1.34,.16),
    new THREE.MeshBasicMaterial({map:canvasTex(nc),transparent:true,side:THREE.DoubleSide}));
  net.position.y=.87; net.rotation.y=Math.PI/2; g.add(net);
  [-.66,.66].forEach(z=>{ const p=new THREE.Mesh(CYL(.014,.014,.18,8),M.chrome); p.position.set(0,.87,z); g.add(p); });
  [[-.5,.25,0xd0343f,.5],[.55,-.2,0x1a1e26,-.8]].forEach(([px,pz,cor,ry])=>{
    const pad=new THREE.Group(); pad.position.set(px,.8,pz); pad.rotation.y=ry; g.add(pad);
    const f=new THREE.Mesh(CYL(.14,.14,.016,20),std({color:cor,roughness:.7})); f.position.y=.008; pad.add(f);
    pad.add(new THREE.Mesh(CYL(.14,.14,.01,20),M.wood));
    const hd=new THREE.Mesh(RB(.035,.014,.16,.006),M.wood); hd.position.set(0,0,.2); pad.add(hd); });
  const ball=new THREE.Mesh(SPH(.02,12,10),std({color:0xfff6e0,roughness:.4})); ball.position.set(.2,.81,.1); g.add(ball);
}

/* ===================== LUMINÁRIAS DE TETO ===================== */
function pendant(x,z){
  const g=new THREE.Group(); g.position.set(x,0,z); room.add(g);
  [-.9,.9].forEach(ox=>{ const r=new THREE.Mesh(CYL(.012,.012,.85,8),M.dark); r.position.set(ox,5.9,0); g.add(r);
    const c=new THREE.Mesh(CYL(.05,.05,.03,12),M.dark); c.position.set(ox,6.32,0); g.add(c); });
  const bar=new THREE.Mesh(RB(2.3,.09,.24,.035),M.dark); bar.position.y=5.45; bar.castShadow=true; g.add(bar);
  const pane=new THREE.Mesh(BOX(2.14,.02,.16),pendantMat); pane.position.y=5.4; g.add(pane);
  const trim=new THREE.Mesh(BOX(2.3,.015,.02),neonMat); trim.position.set(0,5.49,.12); g.add(trim);
}
pendant(-4.5,-4.6); pendant(5.6,1.6); pendant(-5.2,5.2); pendant(-8.6,1.0);