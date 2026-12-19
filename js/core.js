import * as THREE from 'three';
import { OrbitControls }      from 'three/addons/controls/OrbitControls.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { RoomEnvironment }    from 'three/addons/environments/RoomEnvironment.js';
import { $, TAU, fail } from './utils.js';

export const weak=(navigator.hardwareConcurrency||8)<=4||(navigator.deviceMemory&&navigator.deviceMemory<=4);
export const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;

/* ===================== RENDERER (sem pós-processamento caro) ===================== */
export const renderer=new THREE.WebGLRenderer({
  antialias:!weak, powerPreference:'high-performance', stencil:false, depth:true
});
renderer.shadowMap.enabled=true;
renderer.shadowMap.type=THREE.PCFShadowMap;
renderer.shadowMap.autoUpdate=false;      /* atualizado em cadência controlada */
renderer.toneMapping=THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure=1.0;
renderer.setPixelRatio(Math.min(devicePixelRatio,weak?1:1.25));
renderer.domElement.style.cursor='grab';
$('app').appendChild(renderer.domElement);
renderer.domElement.addEventListener('webglcontextlost',e=>{
  e.preventDefault(); fail(new Error('Contexto WebGL perdido — recarregue a página.'));
});

export const scene=new THREE.Scene();
export const BG_DAY=new THREE.Color(0x283044), BG_NIGHT=new THREE.Color(0x0d1119);
scene.background=BG_NIGHT.clone();
scene.fog=new THREE.Fog(scene.background.clone(),52,135);

const pmrem=new THREE.PMREMGenerator(renderer);
scene.environment=pmrem.fromScene(new RoomEnvironment(),0.06).texture;
scene.environmentIntensity=.3;
pmrem.dispose();

export const camera=new THREE.OrthographicCamera(-10,10,10,-10,.1,300);
camera.position.set(30,24,30);

/* ===================== CÂMERA LIVRE DE VERDADE ===================== */
export const controls=new OrbitControls(camera,renderer.domElement);
controls.target.set(0,1.7,0);
controls.enableDamping=true;
controls.dampingFactor=.14;          /* responsivo, sem atraso */
controls.rotateSpeed=.95;
controls.zoomSpeed=1.5;
controls.panSpeed=1.3;
controls.screenSpacePanning=true;    /* move para cima/baixo também */
controls.enablePan=true;
controls.enableZoom=true;
controls.minZoom=.25; controls.maxZoom=12;
controls.minPolarAngle=.06;          /* só o suficiente para não furar o piso */
controls.maxPolarAngle=1.52;
controls.autoRotate=false;
controls.autoRotateSpeed=.45;

export const state={
  night:true, modeT:1, speed:reduced?.6:1, neon:1, screens:1, labels:true, glow:true,
  orbit:false, orbitSpeed:.45, flySpeed:1, quality:weak?'media':'alta', userQuality:false,
  selected:null, hovered:null, tween:null, zoomHeld:false, faceView:null,
  frustum:10, orientKey:-1, zoomSync:null, shadows:true
};
export const stats={ monitors:0 };

/* ===================== LUZES ENXUTAS ===================== */
export const hemi=new THREE.HemisphereLight(0xd6e2f5,0x3c4356,.3); scene.add(hemi);
export const sun=new THREE.DirectionalLight(0xfff0d8,.5);
sun.position.set(16,22,12); sun.castShadow=true;
sun.shadow.mapSize.set(1024,1024);
Object.assign(sun.shadow.camera,{left:-15,right:15,top:14,bottom:-13,near:6,far:56});
sun.shadow.bias=-.0006; sun.shadow.normalBias=.035;
scene.add(sun,sun.target);
export const fill=new THREE.DirectionalLight(0x8fb2ea,.22); fill.position.set(-14,12,-10); scene.add(fill);
/* apenas 2 pontos de luz para toda a sala (antes eram 11) */
export const roomLights=[];
function roomLight(x,z){ const l=new THREE.PointLight(0xffd7a0,14,19,1.7); l.position.set(x,5.1,z); scene.add(l); roomLights.push(l); }
roomLight(-3.4,-3.2); roomLight(3.2,3.0);

/* ===================== GEOMETRIAS / MATERIAIS COMPARTILHADOS ===================== */
const geoCache=new Map();
function cached(k,make){ if(!geoCache.has(k)) geoCache.set(k,make()); return geoCache.get(k); }
export const RB=(w,h,d,r=.02,s=2)=>cached(`rb${w},${h},${d},${r},${s}`,()=>new RoundedBoxGeometry(w,h,d,s,r));
export const BOX=(w,h,d)=>cached(`b${w},${h},${d}`,()=>new THREE.BoxGeometry(w,h,d));
export const CYL=(rt,rb,h,seg=18,open=false,ts=0,tl=TAU)=>cached(`c${rt},${rb},${h},${seg},${open},${ts},${tl}`,()=>new THREE.CylinderGeometry(rt,rb,h,seg,1,open,ts,tl));
export const SPH=(r,w=18,h=12)=>cached(`s${r},${w},${h}`,()=>new THREE.SphereGeometry(r,w,h));
export const CAP=(r,l)=>cached(`cp${r},${l}`,()=>new THREE.CapsuleGeometry(r,l,4,10));
export const TOR=(r,t,arc=TAU,seg=24)=>cached(`t${r},${t},${arc},${seg}`,()=>new THREE.TorusGeometry(r,t,8,seg,arc));
export const V2=(x,y)=>new THREE.Vector2(x,y);
export const LATHE=(p,s=24)=>new THREE.LatheGeometry(p.map(q=>V2(q[0],q[1])),s);
export const TUBE=(p,r,s=18)=>new THREE.TubeGeometry(new THREE.CatmullRomCurve3(p.map(q=>new THREE.Vector3(...q))),s,r,7,false);
export function std(o){ return new THREE.MeshStandardMaterial(o); }
export function mesh(g,m){ const o=new THREE.Mesh(g,m); o.castShadow=true; return o; }

export function canvasTex(c){
  const t=new THREE.CanvasTexture(c);
  t.colorSpace=THREE.SRGBColorSpace;
  t.anisotropy=weak?1:2;
  t.generateMipmaps=false;
  t.minFilter=THREE.LinearFilter;
  return t;
}

export const neonMat=std({color:0x3a2f14,emissive:0xffb84d,emissiveIntensity:2.6,roughness:.4});
export const neonTargets=[{m:neonMat,base:2.6}];
const glowCache=new Map();
export function glowMat(c,b){
  const k=c+'|'+b;
  if(glowCache.has(k)) return glowCache.get(k);
  const m=std({color:0x0d1016,emissive:c,emissiveIntensity:b,roughness:.45});
  neonTargets.push({m,base:b}); glowCache.set(k,m); return m;
}
export const screenMats=[], ledMats=[], keyGlowMats=[];
export const pendantMat=std({color:0x1b1f27,emissive:0xffe2b0,emissiveIntensity:2.4,roughness:.5});
export function screenMat(tex){
  const m=new THREE.MeshBasicMaterial({map:tex,toneMapped:false});
  screenMats.push(m); return m;
}