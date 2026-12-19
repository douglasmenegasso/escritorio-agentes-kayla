import * as THREE from 'three';
import { std, canvasTex } from './core.js';
import { makeCanvas, rand, rr, TAU } from './utils.js';

export const M={
  wall:  std({color:0xa7b1c2,roughness:.88,envMapIntensity:.22}),
  panel: std({color:0x8f99ac,roughness:.84,envMapIntensity:.22}),
  trim:  std({color:0x6d7789,roughness:.52,metalness:.38,envMapIntensity:.5}),
  base:  std({color:0x5c6474,roughness:.6,metalness:.2}),
  plinth:std({color:0x2a2f3a,roughness:.48,metalness:.42,envMapIntensity:.6}),
  dark:  std({color:0x252a33,roughness:.4,metalness:.78,envMapIntensity:.85}),
  joint: std({color:0x1f232b,roughness:.36,metalness:.86,envMapIntensity:.9}),
  gold:  std({color:0xc9a24b,roughness:.26,metalness:1,envMapIntensity:1.15}),
  chrome:std({color:0xb6bec9,roughness:.16,metalness:1,envMapIntensity:1.25}),
  white: std({color:0xe6eaf1,roughness:.5,metalness:.14,envMapIntensity:.45}),
  fabric:std({color:0x2c6f68,roughness:.96,envMapIntensity:.16}),
  fabric2:std({color:0x3a877f,roughness:.96,envMapIntensity:.16}),
  felt:  std({color:0x1f8552,roughness:.95,envMapIntensity:.12}),
  leaf:  std({color:0x35904c,roughness:.72,envMapIntensity:.25,side:THREE.DoubleSide}),
  leaf2: std({color:0x28753c,roughness:.75,envMapIntensity:.22,side:THREE.DoubleSide}),
  stem:  std({color:0x2e6e3a,roughness:.85}),
  paper: std({color:0xefece4,roughness:.9}),
  chairSeat:std({color:0x30363f,roughness:.8,envMapIntensity:.28}),
};

/* ---------- porcelanato claro com veios (sem reflexo espelhado) ---------- */
export const floorTex=(()=>{ const [c,x]=makeCanvas(1024,1024);
  x.fillStyle='#b3bbc9'; x.fillRect(0,0,1024,1024);
  for(let ty=0;ty<2;ty++)for(let tx=0;tx<2;tx++){
    const ox=tx*512, oy=ty*512, v=rand(-6,6);
    const g=x.createLinearGradient(ox,oy,ox+512,oy+512);
    g.addColorStop(0,`rgb(${186+v},${193+v},${206+v})`);
    g.addColorStop(.55,`rgb(${176+v},${183+v},${197+v})`);
    g.addColorStop(1,`rgb(${168+v},${175+v},${190+v})`);
    x.fillStyle=g; x.fillRect(ox+3,oy+3,506,506);
    for(let i=0;i<8;i++){
      x.strokeStyle=`rgba(255,255,255,${rand(.06,.18)})`; x.lineWidth=rand(.7,2.2);
      x.beginPath(); let px=ox+rand(20,490), py=oy+rand(20,490); x.moveTo(px,py);
      for(let k=0;k<5;k++){ px+=rand(-110,110); py+=rand(-80,90); x.lineTo(px,py); } x.stroke(); }
    for(let i=0;i<3;i++){
      x.strokeStyle=`rgba(100,108,124,${rand(.05,.11)})`; x.lineWidth=rand(.6,1.4);
      x.beginPath(); let px=ox+rand(20,490), py=oy+rand(20,490); x.moveTo(px,py);
      for(let k=0;k<4;k++){ px+=rand(-90,90); py+=rand(-70,80); x.lineTo(px,py); } x.stroke(); }
    const sh=x.createLinearGradient(ox,oy,ox+512,oy+512);
    sh.addColorStop(0,'rgba(255,255,255,.07)'); sh.addColorStop(.5,'rgba(255,255,255,0)'); sh.addColorStop(1,'rgba(255,255,255,.05)');
    x.fillStyle=sh; x.fillRect(ox+3,oy+3,506,506);
  }
  x.strokeStyle='#828a98'; x.lineWidth=5;
  for(let i=0;i<=2;i++){ x.beginPath();x.moveTo(i*512,0);x.lineTo(i*512,1024);x.stroke();
    x.beginPath();x.moveTo(0,i*512);x.lineTo(1024,i*512);x.stroke(); }
  const t=canvasTex(c); t.wrapS=t.wrapT=THREE.RepeatWrapping; t.repeat.set(2.6,1.9); return t; })();

/* ---------- madeira MAIS CLARA ---------- */
const woodTex=(()=>{ const [c,x]=makeCanvas(256,256);
  x.fillStyle='#b98553'; x.fillRect(0,0,256,256);
  for(let i=0;i<64;i++){
    x.strokeStyle=`rgba(${120+rand(0,50)},${80+rand(0,34)},40,${rand(.06,.24)})`;
    x.lineWidth=rand(1,3.6); x.beginPath(); const y=rand(0,256); x.moveTo(0,y);
    x.bezierCurveTo(80,y+rand(-9,9),170,y+rand(-9,9),256,y+rand(-6,6)); x.stroke(); }
  for(let i=0;i<26;i++){
    x.strokeStyle=`rgba(255,225,190,${rand(.04,.13)})`; x.lineWidth=rand(.6,2);
    x.beginPath(); const y=rand(0,256); x.moveTo(0,y);
    x.bezierCurveTo(90,y+rand(-7,7),180,y+rand(-7,7),256,y+rand(-5,5)); x.stroke(); }
  const t=canvasTex(c); t.wrapS=t.wrapT=THREE.RepeatWrapping; return t; })();
M.wood=std({map:woodTex,color:0xe0b183,roughness:.55,envMapIntensity:.35});
M.woodLight=std({map:woodTex,color:0xf0c795,roughness:.5,envMapIntensity:.4});

/* ---------- carbono ---------- */
const carbonTex=(()=>{ const [c,x]=makeCanvas(64,64);
  for(let i=0;i<8;i++)for(let j=0;j<8;j++){
    x.fillStyle=(i+j)%2?'#31363e':'#272c33'; x.fillRect(i*8,j*8,8,8);
    x.fillStyle='rgba(255,255,255,.05)'; x.fillRect(i*8,j*8,8,2); }
  const t=canvasTex(c); t.wrapS=t.wrapT=THREE.RepeatWrapping; t.repeat.set(8,4); return t; })();
M.carbon=std({map:carbonTex,color:0xffffff,roughness:.44,metalness:.36,envMapIntensity:.7});

/* ---------- tapete ---------- */
export const rugTex=(()=>{ const [c,x]=makeCanvas(512,384);
  x.fillStyle='#254544'; x.fillRect(0,0,512,384);
  const g=x.createRadialGradient(256,192,20,256,192,260);
  g.addColorStop(0,'rgba(78,150,140,.38)'); g.addColorStop(1,'rgba(22,54,52,0)');
  x.fillStyle=g; x.fillRect(0,0,512,384);
  x.strokeStyle='rgba(245,185,66,.82)'; x.lineWidth=7; rr(x,14,14,484,356,26); x.stroke();
  x.strokeStyle='rgba(245,185,66,.32)'; x.lineWidth=2; rr(x,32,32,448,320,20); x.stroke();
  x.strokeStyle='rgba(140,210,200,.22)';
  for(let i=0;i<6;i++){ x.lineWidth=2; x.beginPath(); x.arc(256,192,34+i*26,0,TAU); x.stroke(); }
  x.fillStyle='rgba(245,185,66,.55)'; x.beginPath(); x.arc(256,192,11,0,TAU); x.fill();
  return canvasTex(c); })();