import * as THREE from 'three';
import { OrbitControls }      from 'three/addons/controls/OrbitControls.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { RoomEnvironment }    from 'three/addons/environments/RoomEnvironment.js';
import { $, TAU, fail } from './utils.js';

/* ===================== RENDERER / CENA / CÂMERA ===================== */
export const renderer=new THREE.WebGLRenderer({antialias:true,powerPreference:'high-performance'});
renderer.shadowMap.enabled=true;
renderer.shadowMap.type=THREE.PCFSoftShadowMap;
renderer.toneMapping=THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure=1.0;
renderer.domElement.style.cursor='grab';
$('app').appendChild(renderer.domElement);
renderer.domElement.addEventListener('webglcontextlost',e=>{
  e.preventDefault(); fail(new Error('Contexto WebGL perdido — recarregue a página.'));
});

export const scene=new THREE.Scene();
export const BG_DAY=new THREE.Color(0x252c3b), BG_NIGHT=new THREE.Color(0x0e121b);
scene.background=BG_NIGHT.clone();
scene.fog=new THREE.Fog(scene.background.clone(),46,120);

const pmrem=new THREE.PMREMGenerator(renderer);
scene.environment=pmrem.fromScene(new RoomEnvironment(),0.04).texture;
scene.environmentIntensity=.3;
pmrem.dispose();

export const camera=new THREE.OrthographicCamera(-10,10,10,-10,.1,240);
camera.position.set(30,24,30);

export const controls=new OrbitControls(camera,renderer.domElement);
controls.target.set(0,1.7,0);
controls.enableDamping=true; controls.dampingFactor=.065;
controls.minZoom=.5; controls.maxZoom=5;
controls.minPolarAngle=.2; controls.maxPolarAngle=1.34;
controls.minAzimuthAngle=.08; controls.maxAzimuthAngle=1.50;
controls.screenSpacePanning=false;
controls.autoRotate=false;

export const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;

export const state={
  night:true, modeT:1, speed:reduced?.6:1, neon:1, screens:1, labels:true, refl:true,
  orbit:!reduced, orbitSpeed:.45, quality:'alta', userQuality:false,
  selected:null, hovered:null, tween:null, zoomHeld:false, faceView:null,
  frustum:10, baseAz:Math.PI/4, orientKey:-1, zoomSync:null
};
export const stats={ monitors:0 };

/* ===================== LUZES ===================== */
export const hemi=new THREE.HemisphereLight(0xd6e2f5,0x3c4356,.2); scene.add(hemi);
export const sun=new THREE.DirectionalLight(0xfff0d8,.5);
sun.position.set(15,21,11); sun.castShadow=true;
sun.shadow.mapSize.set(2048,2048);
Object.assign(sun.shadow.camera,{left:-17,right:17,top:17,bottom:-17,near:2,far:64});
sun.shadow.bias=-.0004; sun.shadow.normalBias=.03;
scene.add(sun,sun.target);
export const fill=new THREE.DirectionalLight(0x8fb2ea,.2); fill.position.set(-13,13,-9); scene.add(fill);
export const ceilLights=[];
function ceilLight(x,z){ const l=new THREE.PointLight(0xffd7a0,12,15,1.8); l.position.set(x,5.15,z); scene.add(l); ceilLights.push(l); }
ceilLight(-4.5,-4.6); ceilLight(5.6,1.6); ceilLight(-8.4,1.0);
export const lampLight=new THREE.PointLight(0xffc477,8,8.5,1.8); scene.add(lampLight);

/* ===================== GEOMETRIAS / MATERIAIS ===================== */
const geoCache=new Map();
function cached(k,make){ if(!geoCache.has(k)) geoCache.set(k,make()); return geoCache.get(k); }
export const RB=(w,h,d,r=.02,s=3)=>cached(`rb${w},${h},${d},${r},${s}`,()=>new RoundedBoxGeometry(w,h,d,s,r));
export const BOX=(w,h,d)=>cached(`b${w},${h},${d}`,()=>new THREE.BoxGeometry(w,h,d));
export const CYL=(rt,rb,h,seg=24,open=false,ts=0,tl=TAU)=>cached(`c${rt},${rb},${h},${seg},${open},${ts},${tl}`,()=>new THREE.CylinderGeometry(rt,rb,h,seg,1,open,ts,tl));
export const SPH=(r,w=24,h=16)=>cached(`s${r},${w},${h}`,()=>new THREE.SphereGeometry(r,w,h));
export const CAP=(r,l)=>cached(`cp${r},${l}`,()=>new THREE.CapsuleGeometry(r,l,6,14));
export const TOR=(r,t,arc=TAU,seg=32)=>cached(`t${r},${t},${arc},${seg}`,()=>new THREE.TorusGeometry(r,t,12,seg,arc));
export const V2=(x,y)=>new THREE.Vector2(x,y);
export const LATHE=(p,s=32)=>new THREE.LatheGeometry(p.map(q=>V2(q[0],q[1])),s);
export const TUBE=(p,r,s=32)=>new THREE.TubeGeometry(new THREE.CatmullRomCurve3(p.map(q=>new THREE.Vector3(...q))),s,r,10,false);
export function std(o){ return new THREE.MeshStandardMaterial(o); }
export function mesh(g,m){ const o=new THREE.Mesh(g,m); o.castShadow=true; return o; }

export function canvasTex(c){
  const t=new THREE.CanvasTexture(c);
  t.colorSpace=THREE.SRGBColorSpace;
  t.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());
  return t;
}

export const neonMat=std({color:0x3a2f14,emissive:0xffb84d,emissiveIntensity:2.4,roughness:.4});
export const neonTargets=[{m:neonMat,base:2.4}];
export function glowMat(c,b){
  const m=std({color:0x0d1016,emissive:c,emissiveIntensity:b,roughness:.45});
  neonTargets.push({m,base:b}); return m;
}
export const screenMats=[], ledMats=[], ledLights=[], keyGlowMats=[];
export const pendantMat=std({color:0x1b1f27,emissive:0xffe2b0,emissiveIntensity:2.4,roughness:.5});
export function screenMat(tex){
  const m=new THREE.MeshBasicMaterial({map:tex,toneMapped:false});
  screenMats.push(m); return m;
}