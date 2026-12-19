import * as THREE from 'three';
import { camera, controls, state } from './core.js';
import { clamp, lerp, ease } from './utils.js';

const FRAME_PTS=[
  [-11.85,-.36,-8.85],[11.85,-.36,-8.85],[-11.85,-.36,8.85],[11.85,-.36,8.85],
  [-11.32,6.10,-8.32],[11.32,6.10,-8.32],[-11.32,6.10,8.32],
  [-8.6,6.40,1.0],[-4.2,6.40,-4.6],[5.6,6.40,1.6],[-5.2,6.40,5.2]
].map(p=>new THREE.Vector3(...p));

const _fr=new THREE.Vector3(),_fu=new THREE.Vector3(),_fv=new THREE.Vector3(),_pan=new THREE.Vector3();
const axisX=new THREE.Vector3(), axisY=new THREE.Vector3(), mv=new THREE.Vector3();
let interacting=false;
const keys=new Set();
/* intenção do D-pad da tela: mesma convenção das teclas e do arrastar */
const pad={x:0,y:0};

/* =====================================================================
   CONVENÇÃO ÚNICA DE MOVIMENTO
   O CONTEÚDO segue a entrada: para cima → cena sobe; para baixo → desce;
   esquerda → vai para a esquerda; direita → vai para a direita.
   Câmera anda no sentido oposto ao conteúdo (igual ao pan do OrbitControls).
   Teclas, setas, D-pad da tela e arrastar passam todos por aqui.
===================================================================== */
controls.mouseButtons={ LEFT:THREE.MOUSE.PAN, MIDDLE:THREE.MOUSE.DOLLY, RIGHT:THREE.MOUSE.ROTATE };
controls.touches={ ONE:THREE.TOUCH.PAN, TWO:THREE.TOUCH.DOLLY_ROTATE };
function leftMode(rotate){ controls.mouseButtons.LEFT = rotate ? THREE.MOUSE.ROTATE : THREE.MOUSE.PAN; }
addEventListener('keydown',e=>{ if(e.key==='Shift') leftMode(true); });
addEventListener('keyup',e=>{ if(e.key==='Shift') leftMode(false); });
addEventListener('blur',()=>{ leftMode(false); keys.clear(); pad.x=0; pad.y=0; });

controls.addEventListener('start',()=>{ state.tween=null; interacting=true; });
controls.addEventListener('end',()=>{ interacting=false; });

const MOVE_KEYS=['w','a','s','d','q','z','arrowup','arrowdown','arrowleft','arrowright'];
addEventListener('keydown',e=>{
  if(/INPUT|SELECT|TEXTAREA/.test(e.target.tagName)) return;
  const k=e.key.toLowerCase();
  if(MOVE_KEYS.includes(k)){ keys.add(k); e.preventDefault(); }
});
addEventListener('keyup',e=>keys.delete(e.key.toLowerCase()));

/* D-pad da tela: dir = left|right|up|down, on = pressionado */
export function setPanIntent(dir,on){
  const v=on?1:0;
  if(dir==='left') pad.x=-v;
  else if(dir==='right') pad.x=v;
  else if(dir==='up') pad.y=v;
  else if(dir==='down') pad.y=-v;
}
export function clearPanIntent(){ pad.x=0; pad.y=0; }

export function orientFor(a){
  if(a>=1.45) return {az:Math.PI/4,      el:27*Math.PI/180, key:0};
  if(a>=1.05) return {az:52*Math.PI/180, el:33*Math.PI/180, key:1};
  if(a>=.75)  return {az:66*Math.PI/180, el:44*Math.PI/180, key:2};
  return          {az:84*Math.PI/180, el:58*Math.PI/180, key:3};
}
function measure(){
  camera.updateMatrixWorld();
  const e=camera.matrixWorld.elements;
  _fr.set(e[0],e[1],e[2]); _fu.set(e[4],e[5],e[6]);
  let minX=1e9,maxX=-1e9,minY=1e9,maxY=-1e9;
  for(let i=0;i<FRAME_PTS.length;i++){
    _fv.copy(FRAME_PTS[i]).sub(controls.target);
    const x=_fv.dot(_fr),y=_fv.dot(_fu);
    if(x<minX)minX=x; if(x>maxX)maxX=x; if(y<minY)minY=y; if(y>maxY)maxY=y;
  }
  return {minX,maxX,minY,maxY};
}
function applyFrustum(m,a){
  const padW=a<.95?.96:1.02, padH=1.02;
  const halfW=(m.maxX-m.minX)/2*padW, halfH=(m.maxY-m.minY)/2*padH;
  state.frustum=Math.max(halfH,halfW/a);
  camera.left=-state.frustum*a; camera.right=state.frustum*a;
  camera.top=state.frustum; camera.bottom=-state.frustum;
  camera.updateProjectionMatrix();
}
export function frameScene(recenter){
  const a=innerWidth/innerHeight, o=orientFor(a);
  state.orientKey=o.key;
  const dir=new THREE.Vector3(Math.sin(o.az)*Math.cos(o.el),Math.sin(o.el),Math.cos(o.az)*Math.cos(o.el));
  const tgt=recenter?new THREE.Vector3(0,1.7,0):controls.target.clone();
  controls.target.copy(tgt);
  camera.position.copy(tgt).addScaledVector(dir,52);
  camera.up.set(0,1,0); camera.lookAt(tgt); camera.updateMatrixWorld();
  let m=measure();
  if(recenter){
    _pan.copy(_fr).multiplyScalar((m.minX+m.maxX)/2).addScaledVector(_fu,(m.minY+m.maxY)/2);
    camera.position.add(_pan); controls.target.add(_pan);
    m=measure();
  }
  applyFrustum(m,a);
  controls.update();
}
export function refit(){ applyFrustum(measure(),innerWidth/innerHeight); }
export function flyTo(target,zoom,dur=750){
  state.tween={t0:performance.now(),dur,fromT:controls.target.clone(),toT:target.clone(),fromZ:camera.zoom,toZ:zoom};
}

export function updateCamera(dt){
  if(state.tween){ const tw=state.tween;
    const k=clamp((performance.now()-tw.t0)/tw.dur,0,1), e=ease(k);
    controls.target.lerpVectors(tw.fromT,tw.toT,e);
    camera.zoom=lerp(tw.fromZ,tw.toZ,e); camera.updateProjectionMatrix();
    if(!state.zoomHeld&&state.zoomSync) state.zoomSync();
    if(k>=1) state.tween=null;
  }
  if(state.faceView&&camera.zoom<2.2&&!state.tween) state.faceView=null;
  if(state.selected&&!state.tween){
    const r=state.selected, close=camera.zoom>3;
    if(close||state.faceView===r||r.mode!=='home'){
      const p=new THREE.Vector3();
      if(close){ r.head.getWorldPosition(p); p.y+=.05; } else { r.root.getWorldPosition(p); p.y+=1.0; }
      controls.target.lerp(p,Math.min(1,dt*3));
    }
  }

  /* ---- entrada unificada: teclado + setas + D-pad, mesma direção ---- */
  let ix=pad.x, iy=pad.y;
  if(keys.has('d')||keys.has('arrowright')) ix+=1;
  if(keys.has('a')||keys.has('arrowleft'))  ix-=1;
  if(keys.has('w')||keys.has('arrowup'))    iy+=1;
  if(keys.has('s')||keys.has('arrowdown'))  iy-=1;
  ix=clamp(ix,-1,1); iy=clamp(iy,-1,1);
  const vert=(keys.has('q')?1:0)-(keys.has('z')?1:0);
  if(ix||iy||vert){
    const e=camera.matrixWorld.elements;
    axisX.set(e[0],e[1],e[2]).normalize();
    axisY.set(e[4],e[5],e[6]).normalize();
    const sp=(state.frustum/camera.zoom)*1.6*state.flySpeed*dt;
    mv.set(0,0,0);
    /* conteúdo segue a entrada ⇒ câmera anda no sentido oposto */
    if(ix) mv.addScaledVector(axisX,-ix*sp);
    if(iy) mv.addScaledVector(axisY,-iy*sp);
    if(vert) mv.y-=vert*sp;          /* Q: cena sobe · Z: cena desce */
    state.tween=null;
    camera.position.add(mv); controls.target.add(mv);
    if(controls.target.y<.15){ const d=.15-controls.target.y; controls.target.y+=d; camera.position.y+=d; }
  }

  controls.autoRotate=state.orbit&&!interacting&&!state.tween&&!state.faceView;
  controls.autoRotateSpeed=state.orbitSpeed;
  controls.update();
}