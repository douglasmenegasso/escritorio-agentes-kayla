import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

/* =====================================================================
   OTIMIZAÇÃO DE DRAW CALLS (sem mudar nada visualmente)
   ---------------------------------------------------------------------
   Antes: ~1.300 malhas = ~1.300 draw calls por frame (+ ~315 no mapa de
   sombras). Cada malha é uma chamada de desenho: o gargalo de CPU/driver
   de máquinas modestas é o NÚMERO de chamadas, não os triângulos.
   • mergeStatic(): funde tudo que é estático na sala, agrupando por
     material (materiais idênticos criados em laços são unificados).
   • mergeRigidParts(): funde as peças rígidas de cada osso de um robô
     (mesmo material) — as articulações continuam animando normalmente.
===================================================================== */

const KEEP=['position','normal','uv'];

function prepGeo(src,matrix){
  const g=src.clone();
  for(const k of Object.keys(g.attributes)) if(!KEEP.includes(k)) g.deleteAttribute(k);
  g.morphAttributes={}; g.clearGroups();
  if(!g.attributes.normal) g.computeVertexNormals();
  if(!g.attributes.uv){
    g.setAttribute('uv',new THREE.BufferAttribute(new Float32Array(g.attributes.position.count*2),2));
  }
  if(matrix){
    g.applyMatrix4(matrix);
    if(matrix.determinant()<0 && g.index){          /* espelhado: desvira a face */
      const a=g.index.array;
      for(let i=0;i<a.length;i+=3){ const t=a[i]; a[i]=a[i+2]; a[i+2]=t; }
      g.index.needsUpdate=true;
    }
  }
  return g;
}
function mergeList(list){
  const allIdx=list.every(g=>!!g.index);
  const arr=allIdx?list:list.map(g=>g.index?g.toNonIndexed():g);
  return mergeGeometries(arr,false);
}

/* ---------- unifica materiais idênticos (só os "comuns") ---------- */
function sigOf(m){
  if(m.type!=='MeshStandardMaterial') return null;
  if(m.transparent||m.wireframe||m.vertexColors||m.alphaTest>0) return null;
  if(m.roughnessMap||m.metalnessMap||m.normalMap||m.aoMap||m.emissiveMap||m.bumpMap||m.alphaMap||m.envMap) return null;
  return [m.color.getHex(),m.emissive.getHex(),m.emissiveIntensity,m.roughness,m.metalness,
    m.envMapIntensity,m.side,m.flatShading?1:0,m.opacity,m.map?m.map.uuid:'-'].join('|');
}

/* ---------- SALA ---------- */
export function mergeStatic(root,{skip=new Set(),protect=new Set()}={}){
  root.updateMatrixWorld(true);
  const meshes=[];
  const walk=(o)=>{
    if(skip.has(o)) return;
    if(o.visible===false) return;
    if(o.userData&&o.userData.dynamic) return;
    if(o.isMesh&&!o.isInstancedMesh&&!o.isSkinnedMesh&&o.geometry&&!Array.isArray(o.material)&&!o.material.transparent){
      meshes.push(o);
    }
    for(let i=0;i<o.children.length;i++) walk(o.children[i]);
  };
  walk(root);
  const before=meshes.length;

  const canon=new Map(), sigMap=new Map();
  const canonical=(m)=>{
    if(canon.has(m)) return canon.get(m);
    let c=m;
    if(!protect.has(m)){
      const s=sigOf(m);
      if(s){ if(sigMap.has(s)) c=sigMap.get(s); else sigMap.set(s,m); }
    }
    canon.set(m,c); return c;
  };

  const groups=new Map();
  for(const o of meshes){
    const mat=canonical(o.material);
    const key=mat.uuid+'|'+(o.castShadow?1:0)+(o.receiveShadow?1:0)+'|'+o.renderOrder+'|'+(mat.side);
    let g=groups.get(key); if(!g){ g={mat,cast:o.castShadow,recv:o.receiveShadow,ro:o.renderOrder,items:[]}; groups.set(key,g); }
    g.items.push(o);
  }

  let merged=0, made=0;
  groups.forEach(g=>{
    if(g.items.length<2) return;
    const list=g.items.map(o=>prepGeo(o.geometry,o.matrixWorld));
    const geo=mergeList(list);
    list.forEach(x=>x.dispose());
    if(!geo) return;                               /* falhou: deixa como está */
    geo.computeBoundingSphere(); geo.computeBoundingBox();
    const m=new THREE.Mesh(geo,g.mat);
    m.castShadow=g.cast; m.receiveShadow=g.recv; m.renderOrder=g.ro;
    m.matrixAutoUpdate=false; m.matrixWorldAutoUpdate=false;
    root.add(m);
    g.items.forEach(o=>{ if(o.parent) o.parent.remove(o); });
    merged+=g.items.length; made++;
  });
  return {before,merged,made,materials:groups.size};
}

/* ---------- ROBÔ: peças rígidas de cada osso, por material ---------- */
export function mergeRigidParts(bone,aid,isBone){
  const parts=[], kids=bone.children.slice();
  for(const c of kids){
    if(c.isMesh&&!c.isInstancedMesh&&!Array.isArray(c.material)&&!c.userData.keep) parts.push(c);
    else if(c.isGroup&&isBone(c)) mergeRigidParts(c,aid,isBone);
  }
  const groups=new Map();
  for(const o of parts){
    const key=o.material.uuid+'|'+(o.castShadow?1:0);
    let g=groups.get(key); if(!g){ g={mat:o.material,cast:o.castShadow,items:[]}; groups.set(key,g); }
    g.items.push(o);
  }
  groups.forEach(g=>{
    if(g.items.length<2) return;
    const list=g.items.map(o=>{ o.updateMatrix(); return prepGeo(o.geometry,o.matrix); });
    const geo=mergeList(list); list.forEach(x=>x.dispose());
    if(!geo) return;
    geo.computeBoundingSphere();
    const m=new THREE.Mesh(geo,g.mat); m.castShadow=g.cast; m.userData.aid=aid;
    bone.add(m);
    g.items.forEach(o=>bone.remove(o));
  });
}
