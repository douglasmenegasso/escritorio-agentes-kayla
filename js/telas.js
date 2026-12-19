import { canvasTex } from './core.js';
import { makeCanvas, rr, fitText, clamp, smoothPath, rand, pick, TAU, hhmmss, ddmmyyyy } from './utils.js';
import { PAINEL_KAYLA, AGENTES, STATION_COUNT, TAREFAS, EQUIPES } from './config.js';

/* =====================================================================
   MOTOR DE EXECUÇÕES — dados vivos que alimentam a lista do HUD,
   o painel digital da parede e o telão. Horários do sistema do visitante.
===================================================================== */
export const EXEC_STATUS={
  executando:{txt:'executando',cor:'#60a5fa'},
  fila:      {txt:'na fila',   cor:'#fbbf24'},
  concluido: {txt:'concluído', cor:'#34d399'},
  falha:     {txt:'reprovado', cor:'#f87171'}
};
export const executions=[];
let execSeq=1040, spawnAcc=0;
const MAX_CONC=5;

function novaExec(agent,status,prog=0){
  const pool=TAREFAS[agent.id]||['Executar rotina'];
  const dur=rand(26,72);
  return {
    id:'#'+(++execSeq), agentId:agent.id, nome:agent.nome, equipe:agent.equipe,
    titulo:pick(pool), status, prog, dur,
    inicio:Date.now()-(status==='executando'?prog*dur*1000:0),
    fim:null
  };
}
{
  const ativos=AGENTES.filter(a=>a.pose!=='guard');
  const shuffled=ativos.slice().sort(()=>Math.random()-.5);
  shuffled.slice(0,MAX_CONC).forEach((a,i)=>executions.push(novaExec(a,'executando',rand(.08,.62))));
  shuffled.slice(MAX_CONC,MAX_CONC+4).forEach(a=>executions.push(novaExec(a,'fila',0)));
  shuffled.slice(0,3).forEach(a=>{
    const e=novaExec(a,'concluido',1); e.fim=Date.now()-rand(20,180)*1000; executions.push(e);
  });
}
export function execCounts(){
  let ex=0,fi=0,ok=0,fa=0;
  executions.forEach(e=>{ if(e.status==='executando')ex++; else if(e.status==='fila')fi++;
    else if(e.status==='concluido')ok++; else fa++; });
  return {ex,fi,ok,fa};
}
export function updateExecutions(dt){
  const speed=clamp(dt,0,.25);
  executions.forEach(e=>{
    if(e.status!=='executando') return;
    e.prog+=speed/e.dur;
    if(e.prog>=1){
      e.prog=1; e.fim=Date.now();
      e.status=Math.random()<.08?'falha':'concluido';
    }
  });
  let running=executions.filter(e=>e.status==='executando').length;
  for(const e of executions){
    if(running>=MAX_CONC) break;
    if(e.status==='fila'){ e.status='executando'; e.inicio=Date.now(); e.prog=0; running++; }
  }
  spawnAcc+=speed;
  if(spawnAcc>4.5){
    spawnAcc=0;
    const ativos=AGENTES.filter(a=>a.pose!=='guard');
    executions.unshift(novaExec(pick(ativos),'fila',0));
  }
  while(executions.length>16){
    const idx=executions.map((e,i)=>({e,i})).filter(o=>o.e.status==='concluido'||o.e.status==='falha')
      .sort((a,b)=>(a.e.fim||0)-(b.e.fim||0))[0];
    if(!idx) { executions.pop(); break; }
    executions.splice(idx.i,1);
  }
}
export function execOrder(){
  const rank={executando:0,fila:1,falha:2,concluido:3};
  return executions.slice().sort((a,b)=>{
    const r=rank[a.status]-rank[b.status];
    if(r) return r;
    if(a.status==='executando') return b.prog-a.prog;
    return (b.fim||b.inicio)-(a.fim||a.inicio);
  });
}

/* =====================================================================
   TELAS DOS MONITORES — canvases menores e redraw espaçado
===================================================================== */
export const screenJobs=[];
export const TEX={};
function addScreen(w,h,fn,interval){
  const [c,x]=makeCanvas(w,h); const tex=canvasTex(c);
  const job={fn:(t)=>{fn(x,t,w,h); tex.needsUpdate=true;},acc:rand(0,.6),interval};
  job.fn(0); screenJobs.push(job); return tex;
}
function head(x,W,title,cor){
  x.fillStyle='#141b28'; x.fillRect(0,0,W,26);
  x.textAlign='left'; x.fillStyle=cor; x.font='700 15px "Space Grotesk", Arial'; x.fillText(title,10,18);
}
const SW=384, SH=192;

const CODE=[['import','#c678dd'],[' { createClient } ','#e6e6e6'],["from '#supabase'",'#98c379'],
  ['const','#c678dd'],[' kayla = ','#e6e6e6'],['createClient','#61afef'],['(env.url)','#e6e6e6'],
  ['async function','#c678dd'],[' checkout(','#61afef'],['cart) {','#e6e6e6'],
  ['  const','#c678dd'],[' pix = ','#e6e6e6'],['await','#c678dd'],[' mp.pay(cart)','#e6e6e6'],
  ['  if','#c678dd'],[' (pix.ok) ','#e6e6e6'],['await','#c678dd'],[' db.insert','#61afef'],
  ['  notify','#61afef'],['(`Venda ✔`)','#98c379'],['  return','#c678dd'],[' receipt(pix)','#e6e6e6'],
  ['}','#e6e6e6'],['// Qwen revisando…','#5c6773'],['✓ 42 testes','#98c379']];
TEX.qwen=addScreen(SW,SH,(x,t,W,H)=>{
  x.fillStyle='#12161f'; x.fillRect(0,0,W,H); head(x,W,'● kayla-dev — checkout.ts','#f5b942');
  const sc=Math.floor(t/2)%8; x.font='500 14px Consolas, monospace';
  for(let i=0;i<7;i++){ const li=(i+sc)%CODE.length,y=46+i*20;
    x.fillStyle='#39425a'; x.fillText(String(li+1).padStart(2,' '),8,y);
    let px=34; CODE.slice(li*2,li*2+2).forEach(([txt,cor])=>{ x.fillStyle=cor; x.fillText(txt,px,y); px+=x.measureText(txt).width; });
    if(i===3&&Math.floor(t*2)%2===0){ x.fillStyle='#e6e6e6'; x.fillRect(px+2,y-11,7,14); } }
  x.fillStyle='#1a2130'; x.fillRect(0,H-20,W,20);
  x.fillStyle='#34d399'; x.font='600 12px "Space Grotesk", Arial'; x.fillText('⬤ build ok · Supabase · MP sandbox',10,H-6);
},.55);

TEX.bambino=addScreen(SW,SH,(x,t,W,H)=>{
  x.fillStyle='#0f1522'; x.fillRect(0,0,W,H); head(x,W,'OPERAÇÃO — FILA DO DIA','#ffd47e');
  const cols=[['FILA','#60a5fa',3],['FAZENDO','#fbbf24',2],['FEITO','#34d399',3]];
  cols.forEach(([nm,cor,n],i)=>{ const cx=8+i*124;
    x.fillStyle='#161d2c'; rr(x,cx,32,116,132,8); x.fill();
    x.fillStyle=cor; x.font='700 12px "Space Grotesk", Arial'; x.fillText(nm,cx+9,48);
    x.textAlign='right'; x.fillStyle='#5b6880'; x.fillText(String(n),cx+107,48); x.textAlign='left';
    for(let k=0;k<n;k++){ const y=56+k*36, hot=(i===1&&k===0&&Math.floor(t)%2===0);
      x.fillStyle=hot?'rgba(251,191,36,.18)':'#1d2536'; rr(x,cx+8,y,100,30,6); x.fill();
      x.fillStyle=cor; x.beginPath(); x.arc(cx+18,y+11,3.5,0,TAU); x.fill();
      x.fillStyle='#dbe3f0'; x.font='600 11px "Space Grotesk", Arial'; x.fillText('tarefa '+(k+1),cx+27,y+15);
      x.fillStyle='#39425a'; rr(x,cx+18,y+21,80,3,2); x.fill();
      x.fillStyle=cor; rr(x,cx+18,y+21,24+((k*29+i*17+t*7)%54),3,2); x.fill(); } });
  x.fillStyle='#6e7a92'; x.font='500 11px "Space Grotesk", Arial';
  x.fillText(`${AGENTES.length} agentes · ${STATION_COUNT} estações`,8,H-6);
},.6);

TEX.atend=addScreen(SW,SH,(x,t,W,H)=>{
  x.fillStyle='#0d1620'; x.fillRect(0,0,W,H); head(x,W,'WHATSAPP — ATENDIMENTO','#34d399');
  const msgs=[['Loja Aurora','Trocar foto do produto?',0],['Atendimento','Claro! Envio liberado 📎',1],
    ['Loja Bella','O Pix caiu, aparece aí?',0],['Atendimento','Confirmado ✔ #1042',1]];
  msgs.forEach(([who,txt,me],i)=>{ const y=34+i*36, w=Math.min(240,54+txt.length*6.2), bx=me?W-w-10:10;
    x.fillStyle=me?'rgba(52,211,153,.18)':'#1a2331'; rr(x,bx,y,w,30,8); x.fill();
    x.fillStyle=me?'#7ff0c4':'#8fb2ea'; x.font='700 10px "Space Grotesk", Arial'; x.fillText(who,bx+8,y+12);
    x.fillStyle='#e2e9f4'; x.font='500 13px "Space Grotesk", Arial'; fitText(x,txt,w-16); x.fillText(txt,bx+8,y+25); });
  const dots=Math.floor(t*3)%3;
  x.fillStyle='#1a2331'; rr(x,10,H-26,62,18,9); x.fill();
  for(let i=0;i<3;i++){ x.fillStyle=i===dots?'#34d399':'#3d4a5e'; x.beginPath(); x.arc(26+i*15,H-17,3.5,0,TAU); x.fill(); }
  x.textAlign='right'; x.fillStyle='#6e7a92'; x.font='500 11px "Space Grotesk", Arial';
  x.fillText('SLA 2 min',W-10,H-13); x.textAlign='left';
},.7);

TEX.verif=addScreen(SW,SH,(x,t,W,H)=>{
  x.fillStyle='#0e1524'; x.fillRect(0,0,W,H); head(x,W,'AUDITORIA PIX','#9ff5b8');
  const rows=[['#1042','R$ 89,90','pago','#34d399'],['#1041','R$ 59,80','pago','#34d399'],
    ['#1040','R$ 49,90','checando','#fbbf24'],['#1039','R$ 60,10','pago','#34d399'],
    ['#1038','R$ 0,00','estorno','#f87171']];
  const hot=Math.floor(t)%rows.length;
  rows.forEach(([id,v,st,cor],i)=>{ const y=34+i*28;
    if(i===hot){ x.fillStyle='rgba(96,165,250,.13)'; rr(x,6,y,W-12,25,6); x.fill(); }
    x.fillStyle='#dbe3f0'; x.font='600 13px Consolas, monospace'; x.fillText(id,12,y+17);
    x.fillStyle='#ffffff'; x.fillText(v,96,y+17);
    x.fillStyle=cor; x.font='700 11px "Space Grotesk", Arial'; x.fillText(st.toUpperCase(),210,y+17);
    x.fillStyle='#8b96ad'; x.font='500 12px "Space Grotesk", Arial'; x.fillText('plano',300,y+17); });
  x.fillStyle='#1a2130'; x.fillRect(0,H-20,W,20);
  x.fillStyle='#9ff5b8'; x.font='600 12px "Space Grotesk", Arial';
  x.fillText(`⬤ ${PAINEL_KAYLA.planosAtivos} planos ativos · conferência automática`,10,H-6);
},.7);

TEX.editor=addScreen(SW,SH,(x,t,W,H)=>{
  x.fillStyle='#101623'; x.fillRect(0,0,W,H);
  x.fillStyle='#4f8df9'; x.fillRect(0,0,W,26);
  x.textAlign='left'; x.fillStyle='#fff'; x.font='700 14px "Space Grotesk", Arial'; x.fillText('DJC · REDAÇÃO',10,18);
  [['MERCADO','Fechamento em alta','pronto','#34d399'],['KAYLA','6 lojas no app','revisão','#fbbf24'],
   ['CLIMA','Alerta fim de semana','apuração','#60a5fa'],['ESPORTES','Rodada decisiva','pauta','#e879f9']]
  .forEach(([cat,tit,st,cor],i)=>{ const y=34+i*38;
    x.fillStyle='#1a2233'; rr(x,8,y,W-16,32,7); x.fill();
    x.fillStyle='#8b96ad'; x.font='700 10px "Space Grotesk", Arial'; x.fillText(cat,18,y+13);
    x.fillStyle='#e9edf5'; x.font='600 14px "Space Grotesk", Arial'; x.fillText(tit,18,y+27);
    x.fillStyle=cor; rr(x,W-84,y+6,74,20,10); x.fill();
    x.fillStyle='#101623'; x.font='700 10px "Space Grotesk", Arial'; x.fillText(st.toUpperCase(),W-76,y+20); });
},.8);

TEX.design=addScreen(SW,SH,(x,t,W,H)=>{
  x.fillStyle='#101420'; x.fillRect(0,0,W,H); head(x,W,'CAPA — ARTE','#8fe8f5');
  const g=x.createLinearGradient(10,32,220,170); g.addColorStop(0,'#1b2b4a'); g.addColorStop(1,'#3a1f46');
  x.fillStyle=g; rr(x,10,32,206,132,8); x.fill();
  x.fillStyle='#f5b942'; x.font='800 56px Unbounded, Arial'; x.fillText('K',26,106);
  x.fillStyle='#ffffff'; x.font='700 17px "Space Grotesk", Arial'; x.fillText('LANÇAMENTO',86,84);
  x.fillStyle='#9fb4d8'; x.font='500 12px "Space Grotesk", Arial'; x.fillText('20 vagas acompanhadas',86,104);
  x.fillStyle='#e879f9'; x.font='600 12px "Space Grotesk", Arial'; x.fillText('kayla.app.br',26,146);
  const pal=['#f5b942','#e879f9','#4fd8ff','#34d399','#f87171','#1b2b4a'];
  const sel=Math.floor(t/1.6)%pal.length;
  x.fillStyle='#8b96ad'; x.font='600 11px "Space Grotesk", Arial'; x.fillText('PALETA',236,44);
  pal.forEach((c,i)=>{ const y=50+i*20;
    x.fillStyle=c; rr(x,236,y,28,16,4); x.fill();
    if(i===sel){ x.strokeStyle='#fff'; x.lineWidth=2; rr(x,234,y-2,32,20,5); x.stroke(); }
    x.fillStyle='#7c88a0'; x.font='500 10px Consolas, monospace'; x.fillText(c.toUpperCase(),272,y+12); });
},.85);

TEX.nano=addScreen(SW,SH,(x,t,W,H)=>{
  x.fillStyle='#12141f'; x.fillRect(0,0,W,H); head(x,W,'CRIATIVOS — VARIAÇÕES','#ffd166');
  [38,300,190,140,10,220].forEach((h,i)=>{
    const cx=10+(i%3)*124, cy=32+Math.floor(i/3)*76;
    const g=x.createLinearGradient(cx,cy,cx+114,cy+66);
    g.addColorStop(0,`hsl(${h},60%,34%)`); g.addColorStop(1,`hsl(${(h+40)%360},65%,19%)`);
    x.fillStyle=g; rr(x,cx,cy,114,66,7); x.fill();
    x.fillStyle='rgba(255,255,255,.9)'; x.font='800 24px Unbounded, Arial'; x.fillText('K',cx+10,cy+36);
    x.fillStyle='rgba(255,255,255,.62)'; x.font='600 10px "Space Grotesk", Arial'; x.fillText('VAR '+(i+1),cx+10,cy+54);
    if(i===Math.floor(t/1.4)%6){ x.strokeStyle='#ffd166'; x.lineWidth=2.2; rr(x,cx-2,cy-2,118,70,8); x.stroke(); } });
},.85);

TEX.pesq=addScreen(SW,SH,(x,t,W,H)=>{
  x.fillStyle='#0e1622'; x.fillRect(0,0,W,H); head(x,W,'PESQUISA — FONTES','#7ff0e0');
  [['Marketplace A','#60a5fa',.82],['Marketplace B','#e879f9',.64],
   ['Lojas próprias','#34d399',.93],['Fóruns','#fbbf24',.45]]
  .forEach(([n,c,v],i)=>{ const y=36+i*28;
    x.fillStyle=c; x.beginPath(); x.arc(18,y+6,5,0,TAU); x.fill();
    x.fillStyle='#dbe3f0'; x.font='600 12px "Space Grotesk", Arial'; x.fillText(n,30,y+10);
    x.fillStyle='#222b3c'; rr(x,150,y,150,10,5); x.fill();
    x.fillStyle=c; rr(x,150,y,150*clamp(v+Math.sin(t+i)*.04,0,1),10,5); x.fill();
    x.textAlign='right'; x.fillStyle='#8b96ad'; x.font='600 11px "Space Grotesk", Arial';
    x.fillText(Math.round(v*100)+'%',W-12,y+10); x.textAlign='left'; });
  x.fillStyle='#8b96ad'; x.font='600 11px "Space Grotesk", Arial'; x.fillText('share de menções',10,158);
  [.5,.72,.38,.86,.6].forEach((b,i)=>{ const h=(20+Math.sin(t*1.2+i)*3)*b*1.9;
    x.fillStyle=['#60a5fa','#e879f9','#34d399','#fbbf24','#4fd8ff'][i];
    rr(x,140+i*46,H-10-h,26,h,3); x.fill(); });
},.85);

const LOGS=['[kayla] pedido #1042 sincronizado','[automail] 3 e-mails classificados','[djc] pauta das 21h aprovada',
  '[conselho] relatório de custos gerado','[sentinela] perímetro verificado','[kayla] novo cadastro aprovado',
  '[qwen] deploy edge function ok','[nano] 4 criativos exportados'];
TEX.core=addScreen(SW,SH,(x,t,W,H)=>{
  x.fillStyle='#0f1622'; x.fillRect(0,0,W,H);
  x.textAlign='left'; x.fillStyle='#ffd47e'; x.font='800 16px Unbounded, Arial'; x.fillText('NÚCLEO J.A.R.V.I.S.',12,24);
  [['CPU',.4+.3*Math.sin(t*1.3),'#60a5fa'],['MEM',.55+.15*Math.sin(t*.7+2),'#e879f9'],
   ['REDE',.3+.25*Math.abs(Math.sin(t*2.1)),'#34d399']]
  .forEach(([n,v,c],i)=>{ const y=38+i*24;
    x.fillStyle='#8b96ad'; x.font='600 12px "Space Grotesk", Arial'; x.fillText(n,12,y+11);
    x.fillStyle='#232b3b'; rr(x,54,y,W-116,12,6); x.fill();
    x.fillStyle=c; rr(x,54,y,(W-116)*clamp(v,0,1),12,6); x.fill();
    x.fillStyle='#e9edf5'; x.fillText(Math.round(v*100)+'%',W-52,y+11); });
  x.font='500 12px Consolas, monospace';
  for(let i=0;i<4;i++){ const li=(Math.floor(t/2)+i)%LOGS.length;
    x.fillStyle=i===3?'#34d399':'#9aa5ba'; x.fillText(LOGS[li],12,124+i*17); }
},.6);

const TERM=[['OK','#34d399','sync pedidos → supabase'],['INFO','#60a5fa','gmail: 3 rotulados'],
  ['OK','#34d399','webhook respondido 212ms'],['WARN','#fbbf24','fila acima do normal'],
  ['INFO','#60a5fa','conselho: votação iniciada'],['OK','#34d399','deploy verify-pix'],
  ['INFO','#60a5fa','djc: manchete publicada'],['OK','#34d399','backup concluído']];
TEX.term=addScreen(SW,SH,(x,t,W,H)=>{
  x.fillStyle='#0a0e15'; x.fillRect(0,0,W,H);
  x.fillStyle='#131a26'; x.fillRect(0,0,W,24);
  x.textAlign='left'; x.fillStyle='#9aa5ba'; x.font='600 12px Consolas, monospace';
  x.fillText('jarvis@core: ~/agentes — tail -f',10,16);
  x.font='500 12px Consolas, monospace';
  const st=Math.floor(t/1.2);
  for(let i=0;i<7;i++){ const idx=(st+i)%TERM.length,[lv,c,m]=TERM[idx];
    const ts=hhmmss(new Date(Date.now()-(7-i)*4200)); const y=42+i*20;
    x.fillStyle='#4a5568'; x.fillText(ts,10,y); x.fillStyle=c; x.fillText('['+lv+']',72,y);
    x.fillStyle='#c6cede'; x.fillText(m,126,y); }
  if(Math.floor(t*2)%2===0){ x.fillStyle='#34d399'; x.fillRect(10,H-16,8,12); }
},.55);

TEX.chart=addScreen(SW,SH,(x,t,W,H)=>{
  x.fillStyle='#0f1626'; x.fillRect(0,0,W,H);
  x.textAlign='left'; x.fillStyle='#ffd47e'; x.font='800 15px Unbounded, Arial'; x.fillText('KAYLA · LEITURA',12,24);
  x.fillStyle='#6e7a92'; x.font='500 10px "Space Grotesk", Arial'; x.fillText('datada '+PAINEL_KAYLA.leituraEm,12,38);
  [['SITE',`${PAINEL_KAYLA.site.atual}/${PAINEL_KAYLA.site.meta}`,'#60a5fa'],
   ['APP',`${PAINEL_KAYLA.app.atual}/${PAINEL_KAYLA.app.meta}`,'#f5b942'],
   ['RECEITA',PAINEL_KAYLA.receita,'#34d399']]
  .forEach(([l,v,c],i)=>{ const cx=12+i*122;
    rr(x,cx,46,112,36,7); x.fillStyle='rgba(255,255,255,.05)'; x.fill();
    x.strokeStyle=c; x.lineWidth=1.3; rr(x,cx,46,112,36,7); x.stroke();
    x.fillStyle='#8b96ad'; x.font='600 10px "Space Grotesk", Arial'; x.fillText(l,cx+8,60);
    x.fillStyle='#f2f5fa'; x.font='700 15px "Space Grotesk", Arial'; x.fillText(v,cx+8,77); });
  const d=PAINEL_KAYLA.grafico,mx=Math.max(...d,1);
  const pts=d.map((v,i)=>[18+(W-36)*i/(d.length-1),156-62*v/mx]);
  const ag=x.createLinearGradient(0,92,0,160);
  ag.addColorStop(0,'rgba(52,211,153,.42)'); ag.addColorStop(1,'rgba(52,211,153,0)');
  x.beginPath(); smoothPath(x,pts); x.lineTo(pts[pts.length-1][0],160); x.lineTo(pts[0][0],160);
  x.closePath(); x.fillStyle=ag; x.fill();
  x.beginPath(); smoothPath(x,pts); x.strokeStyle='#34d399'; x.lineWidth=3; x.stroke();
  const lp=pts[pts.length-1];
  x.fillStyle='#a7f3d0'; x.beginPath(); x.arc(lp[0],lp[1],4,0,TAU); x.fill();
  x.fillStyle='#6e7a92'; x.font='500 10px "Space Grotesk", Arial'; x.fillText(PAINEL_KAYLA.periodo,12,H-8);
},.9);

TEX.metrics=addScreen(SW,SH,(x,t,W,H)=>{
  x.fillStyle='#101724'; x.fillRect(0,0,W,H); head(x,W,'MÉTRICAS · LEITURA DATADA','#60a5fa');
  [['SITE',`${PAINEL_KAYLA.site.atual}/${PAINEL_KAYLA.site.meta}`,'#60a5fa'],
   ['APP',`${PAINEL_KAYLA.app.atual}/${PAINEL_KAYLA.app.meta}`,'#f5b942'],
   ['CADASTROS',`${PAINEL_KAYLA.cadastros.atual}/${PAINEL_KAYLA.cadastros.meta}`,'#e879f9'],
   ['PLANOS',String(PAINEL_KAYLA.planosAtivos),'#34d399']]
  .forEach(([l,v,c],i)=>{ const cx=8+(i%2)*188, cy=32+Math.floor(i/2)*48;
    x.fillStyle='#18202e'; rr(x,cx,cy,180,42,7); x.fill();
    x.fillStyle=c; rr(x,cx,cy,4,42,2); x.fill();
    x.fillStyle='#8b96ad'; x.font='600 10px "Space Grotesk", Arial'; x.fillText(l,cx+12,cy+16);
    x.fillStyle='#f2f5fa'; x.font='700 19px "Space Grotesk", Arial'; x.fillText(v,cx+12,cy+35); });
  x.fillStyle='#8b96ad'; x.font='600 10px "Space Grotesk", Arial'; x.fillText('throughput por hora',8,142);
  for(let i=0;i<14;i++){ const h=10+Math.abs(Math.sin(t*.9+i*.6))*30;
    x.fillStyle=i%4===0?'#4fd8ff':'#2f4763'; rr(x,8+i*26,H-10-h,17,h,3); x.fill(); }
},.9);

/* ---------- painel digital de execuções (parede, altura alcançável) ---------- */
TEX.execWall=addScreen(768,432,(x,t,W,H)=>{
  const g=x.createLinearGradient(0,0,0,H); g.addColorStop(0,'#0a1120'); g.addColorStop(1,'#101d31');
  x.fillStyle=g; x.fillRect(0,0,W,H);
  x.strokeStyle='rgba(79,216,255,.45)'; x.lineWidth=3; rr(x,6,6,W-12,H-12,16); x.stroke();
  x.textAlign='left'; x.fillStyle='#8fe8f5'; x.font='800 28px Unbounded, Arial'; x.fillText('EXECUÇÕES',26,48);
  x.fillStyle='#7f8ca4'; x.font='500 16px "Space Grotesk", Arial'; x.fillText('o que o escritório está fazendo agora',26,72);
  const now=new Date();
  x.textAlign='right'; x.fillStyle='#ffd47e'; x.font='700 34px "Space Grotesk", Arial'; x.fillText(hhmmss(now),W-26,50);
  x.fillStyle='#7f8ca4'; x.font='500 15px "Space Grotesk", Arial'; x.fillText(ddmmyyyy(now),W-26,72);
  x.textAlign='left';
  x.strokeStyle='rgba(255,255,255,.1)'; x.lineWidth=2; x.beginPath(); x.moveTo(24,88); x.lineTo(W-24,88); x.stroke();
  const list=execOrder().slice(0,6);
  list.forEach((e,i)=>{
    const y=100+i*54, st=EXEC_STATUS[e.status], cor=EQUIPES[e.equipe].cor;
    x.fillStyle='rgba(255,255,255,.04)'; rr(x,24,y,W-48,46,9); x.fill();
    x.fillStyle=cor; rr(x,24,y,5,46,2); x.fill();
    x.fillStyle=cor; x.font='700 17px "Space Grotesk", Arial'; x.fillText(e.nome,42,y+20);
    x.fillStyle='#e6ecf7'; x.font='500 18px "Space Grotesk", Arial';
    fitText(x,e.titulo,W-300); x.fillText(e.titulo,42,y+40);
    x.textAlign='right'; x.fillStyle=st.cor; x.font='700 14px "Space Grotesk", Arial';
    x.fillText(st.txt.toUpperCase(),W-40,y+20);
    x.fillStyle='#9aa7bd'; x.font='600 16px "Space Grotesk", Arial';
    x.fillText(Math.round(e.prog*100)+'%',W-40,y+40); x.textAlign='left';
    x.fillStyle='rgba(255,255,255,.1)'; rr(x,W-230,y+26,150,7,4); x.fill();
    x.fillStyle=st.cor; rr(x,W-230,y+26,Math.max(5,150*e.prog),7,4); x.fill();
  });
  const c=execCounts();
  x.fillStyle='#7f8ca4'; x.font='500 15px "Space Grotesk", Arial';
  x.fillText(`${c.ex} executando · ${c.fi} na fila · ${c.ok} concluídas · horário do seu sistema`,26,H-20);
},.45);