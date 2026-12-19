import * as THREE from 'three';
import { EffectComposer }  from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass }      from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass }      from 'three/addons/postprocessing/OutputPass.js';
import { renderer, scene, camera, sun, state } from './core.js';
import { reflector, floorMat } from './sala.js';
import { toast } from './utils.js';

export const composer=new EffectComposer(renderer);
composer.addPass(new RenderPass(scene,camera));
export const bloom=new UnrealBloomPass(new THREE.Vector2(innerWidth,innerHeight),.42,.5,1.0);
composer.addPass(bloom);
composer.addPass(new OutputPass());

export const QUALITY={
  alta: {pr:Math.min(devicePixelRatio,1.5), shadow:2048, bloom:true,  refl:true,  screenMul:1},
  media:{pr:Math.min(devicePixelRatio,1.25),shadow:1024, bloom:true,  refl:false, screenMul:1.6},
  baixa:{pr:1,                              shadow:1024, bloom:false, refl:false, screenMul:2.4}
};

export function applyQuality(q,silent){
  state.quality=q; const p=QUALITY[q];
  renderer.setPixelRatio(p.pr); composer.setPixelRatio(p.pr);
  renderer.setSize(innerWidth,innerHeight); composer.setSize(innerWidth,innerHeight);
  if(sun.shadow.map){ sun.shadow.map.dispose(); sun.shadow.map=null; }
  sun.shadow.mapSize.set(p.shadow,p.shadow);
  reflector.visible=p.refl&&state.refl;
  floorMat.opacity=reflector.visible?.84:1;
  bloom.enabled=p.bloom;
  if(!silent) toast('Qualidade: '+q.charAt(0).toUpperCase()+q.slice(1));
}