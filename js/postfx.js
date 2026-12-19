import { renderer, scene, camera, sun, state, weak, roomLights,
         neonTargets, ledMats, keyGlowMats, pendantMat } from './core.js';
import { floorMat } from './sala.js';
import { toast } from './utils.js';

/* =====================================================================
   QUALIDADE — o custo que pesa na GPU antiga é o SHADER:
   IBL (environment) + número de luzes. Em Leve eles são REMOVIDOS
   (não só zerados), o que troca o programa por um bem mais barato.
   Com o vídeo ligado, a cena alivia um degrau para dar folga ao player.
===================================================================== */
export const QUALITY={
  alta: {pr:Math.min(devicePixelRatio,1.25), shadow:1024, shadows:true,  glow:1,   texMul:1,   shadowEvery:4},
  media:{pr:Math.min(devicePixelRatio,.9),   shadow:512,  shadows:true,  glow:.65, texMul:2.5, shadowEvery:8},
  baixa:{pr:.65,                             shadow:512,  shadows:false, glow:0,   texMul:8,   shadowEvery:12}
};
const QKEY='jarvis.quality.v1';
const envTex=scene.environment;          /* guardado para poder religar o IBL */
function save(q){ try{ localStorage.setItem(QKEY,q); }catch(_){} }
function load(){ try{ const v=localStorage.getItem(QKEY); if(v&&QUALITY[v]) return v; }catch(_){} return null; }
export const initialQuality = load() || (weak?'baixa':'media');

export function renderFrame(){ renderer.render(scene,camera); }

function applyEmissive(){
  const g=state.glow?state.glowScale:0;
  for(let i=0;i<neonTargets.length;i++) neonTargets[i].m.emissiveIntensity=neonTargets[i].base*state.neon*g;
  for(let i=0;i<ledMats.length;i++) ledMats[i].emissiveIntensity=2.6*state.neon*g;
  for(let i=0;i<keyGlowMats.length;i++) keyGlowMats[i].emissiveIntensity=1.8*state.neon*g;
  pendantMat.emissiveIntensity=(state.night?2.6:1.1)*g;
}
/* presença de IBL e de luzes pontuais: muda o define do shader */
function applySceneCost(){
  const q=state.quality, vl=!!state.videoLoad;
  const wantEnv = q!=='baixa' && !vl;
  if(wantEnv){ if(!scene.environment) scene.environment=envTex; }
  else if(scene.environment) scene.environment=null;
  const wantPoints = q!=='baixa' && !vl;
  for(let i=0;i<roomLights.length;i++){
    const l=roomLights[i];
    if(wantPoints){ if(!l.parent) scene.add(l); }
    else if(l.parent) scene.remove(l);
  }
  scene.environmentIntensity = q==='alta'?.44:(q==='media'?.3:.2);
}
export function setVideoLoad(on){
  const v=!!on;
  if(state.videoLoad===v) return;
  state.videoLoad=v;
  applySceneCost();
}
export function applyQuality(q,silent){
  if(!QUALITY[q]) q='media';
  state.quality=q;
  const p=QUALITY[q];
  renderer.setPixelRatio(p.pr);
  renderer.setSize(innerWidth,innerHeight);
  if(sun.shadow.map){ sun.shadow.map.dispose(); sun.shadow.map=null; }
  sun.shadow.mapSize.set(p.shadow,p.shadow);
  const wantShadow=p.shadows&&state.shadows;
  sun.castShadow=wantShadow;
  renderer.shadowMap.enabled=wantShadow;
  renderer.shadowMap.needsUpdate=true;
  state.glowScale=p.glow;
  state.glow=p.glow>0;
  applyEmissive();
  applySceneCost();
  floorMat.envMapIntensity=q==='baixa'?.3:(q==='media'?.6:.85);
  floorMat.needsUpdate=true;
  save(q);
  if(state.qualitySync) state.qualitySync();
  if(!silent) toast('Qualidade: '+(q==='baixa'?'Leve':q==='media'?'Média':'Alta'));
}
/* depois de desligar o vídeo: recria o buffer e limpa as listas de render,
   para o FPS voltar ao patamar de repouso sem precisar recarregar */
export function recoverRenderer(){
  renderer.renderLists.dispose();
  applyQuality(state.quality,true);
}
export function setShadows(on){
  state.shadows=!!on;
  const p=QUALITY[state.quality];
  const want=p.shadows&&state.shadows;
  sun.castShadow=want;
  renderer.shadowMap.enabled=want;
  renderer.shadowMap.needsUpdate=true;
  if(state.qualitySync) state.qualitySync();
}
export function setGlow(on){
  const p=QUALITY[state.quality];
  state.glow=!!on&&p.glow>0;
  applyEmissive();
  if(state.qualitySync) state.qualitySync();
}
export function refreshEmissive(){ applyEmissive(); }