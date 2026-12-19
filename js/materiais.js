import * as THREE from 'three';
import { std, canvasTex } from './core.js';
import { makeCanvas, rand, rr } from './utils.js';

export const M={
  wall:  std({color:0xa2acbd,roughness:.88,envMapIntensity:.22}),
  panel: std({color:0x8b95a8,roughness:.84,envMapIntensity:.22}),
  trim:  std({color:0x6b7589,roughness:.52,metalness:.38,envMapIntensity:.5}),
  base:  std({color:0x5a6272,roughness:.6,metalness:.2}),
  plinth:std({color:0x272c37,roughness:.48,metalness:.42,envMapIntensity:.6}),
  dark:  std({color:0x232830,roughness:.4,metalness:.78,envMapIntensity:.85}),
  joint: std({color:0x1f232b,roughness:.36,metalness:.86,envMapIntensity:.9}),
  gold:  std({color:0xc9a24b,roughness:.26,metalness:1,envMapIntensity:1.15}),
  chrome:std({color:0xb2bac6,roughness:.16,metalness:1,envMapIntensity:1.25}),
  white: std({color:0xe4e8ef,roughness:.5,metalness:.14,envMapIntensity:.45}),
  fabric:std({color:0x2c6f68,roughness:.96,envMapIntensity:.16}),
  fabric2:std({color:0x37817a,roughness:.96,envMapIntensity:.16}),
  felt:  std({color:0x1d7a4c,roughness:.95,envMapIntensity:.12}),
  leaf:  std({color:0x2f8043,roughness:.72,envMapIntensity:.25,side:THREE.DoubleSide}),
  leaf2: std({color:0x246b36,roughness:.75,envMapIntensity:.22,side:THREE.DoubleSide}),
  stem:  std({color:0x2a6434,roughness:.85}),
  paper: std({color:0xece9e1,roughness:.9}),
  chairSeat:std({color:0x2e343d,roughness:.8,envMapIntensity:.28}),
};

/* ---------- porcelanato com veios ---------- */
export const floorTex=(()=>{ const [c,x]=makeCanvas(1024,1024);
  x.fillStyle='#a8b0be'; x.fillRect(0,0,1024,1024);
  for(let ty=0;ty<2;ty++)for(let tx=0;tx<2;tx++){
    const ox=tx*512, oy=ty*512, v=rand(-7,7);
    const g=x.createLinearGradient(ox,oy,ox+512,oy+512);
    g.addColorStop(0,`rgb(${176+v},${183+v},${196+v})`);
    g.addColorStop(.55,`rgb(${166+v},${173+v},${187+v})`);
    g.addColorStop(1,`rgb(${158+v},${165+v},${180+v})`);
    x.fillStyle=g; x.fillRect(ox+3,oy+3,506,506);
    for(let i=0;i<9;i++){
      x.strokeStyle=`rgba(255,255,255,${rand(.05,.16)})`; x.lineWidth=rand(.7,2.4);
      x.beginPath(); let px=ox+rand(20,490), py=oy+rand(20,490); x.moveTo(px,py);
      for(let k=0;k<5;k++){ px+=rand(-110,110); py+=rand(-80,90); x.lineTo(px,py); } x.stroke(); }
    for(let i=0;i<4;i++){
      x.strokeStyle=`rgba(96,104,120,${rand(.05,.12)})`; x.lineWidth=rand(.6,1.5);
      x.beginPath(); let px=ox+rand(20,490), py=oy+rand(20,490); x.moveTo(px,py);
      for(let k=0;k<4;k++){ px+=rand(-90,90); py+=rand(-70,80); x.lineTo(px,py); } x.stroke(); }
    const sh=x.createLinearGradient(ox,oy,ox+512,oy+512);
    sh.addColorStop(0,'rgba(255,255,255,.05)'); sh.addColorStop(.5,'rgba(255,255,255,0)'); sh.addColorStop(1,'rgba(255,255,255,.04)');
    x.fillStyle=sh; x.fillRect(ox+3,oy+3,506,506);
  }
  x.strokeStyle='#7d8593'; x.lineWidth=5;
  for(let i=0;i<=2;i++){ x.beginPath();x.moveTo(i*512,0);x.lineTo(i*512,1024);x.stroke();
    x.beginPath();x.moveTo(0,i*512);x.lineTo(1024,i*512);x.stroke(); }
  const t=canvasTex(c); t.wrapS=t.wrapT=THREE.RepeatWrapping; t.repeat.set(2.6,1.9); return t; })();

export const floorRough=(()=>{ const [c,x]=makeCanvas(256,256);
  x.fillStyle='#6a6a6a'; x.fillRect(0,0,256,256);
  x.strokeStyle='#c8c8c8'; x.lineWidth=4;
  for(let i=0;i<=2;i++){ x.beginPath();x.moveTo(i*128,0);x.lineTo(i*128,256);x.stroke();
    x.beginPath();x.moveTo(0,i*128);x.lineTo(256,i*128);x.stroke(); }
  const t=canvasTex(c); t.wrapS=t.wrapT=THREE.RepeatWrapping; t.repeat.set(2.6,1.9); return t; })();

/* ---------- madeira ---------- */
const woodTex=(()=>{ const [c,x]=makeCanvas(256,256);
  x.fillStyle='#7a5230'; x.fillRect(0,0,256,256);
  for(let i=0;i<70;i++){
    x.strokeStyle=`rgba(${40+rand(0,45)},${25+rand(0,22)},10,${rand(.07,.3)})`;
    x.lineWidth=rand(1,4); x.beginPath(); const y=rand(0,256); x.moveTo(0,y);
    x.bezierCurveTo(80,y+rand(-9,9),170,y+rand(-9,9),256,y+rand(-6,6)); x.stroke(); }
  const t=canvasTex(c); t.wrapS=t.wrapT=THREE.RepeatWrapping; return t; })();
M.wood=std({map:woodTex,color:0xbb8d61,roughness:.58,envMapIntensity:.35});

/* ---------- carbono (tampos gamer) ---------- */
const carbonTex=(()=>{ const [c,x]=makeCanvas(64,64);
  for(let i=0;i<8;i++)for(let j=0;j<8;j++){
    x.fillStyle=(i+j)%2?'#2f343c':'#252a31'; x.fillRect(i*8,j*8,8,8);
    x.fillStyle='rgba(255,255,255,.05)'; x.fillRect(i*8,j*8,8,2); }
  const t=canvasTex(c); t.wrapS=t.wrapT=THREE.RepeatWrapping; t.repeat.set(8,4); return t; })();
M.carbon=std({map:carbonTex,color:0xffffff,roughness:.44,metalness:.36,envMapIntensity:.7});

/* ---------- tapete do lounge ---------- */
export const rugTex=(()=>{ const [c,x]=makeCanvas(512,384);
  x.fillStyle='#22403f'; x.fillRect(0,0,512,384);
  const g=x.createRadialGradient(256,192,20,256,192,260);
  g.addColorStop(0,'rgba(70,140,130,.35)'); g.addColorStop(1,'rgba(20,50,48,0)');
  x.fillStyle=g; x.fillRect(0,0,512,384);
  x.strokeStyle='rgba(245,185,66,.8)'; x.lineWidth=7; rr(x,14,14,484,356,26); x.stroke();
  x.strokeStyle='rgba(245,185,66,.32)'; x.lineWidth=2; rr(x,32,32,448,320,20); x.stroke();
  x.strokeStyle='rgba(130,200,190,.22)';
  for(let i=0;i<6;i++){ x.lineWidth=2; x.beginPath(); x.arc(256,192,34+i*26,0,Math.PI*2); x.stroke(); }
  x.fillStyle='rgba(245,185,66,.55)'; x.beginPath(); x.arc(256,192,11,0,Math.PI*2); x.fill();
  for(let i=0;i<160;i++){ x.fillStyle=`rgba(255,255,255,${rand(.01,.04)})`;
    x.fillRect(rand(0,512),rand(0,384),rand(1,3),rand(1,3)); }
  return canvasTex(c); })();