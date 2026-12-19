import * as THREE from 'three';
import { OrbitControls }      from 'three/addons/controls/OrbitControls.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { RoomEnvironment }    from 'three/addons/environments/RoomEnvironment.js';
import { mergeGeometries }    from 'three/addons/utils/BufferGeometryUtils.js';
import { $, TAU, fail } from './utils.js';

export const weak=(navigator.hardwareConcurrency||8)<=4||(navigator.deviceMemory&&navigator.deviceMemory<=4);
export const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;

export const renderer=new THREE.WebGLRenderer({
  antialias:!weak, powerPreference:'high-performance', stencil:false, depth:true
});
renderer.shadowMap.enabled=true;
renderer.shadowMap.type=THREE.PCFShadowMap;
renderer.shadowMap.autoUpdate=false;
renderer.toneMapping=THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure=1.0;
renderer.setPixelRatio(Math.min(devicePixelRatio,weak?.9:1.25));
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

export const controls=new OrbitControls(camera,renderer.domElement);
controls.target.set(0,1.7,0);
controls.enableDamping=true;
controls.dampingFactor=.12;
controls.rotateSpeed=.5;
controls.zoomSpeed=.85;
controls.panSpeed=.55;
controls.screenSpacePanning=true;
controls.enablePan=true;
controls.enableZoom=true;
controls.minZoom=.25; controls.maxZoom=12;
controls.minPolarAngle=.06;
controls.maxPolarAngle=1.52;
controls.autoRotate=false;
controls.autoRotateSpeed=.45;

export const state={
  night:true, modeT:1, modeTarget:0, modeAuto:true,
  speed:reduced?.6:1, neon:1, screens:1, labels:true,
  glow:true, glowScale:1, shadows:true, screenTier:1,
  orbit:false, orbitSpeed:.45, flySpeed:1,
  quality:'media', userQuality:false,
  selected:null, hovered:null, tween:null, zoomHeld:false, faceView:null,
  frustum:10, orientKey:-1, zoomSync:null, qualitySync:null
};
export const stats={ monitors:0, draws:0 };

export const hemi=new THREE.HemisphereLight(0xd6e2f5,0x3c4356,.3); scene.add(hemi);
export const sun=new THREE.DirectionalLight(0xfff0d8,.5);
sun.position.set(16,22,12); sun.castShadow=true;
sun.shadow.mapSize.set(1024,1024);
Object.assign(sun.shadow.camera,{left:-15,right:15,top:14,bottom:-13,near:6,far:56});
sun.shadow.bias=-.0006; sun.shadow.normalBias=.035;
scene.add(sun,sun.target);
export const fill=new THREE.DirectionalLight(0x8fb2ea,.22); fill.position.set(-14,12,-10); scene.add(fill);
export const roomLights=[];
function roomLight(x,z){ const l=new THREE.PointLight(0xffd7a0,14,19,1.7); l.position.set(x,5.1,z); scene.add(l); roomLights.push(l); }
roomLight(-3.4,-3.2); roomLight(3.2,3.0);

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

/* =====================================================================
   COLAPSO DE GEOMETRIA ESTÁTICA POR MATERIAL
   A sala tinha ~700 peças estáticas = ~700 draw calls por frame.
   Fundindo por material (mesmo cast/receive shadow) isso vira ~40.
   Visual idêntico: mesmas posições, mesmos materiais.
===================================================================== */
const _mm=new THREE.Matrix4(), _inv=new THREE.Matrix4();
function bake(list,inv){
  const gs=[];
  for(let i=0;i<list.length;i++){
    const o=list[i];
    let g=o.geometry.clone();
    if(g.index) g=g.toNonIndexed();
    for(const k in g.attributes) if(k!=='position'&&k!=='normal'&&k!=='uv') g.deleteAttribute(k);
    if(!g.attributes.uv){
      const n=g.attributes.position.count;
      g.setAttribute('uv',new THREE.BufferAttribute(new Float32Array(n*2),2));
    }
    _mm.copy(o.matrixWorld);
    if(inv) _mm.premultiply(inv);
    g.applyMatrix4(_mm);
    gs.push(g);
  }
  const out=mergeGeometries(gs,false);
  for(let i=0;i<gs.length;i++) gs[i].dispose();
  return out;
}
function mergeable(o){
  return o.isMesh && !o.isInstancedMesh && !o.isSprite &&
    !Array.isArray(o.material) && o.material &&
    !o.material.transparent && !o.material.isMeshBasicMaterial &&
    o.geometry && o.geometry.attributes && o.geometry.attributes.position;
}
function collapseInto(container,list){
  const groups=new Map();
  for(let i=0;i<list.length;i++){
    const o=list[i];
    const k=o.material.uuid+'|'+(o.castShadow?1:0)+'|'+(o.receiveShadow?1:0);
    let a=groups.get(k); if(!a){ a=[]; groups.set(k,a); }
    a.push(o);
  }
  container.updateMatrixWorld(true);
  _inv.copy(container.matrixWorld).invert();
  groups.forEach(arr=>{
    if(arr.length<2) return;
    const g=bake(arr,_inv);
    if(!g) return;
    const m=new THREE.Mesh(g,arr[0].material);
    m.castShadow=arr[0].castShadow; m.receiveShadow=arr[0].receiveShadow;
    m.userData.collapsed=true;
    container.add(m);
    for(let i=0;i<arr.length;i++){ const o=arr[i]; if(o.parent) o.parent.remove(o); }
  });
}
/* funde só dentro de um grupo (ex.: uma cadeira, que gira junto) */
export function collapseLocal(group){
  const list=[];
  group.traverse(o=>{ if(o!==group&&mergeable(o)) list.push(o); });
  collapseInto(group,list);
}
/* funde todo o cenário estático, pulando subárvores marcadas como dinâmicas */
export function collapseStatic(root){
  const list=[];
  const walk=o=>{
    if(o!==root&&o.userData&&o.userData.dynamic) return;
    if(o!==root&&mergeable(o)) list.push(o);
    for(let i=0;i<o.children.length;i++) walk(o.children[i]);
  };
  walk(root);
  collapseInto(root,list);
}