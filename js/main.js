import * as THREE from 'three';
import { renderer, camera, controls, state, ledMats, keyGlowMats } from './core.js';
import { $, clamp, hideLoader, fail, toast, redrawFns, freezeStatic, TAU } from './utils.js';
import { EXEC_REFRESH_MS } from './config.js';
import { room, drawPanel, drawTV, clockHands,
         initVideo, updateVideo, resizeVideo } from './sala.js';
import { screenJobs, loadExecutions } from './telas.js';
import { holoGroup } from './moveis.js';
import { robots, updateGroups, updateRobot, layoutLabels, bambino } from './robos.js';
import { renderFrame, QUALITY, applyQuality, initialQuality } from './postfx.js';
import { applyMode, syncAutoMode } from './luz.js';
import { frameScene, refit, orientFor, flyTo, updateCamera } from './camera.js';
import { renderExecs } from './ui.js';

try{
  state.quality=initialQuality;
  $('selQuality').value=state.quality;
  frameScene(true);
  controls.update();
  applyQuality(state.quality,true);
  camera.zoom=1.04; camera.updateProjectionMatrix();

  /* nasce no período certo do relógio local e segue acompanhando */
  syncAutoMode(true);
  applyMode();
  setInterval(()=>syncAutoMode(false),30000);

  freezeStatic(room);
  initVideo();
  resizeVideo();

  /* execuções reais: leitura inicial + releitura periódica do arquivo */
  loadExecutions().then(renderExecs);
  setInterval(()=>{ loadExecutions().then(renderExecs); },EXEC_REFRESH_MS);
  addEventListener('visibilitychange',()=>{
    if(document.hidden) return;
    loadExecutions().then(renderExecs);
    syncAutoMode(false);
  });

  function onResize(){
    const a=innerWidth/innerHeight, key=orientFor(a).key;
    if(key!==state.orientKey) frameScene(!state.selected); else refit();
    renderer.setSize(innerWidth,innerHeight);
    resizeVideo();
  }
  addEventListener('resize',onResize);

  let wdN=0;
  const watchdog=setInterval(()=>{
    wdN++;
    const ok=Number.isFinite(renderer.toneMappingExposure)&&renderer.toneMappingExposure>=.8&&renderer.toneMappingExposure<=1.3
      &&state.modeT>=0&&state.modeT<=1;
    if(!ok){ state.modeT=clamp(state.modeT,0,1); console.warn('[JARVIS] watchdog corrigiu um valor fora de faixa.'); }
    if(wdN>=12){ console.info('[JARVIS] autoteste 60s: exposição estável, sem acúmulo ✔'); clearInterval(watchdog); }
  },5000);

  const clock=new THREE.Clock();
  let frames=0,fpsTime=0,firstFrame=false,ledHue=.52,labelAcc=0,lowFps=0;
  let panelAcc=0,tvAcc=0,execAcc=0,shadowTick=0;
  flyTo(controls.target.clone(),1,700);
  setTimeout(hideLoader,1500);
  setTimeout(()=>{ if(bambino) toast('👑 Bambino (J.A.R.V.I.S.) está na primeira estação, à esquerda'); },2600);

  function animate(){
    requestAnimationFrame(animate);
    const dt=Math.min(clock.getDelta(),.1), t=clock.elapsedTime;

    updateCamera(dt);

    /* alcança o alvo do ciclo (contínuo no amanhecer/entardecer) */
    state.modeT=clamp(state.modeT+(state.modeTarget-state.modeT)*Math.min(1,dt*2.6),0,1);
    applyMode();

    ledHue=(ledHue+dt*.02)%1;
    ledMats.forEach((m,i)=>m.emissive.setHSL((ledHue+i*.17)%1,.85,.6));
    keyGlowMats.forEach((m,i)=>m.emissive.setHSL((ledHue+.15+i*.11)%1,.85,.55));

    holoGroup.rotation.y=t*.5;
    holoGroup.children[1].rotation.z=t*.7;
    holoGroup.children[2].rotation.z=-t*.5;
    holoGroup.position.y=1.55+Math.sin(t*1.2)*.04;

    updateGroups(dt,t);
    robots.forEach(r=>updateRobot(r,dt,t));
    labelAcc+=dt; if(labelAcc>.1){ labelAcc=0; layoutLabels(); }

    const now=new Date();
    const sec=now.getSeconds()+now.getMilliseconds()/1000, min=now.getMinutes()+sec/60, hr=(now.getHours()%12)+min/60;
    clockHands.s.rotation.z=-sec/60*TAU;
    clockHands.m.rotation.z=-min/60*TAU;
    clockHands.h.rotation.z=-hr/12*TAU;

    const mul=QUALITY[state.quality].texMul*(camera.zoom<.8?1.8:1);
    for(let i=0;i<screenJobs.length;i++){
      const j=screenJobs[i]; j.acc+=dt;
      if(j.acc>j.interval*mul){ j.fn(t); j.acc=0; }
    }
    panelAcc+=dt; if(panelAcc>.4*mul){ drawPanel(t); panelAcc=0; }
    tvAcc+=dt; if(tvAcc>.5*mul){ drawTV(t); tvAcc=0; }
    execAcc+=dt; if(execAcc>.5){ renderExecs(); execAcc=0; }

    if(renderer.shadowMap.enabled){
      shadowTick++;
      if(shadowTick%QUALITY[state.quality].shadowEvery===0) renderer.shadowMap.needsUpdate=true;
    }

    renderFrame();
    updateVideo();
    if(!firstFrame){ firstFrame=true; hideLoader(); }

    frames++; fpsTime+=dt;
    if(fpsTime>=.5){
      const fps=Math.round(frames/fpsTime); frames=0; fpsTime=0;
      const b=$('fpsChip').querySelector('b'); b.textContent=fps;
      b.className=fps>=48?'fps-ok':fps>=28?'fps-mid':'fps-bad';
      if(!state.userQuality){
        if(fps<30){ lowFps+=.5;
          if(lowFps>=2){
            const next=state.quality==='alta'?'media':'baixa';
            if(next!==state.quality){ applyQuality(next,true); $('selQuality').value=next;
              toast('Ajustei a qualidade para manter fluidez ⚡'); }
            lowFps=0;
          } }
        else lowFps=0;
      }
    }
  }
  animate();

  if(document.fonts&&document.fonts.ready) document.fonts.ready.then(()=>redrawFns.forEach(f=>f()));
}catch(err){ fail(err); }