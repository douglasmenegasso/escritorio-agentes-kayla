import * as THREE from 'three';
import { renderer, camera, controls, state, ledMats, keyGlowMats } from './core.js';
import { $, clamp, hideLoader, fail, toast, redrawFns, freezeStatic, TAU } from './utils.js';
import { EXEC_REFRESH_MS } from './config.js';
import { room, drawPanel, panelVisible, drawTV, tvVisible, clockHands,
         initVideo, updateVideo, resizeVideo, videoState } from './sala.js';
import { screenJobs, loadExecutions, updateExecutions } from './telas.js';
import { holoGroup } from './moveis.js';
import { robots, updateGroups, updateRobot, updateLabels, markLabelsDirty, bambino } from './robos.js';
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

  syncAutoMode(true);
  applyMode();
  setInterval(()=>syncAutoMode(false),30000);

  freezeStatic(room);
  initVideo();                 /* TV desligada: sem iframe, sem rede */
  resizeVideo();
  markLabelsDirty();

  loadExecutions().then(()=>{ renderExecs(); markLabelsDirty(); });
  setInterval(()=>{ loadExecutions().then(renderExecs); },EXEC_REFRESH_MS);
  addEventListener('visibilitychange',()=>{
    if(document.hidden) return;
    loadExecutions().then(renderExecs);
    syncAutoMode(false);
    markLabelsDirty();
  });

  function onResize(){
    const a=innerWidth/innerHeight, key=orientFor(a).key;
    if(key!==state.orientKey) frameScene(!state.selected); else refit();
    renderer.setSize(innerWidth,innerHeight);
    resizeVideo();
    markLabelsDirty();
  }
  addEventListener('resize',onResize);

  let wdN=0;
  const watchdog=setInterval(()=>{
    wdN++;
    const ok=Number.isFinite(renderer.toneMappingExposure)&&renderer.toneMappingExposure>=.8&&renderer.toneMappingExposure<=1.3
      &&state.modeT>=0&&state.modeT<=1;
    if(!ok){ state.modeT=clamp(state.modeT,0,1); console.warn('[JARVIS] watchdog corrigiu um valor fora de faixa.'); }
    if(wdN>=12){ console.info('[JARVIS] autoteste 60s: exposição estável ✔'); clearInterval(watchdog); }
  },5000);

  const clock=new THREE.Clock();
  let frames=0,fpsTime=0,firstFrame=false,lowFps=0;
  let ledHue=.52, ledAcc=0, clockAcc=0, panelAcc=0, tvAcc=0, execAcc=0, screenAcc=0;
  let lastModeT=-1, lastGlow=null, shadowTick=0, holoAcc=0;
  const NLED=ledMats.length, NKEY=keyGlowMats.length, NROB=robots.length;
  const holoR1=holoGroup.children[1], holoR2=holoGroup.children[2];

  flyTo(controls.target.clone(),1,700);
  setTimeout(hideLoader,1500);
  setTimeout(()=>{ if(bambino) toast('👑 Bambino (J.A.R.V.I.S.) está na primeira estação, à esquerda'); },2600);

  function animate(){
    requestAnimationFrame(animate);
    const dt=Math.min(clock.getDelta(),.1), t=clock.elapsedTime;

    updateCamera(dt);

    /* dia/noite: interpola sempre, reaplica luzes só quando muda */
    state.modeT=clamp(state.modeT+(state.modeTarget-state.modeT)*Math.min(1,dt*2.6),0,1);
    if(Math.abs(state.modeT-lastModeT)>2e-4||state.glow!==lastGlow){
      lastModeT=state.modeT; lastGlow=state.glow; applyMode();
    }

    /* LEDs: matiz lentíssimo → 6 Hz */
    ledHue=(ledHue+dt*.02)%1;
    ledAcc+=dt;
    if(ledAcc>=.166){
      ledAcc=0;
      for(let i=0;i<NLED;i++) ledMats[i].emissive.setHSL((ledHue+i*.17)%1,.85,.6);
      for(let i=0;i<NKEY;i++) keyGlowMats[i].emissive.setHSL((ledHue+.15+i*.11)%1,.85,.55);
    }

    /* holograma: 30 Hz é visualmente igual a 60 e metade do custo */
    holoAcc+=dt;
    if(holoAcc>=.033){
      holoAcc=0;
      holoGroup.rotation.y=t*.5;
      holoR1.rotation.z=t*.7;
      holoR2.rotation.z=-t*.5;
      holoGroup.position.y=1.55+Math.sin(t*1.2)*.04;
    }

    updateExecutions(dt);
    updateGroups(dt,t);

    /* robôs: andando/falando/em foco a 60 Hz; parados a 30 Hz.
       Isso corta pela metade as atualizações de matriz da subárvore. */
    for(let i=0;i<NROB;i++){
      const r=robots[i];
      r.animAcc+=dt;
      const idle=r.mode==='home'&&state.faceView!==r&&!(r.group&&r.group.state==='chat');
      if(idle&&r.animAcc<.0333) continue;
      const use=r.animAcc; r.animAcc=0;
      updateRobot(r,use,t);
    }
    updateLabels(dt);

    /* relógio de parede: 8 Hz */
    clockAcc+=dt;
    if(clockAcc>=.125){
      clockAcc=0;
      const now=new Date();
      const sec=now.getSeconds()+now.getMilliseconds()/1000, min=now.getMinutes()+sec/60, hr=(now.getHours()%12)+min/60;
      clockHands.s.rotation.z=-sec/60*TAU;
      clockHands.m.rotation.z=-min/60*TAU;
      clockHands.h.rotation.z=-hr/12*TAU;
    }

    /* monitores: 4 Hz de varredura + assinatura por job */
    const mul=QUALITY[state.quality].texMul*(camera.zoom<.8?2:1);
    screenAcc+=dt;
    if(screenAcc>=.25){
      const step=screenAcc; screenAcc=0;
      for(let i=0;i<screenJobs.length;i++){
        const j=screenJobs[i]; j.acc+=step;
        if(j.acc<j.interval*mul) continue;
        j.acc=0;
        if(j.sig){ const s=j.sig(); if(s===j.last) continue; j.last=s; }
        j.fn(t);
      }
    }
    panelAcc+=dt;
    if(panelAcc>=.5*mul){ panelAcc=0; if(panelVisible()) drawPanel(t); }
    tvAcc+=dt;
    const tvEvery=videoState.on?.5:1.5;
    if(tvAcc>=tvEvery*mul){ tvAcc=0; if(tvVisible()) drawTV(t); }

    execAcc+=dt; if(execAcc>=1){ execAcc=0; renderExecs(); }

    /* sombras: só com movimento; parado, 1×/s */
    if(renderer.shadowMap.enabled){
      shadowTick++;
      let moving=false;
      for(let i=0;i<NROB;i++){ const r=robots[i];
        if(r.mode!=='home'||(r.poseT>.02&&r.poseT<.98)){ moving=true; break; } }
      const every=moving?QUALITY[state.quality].shadowEvery:60;
      if(shadowTick%every===0) renderer.shadowMap.needsUpdate=true;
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

  if(document.fonts&&document.fonts.ready) document.fonts.ready.then(()=>{ redrawFns.forEach(f=>f()); markLabelsDirty(); });
}catch(err){ fail(err); }