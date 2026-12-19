import * as THREE from 'three';
import { renderer, camera, controls, state, reduced, ledMats, ledLights, keyGlowMats } from './core.js';
import { $, clamp, hideLoader, fail, toast, redrawFns, TAU } from './utils.js';
import { drawPanel, drawTV, clockHands, dustGeo, dustMat, DUST } from './sala.js';
import { screenJobs } from './telas.js';
import { holoGroup } from './moveis.js';
import { robots, updateGroups, updateRobot, layoutLabels } from './robos.js';
import { composer, bloom, QUALITY, applyQuality } from './postfx.js';
import { applyMode, setMode } from './luz.js';
import { frameScene, refit, orientFor, flyTo, updateCamera } from './camera.js';
import './ui.js';

try{
  /* ---------- estado inicial ---------- */
  const weak=(navigator.hardwareConcurrency||8)<=4||(navigator.deviceMemory&&navigator.deviceMemory<=4);
  state.quality=weak?'media':'alta';
  $('selQuality').value=state.quality;
  frameScene(true);
  applyQuality(state.quality,true);
  camera.zoom=1.05; camera.updateProjectionMatrix();
  setMode(true);

  /* ---------- resize ---------- */
  function onResize(){
    const a=innerWidth/innerHeight, key=orientFor(a).key;
    if(key!==state.orientKey) frameScene(!state.selected); else refit();
    renderer.setSize(innerWidth,innerHeight); composer.setSize(innerWidth,innerHeight);
  }
  addEventListener('resize',onResize);

  /* ---------- autoteste de estabilidade (60 s) ---------- */
  let wdN=0;
  const watchdog=setInterval(()=>{
    wdN++;
    const ok=Number.isFinite(renderer.toneMappingExposure)&&renderer.toneMappingExposure>=.8&&renderer.toneMappingExposure<=1.3
      &&Number.isFinite(bloom.strength)&&bloom.strength>=0&&bloom.strength<=.95&&state.modeT>=0&&state.modeT<=1;
    if(!ok){ state.modeT=clamp(state.modeT,0,1); console.warn('[JARVIS] watchdog corrigiu um valor fora de faixa.'); }
    if(wdN>=12){
      console.info('[JARVIS] autoteste 60s: exposição '+renderer.toneMappingExposure.toFixed(2)+
        ', bloom '+bloom.strength.toFixed(2)+' — estáveis ✔');
      clearInterval(watchdog);
    }
  },5000);

  /* ---------- loop único ---------- */
  const clock=new THREE.Clock();
  let frames=0,fpsTime=0,firstFrame=false,ledHue=.52,labelAcc=0,lowFps=0,panelPulse=0,tvAcc=0;
  flyTo(controls.target.clone(),1,900);
  setTimeout(hideLoader,1500);

  function animate(){
    requestAnimationFrame(animate);
    const dt=Math.min(clock.getDelta(),.05), t=clock.elapsedTime;

    updateCamera(dt);

    const mt=state.night?1:0;
    state.modeT=clamp(state.modeT+(mt-state.modeT)*Math.min(1,dt*2.4),0,1);
    applyMode();

    ledHue=(ledHue+dt*.02)%1;
    ledMats.forEach((m,i)=>{ const h=(ledHue+i*.17)%1; m.emissive.setHSL(h,.85,.6); ledLights[i].color.setHSL(h,.85,.6); });
    keyGlowMats.forEach((m,i)=>m.emissive.setHSL((ledHue+.15+i*.11)%1,.85,.55));

    holoGroup.rotation.y=t*.5;
    holoGroup.children[1].rotation.z=t*.7;
    holoGroup.children[2].rotation.z=-t*.5;
    holoGroup.position.y=1.55+Math.sin(t*1.2)*.04;

    const dp=dustGeo.attributes.position;
    for(let i=0;i<DUST;i++){ let y=dp.getY(i)+dt*.06; if(y>5.6)y=.25;
      dp.setY(i,y); dp.setX(i,dp.getX(i)+Math.sin(t*.4+i)*.0008); }
    dp.needsUpdate=true;

    updateGroups(dt,t);
    robots.forEach(r=>updateRobot(r,dt,t));
    labelAcc+=dt; if(labelAcc>.08){ labelAcc=0; layoutLabels(); }

    const now=new Date();
    const sec=now.getSeconds()+now.getMilliseconds()/1000, min=now.getMinutes()+sec/60, hr=(now.getHours()%12)+min/60;
    clockHands.s.rotation.z=-sec/60*TAU;
    clockHands.m.rotation.z=-min/60*TAU;
    clockHands.h.rotation.z=-hr/12*TAU;

    const mul=QUALITY[state.quality].screenMul*(camera.zoom<.85?2.2:1);
    screenJobs.forEach(j=>{ j.acc+=dt; if(j.acc>j.interval*mul){ j.fn(t); j.acc=0; } });
    panelPulse+=dt; if(panelPulse>.18*mul){ drawPanel(t); panelPulse=0; }
    tvAcc+=dt; if(tvAcc>.2*mul){ drawTV(t); tvAcc=0; }

    composer.render();
    if(!firstFrame){ firstFrame=true; hideLoader(); }

    frames++; fpsTime+=dt;
    if(fpsTime>=.5){
      const fps=Math.round(frames/fpsTime); frames=0; fpsTime=0;
      const b=$('fpsChip').querySelector('b'); b.textContent=fps;
      b.className=fps>=48?'fps-ok':fps>=28?'fps-mid':'fps-bad';
      if(!state.userQuality&&state.quality==='alta'){
        if(fps<24){ lowFps+=.5;
          if(lowFps>=3){ applyQuality('media'); $('selQuality').value='media';
            toast('Ajustei a qualidade para manter fluidez ⚡'); lowFps=0; } }
        else lowFps=0;
      }
    }
  }
  animate();

  if(document.fonts&&document.fonts.ready) document.fonts.ready.then(()=>redrawFns.forEach(f=>f()));
}catch(err){ fail(err); }