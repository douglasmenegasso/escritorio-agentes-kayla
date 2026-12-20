import { renderer, scene, camera, sun, state, weak } from './core.js';
import { floorMat } from './sala.js';
import { toast } from './utils.js';

/* Sem EffectComposer / bloom / reflexo: render direto, o caminho mais rápido. */
export const QUALITY={
  alta: {pr:Math.min(devicePixelRatio,1.25), shadow:1024, shadows:true,  texMul:1,   shadowEvery:3},
  media:{pr:Math.min(devicePixelRatio,1),    shadow:768,  shadows:true,  texMul:1.5, shadowEvery:4},
  baixa:{pr:.75,                             shadow:512,  shadows:false, texMul:2.2, shadowEvery:6}
};

export function renderFrame(){ renderer.render(scene,camera); }

export function applyQuality(q,silent){
  state.quality=q; const p=QUALITY[q];
  document.body.classList.toggle('leve',q==='baixa');   /* sem blur de vidro sobre o canvas */
  renderer.setPixelRatio(p.pr);
  renderer.setSize(innerWidth,innerHeight);
  if(sun.shadow.map){ sun.shadow.map.dispose(); sun.shadow.map=null; }
  sun.shadow.mapSize.set(p.shadow,p.shadow);
  sun.castShadow=p.shadows&&state.shadows;
  renderer.shadowMap.enabled=p.shadows&&state.shadows;
  renderer.shadowMap.needsUpdate=true;
  floorMat.envMapIntensity=q==='baixa'?.45:.85;
  if(!silent) toast('Qualidade: '+(q==='baixa'?'Leve':q.charAt(0).toUpperCase()+q.slice(1)));
}
export function setShadows(on){
  state.shadows=on;
  const p=QUALITY[state.quality];
  sun.castShadow=p.shadows&&on;
  renderer.shadowMap.enabled=p.shadows&&on;
  renderer.shadowMap.needsUpdate=true;
}
export const initialQuality=weak?'media':'alta';