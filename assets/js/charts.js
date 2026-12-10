/* ═══════════════════════════════════════════════════════════════════
   MB Adviesgroep — Grafieken (inline SVG, print-vast, geen libraries)
   Alle grafieken werken in viewBox-eenheden ≈ px op een A4 van 794px.
   ═══════════════════════════════════════════════════════════════════ */

const LABEL_COLORS = {
  'A++++':'#005C2E','A+++':'#006B35','A++':'#007A3D','A+':'#008C45',
  'A':'#00A651','B':'#50B848','C':'#BED730','D':'#FFE100','E':'#FDB913','F':'#F37021','G':'#E2231A'
};
const LABEL_DARK_TEXT = { 'C':1, 'D':1, 'E':1 };
const CH = {
  ink:'#0F1F29', ink3:'#52616B', ink4:'#85939C', rule:'#D2DBE0', hair:'#E4EAED',
  petrol:'#0E3B53', blue:'#1B597B', sky:'#DCE8EF', mist:'#F1F5F7',
  signal:'#D9622F', leaf:'#1E7A4F', leafTint:'#E3F1E9', amber:'#C98A00', red:'#A33A2B',
  fontD:"'Archivo','MB Plex',system-ui,sans-serif", fontB:"'MB Plex','IBM Plex Sans',system-ui,sans-serif"
};
let _chartSeq = 0;
const _cid = p => p + (++_chartSeq);
const _t = (x,y,txt,o={}) => `<text x="${x}" y="${y}" font-family="${o.d?CH.fontD:CH.fontB}" font-size="${o.s||9}" font-weight="${o.w||400}" fill="${o.c||CH.ink3}" text-anchor="${o.a||'start'}"${o.ls?` letter-spacing="${o.ls}"`:''}${o.st?` font-stretch="${o.st}"`:''}>${txt}</text>`;
const _labelTextColor = l => LABEL_DARK_TEXT[l] ? '#2A2200' : '#FFFFFF';

/* Ronde "nette" as-stappen */
function _niceStep(span, target){
  const raw = span / Math.max(1,target);
  const p = Math.pow(10, Math.floor(Math.log10(raw||1)));
  const m = raw / p;
  return (m < 1.5 ? 1 : m < 3 ? 2 : m < 7 ? 5 : 10) * p;
}
const _kEur = v => { const a=Math.abs(v); const s=v<0?'−':''; return a>=1000 ? s+'€ '+(a/1000).toLocaleString('nl-NL',{maximumFractionDigits:a>=10000?0:1})+'k' : s+'€ '+Math.round(a); };

/* ─── 1. Energielabel-ladder, verticaal (cover) ───────────────────────
   Gestapelde pijlen zoals op het officiële label, beste klasse bovenaan. */
function chartLabelStack(labels, huidigIdx, streefIdx, opts){
  opts = opts || {};
  if(!Array.isArray(labels) || !labels.length) return '';
  const hasH = Number.isFinite(Number(huidigIdx)), hasS = Number.isFinite(Number(streefIdx));
  const list = labels.slice().reverse();               // A++++ … G
  const n = list.length, bh = opts.bh || 21, gap = opts.gap || 4;
  const minW = opts.minW || 92, maxW = opts.maxW || 232, tip = 11;
  const W = opts.w || 360, H = n*(bh+gap) - gap;
  const rows = list.map((l,i) => {
    const y = i*(bh+gap);
    const w = minW + (maxW-minW) * (i/(n-1));
    const idx = labels.length-1-i;
    const isH = hasH && idx === Number(huidigIdx), isS = hasS && idx === Number(streefIdx);
    const inRange = hasH && hasS && idx >= Number(huidigIdx) && idx <= Number(streefIdx);
    const dim = (hasH && hasS) ? (inRange ? 1 : (opts.onDark?0.42:0.32)) : 1;
    const pts = `0,${y} ${w},${y} ${w+tip},${y+bh/2} ${w},${y+bh} 0,${y+bh}`;
    let marker = '';
    if(isH || isS){
      const mx = maxW + tip + 26;
      const col = isS ? (opts.onDark?'#3FBF7F':CH.leaf) : (opts.onDark?'#FFFFFF':CH.ink);
      const tcol = (opts.onDark&&!isS) ? CH.petrol : '#fff';
      const txt = isS ? (opts.streefTxt||'Na uitvoering') : (opts.huidigTxt||'Huidig');
      marker = `<line x1="${w+tip+4}" y1="${y+bh/2}" x2="${mx-2}" y2="${y+bh/2}" stroke="${col}" stroke-width="1" stroke-dasharray="${isS?'0':'2,2'}"/>
        <polygon points="${mx},${y+bh/2} ${mx+12},${y-2} ${mx+70},${y-2} ${mx+70},${y+bh+2} ${mx+12},${y+bh+2}" fill="${col}"/>
        ${_t(mx+42,y+bh/2+5.5,esc(l),{d:1,s:15,w:800,c:tcol,a:'middle'})}
        ${_t(mx+78,y+bh/2+4.5,txt,{s:12,w:600,c:opts.onDark?'#fff':col})}`;
    }
    return `<g opacity="${dim}"><polygon points="${pts}" fill="${LABEL_COLORS[l]||'#888'}"/>
      ${_t(9,y+bh/2+5,esc(l),{d:1,s:13,w:800,c:_labelTextColor(l)})}</g>${marker}`;
  }).join('');
  return `<svg class="chart" viewBox="0 -4 ${W} ${H+8}" width="100%" role="img" aria-label="Energielabel ${hasH?esc(labels[huidigIdx]):''} naar ${hasS?esc(labels[streefIdx]):''}">${rows}</svg>`;
}

/* ─── 2. Energielabel-ladder, horizontaal (energiepagina) ──────────── */
function chartLabelRow(labels, huidig, streef){
  if(!Array.isArray(labels)||!labels.length||!Number.isFinite(Number(huidig))||!Number.isFinite(Number(streef))){
    return '<div class="chart-empty">Labeltraject niet meegenomen in deze indicatieve berekening.</div>';
  }
  huidig=Number(huidig); streef=Number(streef);
  const W=686, n=labels.length, gap=3, cw=(W-gap*(n-1))/n, top=34, h=34;
  const cx=i=>i*(cw+gap)+cw/2;
  const cells = labels.map((l,i)=>{
    const x=i*(cw+gap), inPath=i>=huidig&&i<=streef;
    const pts=`${x},${top} ${x+cw-6},${top} ${x+cw},${top+h/2} ${x+cw-6},${top+h} ${x},${top+h} ${x+6},${top+h/2}`;
    return `<polygon points="${pts}" fill="${LABEL_COLORS[l]||'#888'}" opacity="${inPath?1:.26}"/>
      ${_t(cx(i)+1,top+h/2+4.5,esc(l),{d:1,s:l.length>2?10.5:13,w:800,c:inPath?_labelTextColor(l):'#fff',a:'middle'})}`;
  }).join('');
  const x1=cx(huidig), x2=cx(streef), ay=top-14;
  const arc = streef>huidig ? `<path d="M${x1},${top-3} C${x1},${ay-8} ${x2},${ay-8} ${x2},${top-6}" fill="none" stroke="${CH.ink}" stroke-width="1.2"/>
     <polygon points="${x2-4},${top-10} ${x2+4},${top-10} ${x2},${top-3}" fill="${CH.ink}"/>
     ${_t((x1+x2)/2,ay-6,(streef-huidig)+' labelstap'+(streef-huidig===1?'':'pen'),{s:9.5,w:600,c:CH.ink,a:'middle'})}` : '';
  const tag=(i,txt,col)=>`${_t(cx(i),top+h+16,txt,{s:9.5,w:600,c:col,a:'middle'})}`;
  return `<svg class="chart" viewBox="0 0 ${W} ${top+h+22}" width="100%">${arc}${cells}${tag(huidig,'Huidig',CH.ink)}${tag(streef,'Na uitvoering',CH.leaf)}</svg>`;
}

/* ─── 3. Halve-cirkel meter voor de dossierbeoordeling ──────────────── */
function chartGauge(score){
  const s=Number(score); const ok=Number.isFinite(s);
  const W=220,H=124,cx=110,cy=108,r=90,sw=13;
  const pt=(f,rr)=>{const a=Math.PI*(1-f);return [cx+Math.cos(a)*(rr||r), cy-Math.sin(a)*(rr||r)];};
  const arc=(f0,f1,col,w)=>{const [x0,y0]=pt(f0),[x1,y1]=pt(f1);return `<path d="M${x0},${y0} A${r},${r} 0 0 1 ${x1},${y1}" fill="none" stroke="${col}" stroke-width="${w||sw}"/>`;};
  const v=ok?Math.max(0,Math.min(100,s))/100:0;
  const col=!ok?CH.ink4:s>=65?CH.leaf:s>=50?CH.amber:CH.red;
  const track=arc(0,1,'#DDE6EB');
  const val=ok&&v>0?arc(0,v,col):'';
  const ticks=[50,65,80].map(t=>{const [x0,y0]=pt(t/100,r-sw/2-1),[x1,y1]=pt(t/100,r+sw/2+1);return `<line x1="${x0}" y1="${y0}" x2="${x1}" y2="${y1}" stroke="#fff" stroke-width="2"/>`;}).join('');
  const [ex,ey]=pt(v,r);
  const lbl=[0,100].map(t=>{const [x,y]=pt(t/100,r);return _t(x,y+16,t,{s:8.5,c:CH.ink4,a:'middle'});}).join('');
  return `<svg class="chart gauge" viewBox="0 0 ${W} ${H}" width="100%" role="img" aria-label="Score ${ok?Math.round(s):'onbekend'} van 100">${track}${val}${ticks}
    ${ok?`<circle cx="${ex}" cy="${ey}" r="8.5" fill="#fff" stroke="${col}" stroke-width="3"/>`:''}${lbl}
    ${_t(cx,cy-18,ok?String(Math.round(s)):'—',{d:1,s:40,w:750,c:CH.petrol,a:'middle'})}
    ${_t(cx,cy-1,'van 100',{s:10,c:CH.ink3,a:'middle'})}</svg>`;
}

/* ─── 4. Cumulatieve kasstroom met break-even ───────────────────────── */
function chartCashflow(values, breakEven, opts){
  opts=opts||{};
  values=(values||[]).map(Number).filter(Number.isFinite);
  if(values.length<2) return '<div class="chart-empty">Onvoldoende brondata voor een kasstroomverloop.</div>';
  const W=opts.w||686,H=opts.h||190,pl=52,pr=10,pt=14,pb=26,iw=W-pl-pr,ih=H-pt-pb;
  let min=Math.min(0,...values), max=Math.max(0,...values);
  const step=_niceStep(max-min,4); min=Math.floor(min/step)*step; max=Math.ceil(max/step)*step; if(max===min) max=min+step;
  const y=v=>pt+ih-((v-min)/(max-min))*ih, n=values.length, bw=iw/n;
  const grid=[]; for(let g=min; g<=max+1e-9; g+=step){ grid.push(`<line x1="${pl}" y1="${y(g)}" x2="${W-pr}" y2="${y(g)}" stroke="${g===0?CH.ink:CH.hair}" stroke-width="${g===0?1:.8}"/>${_t(pl-7,y(g)+3,_kEur(g),{s:8.5,c:CH.ink3,a:'end'})}`); }
  const bars=values.map((v,i)=>{const x=pl+i*bw+bw*.18,w=bw*.64,y0=y(0),y1=y(v);return `<rect x="${x}" y="${Math.min(y0,y1)}" width="${w}" height="${Math.max(1,Math.abs(y1-y0))}" fill="${v<0?'#4F7D99':CH.leaf}"/>`;}).join('');
  const xl=values.map((_,i)=>(i%(n>12?2:1)===0||i===n-1)?_t(pl+i*bw+bw/2,H-9,i===0?'Start':String(i),{s:8.5,c:CH.ink3,a:'middle'}):'').join('');
  let be='';
  const bi=Number(breakEven);
  if(Number.isFinite(bi)&&bi>0&&bi<n){
    const bx=pl+bi*bw+bw/2;
    const left=bx>pl+iw*0.6, tx=left?bx-99:bx+5;
    be=`<line x1="${bx}" y1="${pt}" x2="${bx}" y2="${H-pb}" stroke="${CH.signal}" stroke-width="1.2" stroke-dasharray="3,2"/>
      <rect x="${tx}" y="${y(min)-24}" width="94" height="18" rx="2" fill="${CH.signal}"/>${_t(tx+47,y(min)-11.5,'Break-even jaar '+bi,{s:9,w:600,c:'#fff',a:'middle'})}`;
  }
  const last=values[n-1];
  const endLbl=`${_t(pl+(n-1)*bw+bw/2,y(last)+(last>=0?-5:12),_kEur(last),{s:9,w:700,c:last>=0?CH.leaf:CH.ink,a:'middle'})}`;
  return `<svg class="chart" viewBox="0 0 ${W} ${H}" width="100%">${grid.join('')}${bars}${be}${endLbl}${xl}</svg>`;
}

/* ─── 5. Rendementsmatrix: TVT × jaarlijks voordeel × investering ───── */
function chartMeasureMatrix(ms, opts){
  opts=opts||{};
  const pts=ms.map((m,i)=>({i:i+1,tvt:Number(m.tvt)||0,val:Number(m.total_financial_benefit_year!=null?m.total_financial_benefit_year:((Number(m.bes)||0)+(Number(m.opwek)||0)))||0,capex:Number(m.capex)||0,tier:m.priority_tier||3}))
    .filter(p=>p.tvt>0&&p.val>0);
  if(pts.length<2) return '<div class="chart-empty">Te weinig maatregelen met investering én besparing voor een rendementsmatrix.</div>';
  const W=opts.w||330,H=opts.h||214,pl=44,pr=12,pt=20,pb=30,iw=W-pl-pr,ih=H-pt-pb;
  const xmax=Math.max(20,Math.ceil(Math.max(...pts.map(p=>p.tvt))/5)*5);
  const ystep=_niceStep(Math.max(...pts.map(p=>p.val)),4); const ymax=Math.ceil(Math.max(...pts.map(p=>p.val))*1.15/ystep)*ystep;
  const x=v=>pl+(Math.min(v,xmax)/xmax)*iw, y=v=>pt+ih-(v/ymax)*ih;
  const cmax=Math.max(...pts.map(p=>p.capex),1);
  const rr=c=>5+Math.sqrt(c/cmax)*13;
  const tierCol={1:CH.leaf,2:CH.leaf,3:CH.blue,4:CH.amber,5:CH.red};
  const quick=`<rect x="${pl}" y="${pt}" width="${x(10)-pl}" height="${ih}" fill="${CH.leafTint}" opacity=".7"/>${_t(pl+2,pt-7,'Binnen 10 jaar terugverdiend',{s:8.5,w:600,c:CH.leaf})}`;
  const gx=[];for(let v=0;v<=xmax;v+=5){gx.push(`<line x1="${x(v)}" y1="${pt}" x2="${x(v)}" y2="${pt+ih}" stroke="${CH.hair}" stroke-width=".8"/>${_t(x(v),H-16,v,{s:8.5,c:CH.ink3,a:'middle'})}`);}
  const gy=[];for(let v=0;v<=ymax+1e-9;v+=ystep){gy.push(`<line x1="${pl}" y1="${y(v)}" x2="${pl+iw}" y2="${y(v)}" stroke="${CH.hair}" stroke-width=".8"/>${_t(pl-6,y(v)+3,_kEur(v),{s:8.5,c:CH.ink3,a:'end'})}`);}
  const dots=pts.sort((a,b)=>b.capex-a.capex).map(p=>{const r=rr(p.capex),c=tierCol[p.tier]||CH.blue;return `<circle cx="${x(p.tvt)}" cy="${y(p.val)}" r="${r}" fill="${c}" fill-opacity=".18" stroke="${c}" stroke-width="1.4"/>${_t(x(p.tvt),y(p.val)+3.5,p.i,{d:1,s:10,w:700,c:c,a:'middle'})}`;}).join('');
  return `<svg class="chart" viewBox="0 0 ${W} ${H}" width="100%">${quick}${gx.join('')}${gy.join('')}
    <line x1="${pl}" y1="${pt+ih}" x2="${pl+iw}" y2="${pt+ih}" stroke="${CH.ink}" stroke-width="1"/>
    ${dots}${_t(pl+iw/2,H-3,'Terugverdientijd (jaar)',{s:8.5,w:600,c:CH.ink3,a:'middle'})}
    <text transform="translate(10 ${pt+ih/2}) rotate(-90)" font-family="${CH.fontB}" font-size="8.5" font-weight="600" fill="${CH.ink3}" text-anchor="middle">Voordeel per jaar</text></svg>`;
}

/* ─── 6. Risico-heatmap kans × impact ───────────────────────────────── */
function chartRiskHeat(risks){
  const W=264,H=238,pl=60,pt=8,cs=64,pb=34;
  const fill=(k,i)=>{const s=k*i;return s>=6?'#F3D3CC':s>=3?'#F8EACB':'#DDEEE3';};
  let cells='';
  for(let k=1;k<=3;k++)for(let i=1;i<=3;i++){cells+=`<rect x="${pl+(i-1)*cs+1}" y="${pt+(3-k)*cs+1}" width="${cs-2}" height="${cs-2}" fill="${fill(k,i)}"/>`;}
  const groups={};
  risks.forEach((r,idx)=>{const key=r.kansN+'-'+r.impactN;(groups[key]=groups[key]||[]).push(idx+1);});
  let dots='';
  Object.keys(groups).forEach(key=>{const [k,i]=key.split('-').map(Number);const list=groups[key];
    list.forEach((nr,j)=>{const per=Math.min(list.length,3);const col=j%3,row=Math.floor(j/3);
      const cx=pl+(i-1)*cs+cs/2+(col-(per-1)/2)*20, cy=pt+(3-k)*cs+cs/2+(row-(Math.ceil(list.length/3)-1)/2)*20;
      dots+=`<circle cx="${cx}" cy="${cy}" r="9" fill="${CH.ink}"/>${_t(cx,cy+3.5,nr,{d:1,s:10,w:700,c:'#fff',a:'middle'})}`;});});
  const lv=['Laag','Middel','Hoog'];
  const xl=lv.map((l,i)=>_t(pl+i*cs+cs/2,pt+3*cs+14,l,{s:8.5,c:CH.ink3,a:'middle'})).join('');
  const yl=lv.map((l,k)=>_t(pl-6,pt+(2-k)*cs+cs/2+3,l,{s:8.5,c:CH.ink3,a:'end'})).join('');
  return `<svg class="chart" viewBox="0 0 ${W} ${H}" width="100%">${cells}${dots}${xl}${yl}
    ${_t(pl+1.5*cs,H-4,'Impact',{s:9,w:600,c:CH.ink,a:'middle'})}
    <text transform="translate(9 ${pt+1.5*cs}) rotate(-90)" font-family="${CH.fontB}" font-size="9" font-weight="600" fill="${CH.ink}" text-anchor="middle">Kans</text></svg>`;
}

/* ─── 7. CO₂ scope 1/2 vóór en na ───────────────────────────────────── */
function chartScopeColumns(voor,na){
  const W=320,H=150,pl=36,pt=20,pb=30,ih=H-pt-pb,bw=62;
  const max=Math.max(voor.tot,na.tot)||1;
  const step=_niceStep(max,4), top=Math.ceil(max*1.1/step)*step;
  const y=v=>pt+ih-(v/top)*ih;
  const nl=v=>num1(v);
  const grid=[];for(let g=0;g<=top+1e-9;g+=step){grid.push(`<line x1="${pl}" y1="${y(g)}" x2="${W-8}" y2="${y(g)}" stroke="${g===0?CH.ink:CH.hair}" stroke-width="${g===0?1:.8}"/>${_t(pl-6,y(g)+3,nl(g),{s:8.5,c:CH.ink3,a:'end'})}`);}
  const col=(xc,o,lbl)=>{const split=Number.isFinite(Number(o.s1))&&Number.isFinite(Number(o.s2))&&(Number(o.s1)+Number(o.s2))>0;
    const base=y(0);
    if(!split){const th=(Number(o.tot)/top)*ih;return `<rect x="${xc-bw/2}" y="${base-th}" width="${bw}" height="${th}" fill="${CH.blue}"/>
      ${_t(xc,base-th-6,nl(o.tot)+' t',{d:1,s:11,w:700,c:CH.ink,a:'middle'})}${_t(xc,H-12,lbl,{s:9,w:600,c:CH.ink3,a:'middle'})}`;}
    const s1h=(Number(o.s1)/top)*ih,s2h=(Number(o.s2)/top)*ih;
    return `<rect x="${xc-bw/2}" y="${base-s1h}" width="${bw}" height="${s1h}" fill="${CH.petrol}"/>
      <rect x="${xc-bw/2}" y="${base-s1h-s2h}" width="${bw}" height="${s2h}" fill="#6E9AB4"/>
      ${_t(xc,base-s1h-s2h-6,nl(o.tot)+' t',{d:1,s:11,w:700,c:CH.ink,a:'middle'})}
      ${_t(xc,H-12,lbl,{s:9,w:600,c:CH.ink3,a:'middle'})}`;};
  const x1=pl+62,x2=pl+182;
  const pct=voor.tot>0?Math.round((voor.tot-na.tot)/voor.tot*100):0;
  const arrow=`<path d="M${x1+bw/2+6},${y(voor.tot)} L${x2-bw/2-6},${y(na.tot)-4}" stroke="${CH.leaf}" stroke-width="1.4" fill="none" marker-end="url(#coa)"/>
    ${_t((x1+x2)/2+10,(y(voor.tot)+y(na.tot))/2-2,'−'+pct+'%',{d:1,s:13,w:800,c:CH.leaf,a:'start'})}`;
  const leg=`<rect x="${W-84}" y="${pt}" width="9" height="9" fill="${CH.petrol}"/>${_t(W-71,pt+8,'Scope 1 (gas)',{s:8.5,c:CH.ink3})}<rect x="${W-84}" y="${pt+15}" width="9" height="9" fill="#6E9AB4"/>${_t(W-71,pt+23,'Scope 2 (stroom)',{s:8.5,c:CH.ink3})}`;
  return `<svg class="chart" viewBox="0 0 ${W} ${H}" width="100%"><defs><marker id="coa" markerWidth="8" markerHeight="8" refX="6" refY="4" orient="auto"><path d="M0,0 L8,4 L0,8 z" fill="${CH.leaf}"/></marker></defs>${grid.join('')}${col(x1,voor,'Vóór')}${col(x2,na,'Na')}${arrow}${leg}</svg>`;
}

/* ─── 8. CO₂-pad (lijn, 15 jaar) ────────────────────────────────────── */
function chartCo2Path(values){
  values=(values||[]).map(Number).filter(Number.isFinite);
  if(values.length<2) return '<div class="chart-empty">Niet meegenomen in deze indicatieve berekening.</div>';
  const W=320,H=150,pl=36,pr=12,pt=20,pb=30,iw=W-pl-pr,ih=H-pt-pb;
  const max=Math.max(...values)||1, step=_niceStep(max,4), top=Math.ceil(max*1.1/step)*step;
  const x=i=>pl+i/(values.length-1)*iw, y=v=>pt+ih-(v/top)*ih;
  const grid=[];for(let g=0;g<=top+1e-9;g+=step){grid.push(`<line x1="${pl}" y1="${y(g)}" x2="${W-pr}" y2="${y(g)}" stroke="${g===0?CH.ink:CH.hair}" stroke-width="${g===0?1:.8}"/>${_t(pl-6,y(g)+3,num1(g),{s:8.5,c:CH.ink3,a:'end'})}`);}
  const line=values.map((v,i)=>(i?'L':'M')+x(i)+','+y(v)).join(' ');
  const area=line+` L${x(values.length-1)},${y(0)} L${x(0)},${y(0)} Z`;
  const xl=values.map((_,i)=>(i%3===0||i===values.length-1)?_t(x(i),H-12,i===0?'Nu':'jaar '+i,{s:8.5,c:CH.ink3,a:'middle'}):'').join('');
  const L=values.length-1;
  return `<svg class="chart" viewBox="0 0 ${W} ${H}" width="100%">${grid.join('')}<path d="${area}" fill="${CH.leafTint}"/>
    <path d="${line}" fill="none" stroke="${CH.leaf}" stroke-width="2" stroke-linejoin="round"/>
    <circle cx="${x(0)}" cy="${y(values[0])}" r="3.5" fill="${CH.petrol}"/>${_t(x(0)+7,y(values[0])-5,num1(values[0])+' t',{s:9,w:700,c:CH.petrol})}
    <circle cx="${x(L)}" cy="${y(values[L])}" r="3.5" fill="${CH.leaf}"/>${_t(x(L),y(values[L])-8,num1(values[L])+' t',{s:9,w:700,c:CH.leaf,a:'end'})}${xl}</svg>`;
}

/* ─── 9. Energiekosten vóór / na (horizontale balken) ───────────────── */
function chartCostBars(nu, na, opwek){
  nu=Number(nu)||0; na=Math.max(0,Number(na)||0); opwek=Number(opwek)||0;
  if(nu<=0) return '';
  const W=330,H=96,pl=78,pr=70,iw=W-pl-pr,bh=24;
  const x=v=>(v/nu)*iw;
  const row=(yy,lbl,v,col,sub)=>`${_t(pl-8,yy+bh/2+4,lbl,{s:9.5,w:600,c:CH.ink,a:'end'})}<rect x="${pl}" y="${yy}" width="${iw}" height="${bh}" fill="${CH.mist}"/><rect x="${pl}" y="${yy}" width="${Math.max(2,x(v))}" height="${bh}" fill="${col}"/>${_t(pl+Math.max(2,x(v))+6,yy+bh/2+4,eurC(v),{d:1,s:11,w:700,c:CH.ink})}${sub?_t(pl+Math.max(2,x(v))+6,yy+bh/2+15,sub,{s:8,c:CH.ink3}):''}`;
  return `<svg class="chart" viewBox="0 0 ${W} ${H}" width="100%">${row(8,'Nu',nu,CH.petrol)}${row(48,'Na uitvoering',na,CH.leaf,opwek>0?'excl. € '+Math.round(opwek).toLocaleString('nl-NL')+' opwek':'')}</svg>`;
}

/* ─── 10. Financieringsopbouw (waterval) ────────────────────────────── */
function chartWaterfall(steps){
  // steps: [{l, v, type:'total'|'minus'}]
  if(!steps||steps.length<2) return '';
  const W=330,H=170,pl=8,pt=22,pb=34,ih=H-pt-pb,n=steps.length,bw=(W-pl*2)/n;
  const max=Math.max(...steps.map(s=>s.v))||1;
  const y=v=>pt+ih-(v/max)*ih;
  let run=0;
  const bars=steps.map((s,i)=>{
    const xc=pl+i*bw+bw*.2, w=bw*.6; let y0,y1,col;
    if(s.type==='total'){ y0=y(0); y1=y(s.v); run=s.v; col=i===0?CH.petrol:CH.blue; }
    else { y1=y(run); y0=y(run-s.v); run=run-s.v; col=CH.leaf; }
    const top=Math.min(y0,y1);
    return `<rect x="${xc}" y="${top}" width="${w}" height="${Math.max(1.5,Math.abs(y0-y1))}" fill="${col}"/>
      ${_t(xc+w/2,top-6,(s.type==='minus'?'−':'')+eurC(s.v),{d:1,s:10,w:700,c:CH.ink,a:'middle'})}
      ${_t(xc+w/2,H-18,esc(s.l),{s:8.5,w:600,c:CH.ink3,a:'middle'})}${s.l2?_t(xc+w/2,H-7,esc(s.l2),{s:8.5,w:600,c:CH.ink3,a:'middle'}):''}`;
  }).join('');
  return `<svg class="chart" viewBox="0 0 ${W} ${H}" width="100%"><line x1="0" y1="${y(0)}" x2="${W}" y2="${y(0)}" stroke="${CH.ink}" stroke-width="1"/>${bars}</svg>`;
}

/* ─── 11. Inline staafje in tabellen ────────────────────────────────── */
function inlineBar(v, max, col){
  const w = max>0 ? Math.max(2, Math.round((Number(v)||0)/max*100)) : 0;
  return `<span class="ibar"><span style="width:${w}%;background:${col||CH.blue}"></span></span>`;
}

/* ─── 12. Investering versus opbrengst per maatregel ──────────────────── */
const SHARE_COLS=['#0E3B53','#1B597B','#2F7396','#4C8DAE','#73A8C3','#9CC2D6','#BCD6E3','#D6E5EE','#E6EEF2','#EEF3F6'];
function chartShare(ms){
  const ben=m=>Number(m.total_financial_benefit_year!=null?m.total_financial_benefit_year:((Number(m.bes)||0)+(Number(m.opwek)||0)))||0;
  const rows=ms.map((m,i)=>({i:i+1,c:Number(m.capex)||0,b:ben(m)}));
  const C=rows.reduce((a,r)=>a+r.c,0), B=rows.reduce((a,r)=>a+r.b,0);
  if(C<=0||B<=0||rows.length<2) return '';
  const W=686,lw=118,bw=W-lw,bh=26;
  const bar=(y,key,tot,label,sub)=>{let x=lw;return _t(0,y+11,label,{s:10.5,w:600,c:CH.ink})+_t(0,y+23,sub,{s:9,c:CH.ink3})+rows.map((r,k)=>{const w=r[key]/tot*bw;const out=`<rect x="${x}" y="${y}" width="${Math.max(0,w-1.5)}" height="${bh}" fill="${SHARE_COLS[k%SHARE_COLS.length]}"/>`+(w>22?_t(x+w/2,y+bh/2+4,r.i,{d:1,s:10.5,w:700,c:k<5?'#fff':CH.petrol,a:'middle'}):'');x+=w;return out;}).join('');};
  return `<svg class="chart" viewBox="0 0 ${W} ${bh*2+14}" width="100%">${bar(0,'c',C,'Investering',eurC(C))}${bar(bh+14,'b',B,'Voordeel per jaar',eurC(B))}</svg>`;
}
function shareLegend(ms){
  return `<div class="share-leg">${ms.map((m,i)=>`<span><i style="background:${SHARE_COLS[i%SHARE_COLS.length]}"></i><b>${i+1}</b>${esc(m.naam||'')}</span>`).join('')}</div>`;
}

/* ─── 13. Gevoeligheid van de terugverdientijd ──────────────────────── */
function chartSensitivity(capex, jaar, tvtBasis){
  capex=Number(capex)||0; jaar=Number(jaar)||0;
  if(capex<=0||jaar<=0) return '';
  const rows=[
    {l:'Basis',v:Number(tvtBasis)>0?Number(tvtBasis):capex/jaar,base:1},
    {l:'Besparing −10%',v:capex/Math.round(jaar*.9)},
    {l:'Besparing −25%',v:capex/Math.round(jaar*.75)},
    {l:'Investering +15%',v:capex*1.15/jaar},
    {l:'Beide tegenvallers',v:capex*1.15/Math.round(jaar*.75),stress:1}
  ];
  const W=686,lw=132,rw=60,bh=18,gap=8,iw=W-lw-rw;
  const max=Math.max(...rows.map(r=>r.v))*1.02;
  const H=rows.length*(bh+gap)+6;
  const base=rows[0].v, bx=lw+base/max*iw;
  return `<svg class="chart" viewBox="0 0 ${W} ${H}" width="100%">${rows.map((r,i)=>{const y=i*(bh+gap);const w=r.v/max*iw;const col=r.base?CH.petrol:r.stress?CH.red:'#7FA6BC';
    return `${_t(0,y+bh/2+4,r.l,{s:10.5,w:r.base?700:500,c:CH.ink})}<rect x="${lw}" y="${y}" width="${w}" height="${bh}" fill="${col}"/>${_t(lw+w+7,y+bh/2+4,num1(r.v)+' jr',{d:1,s:11,w:700,c:r.stress?CH.red:CH.petrol})}`;}).join('')}
    <line x1="${bx}" y1="-2" x2="${bx}" y2="${H-4}" stroke="${CH.ink}" stroke-width="1" stroke-dasharray="2,2"/></svg>`;
}

/* ─── 14. Prestatie × onderbouwing (kwadrant) ───────────────────────── */
function chartQuadrant(P, O, opts){
  opts=opts||{};
  const S=opts.s||210, pl=30, pb=28, pt=8, pr=8, w=S-pl-pr, h=S-pt-pb;
  const x=v=>pl+(v/100)*w, y=v=>pt+h-(v/100)*h;
  const q=(x0,y0,x1,y1,c)=>`<rect x="${x(x0)}" y="${y(y1)}" width="${x(x1)-x(x0)}" height="${y(y0)-y(y1)}" fill="${c}"/>`;
  const lbl=(vx,vy,t,c,a)=>_t(x(vx),y(vy),t,{s:opts.small?8:9,w:600,c,a:a||'middle'});
  const ok=Number.isFinite(Number(P))&&Number.isFinite(Number(O));
  return `<svg class="chart" viewBox="0 0 ${S} ${S}" width="100%">
    ${q(0,0,40,100,'#F6E3DF')}${q(40,60,60,100,'#F8EBCB')}${q(40,0,60,60,'#ECEFF1')}${q(60,60,100,100,'#DDEEE3')}${q(60,0,100,60,'#E4EEF3')}
    ${lbl(20,48,'Aanvullen',CH.red)}${_t(x(50),y(90),'Kansrijk',{s:7.5,w:600,c:CH.amber,a:'middle'})}${lbl(80,82,'Sterk',CH.leaf)}${_t(x(50),y(30),'Beperkt',{s:7.5,w:600,c:CH.ink4,a:'middle'})}${lbl(80,28,'Beperkt effect',CH.blue)}
    <line x1="${x(40)}" y1="${pt}" x2="${x(40)}" y2="${pt+h}" stroke="#fff" stroke-width="2"/><line x1="${x(60)}" y1="${pt}" x2="${x(60)}" y2="${pt+h}" stroke="#fff" stroke-width="2"/><line x1="${x(40)}" y1="${y(60)}" x2="${pl+w}" y2="${y(60)}" stroke="#fff" stroke-width="2"/>
    ${[0,40,60,100].map(v=>_t(x(v),S-pb+12,v,{s:8,c:CH.ink4,a:'middle'})).join('')}${[0,60,100].map(v=>_t(pl-5,y(v)+3,v,{s:8,c:CH.ink4,a:'end'})).join('')}
    ${_t(pl+w/2,S-3,'Onderbouwing',{s:9,w:600,c:CH.ink,a:'middle'})}
    <text transform="translate(9 ${pt+h/2}) rotate(-90)" font-family="${CH.fontB}" font-size="9" font-weight="600" fill="${CH.ink}" text-anchor="middle">Prestatie</text>
    ${ok?`<circle cx="${x(O)}" cy="${y(P)}" r="9" fill="${CH.petrol}" stroke="#fff" stroke-width="2.5"/><circle cx="${x(O)}" cy="${y(P)}" r="3" fill="#fff"/>`:''}
  </svg>`;
}

/* ─── 15. Primaire-energiereductie t.o.v. taxonomiedrempel ──────────── */
function chartPedBand(ped){
  const W=686,H=70,pl=0,pr=0,top=26,bh=16,iw=W-pl-pr, max=80;
  const x=v=>pl+Math.min(v,max)/max*iw;
  const thr=30;
  let band='';
  if(ped){
    const lo=ped.min, hi=ped.max==null?Math.max(lo,max):ped.max;
    const col=lo>=thr?CH.leaf:(hi>=thr?CH.amber:CH.red);
    band = lo===hi
      ? `<rect x="${x(0)}" y="${top}" width="${x(lo)-x(0)}" height="${bh}" fill="${col}"/>${_t(x(lo)+6,top+12,lo+'%',{d:1,s:12,w:700,c:col})}`
      : `<rect x="${x(0)}" y="${top}" width="${x(lo)-x(0)}" height="${bh}" fill="${col}"/><rect x="${x(lo)}" y="${top}" width="${x(hi)-x(lo)}" height="${bh}" fill="${col}" opacity=".35"/>
         ${_t(x(lo),top-6,lo+'%',{d:1,s:11,w:700,c:col,a:'middle'})}${_t(x(hi),top-6,(ped.max==null?'≥ ':'')+hi+'%',{d:1,s:11,w:700,c:col,a:'middle'})}`;
  }
  const ticks=[0,10,20,30,40,50,60,70,80].map(v=>_t(x(v),top+bh+14,v+'%',{s:8.5,c:CH.ink4,a:v===0?'start':v===80?'end':'middle'})).join('');
  return `<svg class="chart" viewBox="0 0 ${W} ${H}" width="100%"><rect x="${x(0)}" y="${top}" width="${iw}" height="${bh}" fill="${CH.mist}"/>${band}
    <line x1="${x(thr)}" y1="${top-14}" x2="${x(thr)}" y2="${top+bh+4}" stroke="${CH.ink}" stroke-width="1.5"/>
    ${_t(x(thr)-5,top-12+3,'Drempel EU-taxonomie 30%',{s:9,w:600,c:CH.ink,a:'end'})}${ticks}</svg>`;
}

/* ─── 16. Labelsprong (cover): huidig label → streeflabel, groot ───────
   Twee grote labelpijlen in de officiële kleuren; de tussenliggende
   klassen klein op de verbindingslijn, zodat de route zichtbaar is. */
function chartLabelJump(labels, huidigIdx, streefIdx, opts){
  opts=opts||{};
  if(!Array.isArray(labels)||!labels.length) return '';
  const h=Number(huidigIdx), s=Number(streefIdx);
  if(!Number.isFinite(h)||!Number.isFinite(s)) return '';
  const H=labels[h], S=labels[s];
  const W=opts.w||430, bh=opts.bh||96, bw=opts.bw||124, tip=Math.round(bh*0.27), y0=6;
  const big=(x,l)=>{
    const col=LABEL_COLORS[l]||'#888', k=bh/96, fs=Math.round((l.length>3?34:l.length>2?42:l.length>1?54:66)*k);
    return `<polygon points="${x},${y0} ${x+bw},${y0} ${x+bw+tip},${y0+bh/2} ${x+bw},${y0+bh} ${x},${y0+bh}" fill="${col}"/>
      ${_t(x+bw/2+4,y0+bh/2+fs*0.36,esc(l),{d:1,s:fs,w:800,c:_labelTextColor(l),a:'middle',st:'112%'})}`;
  };
  const xA=0, xB=W-bw-tip;
  const mids=[]; const lo=Math.min(h,s), hi=Math.max(h,s);
  for(let i=lo+1;i<hi;i++) mids.push(labels[s>h?i:hi-(i-lo)]);
  const gx0=xA+bw+tip+12, gx1=xB-12, cy=y0+bh/2;
  const sw=opts.sw||26, sh=Math.round(sw*0.77), stip=Math.round(sw*0.27), gap=Math.round(sw*0.22);
  const total=mids.length*(sw+stip)+(mids.length-1)*gap;
  const start=gx0+(gx1-gx0-total)/2;
  const small=mids.map((l,i)=>{const x=start+i*(sw+stip+gap);return `<polygon points="${x},${cy-sh/2} ${x+sw},${cy-sh/2} ${x+sw+stip},${cy} ${x+sw},${cy+sh/2} ${x},${cy+sh/2}" fill="${LABEL_COLORS[l]||'#888'}"/>${_t(x+sw/2+2,cy+sh*0.2,esc(l),{d:1,s:Math.round((l.length>2?7:10)*sw/26),w:800,c:_labelTextColor(l),a:'middle'})}`;}).join('');
  const stappen=Math.abs(s-h);
  const path=mids.length?`<line x1="${xA+bw+tip+8}" y1="${cy}" x2="${xB-8}" y2="${cy}" stroke="${CH.rule}" stroke-width="1.5" stroke-dasharray="2,4"/>`:'';
  const line=mids.length?path:`<line x1="${gx0}" y1="${cy}" x2="${gx1-6}" y2="${cy}" stroke="${CH.ink4}" stroke-width="1.5" stroke-dasharray="3,3"/><polygon points="${gx1},${cy} ${gx1-8},${cy-5} ${gx1-8},${cy+5}" fill="${CH.ink4}"/>`;
  return `<svg class="chart label-jump" viewBox="0 0 ${W} ${bh+44}" width="100%">
    ${big(xA,H)}${big(xB,S)}${line}${small}
    ${_t(xA,bh+y0+26,opts.huidigTxt||'Huidig label',{s:13,w:600,c:CH.ink})}
    ${_t(xB+bw+tip,bh+y0+26,opts.streefTxt||'Na uitvoering',{s:13,w:600,c:CH.leaf,a:'end'})}
    ${stappen?_t((gx0+gx1)/2,cy-sh/2-12,stappen+' labelstap'+(stappen===1?'':'pen'),{s:12,w:600,c:CH.ink3,a:'middle'}):''}
  </svg>`;
}

/* Klein merkteken voor de paginakop: huidig → streeflabel */
function labelMark(labels, huidigIdx, streefIdx, opts){
  opts=opts||{};
  const ac=opts.onDark?'rgba(255,255,255,.55)':CH.ink4;
  if(!Array.isArray(labels)) return '';
  const h=Number(huidigIdx), s=Number(streefIdx);
  if(!Number.isFinite(h)||!Number.isFinite(s)||!labels[h]||!labels[s]) return '';
  const chev=(x,l)=>`<polygon points="${x},0 ${x+26},0 ${x+33},9 ${x+26},18 ${x},18" fill="${LABEL_COLORS[l]||'#888'}"/>${_t(x+14,13,esc(l),{d:1,s:l.length>2?7.5:l.length>1?9:11,w:800,c:_labelTextColor(l),a:'middle'})}`;
  return `<svg class="label-mark" viewBox="0 0 92 18" width="92" height="18" aria-label="Energielabel ${esc(labels[h])} naar ${esc(labels[s])}">${chev(0,labels[h])}<path d="M40 9h12" stroke="${ac}" stroke-width="1.4"/><path d="M50 5.5l4 3.5-4 3.5" fill="none" stroke="${ac}" stroke-width="1.4"/>${chev(59,labels[s])}</svg>`;
}
