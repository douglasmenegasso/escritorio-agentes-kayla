import { canvasTex } from './core.js';
import { makeCanvas, rr, fitText, clamp, smoothPath, rand } from './utils.js';
import { PAINEL_KAYLA, AGENTES, STATION_COUNT } from './config.js';

export const screenJobs=[];
export const TEX={};

function addScreen(w,h,fn,interval){
  const [c,x]=makeCanvas(w,h); const tex=canvasTex(c);
  const job={fn:(t)=>{fn(x,t,w,h); tex.needsUpdate=true;},acc:rand(0,.2),interval};
  job.fn(0); screenJobs.push(job); return tex;
}
function head(x,W,title,cor){
  x.fillStyle='#141b28'; x.fillRect(0,0,W,30);
  x.textAlign='left'; x.fillStyle=cor; x.font='700 16px "Space Grotesk", Arial'; x.fillText(title,12,21);
}

const CODE=[['import','#c678dd'],[' { createClient } ','#e6e6e6'],["from '#supabase'",'#98c379'],
  ['const','#c678dd'],[' kayla = ','#e6e6e6'],['createClient','#61afef'],['(env.url)','#e6e6e6'],
  ['async function','#c678dd'],[' checkout(','#61afef'],['cart: Cart','#e5c07b'],[') {','#e6e6e6'],
  ['  const','#c678dd'],[' pix = ','#e6e6e6'],['await','#c678dd'],[' mp.pay(','#61afef'],['cart)','#e6e6e6'],
  ['  if','#c678dd'],[' (pix.ok) ','#e6e6e6'],['await','#c678dd'],[' db.from(','#61afef'],["'orders')",'#98c379'],
  ['    .insert','#61afef'],['({ total: cart.total })','#e6e6e6'],['  notify','#61afef'],['(`Venda ${pix.id} ✔`)','#98c379'],
  ['  return','#c678dd'],[' receipt(','#61afef'],['pix)','#e6e6e6'],['}','#e6e6e6'],
  ['// Qwen revisando o fluxo…','#5c6773'],['test','#61afef'],['("checkout", ','#98c379'],['ok)','#98c379'],
  ['deploy','#61afef'],[' --edge functions','#e5c07b'],['✓ 42 testes passando','#98c379']];
TEX.qwen=addScreen(512,256,(x,t,W,H)=>{
  x.fillStyle='#12161f'; x.fillRect(0,0,W,H); head(x,W,'● kayla-dev — checkout.ts','#f5b942');
  x.fillStyle='#5c6773'; x.font='600 14px "Space Grotesk", Arial'; x.fillText('main ✓',W-62,21);
  const sc=Math.floor(t/1.4)%10; x.font='500 15px Consolas, monospace';
  for(let i=0;i<9;i++){ const li=(i+sc)%CODE.length,y=52+i*22;
    x.fillStyle='#39425a'; x.fillText(String(li+1).padStart(2,' '),10,y);
    let px=44; CODE.slice(li*2,li*2+2).forEach(([txt,cor])=>{ x.fillStyle=cor; x.fillText(txt,px,y); px+=x.measureText(txt).width; });
    if(i===4&&Math.floor(t*2)%2===0){ x.fillStyle='#e6e6e6'; x.fillRect(px+2,y-13,8,16); } }
  x.fillStyle='#1a2130'; x.fillRect(0,H-24,W,24);
  x.fillStyle='#34d399'; x.font='600 13px "Space Grotesk", Arial'; x.fillText('⬤ build ok · Supabase conectado · MP sandbox',12,H-8);
},.16);

TEX.bambino=addScreen(512,256,(x,t,W,H)=>{
  x.fillStyle='#0f1522'; x.fillRect(0,0,W,H); head(x,W,'OPERAÇÃO KAYLA — FILA DO DIA','#ffd47e');
  const cols=[['FILA','#60a5fa',['Arte capa','Fonte dados','Teste Pix']],
    ['FAZENDO','#fbbf24',['Checkout v2','Fila WhatsApp']],
    ['FEITO','#34d399',['Deploy edge','Backup diário','Pauta 21h']]];
  cols.forEach(([nm,cor,items],i)=>{ const cx=12+i*166;
    x.fillStyle='#161d2c'; rr(x,cx,40,154,190,10); x.fill();
    x.fillStyle=cor; x.font='700 13px "Space Grotesk", Arial'; x.fillText(nm,cx+12,60);
    x.fillStyle='#5b6880'; x.font='600 12px "Space Grotesk", Arial'; x.textAlign='right';
    x.fillText(String(items.length),cx+142,60); x.textAlign='left';
    items.forEach((s,k)=>{ const y=72+k*46, hot=(i===1&&k===0&&Math.floor(t)%2===0);
      x.fillStyle=hot?'rgba(251,191,36,.16)':'#1d2536'; rr(x,cx+10,y,134,38,8); x.fill();
      if(hot){ x.strokeStyle='#fbbf24'; x.lineWidth=1.5; rr(x,cx+10,y,134,38,8); x.stroke(); }
      x.fillStyle=cor; x.beginPath(); x.arc(cx+22,y+14,4,0,Math.PI*2); x.fill();
      x.fillStyle='#dbe3f0'; x.font='600 13px "Space Grotesk", Arial'; fitText(x,s,110); x.fillText(s,cx+32,y+18);
      x.fillStyle='#39425a'; rr(x,cx+22,y+26,100,4,2); x.fill();
      x.fillStyle=cor; rr(x,cx+22,y+26,30+((k*37+i*20+t*8)%70),4,2); x.fill(); }); });
  x.fillStyle='#6e7a92'; x.font='500 12px "Space Grotesk", Arial';
  x.fillText(`${AGENTES.length} agentes · ${STATION_COUNT} estações · ritmo normal`,12,H-8);
},.2);

TEX.atend=addScreen(512,256,(x,t,W,H)=>{
  x.fillStyle='#0d1620'; x.fillRect(0,0,W,H); head(x,W,'WHATSAPP — ATENDIMENTO','#34d399');
  const msgs=[['Loja Aurora','Consigo trocar a foto do produto?',0],['Atendimento','Claro! Já liberei o envio 📎',1],
    ['Loja Bella','O Pix caiu, aparece aí?',0],['Atendimento','Confirmado ✔ pedido #1042',1]];
  msgs.forEach(([who,txt,me],i)=>{ const y=44+i*46, w=Math.min(300,60+txt.length*7.4), bx=me?W-w-14:14;
    x.fillStyle=me?'rgba(52,211,153,.18)':'#1a2331'; rr(x,bx,y,w,38,10); x.fill();
    x.fillStyle=me?'#7ff0c4':'#8fb2ea'; x.font='700 11px "Space Grotesk", Arial'; x.fillText(who,bx+10,y+14);
    x.fillStyle='#e2e9f4'; x.font='500 14px "Space Grotesk", Arial'; fitText(x,txt,w-20); x.fillText(txt,bx+10,y+30); });
  const dots=Math.floor(t*3)%3;
  x.fillStyle='#1a2331'; rr(x,14,228,74,20,10); x.fill();
  for(let i=0;i<3;i++){ x.fillStyle=i===dots?'#34d399':'#3d4a5e'; x.beginPath(); x.arc(32+i*18,238,4,0,Math.PI*2); x.fill(); }
  x.fillStyle='#6e7a92'; x.font='500 12px "Space Grotesk", Arial'; x.textAlign='right';
  x.fillText('SLA 2 min · 4 abertas',W-14,242); x.textAlign='left';
},.22);

TEX.verif=addScreen(512,256,(x,t,W,H)=>{
  x.fillStyle='#0e1524'; x.fillRect(0,0,W,H); head(x,W,'AUDITORIA PIX — MERCADO PAGO','#9ff5b8');
  x.fillStyle='#8b96ad'; x.font='600 12px "Space Grotesk", Arial';
  x.fillText('PEDIDO',14,50); x.fillText('VALOR',150,50); x.fillText('STATUS',260,50); x.fillText('PLANO',400,50);
  const rows=[['#1042','R$ 89,90','pago','#34d399','ativo'],['#1041','R$ 59,80','pago','#34d399','ativo'],
    ['#1040','R$ 49,90','checando','#fbbf24','—'],['#1039','R$ 60,10','pago','#34d399','ativo'],
    ['#1038','R$ 0,00','estorno','#f87171','—']];
  const hot=Math.floor(t)%rows.length;
  rows.forEach(([id,v,st,cor,pl],i)=>{ const y=60+i*34;
    if(i===hot){ x.fillStyle='rgba(96,165,250,.12)'; rr(x,8,y,W-16,30,7); x.fill(); }
    x.fillStyle='#dbe3f0'; x.font='600 14px Consolas, monospace'; x.fillText(id,14,y+20);
    x.fillStyle='#ffffff'; x.fillText(v,150,y+20);
    x.fillStyle=`rgba(${parseInt(cor.slice(1,3),16)},${parseInt(cor.slice(3,5),16)},${parseInt(cor.slice(5,7),16)},.18)`;
    rr(x,256,y+4,92,22,11); x.fill();
    x.fillStyle=cor; x.font='700 12px "Space Grotesk", Arial'; x.fillText(st.toUpperCase(),266,y+19);
    x.fillStyle='#8b96ad'; x.font='500 13px "Space Grotesk", Arial'; x.fillText(pl,400,y+20); });
  x.fillStyle='#1a2130'; x.fillRect(0,H-24,W,24);
  x.fillStyle='#9ff5b8'; x.font='600 13px "Space Grotesk", Arial';
  x.fillText(`⬤ ${PAINEL_KAYLA.planosAtivos} planos ativos · conferência automática`,12,H-8);
},.22);

TEX.editor=addScreen(512,256,(x,t,W,H)=>{
  x.fillStyle='#101623'; x.fillRect(0,0,W,H);
  x.fillStyle='#4f8df9'; x.fillRect(0,0,W,32);
  x.textAlign='left'; x.fillStyle='#fff'; x.font='700 17px "Space Grotesk", Arial';
  x.fillText('DJC · REDAÇÃO — fila de matérias',12,22);
  [['MERCADO','Fechamento em alta','pronto','#34d399'],['KAYLA','6 lojas no app','revisão','#fbbf24'],
   ['CLIMA','Alerta fim de semana','apuração','#60a5fa'],['ESPORTES','Rodada decisiva','pauta','#e879f9']]
  .forEach(([cat,tit,st,cor],i)=>{ const y=62+i*46;
    x.fillStyle='#1a2233'; rr(x,12,y-20,W-24,38,8); x.fill();
    x.fillStyle='#8b96ad'; x.font='700 13px "Space Grotesk", Arial'; x.fillText(cat,24,y+4);
    x.fillStyle='#e9edf5'; x.font='600 17px "Space Grotesk", Arial'; x.fillText(tit,120,y+5);
    x.fillStyle=cor; rr(x,W-110,y-12,86,24,12); x.fill();
    x.fillStyle='#101623'; x.font='700 12px "Space Grotesk", Arial'; x.fillText(st.toUpperCase(),W-98,y+4); });
  if(Math.floor(t*2)%2===0){ x.fillStyle='#34d399'; x.beginPath(); x.arc(W-22,16,5,0,Math.PI*2); x.fill(); }
},.24);

TEX.design=addScreen(512,256,(x,t,W,H)=>{
  x.fillStyle='#101420'; x.fillRect(0,0,W,H); head(x,W,'CAPA — ARTE EM EDIÇÃO','#8fe8f5');
  const g=x.createLinearGradient(14,40,300,220); g.addColorStop(0,'#1b2b4a'); g.addColorStop(1,'#3a1f46');
  x.fillStyle=g; rr(x,14,40,286,180,10); x.fill();
  x.fillStyle='#f5b942'; x.font='800 76px Unbounded, Arial'; x.fillText('K',36,140);
  x.fillStyle='#ffffff'; x.font='700 22px "Space Grotesk", Arial'; x.fillText('LANÇAMENTO',110,110);
  x.fillStyle='#9fb4d8'; x.font='500 15px "Space Grotesk", Arial'; x.fillText('20 vagas acompanhadas',110,136);
  x.fillStyle='rgba(255,255,255,.25)'; x.fillRect(36,170,240,3);
  x.fillStyle='#e879f9'; x.font='600 14px "Space Grotesk", Arial'; x.fillText('kayla.app.br',36,196);
  x.fillStyle='#8b96ad'; x.font='600 12px "Space Grotesk", Arial'; x.fillText('PALETA',320,54);
  const pal=['#f5b942','#e879f9','#4fd8ff','#34d399','#f87171','#1b2b4a'];
  const sel=Math.floor(t/1.2)%pal.length;
  pal.forEach((c,i)=>{ const y=62+i*26;
    x.fillStyle=c; rr(x,320,y,34,22,5); x.fill();
    if(i===sel){ x.strokeStyle='#fff'; x.lineWidth=2; rr(x,318,y-2,38,26,6); x.stroke(); }
    x.fillStyle='#7c88a0'; x.font='500 12px Consolas, monospace'; x.fillText(c.toUpperCase(),362,y+16); });
  x.fillStyle='#6e7a92'; x.font='500 12px "Space Grotesk", Arial'; x.fillText('aguardando aprovação do editor',320,232);
},.24);

TEX.nano=addScreen(512,256,(x,t,W,H)=>{
  x.fillStyle='#12141f'; x.fillRect(0,0,W,H); head(x,W,'CRIATIVOS — VARIAÇÕES','#ffd166');
  const hues=[38,300,190,140,10,220];
  hues.forEach((h,i)=>{ const cx=14+(i%3)*164, cy=42+Math.floor(i/3)*98;
    const g=x.createLinearGradient(cx,cy,cx+150,cy+86);
    g.addColorStop(0,`hsl(${h},60%,32%)`); g.addColorStop(1,`hsl(${(h+40)%360},65%,18%)`);
    x.fillStyle=g; rr(x,cx,cy,150,86,9); x.fill();
    x.fillStyle='rgba(255,255,255,.9)'; x.font='800 30px Unbounded, Arial'; x.fillText('K',cx+14,cy+46);
    x.fillStyle='rgba(255,255,255,.6)'; x.font='600 12px "Space Grotesk", Arial'; x.fillText('VAR '+(i+1),cx+14,cy+68);
    if(i===Math.floor(t/1.1)%6){ x.strokeStyle='#ffd166'; x.lineWidth=2.5; rr(x,cx-2,cy-2,154,90,10); x.stroke(); } });
  x.fillStyle='#6e7a92'; x.font='500 12px "Space Grotesk", Arial'; x.fillText('4 exportados · 2 em teste A/B',14,H-10);
},.24);

TEX.pesq=addScreen(512,256,(x,t,W,H)=>{
  x.fillStyle='#0e1622'; x.fillRect(0,0,W,H); head(x,W,'PESQUISA — FONTES E CONCORRENTES','#7ff0e0');
  const src=[['Marketplace A','#60a5fa',.82],['Marketplace B','#e879f9',.64],
    ['Lojas próprias','#34d399',.93],['Fóruns do setor','#fbbf24',.45]];
  src.forEach(([n,c,v],i)=>{ const y=48+i*34;
    x.fillStyle=c; x.beginPath(); x.arc(22,y+8,6,0,Math.PI*2); x.fill();
    x.fillStyle='#dbe3f0'; x.font='600 14px "Space Grotesk", Arial'; x.fillText(n,38,y+13);
    x.fillStyle='#222b3c'; rr(x,210,y+2,200,12,6); x.fill();
    x.fillStyle=c; rr(x,210,y+2,200*clamp(v+Math.sin(t+i)*.04,0,1),12,6); x.fill();
    x.fillStyle='#8b96ad'; x.font='600 12px "Space Grotesk", Arial'; x.textAlign='right';
    x.fillText(Math.round(v*100)+'%',470,y+13); x.textAlign='left'; });
  x.strokeStyle='rgba(255,255,255,.08)'; x.beginPath(); x.moveTo(14,192); x.lineTo(W-14,192); x.stroke();
  x.fillStyle='#8b96ad'; x.font='600 12px "Space Grotesk", Arial'; x.fillText('share de menções',14,208);
  [.5,.72,.38,.86,.6].forEach((b,i)=>{ const h=(28+Math.sin(t*1.2+i)*4)*b*2.2;
    x.fillStyle=['#60a5fa','#e879f9','#34d399','#fbbf24','#4fd8ff'][i];
    rr(x,180+i*60,244-h,34,h,4); x.fill(); });
},.24);

const LOGS=['[kayla] pedido #1042 sincronizado','[automail] 3 e-mails classificados','[djc] pauta das 21h aprovada',
  '[conselho] relatório de custos gerado','[sentinela] perímetro verificado','[kayla] novo cadastro: loja parceira',
  '[qwen] deploy edge function ok','[nano] 4 criativos exportados'];
TEX.core=addScreen(512,256,(x,t,W,H)=>{
  x.fillStyle='#0f1622'; x.fillRect(0,0,W,H);
  x.textAlign='left'; x.fillStyle='#ffd47e'; x.font='800 19px Unbounded, Arial'; x.fillText('NÚCLEO J.A.R.V.I.S.',16,30);
  [['CPU',.4+.3*Math.sin(t*1.3),'#60a5fa'],['MEM',.55+.15*Math.sin(t*.7+2),'#e879f9'],
   ['REDE',.3+.25*Math.abs(Math.sin(t*2.1)),'#34d399']]
  .forEach(([n,v,c],i)=>{ const y=52+i*30;
    x.fillStyle='#8b96ad'; x.font='600 14px "Space Grotesk", Arial'; x.fillText(n,16,y+12);
    x.fillStyle='#232b3b'; rr(x,64,y,W-140,14,7); x.fill();
    x.fillStyle=c; rr(x,64,y,(W-140)*clamp(v,0,1),14,7); x.fill();
    x.fillStyle='#e9edf5'; x.fillText(Math.round(v*100)+'%',W-64,y+12); });
  x.strokeStyle='rgba(255,255,255,.08)'; x.beginPath(); x.moveTo(16,150); x.lineTo(W-16,150); x.stroke();
  x.font='500 14px Consolas, monospace';
  for(let i=0;i<4;i++){ const li=(Math.floor(t/1.6)+i)%LOGS.length;
    x.fillStyle=i===3?'#34d399':'#9aa5ba'; x.fillText(LOGS[li],16,172+i*20); }
},.2);

const TERM=[['OK','#34d399','sync pedidos kayla → supabase'],['INFO','#60a5fa','classificação gmail: 3 rotulados'],
  ['OK','#34d399','webhook whatsapp respondido (212ms)'],['WARN','#fbbf24','fila de e-mails acima do normal'],
  ['INFO','#60a5fa','conselho: votação de custos iniciada'],['OK','#34d399','deploy edge function verify-pix'],
  ['INFO','#60a5fa','djc: manchete das 21h publicada'],['OK','#34d399','backup diário concluído'],
  ['INFO','#60a5fa','sentinela: ronda em andamento'],['OK','#34d399','42 testes unitários passando']];
TEX.term=addScreen(512,256,(x,t,W,H)=>{
  x.fillStyle='#0a0e15'; x.fillRect(0,0,W,H);
  x.fillStyle='#131a26'; x.fillRect(0,0,W,28);
  x.textAlign='left'; x.fillStyle='#9aa5ba'; x.font='600 14px Consolas, monospace';
  x.fillText('jarvis@core: ~/agentes — tail -f',12,19);
  x.font='500 14px Consolas, monospace';
  const st=Math.floor(t/.9);
  for(let i=0;i<8;i++){ const idx=(st+i)%TERM.length,[lv,c,m]=TERM[idx];
    const d=new Date(Date.now()-(8-i)*4200);
    const ts=d.toLocaleTimeString('pt-BR',{hour:'2-digit',minute:'2-digit',second:'2-digit'});
    const y=52+i*22;
    x.fillStyle='#4a5568'; x.fillText(ts,12,y); x.fillStyle=c; x.fillText('['+lv+']',86,y);
    x.fillStyle='#c6cede'; x.fillText(m,150,y); }
  if(Math.floor(t*2)%2===0){ x.fillStyle='#34d399'; x.fillRect(12,232,9,15); }
  x.fillStyle='#6e7a92'; x.font='500 13px "Space Grotesk", Arial';
  x.fillText(`fila: 3 tarefas · latência 42ms · ${AGENTES.length} agentes`,30,244);
},.18);

TEX.chart=addScreen(512,256,(x,t,W,H)=>{
  x.fillStyle='#0f1626'; x.fillRect(0,0,W,H);
  x.textAlign='left'; x.fillStyle='#ffd47e'; x.font='800 18px Unbounded, Arial'; x.fillText('KAYLA · ANALYTICS',16,28);
  [['VISITAS','1.284','#60a5fa'],['CONVERSÃO','2,1%','#e879f9'],['RECEITA',PAINEL_KAYLA.receita,'#34d399']]
  .forEach(([l,v,c],i)=>{ const cx=16+i*162;
    rr(x,cx,42,150,44,9); x.fillStyle='rgba(255,255,255,.05)'; x.fill();
    x.strokeStyle=c; x.lineWidth=1.5; rr(x,cx,42,150,44,9); x.stroke();
    x.fillStyle='#8b96ad'; x.font='600 11px "Space Grotesk", Arial'; x.fillText(l,cx+10,58);
    x.fillStyle='#f2f5fa'; x.font='700 19px "Space Grotesk", Arial'; x.fillText(v,cx+10,80); });
  const d=PAINEL_KAYLA.grafico,mx=Math.max(...d,1);
  const pts=d.map((v,i)=>[24+(W-48)*i/(d.length-1),200-95*v/mx+Math.sin(t*1.2+i)*1.4]);
  const ag=x.createLinearGradient(0,100,0,205);
  ag.addColorStop(0,'rgba(52,211,153,.42)'); ag.addColorStop(1,'rgba(52,211,153,0)');
  x.beginPath(); smoothPath(x,pts); x.lineTo(pts[pts.length-1][0],205); x.lineTo(pts[0][0],205);
  x.closePath(); x.fillStyle=ag; x.fill();
  x.beginPath(); smoothPath(x,pts); x.strokeStyle='#34d399'; x.lineWidth=3.5;
  x.shadowColor='#34d399'; x.shadowBlur=10; x.stroke(); x.shadowBlur=0;
  const lp=pts[pts.length-1],pu=.5+.5*Math.sin(t*3);
  x.strokeStyle=`rgba(52,211,153,${1-pu})`; x.lineWidth=2;
  x.beginPath(); x.arc(lp[0],lp[1],5+pu*9,0,Math.PI*2); x.stroke();
  x.fillStyle='#a7f3d0'; x.beginPath(); x.arc(lp[0],lp[1],4,0,Math.PI*2); x.fill();
  x.fillStyle='#6e7a92'; x.font='500 12px "Space Grotesk", Arial';
  x.fillText('receita diária · '+PAINEL_KAYLA.periodo,16,236);
},.22);

TEX.metrics=addScreen(512,256,(x,t,W,H)=>{
  x.fillStyle='#101724'; x.fillRect(0,0,W,H); head(x,W,'MÉTRICAS DA OPERAÇÃO','#60a5fa');
  const cards=[['SITE',`${PAINEL_KAYLA.site.atual}/${PAINEL_KAYLA.site.meta}`,'#60a5fa'],
    ['APP',`${PAINEL_KAYLA.app.atual}/${PAINEL_KAYLA.app.meta}`,'#f5b942'],
    ['CADASTROS',`${PAINEL_KAYLA.cadastros.atual}/${PAINEL_KAYLA.cadastros.meta}`,'#e879f9'],
    ['PLANOS',String(PAINEL_KAYLA.planosAtivos),'#34d399']];
  cards.forEach(([l,v,c],i)=>{ const cx=12+(i%2)*248, cy=42+Math.floor(i/2)*62;
    x.fillStyle='#18202e'; rr(x,cx,cy,236,52,9); x.fill();
    x.fillStyle=c; rr(x,cx,cy,4,52,2); x.fill();
    x.fillStyle='#8b96ad'; x.font='600 12px "Space Grotesk", Arial'; x.fillText(l,cx+14,cy+20);
    x.fillStyle='#f2f5fa'; x.font='700 24px "Space Grotesk", Arial'; x.fillText(v,cx+14,cy+44); });
  x.fillStyle='#8b96ad'; x.font='600 12px "Space Grotesk", Arial'; x.fillText('throughput por hora',12,186);
  for(let i=0;i<16;i++){ const h=14+Math.abs(Math.sin(t*.9+i*.6))*40;
    x.fillStyle=i%4===0?'#4fd8ff':'#2f4763'; rr(x,12+i*30,240-h,20,h,4); x.fill(); }
},.24);