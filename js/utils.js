export const $ = id => document.getElementById(id);
export const TAU = Math.PI*2;
export const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
export const lerp=(a,b,t)=>a+(b-a)*t;
export const rand=(a,b)=>a+Math.random()*(b-a);
export const pick=a=>a[Math.floor(Math.random()*a.length)];
export const ease=t=>t<.5?4*t*t*t:1-Math.pow(-2*t+2,3)/2;

export const redrawFns=[];

export function makeCanvas(w,h){
  const c=document.createElement('canvas'); c.width=w; c.height=h;
  return [c,c.getContext('2d')];
}
export function rr(x,X,Y,W,H,R){
  x.beginPath(); x.moveTo(X+R,Y);
  x.arcTo(X+W,Y,X+W,Y+H,R); x.arcTo(X+W,Y+H,X,Y+H,R);
  x.arcTo(X,Y+H,X,Y,R); x.arcTo(X,Y,X+W,Y,R); x.closePath();
}
export function fitText(x,t,max){
  let s=parseFloat(x.font);
  while(x.measureText(t).width>max&&s>9){ s-=1; x.font=x.font.replace(/\d+(\.\d+)?px/,s+'px'); }
}
export function hexA(h,a){
  const n=parseInt(h.slice(1),16);
  return `rgba(${(n>>16)&255},${(n>>8)&255},${n&255},${a})`;
}
export function smoothPath(x,p){
  x.moveTo(p[0][0],p[0][1]);
  for(let i=1;i<p.length-1;i++){
    const xc=(p[i][0]+p[i+1][0])/2, yc=(p[i][1]+p[i+1][1])/2;
    x.quadraticCurveTo(p[i][0],p[i][1],xc,yc);
  }
  const l=p[p.length-1]; x.quadraticCurveTo(l[0],l[1],l[0],l[1]);
}
export function wrap2(x,t,max){
  const w=t.split(' '); const L=[]; let c='';
  w.forEach(k=>{ const test=c?c+' '+k:k;
    if(x.measureText(test).width>max&&c){ L.push(c); c=k; } else c=test; });
  if(c) L.push(c);
  if(L.length>2){ L[1]=L.slice(1).join(' '); fitText(x,L[1],max); }
  return L.slice(0,2);
}
export function hhmmss(d=new Date()){
  return d.toLocaleTimeString('pt-BR',{hour:'2-digit',minute:'2-digit',second:'2-digit'});
}
export function ddmmyyyy(d=new Date()){
  return d.toLocaleDateString('pt-BR',{day:'2-digit',month:'2-digit',year:'numeric'});
}
export function desde(ts){
  const s=Math.max(0,Math.round((Date.now()-ts)/1000));
  if(s<60) return `há ${s}s`;
  const m=Math.floor(s/60);
  if(m<60) return `há ${m}min`;
  return `há ${Math.floor(m/60)}h`;
}

/* ---------- congelamento de matrizes estáticas (grande ganho de CPU) ---------- */
export function freezeStatic(root){
  root.updateMatrixWorld(true);
  const walk=(o,skip)=>{
    const dyn=!!(o.userData&&o.userData.dynamic);
    const s=skip||dyn;
    if(!s&&o!==root){ o.matrixAutoUpdate=false; o.matrixWorldAutoUpdate=false; }
    if(!s&&o.isMesh&&o.geometry){
      if(!o.geometry.boundingSphere) o.geometry.computeBoundingSphere();
      const r=(o.geometry.boundingSphere?o.geometry.boundingSphere.radius:1)*Math.max(o.scale.x,o.scale.y,o.scale.z);
      if(r<0.13) o.castShadow=false;
    }
    for(let i=0;i<o.children.length;i++) walk(o.children[i],s);
  };
  walk(root,false);
}

/* ---------- loader / erro / toast ---------- */
export function hideLoader(){
  clearTimeout(window.__jarvisLoaderTimer); clearTimeout(window.__jarvisFailTimer);
  if(window.__jarvisKillLoader) window.__jarvisKillLoader();
  else { const l=$('loader'); if(l){ l.classList.add('done'); setTimeout(()=>l.remove(),450); } }
}
export function fail(err){
  console.error(err); hideLoader();
  const m=$('errmsg'); if(m) m.textContent=String(err&&err.message||err);
  const e=$('errbox'); if(e) e.classList.add('show');
}
let toastTimer=null;
export function toast(msg){
  const t=$('toast'); if(!t) return;
  t.textContent=msg; t.classList.add('show');
  clearTimeout(toastTimer); toastTimer=setTimeout(()=>t.classList.remove('show'),2300);
}