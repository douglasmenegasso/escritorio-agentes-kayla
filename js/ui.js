import * as THREE from 'three';
import { renderer, camera, controls, state, stats, reduced,
         neonTargets, ledMats, ledLights, keyGlowMats, lampLight, sun } from './core.js';
import { $, rand, toast } from './utils.js';
import { AGENTES, EQUIPES, STATUS, STATION_COUNT } from './config.js';
import { robots, robotsGroup, guard } from './robos.js';
import { frameScene, flyTo } from './camera.js';
import { applyQuality } from './postfx.js';
import { setMode } from './luz.js';
import { holoMat } from './moveis.js';

$('roomInfo').textContent=`${STATION_COUNT} estações · ${stats.monitors} monitores`;

function bindRange(id,valId,fmt,cb){
  const el=$(id);
  const paint=()=>{ const p=(el.value-el.min)/(el.max-el.min)*100;
    el.style.setProperty('--p',p+'%'); if(valId) $(valId).textContent=fmt(parseFloat(el.value)); };
  el.addEventListener('input',()=>{ paint(); cb(parseFloat(el.value)); });
  paint(); return {el,paint};
}
const zoomCtl=bindRange('rngZoom','valZoom',v=>v.toFixed(2)+'×',v=>{
  state.zoomHeld=true; camera.zoom=v; camera.updateProjectionMatrix(); state.tween=null; });
zoomCtl.el.addEventListener('change',()=>state.zoomHeld=false);
zoomCtl.el.addEventListener('pointerup',()=>state.zoomHeld=false);
zoomCtl.el.addEventListener('blur',()=>state.zoomHeld=false);
state.zoomSync=()=>{ zoomCtl.el.value=camera.zoom; zoomCtl.paint(); };
controls.addEventListener('change',()=>{ if(!state.zoomHeld) state.zoomSync(); });

bindRange('rngOrbitSpeed','valOrbit',v=>v.toFixed(2),v=>state.orbitSpeed=v);
bindRange('rngNeon','valNeon',v=>Math.round(v*100)+'%',v=>{ state.neon=v;
  neonTargets.forEach(n=>n.m.emissiveIntensity=n.base*v);
  ledMats.forEach(m=>m.emissiveIntensity=2.4*v);
  keyGlowMats.forEach(m=>m.emissiveIntensity=1.6*v);
  ledLights.forEach(l=>l.intensity=4.5*v); });
bindRange('rngScreens','valScreens',v=>Math.round(v*100)+'%',v=>{
  state.screens=v;
  import('./core.js').then(({screenMats})=>screenMats.forEach(m=>m.color.setScalar(v)));
});
bindRange('rngSpeed','valSpeed',v=>Math.round(v*100)+'%',v=>state.speed=v);
if(reduced){ $('rngSpeed').value=.6; $('rngSpeed').dispatchEvent(new Event('input')); $('tglOrbit').checked=false; }

$('segDia').onclick=()=>setMode(false);
$('segNoite').onclick=()=>setMode(true);
$('btnMode').onclick=()=>setMode(!state.night);
$('selQuality').onchange=e=>{ state.userQuality=true; applyQuality(e.target.value); };
$('tglShadows').onchange=e=>{ sun.castShadow=e.target.checked; };
$('tglRefl').onchange=e=>{ state.refl=e.target.checked; applyQuality(state.quality,true); };
$('tglOrbit').onchange=e=>{ state.orbit=e.target.checked; };
$('tglLabels').onchange=e=>{ state.labels=e.target.checked; };

function setPanel(open){
  document.body.classList.toggle('panel-open',open);
  $('btnPanel').setAttribute('aria-expanded',String(open));
}
$('btnPanel').onclick=()=>setPanel(!document.body.classList.contains('panel-open'));
$('btnCollapse').onclick=()=>setPanel(false);
setPanel(matchMedia('(min-width:901px)').matches);

export function deselect(){
  state.selected=null; state.faceView=null; robots.forEach(o=>o.ring.visible=false);
  document.querySelectorAll('.roster-item').forEach(li=>li.classList.remove('active'));
  $('card').classList.remove('show'); $('cardProgFill').style.width='0'; $('legend').style.display='';
}
function resetCamera(){ deselect(); frameScene(true); flyTo(controls.target.clone(),1,800); }
$('btnReset').onclick=resetCamera;
$('btnOverview').onclick=resetCamera;
$('btnCardClose').onclick=deselect;

$('btnRandom').onclick=()=>{
  const h=Math.random();
  ledMats.forEach((m,i)=>{ const hue=(h+i*.17)%1; m.emissive.setHSL(hue,.85,.6); ledLights[i].color.setHSL(hue,.85,.6); });
  keyGlowMats.forEach((m,i)=>m.emissive.setHSL((h+.4+i*.11)%1,.85,.6));
  holoMat.emissive.setHSL((h+.55)%1,.9,.6);
  lampLight.color.setHSL(rand(.05,.12),.8,.7);
  toast('Luzes re-sorteadas 🎲');
};
$('btnExport').onclick=()=>{
  import('./postfx.js').then(({composer})=>{
    composer.render();
    const a=document.createElement('a');
    a.download='jarvis-office.png'; a.href=renderer.domElement.toDataURL('image/png'); a.click();
    toast('PNG exportado 📸');
  });
};
function faceView(){
  const r=state.selected; if(!r) return;
  state.faceView=r;
  const p=new THREE.Vector3(); r.head.getWorldPosition(p); p.y+=.05;
  flyTo(p,4.2,1000); toast('O agente virou para você — olhos piscando 👀');
}
$('btnFace').onclick=faceView;

addEventListener('keydown',e=>{
  if(/INPUT|SELECT|TEXTAREA/.test(e.target.tagName)) return;
  const k=e.key.toLowerCase();
  if(k==='n') setMode(!state.night);
  if(k==='r') resetCamera();
  if(k==='e') $('btnExport').click();
  if(k==='f') faceView();
  if(k==='c') setPanel(!document.body.classList.contains('panel-open'));
  if(k==='l'){ $('tglLabels').checked=!$('tglLabels').checked; $('tglLabels').dispatchEvent(new Event('change')); }
  if(k==='o'){ $('tglOrbit').checked=!$('tglOrbit').checked; $('tglOrbit').dispatchEvent(new Event('change')); }
});

/* ---------- roster + legenda ---------- */
const rosterEl=$('roster');
AGENTES.forEach(a=>{
  const li=document.createElement('li'); li.className='roster-item'; li.dataset.aid=a.id;
  li.innerHTML=`<span class="dot" style="color:${EQUIPES[a.equipe].cor};background:${EQUIPES[a.equipe].cor}"></span>
    <span><span class="nm">${a.nome}</span><br><span class="cg">${a.cargo}</span></span>
    <span class="st" style="background:${STATUS[a.status].cor};box-shadow:0 0 6px ${STATUS[a.status].cor}" title="${STATUS[a.status].txt}"></span>`;
  li.onclick=()=>selectRobot(a.id,true);
  rosterEl.appendChild(li);
});
$('agentCount').textContent=AGENTES.length;
Object.entries(EQUIPES).forEach(([k,e])=>{
  const n=AGENTES.filter(a=>a.equipe===k).length;
  const s=document.createElement('span'); s.className='chip';
  s.innerHTML=`<span class="dot" style="color:${e.cor};background:${e.cor}"></span>${e.nome} · ${n}`;
  $('legend').appendChild(s);
});

export function selectRobot(aid,fly){
  const r=robots.find(r=>r.a.id===aid); if(!r) return;
  state.selected=r; state.faceView=null;
  robots.forEach(o=>o.ring.visible=(o===r));
  document.querySelectorAll('.roster-item').forEach(li=>li.classList.toggle('active',li.dataset.aid===aid));
  const a=r.a,eq=EQUIPES[a.equipe],st=STATUS[a.status];
  $('cardName').textContent=a.nome; $('cardRole').textContent=a.cargo;
  const te=$('cardTeam'); te.textContent=eq.nome; te.style.color=eq.cor; te.style.borderColor=eq.cor;
  $('cardStatusDot').style.color=st.cor; $('cardStatusDot').style.background=st.cor;
  $('cardStatusText').textContent=st.txt; $('cardStatusText').style.color=st.cor;
  $('cardTask').textContent=a.tarefa; $('cardProgVal').textContent=a.prog+'%';
  $('card').classList.add('show'); $('legend').style.display='none';
  requestAnimationFrame(()=>$('cardProgFill').style.width=a.prog+'%');
  if(fly){ const p=new THREE.Vector3(); r.root.getWorldPosition(p); p.y+=1.0; flyTo(p,2.6,900); }
}

/* ---------- clique / hover nos robôs ---------- */
const raycaster=new THREE.Raycaster(), ndc=new THREE.Vector2();
let downInfo=null, hoverThrottle=0;
function pick(cx,cy){
  ndc.set(cx/innerWidth*2-1,-(cy/innerHeight)*2+1);
  raycaster.setFromCamera(ndc,camera);
  const hits=raycaster.intersectObjects(robotsGroup.children,true);
  for(const h of hits){ let o=h.object; while(o){ if(o.userData.aid) return o.userData.aid; o=o.parent; } }
  return null;
}
renderer.domElement.addEventListener('pointerdown',e=>{ downInfo={x:e.clientX,y:e.clientY,t:performance.now(),b:e.button}; });
renderer.domElement.addEventListener('pointerup',e=>{
  if(!downInfo||downInfo.b!==0) return;
  if(Math.hypot(e.clientX-downInfo.x,e.clientY-downInfo.y)<7&&performance.now()-downInfo.t<500){
    const aid=pick(e.clientX,e.clientY); if(aid) selectRobot(aid,true); }
  downInfo=null;
});
renderer.domElement.addEventListener('pointermove',e=>{
  if(e.pointerType==='touch') return;
  const now=performance.now(); if(now-hoverThrottle<90) return; hoverThrottle=now;
  const aid=pick(e.clientX,e.clientY);
  state.hovered=aid?robots.find(r=>r.a.id===aid):null;
  renderer.domElement.style.cursor=aid?'pointer':'grab';
});

/* ---------- data e hora reais no HUD ---------- */
export function tickHudClock(){
  const n=new Date();
  $('clockDate').textContent=n.toLocaleDateString('pt-BR',{day:'2-digit',month:'2-digit',year:'numeric'});
  $('clockTime').textContent=n.toLocaleTimeString('pt-BR',{hour:'2-digit',minute:'2-digit',second:'2-digit'});
}
tickHudClock(); setInterval(tickHudClock,1000);