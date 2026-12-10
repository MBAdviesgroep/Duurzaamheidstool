/* ═══════════════════════════════════════════════════════════════════
   MB Adviesgroep — Rapportpagina's (A4)
   Alle opmaak via report.css; geen inline-styling behalve datagedreven
   breedtes/kleuren. Alle cijfers komen uit de genormaliseerde dataset
   (normalizeAndValidateReportData) — hier wordt niets herberekend dat
   elders anders staat.
   ═══════════════════════════════════════════════════════════════════ */

const LOGO_SRC = 'assets/img/logo.png';
const LOGO_WHITE_SRC = 'assets/img/logo-white.png';

const CHAPTERS = [
  {id:'samenvatting', t:'Samenvatting'},
  {id:'energie', t:'Energieprestatie'},
  {id:'maatregelen', t:'Maatregelen en volgorde'},
  {id:'financieel', t:'Financiële analyse'},
  {id:'subsidies', t:'Subsidies en regelingen', vervolg:'Financiering en aandachtspunten', pages:2},
  {id:'duurzaamheid', t:'Duurzaamheid en EU-taxonomie'},
  {id:'risico', t:'Risico’s en voorwaarden'},
  {id:'beoordeling', t:'Beoordeling en onderbouwing'},
  {id:'advies', t:'Eindadvies en vervolgstappen'}
];
const SDG_DB={'3':{kleur:'#4C9F38',label:'Gezondheid en welzijn'},'6':{kleur:'#26BDE2',label:'Schoon water'},'7':{kleur:'#FCC30B',label:'Betaalbare en duurzame energie'},'8':{kleur:'#A21942',label:'Waardig werk en economische groei'},'9':{kleur:'#FD6925',label:'Industrie, innovatie en infrastructuur'},'11':{kleur:'#FD9D24',label:'Duurzame steden en gemeenschappen'},'12':{kleur:'#BF8B2E',label:'Verantwoorde consumptie en productie'},'13':{kleur:'#3F7E44',label:'Klimaatactie'},'15':{kleur:'#56C02B',label:'Leven op het land'}};
const chapNo = id => String(CHAPTERS.findIndex(c=>c.id===id)+1).padStart(2,'0');

/* ── Gedeelde bouwstenen ─────────────────────────────────────────── */
function _city(d){
  const adr=String(d.object_adres||'').trim();
  if(!adr) return d.functie?String(d.functie):'';
  const p=adr.split(',');
  return p.length>1?p.slice(1).join(',').trim():adr;
}
function pageTop(d){
  const mark=heeftLabels(d)?labelMark(d.label_pad,d.label_huidig_idx,d.label_streef_idx):'';
  return `<header class="pg-head">
    <img class="pg-logo" src="${LOGO_SRC}" alt="MB Adviesgroep">
    <div class="pg-obj"><b>${esc(d.object_naam||'')}</b>${_city(d)?`<span>${esc(_city(d))}</span>`:''}</div>
    <div class="pg-mark">${mark}</div>
  </header>`;
}
function pageFoot(){
  return `<footer class="page-foot">
    <span>Duurzaamheids- en ESG-dossier, opgesteld door MB Adviesgroep</span>
    <span>Indicatief, input voor de financieringsbeoordeling</span>
    <span class="page-stamp"></span>
  </footer>`;
}
function chap(id, head, lede, vervolg){
  const c=CHAPTERS.find(x=>x.id===id);
  const t=vervolg&&c.vervolg?c.vervolg:c.t;
  return `<div class="chap">
    <div class="chap-k"><span class="chap-no">${chapNo(id)}</span><span class="chap-t">${esc(t)}</span></div>
    <h2 class="page-title">${head||esc(t)}</h2>
    ${lede?`<p class="page-lede">${lede}</p>`:''}
  </div>`;
}
function article(d, id, extraClass, body){
  return `<article class="a4 content ${extraClass||''}" data-chapter="${id}">
    ${pageTop(d)}
    <div class="page-body">${chap(id, body.head, body.lede, /page-cont/.test(extraClass||''))}${body.html}</div>
    ${pageFoot()}
  </article>`;
}
/* Kernzin per hoofdstuk: de conclusie van de pagina als kop. */
const lcFirst=t=>{ t=String(t||''); return /^[A-Z][a-zà-ÿ]/.test(t)?t.charAt(0).toLowerCase()+t.slice(1):t; };
const jaarTxt=v=>num1(v)+' jaar';
const colsFor=n=>({1:1,2:2,3:3,4:4,5:5,6:3,7:4,8:4,9:3,10:5,11:4}[n]||4);
/* Kerncijfer: waarde boven, label eronder, optionele toelichting */
function fig(k){
  const small = /niet|nog niet|n\.v\.t/i.test(String(k.v));
  return `<div class="fig ${k.tone?'tone-'+k.tone:''}">
    <div class="fig-v ${small?'is-text':''} ${/–/.test(String(k.v))?'is-range':''}">${k.v}</div>
    <div class="fig-l">${k.l}</div>
    ${k.s?`<div class="fig-s optional-detail">${k.s}</div>`:''}
  </div>`;
}
function chip(txt, tone){ return `<span class="pill p-${tone||'info'}">${esc(txt)}</span>`; }
function blk(title, inner, cls, aside){
  return `<section class="blk ${cls||''}"><div class="blk-hd"><h3 class="blk-h">${title}</h3>${aside?`<span class="blk-aside">${aside}</span>`:''}</div>${inner}</section>`;
}
const toneOf = s => { s=String(s||'').toLowerCase(); return /hoog|bad|niet van toepassing/.test(s)?'bad':/middel|te controleren|aandacht/.test(s)?'warn':/laag|mogelijk relevant|bewijs aanwezig/.test(s)?'good':'info'; };
const heeftLabels = d => !!(d.huidig_label&&d.streef_label&&Number.isFinite(Number(d.label_huidig_idx))&&Number.isFinite(Number(d.label_streef_idx)));
const jaarVoordeel = d => (d.totale_financiele_opbrengst_jaar!=null?Number(d.totale_financiele_opbrengst_jaar):(Number(d.bes_jaar)||0)+(Number(d.opbrengst_opwek_jaar)||0));

/* ─── COVER ───────────────────────────────────────────────────────── */
function pageCover(d){
  const naam=String(d.object_naam||'Object');
  const adr=String(d.object_adres||'').trim();
  const rest=adr.toLowerCase().startsWith(naam.toLowerCase())?adr.slice(naam.length).replace(/^[\s,]+/,''):adr;
  const size=naam.length>30?'s':naam.length>18?'m':'l';
  const lbl=heeftLabels(d);
  const voordeel=jaarVoordeel(d);
  const co2Ok=!!d._co2_betrouwbaar&&hasVal(d.co2_reductie_pct)&&!d._co2_reductie_onwaarschijnlijk_hoog;
  const figs=[
    {ok:Number(d.capex_totaal)>0, v:eurC(d.capex_totaal), l:'Investering'},
    {ok:voordeel>0, v:eurC(voordeel), l:'Voordeel per jaar', tone:'good'},
    {ok:Number(d.tvt_jaar)>0, v:jrC(d.tvt_jaar), l:'Terugverdientijd'},
    {ok:co2Ok, v:'−'+pctC(d.co2_reductie_pct), l:'CO₂-uitstoot', tone:'good'},
    {ok:!co2Ok&&!!d.ped, v:d.ped?(d.ped.max==null?'≥ '+d.ped.min+'%':d.ped.min===d.ped.max?d.ped.min+'%':d.ped.min+'–'+d.ped.max+'%'):'', l:'Minder primaire energie', tone:'good'}
  ].filter(f=>f.ok).slice(0,4);
  const meta=[['Type',d.functie],['Bouwjaar',d.bouwjaar],['Oppervlakte',d.oppervlakte]].filter(m=>hasVal(m[1]));
  return `<article class="a4 cover ${photoDataUrl?'has-photo':'no-photo'} ${lbl?'has-label':'no-label'}">
    <div class="cv-top">
      ${photoDataUrl?`<img class="cv-photo" src="${photoDataUrl}" alt="">`:`<div class="cv-pattern"></div>`}
      <div class="cv-shade"></div>
      <div class="cv-bar">
        <img class="cv-logo" src="${LOGO_WHITE_SRC}" alt="MB Adviesgroep">
        <div class="cv-date">${esc(d.datum_rapport||'')}</div>
      </div>
      <div class="cv-titles">
        <div class="cv-kicker">Duurzaamheids- en ESG-dossier</div>
        <h1 class="cv-title size-${size}">${esc(naam).replace(/(\S*\d+-\d+\S*)/g,'<span class="nw">$1</span>')}</h1>
        ${rest?`<div class="cv-addr">${esc(rest)}</div>`:''}
      </div>
    </div>
    <div class="cv-main">
      ${lbl?`<div class="cv-label"><div class="cv-k">Energielabel</div>${chartLabelJump(d.label_pad,d.label_huidig_idx,d.label_streef_idx,{w:682,bh:112,bw:178,sw:42})}</div>`:''}
      <div class="cv-verdict"><div class="cv-k">Oordeel</div><p>${esc(d.bankscore_oordeel||'Onvoldoende gegevens voor een oordeel')}</p></div>
    </div>
    ${figs.length?`<div class="cv-figs n${figs.length}">${figs.map(f=>`<div class="cv-fig ${f.tone?'tone-'+f.tone:''}"><div class="cv-fig-v">${f.v}</div><div class="cv-fig-l">${f.l}</div></div>`).join('')}</div>`:''}
    <div class="cv-foot">
      <dl class="cv-meta">${meta.map(m=>`<div><dt>${m[0]}</dt><dd>${esc(m[1])}</dd></div>`).join('')}</dl>
      <span>Vertrouwelijk. Opgesteld door MB Adviesgroep, mbadviesgroep.nl</span>
    </div>
  </article>`;
}

/* ─── 01 SAMENVATTING ─────────────────────────────────────────────── */
function pageBanksamenvatting(d){
  const summaryText=String(d.samenvatting||'Onvoldoende gegevens voor een managementsamenvatting.');
  const punten=arr(d.samenvatting_punten).slice(0,4);
  const lbl=heeftLabels(d);
  const voordeel=jaarVoordeel(d);
  const figs=[
    {ok:Number(d.capex_totaal)>0,v:eurC(d.capex_totaal),l:'Bruto investering',s:arr(d.maatregelen).length+' maatregel'+(arr(d.maatregelen).length===1?'':'en')},
    {ok:voordeel>0,v:eurC(voordeel),l:'Voordeel per jaar',s:d.opbrengst_opwek_jaar>0?eurC(d.bes_jaar)+' besparing + '+eurC(d.opbrengst_opwek_jaar)+' opwek':'Energiebesparing',tone:'good'},
    {ok:Number(d.tvt_jaar)>0,v:jrC(d.tvt_jaar),l:'Terugverdientijd',s:d.break_even_jaar?'Break-even rond jaar '+esc(d.break_even_jaar):'Eenvoudig, statisch'},
    {ok:!!d._co2_betrouwbaar&&hasVal(d.co2_reductie_pct),v:'−'+pctC(d.co2_reductie_pct),l:'CO₂ scope 1 en 2',s:d._co2_reductie_onwaarschijnlijk_hoog?'Onwaarschijnlijk hoog, laten bevestigen':tonC(d.co2_reductie_ton)+' minder per jaar',tone:d._co2_reductie_onwaarschijnlijk_hoog?'warn':'good'},
    {ok:lbl,v:esc(d.huidig_label)+'<span class="arrow">→</span>'+esc(d.streef_label),l:'Energielabel',s:'Indicatief, na uitvoering'}
  ].filter(f=>f.ok);
  const scoreKnown=Number.isFinite(Number(d.bankscore));
  let pg=2; const toc=CHAPTERS.map((c,i)=>{const at=pg; pg+=(c.pages||1); return `<li><span class="toc-no">${String(i+1).padStart(2,'0')}</span><span class="toc-t">${esc(c.t)}</span><span class="toc-p">${at}</span></li>`;}).join('');
  const B=d.beoordeling||{};
  return article(d,'samenvatting','page-summary',{
    head:esc(d.bankscore_oordeel||'Onvoldoende gegevens voor een oordeel'),
    html:`
    <div class="sum-top">
      <p class="lead-text">${esc(summaryText)}</p>
      <div class="sum-score">
        ${chartQuadrant(B.prestatie,B.onderbouwing,{s:196,small:1})}
        <div class="sum-axes"><span>Prestatie <b>${B.prestatie!=null?B.prestatie:'—'}</b></span><span>Onderbouwing <b>${B.onderbouwing!=null?B.onderbouwing:'—'}</b></span></div>
      </div>
    </div>
    ${figs.length?`<div class="ledger cols-${colsFor(figs.length)}">${figs.map(fig).join('')}</div>`:''}
    <div class="grid-2-1">
      ${arr(d.bankscore_componenten).length?blk('Beoordeling in het kort',`<dl class="dl">${arr(d.bankscore_componenten).map(c=>`<div><dt>${esc(c.l)}</dt><dd>${esc(c.v)}</dd></div>`).join('')}</dl>`):'<div></div>'}
      <aside class="toc">${blk('Inhoud',`<ol>${toc}</ol>`)}</aside>
    </div>
    ${(()=>{const ms=arr(d.maatregelen).slice(0,10);const ch=chartShare(ms);return ch?blk('Investering en opbrengst per maatregel',ch+shareLegend(ms),'','Aandeel per maatregel'):'';})()}
    <p class="disclaimer-note">De beoordeling staat op twee assen: prestatie (label, primaire energie, CO₂) en onderbouwing (bewijsniveau, cijfers teruggevonden in de bron, volledigheid, plausibiliteit). De rekenregels staan in hoofdstuk 8. Dit is geen externe ESG-rating, taxonomieverklaring, assurance of certificering.</p>`
  });
}

/* ─── 02 ENERGIEPRESTATIE ─────────────────────────────────────────── */
function pageEnergie(d){
  const lbl=heeftLabels(d);
  const stappen=lbl?Math.max(0,(d.label_streef_idx||0)-(d.label_huidig_idx||0)):null;
  const besSub=d._bes_gecapt?'Begrensd op een realistisch deel van de energiekosten':(d.bes_maand?'≈ '+eurC(d.bes_maand)+' per maand':'Na uitvoering');
  const kpis=[
    {l:'Energiekosten nu',v:fmtEurOrNA(d.energiekosten_huidig),s:d._kosten_indicatief?'Indicatief uit verbruik, te controleren met jaarafrekening':'Per jaar, volgens bronrapport',ok:!d._kosten_onbekend&&hasVal(d.energiekosten_huidig)},
    {l:'Besparing per jaar',v:fmtEurOrNA(d.bes_jaar),s:besSub,ok:hasVal(d.bes_jaar),tone:'good'},
    {l:'Opbrengst opwek per jaar',v:eurC(d.opbrengst_opwek_jaar),s:'Apart van de besparing',ok:Number(d.opbrengst_opwek_jaar)>0,tone:'good'},
    {l:'CO₂-reductie',v:tonC(d.co2_reductie_ton),s:'Per jaar, scope 1 en 2',ok:!!d._co2_betrouwbaar,tone:'good'},
    {l:'Minder primaire energie',v:d.ped?(d.ped.min===d.ped.max?d.ped.min+'%':(d.ped.max==null?'≥ '+d.ped.min+'%':d.ped.min+'–'+d.ped.max+'%')):'',s:d.ped?(d.ped.basis==='bron'?'EP2 volgens bronrapport':d.ped.basis==='labelgrenzen'?'Uit labelgrenzen; bevestigen met EP2':'Volgens tekst bronrapport'):'',ok:!!d.ped},
    {l:'Terugverdientijd',v:fmtJrOrNA(d.tvt_jaar),s:'Gemiddeld over het pakket',ok:hasVal(d.tvt_jaar)&&Number(d.tvt_jaar)>0}
  ].filter(k=>k.ok);
  const facts=[
    ['Functie',d.functie],['Bouwjaar',d.bouwjaar],['Oppervlakte',d.oppervlakte],
    ['Gasverbruik',d.gasverbruik?String(d.gasverbruik).replace(/[^\d.,]/g,'')+' m³/jr':''],
    ['Stroomverbruik',d.stroomverbruik?String(d.stroomverbruik).replace(/[^\d.,]/g,'')+' kWh/jr':'']
  ].filter(f=>hasVal(f[1]));
  const naKosten=(Number(d.energiekosten_huidig)||0)-(Number(d.bes_jaar)||0);
  const showCost=!d._kosten_onbekend&&Number(d.energiekosten_huidig)>0&&Number(d.bes_jaar)>0;
  const bes=Number(d.bes_jaar)||0;
  return article(d,'energie','',{
    head:lbl?`Van label ${esc(d.huidig_label)} naar ${esc(d.streef_label)}${bes>0?`, met ${eurC(bes)} per jaar minder energiekosten`:''}.`:(bes>0?`${eurC(bes)} per jaar minder energiekosten.`:'Hoe het pand nu presteert.'),
    lede:lbl?`Een sprong van ${stappen} labelstap${stappen===1?'':'pen'}, indicatief na uitvoering van het maatregelenpakket.`:'',
    html:`
    ${facts.length?`<div class="facts">${facts.map(f=>`<div><span>${esc(f[0])}</span><b>${esc(f[1])}</b></div>`).join('')}</div>`:''}
    ${blk('Labeltraject',chartLabelRow(d.label_pad,d.label_huidig_idx,d.label_streef_idx),'',d.ped?esc(d.ped.tekst):'')}
    ${kpis.length?`<div class="ledger cols-${colsFor(kpis.length)}">${kpis.map(fig).join('')}</div>`:''}
    <div class="grid-2">
      ${showCost?blk('Energiekosten per jaar',chartCostBars(d.energiekosten_huidig,naKosten,d.opbrengst_opwek_jaar)+`<p class="note optional-detail">Na uitvoering: huidige kosten minus de jaarlijkse besparing. ${Number(d.opbrengst_opwek_jaar)>0?'De opbrengst uit opwek komt daar nog bij.':''}</p>`):''}
      ${blk('Uitgangspunten',`<ul class="list-dash">${arr(d.uitgangspunten).slice(0,showCost?(d._co2_betrouwbaar&&d.scope_na?3:4):6).map(u=>`<li>${esc(truncateWords(u,26))}</li>`).join('')||'<li>Geen aanvullende uitgangspunten in het bronrapport.</li>'}</ul>`,showCost?'':'span-2')}
    </div>
    ${d._co2_betrouwbaar&&d.scope_na?`<div class="grid-2">
      ${blk('CO₂-uitstoot vóór en na',chartScopeColumns(d.scope_voor,d.scope_na),'','ton per jaar')}
      ${blk('CO₂-pad',chartCo2Path(d.co2_pad),'','ton per jaar, indicatief')}
    </div>${d._co2_factor_bron?`<p class="note">CO₂ vóór is berekend uit het verbruik met ${esc(d._co2_factor_bron)}.</p>`:''}`:
    ((d.scope_voor&&Number(d.scope_voor.tot)>0)?`<div class="co2-line"><div class="co2-v">${num1(d.scope_voor.tot)}<small>ton CO₂ per jaar</small></div><p class="body-text"><b>Huidige uitstoot, scope 1 en 2${d._co2_factor_bron?' (berekend uit verbruik)':''}.</b> De uitstoot na uitvoering staat niet in het bronrapport; daarom noemt dit dossier geen reductiepercentage.${d._co2_factor_bron?` <span class="note">Factoren: ${esc(d._co2_factor_bron)}.</span>`:''}</p></div>`:'')}
    ${d.diagnose?`<div class="callout"><div class="callout-h">Diagnose</div><p>${esc(String(d.diagnose).replace(/^\s*([a-z])/,(m,c)=>c.toUpperCase()).replace(/([.!?]\s+)([a-z])/g,(m,a,c)=>a+c.toUpperCase()))}</p></div>`:''}`
  });
}

/* ─── 03 MAATREGELEN ──────────────────────────────────────────────── */
function pageMaatregelenAdvies(d){
  const msAll=arr(d.maatregelen);
  const ms=msAll.slice(0,10);
  const msExtra=msAll.length>10?msAll.slice(10):[];
  const bestaand=arr(d.reeds_aanwezig_voorzieningen);
  const ben=m=>Number(m.total_financial_benefit_year!=null?m.total_financial_benefit_year:((Number(m.bes)||0)+(Number(m.opwek)||0)))||0;
  const maxCap=Math.max(1,...ms.map(m=>Number(m.capex)||0));
  const maxBen=Math.max(1,...ms.map(ben));
  const capexTxt=m=>(m.capex>0)?eurC(m.capex):(hasVal(m.investering_min)&&hasVal(m.investering_max)?eurC(m.investering_min)+'–'+eurC(m.investering_max).replace('€ ',''):'niet bekend');
  const benTxt=m=>{
    if(m.bes_afgeleid_van_bandbreedte&&hasVal(m.bes_min)&&hasVal(m.bes_max)) return eurC(m.bes_min)+'–'+eurC(m.bes_max).replace('€ ','')+'<small>indicatief</small>';
    if(ben(m)>0) return eurC(ben(m))+(m.opwek>0&&!(m.bes>0)?'<small>opwek</small>':'');
    if(hasVal(m.bes_min)&&hasVal(m.bes_max)) return eurC(m.bes_min)+'–'+eurC(m.bes_max).replace('€ ','')+'<small>indicatief</small>';
    return 'niet bekend';
  };
  const tierLbl={1:'Eerst',2:'Eerst',3:'Daarna',4:'Optioneel',5:'Na onderzoek'};
  const tierTone={1:'good',2:'good',3:'info',4:'warn',5:'bad'};
  const groups={1:[],3:[],4:[],5:[]};
  msAll.forEach((m,i)=>{ const t=m.priority_tier||3; const g=t<=2?1:t; (groups[g]=groups[g]||[]).push({m,i}); });
  const phases=[[1,'Eerst uitvoeren','Schil en snelle winst'],[3,'Daarna uitvoeren','Installaties op een goede schil'],[4,'Optioneel','Afhankelijk van wens en budget'],[5,'Na nader onderzoek','Lage of onzekere opbrengst']];
  const ex=arr(d.maatregelen_extra);
  const bronCel=m=>{
    const b=m._bron||{}; const c=b.capex, s=b.bes;
    if(!c&&!s) return '<span class="src src-none" title="Niet gecontroleerd">—</span>';
    const st=[c,s].filter(Boolean);
    const ok=st.filter(x=>x.status==='gevonden'); const nc=st.every(x=>x.status==='niet gecontroleerd');
    if(nc) return '<span class="src src-none">—</span>';
    const pg=[...new Set(ok.map(x=>x.pagina))].join(',');
    return ok.length===st.length?`<span class="src src-ok">p.&nbsp;${pg}</span>`:ok.length?`<span class="src src-part">deels</span>`:`<span class="src src-bad">niet</span>`;
  };
  const bronNoot=m=>(ms.length<=8&&m.bes_bron!=null&&m.bes_bron!==m.bes&&m.bes_bron>0)?`<small>bron ${eurC(m.bes_bron)}</small>`:'';
  const rows=ms.map((m,i)=>`<tr>
      <td class="c-no">${i+1}</td>
      <td class="c-name"><b>${esc(m.naam||'')}</b>${(m.eigen_advies&&!m.op_verzoek_adviseur)?' '+chip('Aanvullend','warn'):''}${m.toelichting?`<span class="optional-detail">${esc(truncateWords(m.toelichting,16))}</span>`:''}</td>
      <td class="num">${capexTxt(m)}${m.capex>0?inlineBar(m.capex,maxCap,'#7FA6BC'):''}</td>
      <td class="num pos">${benTxt(m)}${bronNoot(m)}${ben(m)>0?inlineBar(ben(m),maxBen,CH.leaf):''}</td>
      <td class="num">${m.tvt>0?num1(m.tvt)+' jr':'n.v.t.'}</td>
      <td class="num">${m.co2>0?num2(m.co2):'—'}</td>
      <td class="c-src">${bronCel(m)}</td>
      <td class="c-tier">${chip(tierLbl[m.priority_tier]||'Daarna',tierTone[m.priority_tier]||'info')}</td>
    </tr>`).join('');
  const top=msAll.slice().sort((a,b)=>ben(b)-ben(a))[0];
  return article(d,'maatregelen','',{
    head:msAll.length?(msAll.length===1?`Eén maatregel: ${esc(lcFirst(msAll[0].naam||'maatregel'))}.`:`${msAll.length} maatregelen${top&&ben(top)>0?`, waarvan ${esc(lcFirst(top.naam||''))} het meeste oplevert`:''}.`):'Geen maatregelen gevonden in het bronrapport.',
    lede:'Geprioriteerd op rendement, technische volgorde, risico en comfort.',
    html:`
    <table class="tbl tbl-measures">
      <thead><tr><th class="c-no">#</th><th>Maatregel</th><th class="num">Investering</th><th class="num">Voordeel/jr</th><th class="num">TVT</th><th class="num">CO₂ t/jr</th><th class="c-src">Bron</th><th class="c-tier">Volgorde</th></tr></thead>
      <tbody>${rows||'<tr><td colspan="8" class="muted">Geen maatregelen gevonden in het bronrapport. Controleer of het rapport een maatregelentabel bevat, of noem de gewenste maatregelen bij ‘Wensen voor dit dossier’.</td></tr>'}</tbody>
      ${ms.length?`<tfoot><tr><td></td><td>Totaal pakket</td><td class="num">${Number(d.capex_totaal)>0?eurC(d.capex_totaal):'—'}</td><td class="num pos">${jaarVoordeel(d)>0?eurC(jaarVoordeel(d)):'—'}</td><td class="num">${Number(d.tvt_jaar)>0?jrC(d.tvt_jaar):'—'}</td><td class="num">${d._co2_betrouwbaar?'≈ '+num1(d.co2_reductie_ton):'—'}</td><td></td><td></td></tr></tfoot>`:''}
    </table>
    ${d.bes_correctie?`<div class="callout warn"><div class="callout-h">Correctie op het bronrapport</div><p>De besparingen in het bronrapport tellen op tot ${eurC(d.bes_jaar_bron)} per jaar, meer dan 75% van de huidige energiekosten (${eurC(d.bes_correctie.kosten)}). Dat is niet realistisch. Dit dossier rekent daarom met een plafond van 70% (${eurC(d.bes_correctie.plafond)}); ${ms.length<=8?'per maatregel staat het broncijfer eronder. ':''}Laat de besparing door de opsteller van het rapport bevestigen.</p></div>`:''}
    <p class="note optional-note${ms.length?'':' hidden'}">Bron = pagina in het bronrapport waar investering én besparing letterlijk zijn teruggevonden. Voordeel/jr is de energiebesparing (${fmtEurOrNA(d.bes_jaar)}) plus het aparte voordeel uit opwek (${d.opbrengst_opwek_jaar>0?eurC(d.opbrengst_opwek_jaar):'n.v.t.'}). CO₂ per maatregel is indicatief; de scope 1 en 2-reductie is leidend. ${esc(buildCo2Sentence(d))}</p>
    ${ms.length?`<div class="${ms.length>8?'':'grid-2'}">
      ${ms.length>8?'':blk('Rendementsmatrix',chartMeasureMatrix(ms)+`<p class="note optional-detail">Cirkelgrootte = investering, kleur = volgorde. Nummers verwijzen naar de tabel.</p>`)}
      ${blk('Aanbevolen volgorde',`<ol class="phases">${phases.map(([t,l,s])=>{const list=groups[t]||[];return `<li class="${list.length?'':'is-empty'}"><div class="ph-h">${esc(l)}</div><div class="ph-s optional-detail">${esc(s)}</div><div class="ph-items">${list.length?list.map(o=>`<span><b>${o.i<10?o.i+1:'+'}</b>${esc(o.m.naam||'')}</span>`).join(''):'<span class="muted">Geen maatregelen</span>'}</div></li>`;}).join('')}</ol>`,msAll.length>7?'phases-inline':'')}
    </div>`:''}
    ${ex.length&&ms.length>8?`<p class="note"><b>Aanvullend advies (niet in het bronrapport, niet in het totaal):</b> ${ex.map(m=>esc(m.naam||'')+(m.capex>0?' ('+eurC(m.capex)+')':'')).join('; ')}.</p>`:''}
    ${ex.length&&ms.length<=8?`<section class="extra">
      <div class="extra-hd"><h3 class="blk-h">Aanvullend advies</h3><span class="blk-aside">Niet in het bronrapport, niet meegerekend in het pakkettotaal</span></div>
      <div class="extra-grid">${ex.map(m=>`<div class="extra-item">
        <div class="extra-name">${esc(m.naam||'')}</div>
        <div class="extra-nums"><span>${(m.capex>0)?eurC(m.capex):(hasVal(m.investering_min)&&hasVal(m.investering_max)?eurC(m.investering_min)+'–'+eurC(m.investering_max).replace('€ ',''):'bandbreedte onbekend')} investering</span>${m.bes>0?`<span class="pos">${eurC(m.bes)}/jr</span>`:''}${m.tvt>0?`<span>${num1(m.tvt)} jr TVT</span>`:''}${m.co2?`<span>${num2(m.co2)} t CO₂/jr</span>`:''}</div>
        <p class="optional-note">${esc(truncateWords(m.toelichting||'Verlaagt het energieverbruik van het pand.',28))}</p>
      </div>`).join('')}</div>
    </section>`:''}
    ${bestaand.length?`<p class="note"><b>Reeds aanwezig en niet meegenomen als nieuwe investering:</b> ${bestaand.map(m=>esc(m.naam||'')).join(', ')}.</p>`:''}
    ${msExtra.length?`<p class="note">Plus ${msExtra.length} aanvullende maatregel${msExtra.length===1?'':'en'} uit het bronrapport, opgenomen in het pakkettotaal: ${msExtra.map(m=>esc(m.naam||'')).join(', ')}.</p>`:''}`
  });
}

/* ─── 04 FINANCIEEL ───────────────────────────────────────────────── */
function pageFinancieel(d){
  const ms=arr(d.maatregelen);
  const capex=Number(d.capex_totaal)||0;
  const subsidie=Number(d.capex_subsidie)||0;
  const netto=Math.max(0,capex-subsidie);
  const bes=Number(d.bes_jaar)||0;
  const opwek=Number(d.opbrengst_opwek_jaar)||0;
  const totJaar=bes+opwek;
  const tvtNetto=totJaar>0?jrC(netto/totJaar):null;
  const gevoelBes=totJaar>0?Math.round(totJaar*0.75):0;
  const tvtGevoelig=gevoelBes>0?jrC(capex/gevoelBes):null;
  const eigenInbreng=Number(d.eigen_inbreng)||0;
  const financieringsbehoefte=eigenInbreng>0?Math.max(0,netto-eigenInbreng):0;

  const kpis=[
    {l:'Bruto investering',v:eurC(capex),s:'Som van de geadviseerde maatregelen'},
    {l:'Indicatieve subsidie',v:eurC(subsidie),s:d._subsidie_indicatief?'Ondergrens, zie hoofdstuk 5':'Volgens bronrapport, niet gegarandeerd',ok:subsidie>0,tone:'good'},
    {l:'Netto investering',v:eurC(netto),s:'Bruto minus subsidie',ok:subsidie>0},
    {l:'Eigen inbreng',v:eurC(eigenInbreng),s:'Verlaagt alleen de financieringsbehoefte',ok:eigenInbreng>0},
    {l:'Financieringsbehoefte',v:eurC(financieringsbehoefte),s:subsidie>0?'Netto investering minus eigen inbreng':'Bruto investering minus eigen inbreng',ok:eigenInbreng>0},
    {l:'Voordeel per jaar',v:eurC(totJaar),s:opwek>0?eurC(bes)+' besparing + '+eurC(opwek)+' opwek':(bes>0?eurC(Math.round(bes/12))+' per maand':'Energiebesparing'),tone:'good'},
    {l:'Terugverdientijd',v:fmtJrOrNA(d.tvt_jaar),s:'Bruto investering ÷ jaareffect',ok:hasVal(d.tvt_jaar)&&Number(d.tvt_jaar)>0},
    {l:'Terugverdientijd na subsidie',v:tvtNetto||'',s:'Netto investering ÷ jaareffect',ok:!!tvtNetto&&subsidie>0}
  ].filter(k=>k.ok!==false);

  // Scenario's (zelfde definities als voorheen)
  const sumOf=(list,k)=>list.reduce((a,m)=>a+(Number(m[k])||0),0);
  const scenA=ms;
  const scenB=ms.filter(m=>Number(m.tvt)>0&&Number(m.tvt)<=15&&(m.priority_tier===1||m.priority_tier===2));
  const fasesMap={1:'Fase 1',2:'Fase 1',3:'Fase 2',4:'Fase 2',5:'Fase 3'};
  const scenCFases={};
  ms.forEach(m=>{const f=fasesMap[m.priority_tier]||'Fase 2';(scenCFases[f]=scenCFases[f]||[]).push(m);});
  const refC=sumOf(scenA,'capex');
  const sc=list=>{const c=sumOf(list,'capex'),tot=sumOf(list,'bes')+sumOf(list,'opwek');return {n:list.length,c,tot,t:tot>0?jrC(c/tot):'n.v.t.',p:refC>0?Math.round(c/refC*100)+'%':'—'};};
  const A=sc(scenA),B=sc(scenB);
  // Pakkettotaal is leidend: opwek staat niet altijd per maatregel in de bron.
  if(capex>0){ A.c=capex; A.tot=totJaar; A.t=totJaar>0?jrC(capex/totJaar):'n.v.t.'; }
  const uitgesloten=ms.filter(m=>!scenB.includes(m)&&Number(m.tvt)>15&&Number(m.tvt)<=30).sort((a,b)=>Number(a.tvt)-Number(b.tvt));
  const nearMiss=uitgesloten.length?`${esc(uitgesloten[0].naam||'Eén maatregel')} valt buiten het rendementspakket: de terugverdientijd (${jrC(uitgesloten[0].tvt)}) ligt boven de grens van 15 jaar.`:'';
  const fases=Object.keys(scenCFases).sort().map(f=>{const l=scenCFases[f];return {f,n:l.length,c:sumOf(l,'capex'),tot:sumOf(l,'bes')+sumOf(l,'opwek'),names:l.map(m=>m.naam).join(', ')};});

  const wf=[];
  if(subsidie>0||eigenInbreng>0){
    wf.push({l:'Bruto',l2:'investering',v:capex,type:'total'});
    if(subsidie>0) wf.push({l:'Subsidie',l2:'indicatief',v:subsidie,type:'minus'});
    if(eigenInbreng>0) wf.push({l:'Eigen',l2:'inbreng',v:Math.min(eigenInbreng,netto),type:'minus'});
    wf.push({l:eigenInbreng>0?'Te financieren':'Netto',l2:eigenInbreng>0?'':'investering',v:eigenInbreng>0?financieringsbehoefte:netto,type:'total'});
  }
  const scenTable=`<table class="tbl tbl-scen">
    <thead><tr><th></th><th class="num">A · Volledig pakket</th><th class="num">B · Rendementspakket</th></tr></thead>
    <tbody>
      <tr><td>Uitgangspunt</td><td class="num">Alle maatregelen</td><td class="num">TVT ≤ 15 jaar, eerste prioriteit</td></tr>
      <tr><td>Maatregelen</td><td class="num">${A.n}</td><td class="num">${B.n}</td></tr>
      <tr><td>Investering</td><td class="num"><b>${eurC(A.c)}</b></td><td class="num"><b>${eurC(B.c)}</b></td></tr>
      <tr><td>Financieel effect per jaar</td><td class="num pos">${A.tot>0?eurC(A.tot):'n.v.t.'}</td><td class="num pos">${B.tot>0?eurC(B.tot):'n.v.t.'}</td></tr>
      <tr><td>Terugverdientijd</td><td class="num">${A.t}</td><td class="num">${B.t}</td></tr>
      <tr><td>Deel van de investering</td><td class="num">100%</td><td class="num">${B.p}</td></tr>
    </tbody></table>`;
  return article(d,'financieel','',{
    head:capex>0&&Number(d.tvt_jaar)>0?`${eurC(capex)} investering, in ${jaarTxt(d.tvt_jaar)} terugverdiend.`:(capex>0?`${eurC(capex)} investering.`:'Investering en jaarlijks voordeel.'),
    lede:'Investering, jaarlijks voordeel en terugverdientijd, met drie manieren om het pakket uit te voeren.',
    html:`
    <div class="ledger cols-${colsFor(kpis.length)} compact">${kpis.map(fig).join('')}</div>
    ${blk('Cumulatieve kasstroom',chartCashflow(d.cashflow,d.break_even_jaar),'','Investering in jaar 0, daarna het jaarlijkse effect')}
    <div class="${wf.length?'grid-1-1':''}">
      ${wf.length?blk('Van investering naar financiering',chartWaterfall(wf)):''}
      ${blk('Scenario’s',scenTable+(nearMiss?`<p class="note optional-detail">${nearMiss}</p>`:''))}
    </div>
    ${fases.length?blk('Scenario C · gefaseerde uitvoering',`<ol class="timeline">${fases.map(f=>`<li><div class="tl-h">${esc(f.f)}</div><div class="tl-v">${eurC(f.c)}<small>${f.tot>0?eurC(f.tot)+'/jr':''}</small></div><div class="tl-s optional-detail">${esc(truncateWords(f.names,14))}</div></li>`).join('')}</ol>`):''}
    <p class="note">Onderhouds- of vervangingskosten na de technische levensduur zijn niet meegenomen. Alle terugverdientijden zijn eenvoudig (statisch), zonder energieprijsontwikkeling.${subsidie<=0?' Eventuele subsidies zijn nog niet in de berekening verwerkt.':''}</p>`
  });
}

/* ─── 05 SUBSIDIES & FINANCIERING (2 pagina's) ─────────────────────── */
function pageSubsidies(d){
  const P=d.subsidie_plan;
  if(!P) return '';
  const routeTxt={isde:'eigenaar van een woning',svve:'VvE',svoh:'verhuurder',zakelijk:'ondernemer'}[P.route]||'aanvrager';
  const statusChip={subsidiabel:['Subsidiabel','good'],voorwaarde:['Voorwaardelijk','info'],fiscaal:['Fiscaal','info'],geen:['Geen regeling','mute']};
  const capex=Number(d.capex_totaal)||0;
  const figs=[];
  if(P.totaal) figs.push({v:_fmtRange(P.totaal),l:'Indicatieve subsidie',s:'Op basis van '+P.rows.filter(r=>r.bedrag).length+' subsidiabele maatregel'+(P.rows.filter(r=>r.bedrag).length===1?'':'en'),tone:'good'});
  if(P.totaal&&capex>0) figs.push({v:Math.round(P.totaal.min/capex*100)+'–'+Math.round(P.totaal.max/capex*100)+'%',l:'Van de investering',s:'Bruto '+eurC(capex)});
  if(P.eiaAftrek) figs.push({v:eurC(P.eiaAftrek),l:'Extra aftrek EIA',s:'45,5% van de investering in aanmerking komende bedrijfsmiddelen',tone:'good'});
  if(P.totaal&&capex>0) figs.push({v:eurC(Math.max(0,capex-P.totaal.max))+'–'+eurC(Math.max(0,capex-P.totaal.min)).replace('€ ',''),l:'Netto investering',s:'Na indicatieve subsidie'});
  if(!figs.length) figs.push({v:'Geen bedrag',l:'Directe subsidie',s:'Geen landelijke subsidie berekend voor dit pakket'});
  const geen=P.rows.filter(r=>r.status==='geen');
  const toonRows=P.rows.length>7?P.rows.filter(r=>r.status!=='geen'):P.rows;
  const rows=toonRows.map(r=>`<tr>
      <td class="c-no">${r.nr<=10?r.nr:''}</td>
      <td><b class="sub-m">${esc(r.naam)}</b>${r.noot?`<span class="optional-detail">${esc(r.noot)}</span>`:''}</td>
      <td>${esc(r.regeling)}</td>
      <td class="muted">${esc(r.grondslag||'—')}</td>
      <td class="num ${r.bedrag?'pos':''}">${r.bedrag?_fmtRange(r.bedrag):'—'}</td>
      <td class="c-tier">${chip(statusChip[r.status][0],statusChip[r.status][1])}</td>
    </tr>`).join('');
  const typeLbl={subsidie:['Subsidie','good'],fiscaal:['Fiscaal','info'],lening:['Financiering','warn'],lokaal:['Lokaal','mute']};
  const card=k=>`<div class="reg-card">
      <div class="rc-hd"><div><b>${esc(k.naam)}</b><span>${esc(k.sub)}</span></div>${chip(typeLbl[k.type][0],typeLbl[k.type][1])}</div>
      ${k.bedrag?`<div class="rc-amt">${esc(k.bedrag)}</div>`:''}
      <ul class="list-dash">${k.punten.map(x=>`<li>${esc(x)}</li>`).join('')}</ul>
      <div class="rc-when"><span>Aanvragen</span>${esc(k.wanneer)}</div>
    </div>`;
  const subKaarten=P.kaarten.filter(k=>k.type==='subsidie'||k.type==='fiscaal');
  const finKaarten=P.kaarten.filter(k=>k.type==='lening'||k.type==='lokaal');
  const page1=article(d,'subsidies','page-subs',{
    head:P.totaal?(P.totaal.min===P.totaal.max?`Naar verwachting ${eurC(P.totaal.min)} subsidie op dit pakket.`:`Naar verwachting ${eurC(P.totaal.min)} tot ${eurC(P.totaal.max)} subsidie op dit pakket.`):(P.eiaAftrek?`${eurC(P.eiaAftrek)} extra fiscale aftrek via de EIA.`:'Geen landelijke subsidie voor dit pakket, wel financieringsmogelijkheden.'),
    lede:`Regelingen voor deze ${esc(routeTxt)} en deze maatregelen. Tarieven per ${esc(P.peildatum)}, voor uitvoering in ${P.jaar}.`,
    html:`
    <div class="ledger cols-${colsFor(figs.length)}">${figs.map(fig).join('')}</div>
    ${blk('Subsidie per maatregel',`<table class="tbl tbl-subs">
      <thead><tr><th class="c-no">#</th><th>Maatregel</th><th>Regeling</th><th>Grondslag</th><th class="num">Indicatief</th><th class="c-tier">Status</th></tr></thead>
      <tbody>${rows||'<tr><td colspan="6" class="muted">Geen maatregelen om te toetsen.</td></tr>'}${(P.rows.length>7&&geen.length)?`<tr><td></td><td colspan="5" class="muted">Geen landelijke regeling voor: ${geen.map(r=>esc(r.naam)).join(', ')}.</td></tr>`:''}</tbody>
      ${P.totaal?`<tfoot><tr><td></td><td>Totaal indicatief</td><td></td><td></td><td class="num pos">${_fmtRange(P.totaal)}</td><td></td></tr></tfoot>`:''}
    </table>`,'',P.verdubbeling?'Inclusief verdubbeling bij meerdere maatregelen':'')}
    ${subKaarten.length?`<div class="reg-grid">${subKaarten.map(card).join('')}</div>`:''}
    <p class="disclaimer-note" data-disclaimer="subsidies">${esc(d.subsidies_disclaimer)} Waar geen oppervlak in het bronrapport staat, is het aantal m² geschat uit de investering en gangbare marktprijzen.${d._subsidie_indicatief?' De ondergrens is meegenomen in de financiële analyse.':''}</p>`
  });
  const page2=article(d,'subsidies','page-subs page-cont',{
    head:'Financiering, aandachtspunten en de stukken voor de aanvraag.',
    html:`
    ${P.letop.length?`<div class="letop">${P.letop.map(l=>`<div class="lo"><div class="lo-h">${esc(l.h)}</div><p>${esc(l.t)}</p></div>`).join('')}</div>`:''}
    ${finKaarten.filter(k=>k.type==='lening').length?blk('Financiering',`<div class="reg-grid">${finKaarten.filter(k=>k.type==='lening').map(card).join('')}</div>`):''}
    <div class="grid-2">
      ${blk('Nodig voor de subsidieaanvraag',`<ul class="list-check">${P.bewijs.map(x=>`<li>${esc(x)}</li>`).join('')}</ul>`)}
      ${finKaarten.some(k=>k.type==='lokaal')?(()=>{const k=finKaarten.find(x=>x.type==='lokaal');return blk(esc(k.naam),`<p class="body-text">${esc(k.punten.join(' '))} ${esc(k.wanneer)}</p>`);})():''}
    </div>
    <p class="note sources-note"><b>Bronnen</b> (geraadpleegd op ${esc(P.peildatum)}): ${P.bronnen.map((b,i)=>`<span>${i+1}. ${esc(b.t)} (${esc(b.u.replace(/^https?:\/\/(www\.)?/,'').split('/')[0])})</span>`).join('; ')}.</p>`
  });
  return page1+page2;
}

/* ─── 06 DUURZAAMHEID & EU-TAXONOMIE ─────────────────────────────── */
function pageDuurzaamheid(d){
  const tax=d.taxonomie||{}; const pt=tax.ped_toets||{status:'niet beoordeeld',uitleg:''};
  const stTone={'voldoet':'good','voldoet waarschijnlijk':'good','twijfel':'warn','voldoet niet':'bad','niet beoordeeld':'mute'}[pt.status]||'mute';
  const dnshThemes=[['klimaatadaptatie','Klimaatadaptatie'],['water','Water'],['circulaire_economie','Circulaire economie'],['vervuiling','Vervuiling'],['biodiversiteit','Biodiversiteit'],['sociale_waarborgen','Sociale waarborgen']];
  const dnshObj=(tax.dnsh&&typeof tax.dnsh==='object'&&!Array.isArray(tax.dnsh))?tax.dnsh:{};
  const icon=s=>s==='bewijs aanwezig'?'<i class="st st-ok">✓</i>':s==='aandachtspunt'?'<i class="st st-warn">!</i>':'<i class="st st-none">–</i>';
  const sv=d.scope_voor||{}, sn=d.scope_na||{};
  const ind=[
    ['CO₂-uitstoot scope 1 en 2', sv.tot>0?(d.scope_na?num1(sv.tot)+' → '+num1(sn.tot||0)+' ton/jr':num1(sv.tot)+' ton/jr nu; na uitvoering onbekend'):'niet beschikbaar', d._co2_uit_verbruik?(d._co2_na_uit_maatregelen?'berekend uit verbruik en besparing per maatregel':'berekend uit verbruik'):(d._co2_na_uit_maatregelen?'bronrapport; na = vóór min besparing per maatregel':'bronrapport')],
    ['Energielabel', d.huidig_label&&d.streef_label?esc(d.huidig_label)+' → '+esc(d.streef_label):'niet beschikbaar', 'bronrapport; nieuw label na uitvoering'],
    ['Primair fossiel energiegebruik (EP2)', d.ped?(d.ped.basis==='bron'?num1(d.ped.ep2_voor)+' → '+num1(d.ped.ep2_na)+' kWh/m²·jr':'−'+d.ped.min+'% tot −'+(d.ped.max==null?'…':d.ped.max)+'%'):'niet beschikbaar', d.ped?(d.ped.basis==='bron'?'bronrapport':'labelgrenzen NTA 8800'):'—'],
    ['Investering in verduurzaming', Number(d.capex_totaal)>0?eurC(d.capex_totaal):'—', 'bronrapport']
  ];
  const ms=arr(d.maatregelen).filter(m=>arr(m.sdg_koppelingen).length>0).slice(0,8);
  const nrs=[...new Set(ms.flatMap(m=>arr(m.sdg_koppelingen).map(k=>String(k.sdg_nr))))].sort((a,b)=>Number(a)-Number(b)).slice(0,6);
  const taxHead={'voldoet':'Boven de EU-taxonomiedrempel van 30% minder primaire energie.','voldoet waarschijnlijk':'Waarschijnlijk boven de EU-taxonomiedrempel van 30% minder primaire energie.','twijfel':'Of de EU-taxonomiedrempel van 30% wordt gehaald, blijkt pas uit de EP2-waarden.','voldoet niet':'Onder de EU-taxonomiedrempel van 30% minder primaire energie.'}[pt.status]||'Bijdrage aan klimaatdoelen en input voor de rapportage van de financier.';
  return article(d,'duurzaamheid','',{
    head:taxHead,
    lede:'Wat de financier kan gebruiken voor de eigen duurzaamheidsrapportage.',
    html:`
    <section class="tax-box tone-${stTone}">
      <div class="tax-hd"><div><div class="tax-k">EU-taxonomie · activiteit 7.2 renovatie van bestaande gebouwen</div><div class="tax-s">${esc(pt.status.charAt(0).toUpperCase()+pt.status.slice(1))}</div></div>${chip('Drempel: ≥ 30% minder primaire energie','mute')}</div>
      ${chartPedBand(d.ped)}
      <p class="body-text">${esc(pt.uitleg)} Alignment vraagt daarnaast DNSH en minimale sociale waarborgen; die zijn nog niet vastgesteld.</p>
    </section>
    ${blk('Do No Significant Harm',`<div class="dnsh">${dnshThemes.map(([k,l])=>{const t=dnshObj[k]||{status:'niet beoordeeld'};return `<div class="dn">${icon(t.status)}<div><div class="dn-h">${esc(l)}<span>${esc(t.status||'niet beoordeeld')}</span></div>${(t.toelichting&&!/^niet afzonderlijk onderzocht/i.test(t.toelichting))?`<div class="dn-t">${esc(truncateWords(t.toelichting,16))}</div>`:''}${t.benodigd_bewijs?`<div class="dn-t optional-detail">Nodig: ${esc(truncateWords(t.benodigd_bewijs,14))}</div>`:''}</div></div>`;}).join('')}</div>`)}
    ${blk('Input voor de rapportage van de financier',`<table class="tbl tbl-ind"><thead><tr><th>Indicator (SFDR-PAI / Pillar 3)</th><th>Waarde</th><th>Herkomst</th></tr></thead><tbody>${ind.map(r=>`<tr><td>${r[0]}</td><td><b>${r[1]}</b></td><td class="muted">${r[2]}</td></tr>`).join('')}</tbody></table>
      <p class="note">SFDR en Pillar 3 zijn verplichtingen van de financier, niet van het pand. Classificatie volgt pas na oplevering, een nieuw energielabel en bevestiging van DNSH.</p>`)}
    ${nrs.length?blk('Bijdrage aan de SDG’s per maatregel',`<table class="tbl tbl-sdg">
        <thead><tr><th>Maatregel</th>${nrs.map(nr=>{const s=SDG_DB[nr]||{kleur:'#888'};return `<th class="c-sdg"><span class="sdg-n" style="background:${s.kleur}" title="${esc((SDG_DB[nr]||{}).label||'')}">${nr}</span></th>`;}).join('')}</tr></thead>
        <tbody>${ms.map(m=>`<tr><td>${esc(m.naam||'')}</td>${nrs.map(nr=>{const hit=arr(m.sdg_koppelingen).some(k=>String(k.sdg_nr)===nr);const s=SDG_DB[nr]||{kleur:'#888'};return `<td class="c-sdg">${hit?`<i class="sdg-dot" style="background:${s.kleur}"></i>`:'<i class="sdg-none"></i>'}</td>`;}).join('')}</tr>`).join('')}</tbody>
      </table><p class="note optional-detail">${nrs.map(nr=>nr+' '+esc((SDG_DB[nr]||{label:''}).label)).join(' · ')}. Koppeling per type maatregel; indicatief.</p>`):''}`
  });
}

/* ─── 08 BEOORDELING & ONDERBOUWING ────────────────────────────────── */
function pageBeoordeling(d){
  const B=d.beoordeling||{componenten:[]};
  const bv=d.bronverificatie||{items:[],totaal:0,gevonden:0};
  const rowsC=as=>B.componenten.filter(c=>c.as===as).map(c=>`<tr class="${c.beschikbaar?'':'na'}"><td>${esc(c.l)}</td><td class="c-bar">${c.beschikbaar?`<span class="sbar"><span style="width:${c.v}%;background:${c.v>=60?CH.leaf:c.v>=40?CH.amber:CH.red}"></span></span><b>${c.v}</b>`:'<span class="muted">n.v.t.</span>'}</td><td class="num">${Math.round(c.w*100)}%</td><td class="muted">${esc(c.regel)}</td></tr>`).join('');
  const st={'gevonden':['p. ','good'],'niet gevonden':['niet gevonden','bad'],'niet gecontroleerd':['niet gecontroleerd','mute']};
  // Per maatregel één regel: investering en besparing naast elkaar
  const groepen=[]; const idx={};
  bv.items.forEach(i=>{ const [naam,soort]=i.label.split(' · '); const k=soort?naam:i.label;
    if(!(k in idx)){ idx[k]=groepen.length; groepen.push({naam:k,maatregel:!!soort,cellen:{}}); }
    groepen[idx[k]].cellen[soort||'waarde']=i; });
  const cel=i=>i?`<span class="vf">${esc(i.weergave)} ${chip(i.status==='gevonden'?'p. '+i.pagina:st[i.status][0],st[i.status][1])}</span>`:'<span class="muted">—</span>';
  return article(d,'beoordeling','page-beo',{
    head:B.prestatie!=null&&B.onderbouwing!=null?`Prestatie ${B.prestatie} en onderbouwing ${B.onderbouwing} van de 100${bv.totaal>0?`, met ${bv.gevonden} van de ${bv.totaal} cijfers teruggevonden in de bron`:''}.`:'Hoe het oordeel tot stand komt.',
    lede:'Hoe het oordeel tot stand komt, en hoe hard de cijfers in dit dossier zijn.',
    html:`
    <div class="beo-top">
      <div class="beo-q">${chartQuadrant(B.prestatie,B.onderbouwing,{s:220})}</div>
      <div class="beo-v">
        <div class="lbl">Oordeel</div>
        <p class="verdict-big">${esc(B.oordeel||d.bankscore_oordeel||'')}</p>
        <div class="beo-axes">
          <div><b>${B.prestatie!=null?B.prestatie:'—'}</b><span>Prestatie: wat levert de verduurzaming op</span></div>
          <div><b>${B.onderbouwing!=null?B.onderbouwing:'—'}</b><span>Onderbouwing: hoe hard zijn de cijfers</span></div>
        </div>
        <p class="note">Grens 60 op beide assen. Onder 40 onderbouwing is het oordeel altijd ‘aanvullen’. Ontbrekende onderdelen tellen niet mee en staan als n.v.t.</p>
      </div>
    </div>
    ${blk('Rekenregels',`<table class="tbl tbl-rules"><thead><tr><th>Onderdeel</th><th>Score</th><th class="num">Weging</th><th>Regel en uitkomst</th></tr></thead>
      <tbody><tr class="grp"><td colspan="4">Prestatie</td></tr>${rowsC('Prestatie')}<tr class="grp"><td colspan="4">Onderbouwing</td></tr>${rowsC('Onderbouwing')}</tbody></table>`)}
    ${blk('Cijfers teruggezocht in het bronrapport',bv.leesbaar&&bv.totaal>0?`<table class="tbl tbl-verif"><thead><tr><th>Gegeven</th><th class="num">Investering / waarde</th><th class="num">Besparing</th></tr></thead>
      <tbody>${(groepen.length>10?groepen.filter(g=>!g.maatregel||Object.values(g.cellen).some(c=>c.status!=='gevonden')):groepen).slice(0,12).map(g=>`<tr><td>${esc(g.naam)}</td><td class="num">${cel(g.cellen.investering||g.cellen.waarde)}</td><td class="num">${g.maatregel?cel(g.cellen.besparing):''}</td></tr>`).join('')}${groepen.length>10?(()=>{const okM=groepen.filter(g=>g.maatregel&&Object.values(g.cellen).every(c=>c.status==='gevonden'));return okM.length?`<tr><td colspan="3" class="muted">Daarnaast ${okM.length} maatregelen waarvan investering én besparing zijn teruggevonden: ${okM.map(g=>esc(g.naam)).join(', ')}.</td></tr>`:'';})():''}</tbody></table>`:'<div class="chart-empty">De tekst van het bronrapport kon niet worden gelezen; de cijfers zijn niet automatisch gecontroleerd.</div>','',bv.totaal>0?bv.gevonden+' van '+bv.totaal+' teruggevonden':'')}`
  });
}

/* ─── 07 RISICO'S ─────────────────────────────────────────────────── */
function pageRisico(d){
  const scaleMap={laag:1,middel:2,hoog:3,'laag-middel':2,'middel-hoog':3};
  const scaleLabel=v=>v>=3?'Hoog':v===2?'Middel':'Laag';
  const risicos=arr(d.risicos).filter(r=>r&&String(r.risk||'').trim()&&String(r.action||'').trim()).slice(0,6).map(r=>{
    const kans=scaleMap[String(r.kans||r.ernst||'middel').toLowerCase()]||2;
    const impact=scaleMap[String(r.impact||r.ernst||'middel').toLowerCase()]||2;
    return {...r,kansN:kans,impactN:impact,risk_score:kans*impact};
  });
  const tone=v=>v>=3?'bad':v===2?'warn':'good';
  const scoreTone=s=>s>=6?'bad':s>=3?'warn':'good';
  const nHi=risicos.filter(r=>r.risk_score>=6).length;
  return article(d,'risico','page-risk',{
    head:risicos.length?(nHi?`${nHi} van de ${risicos.length} risico’s ${nHi===1?'vraagt':'vragen'} directe aandacht; alle hebben een beheersmaatregel.`:`Geen van de ${risicos.length} risico’s vraagt directe aandacht.`):'Risico’s en voorwaarden bij financiering.',
    lede:'Hoe de risico’s worden beheerst, en wat de financier tijdens de looptijd vraagt.',
    html:`
    <table class="tbl tbl-risk matrix">
      <thead><tr><th class="c-no">#</th><th>Risico</th><th>Kans</th><th>Impact</th><th class="num">Score</th><th>Beheersmaatregel</th></tr></thead>
      <tbody>${risicos.map((r,i)=>`<tr><td class="c-no"><span class="dot">${i+1}</span></td><td class="ml">${esc(r.risk)}</td><td>${chip(scaleLabel(r.kansN),tone(r.kansN))}</td><td>${chip(scaleLabel(r.impactN),tone(r.impactN))}</td><td class="num">${chip(String(r.risk_score),scoreTone(r.risk_score))}</td><td class="muted">${esc(r.action)}</td></tr>`).join('')}</tbody>
    </table>
    <p class="note">Score = kans × impact (1 laag tot 3 hoog). Een score van 6 of hoger vraagt directe aandacht.</p>
    <div class="grid-1-2 risk-row">
      ${blk('Risicokaart',chartRiskHeat(risicos))}
      <div class="stack">
        ${blk('Wat dit betekent',`<p class="body-text">${(()=>{const hi=risicos.filter(r=>r.risk_score>=6).length,mid=risicos.filter(r=>r.risk_score>=3&&r.risk_score<6).length;return risicos.length?`Van de ${risicos.length} risico’s ${hi?`vraagt${hi===1?'':'en'} er <b>${hi}</b> directe aandacht`:'vraagt er geen directe aandacht'}${mid?`; ${mid} ${mid===1?'valt':'vallen'} in het middengebied en ${mid===1?'is':'zijn'} met de genoemde maatregelen te beheersen`:''}.`:'Er zijn geen pandspecifieke risico’s aangeleverd.';})()} Alle risico’s hebben een concrete beheersmaatregel.</p>`)}
        <div class="callout"><div class="callout-h">Advies bij de financieringsaanvraag</div><p>${esc(d.bankscore_oordeel||'')}${d.bankscore_oordeel?'. ':''}Deze risico’s en voorwaarden horen bij de financieringsbeoordeling, naast de duurzaamheidsduiding in hoofdstuk 6.</p></div>
      </div>
    </div>
    ${(()=>{const sv=chartSensitivity(d.capex_totaal,(Number(d.bes_jaar)||0)+(Number(d.opbrengst_opwek_jaar)||0),d.tvt_jaar);return sv?blk('Gevoeligheid van de terugverdientijd',sv+'<p class="note optional-detail">Eenvoudige terugverdientijd bij tegenvallende besparing of hogere investering. De stippellijn is de basisberekening.</p>','','in jaren'):'';})()}
    <div class="grid-2">
      ${blk('Voorwaarden bij financiering',`<ul class="list-check">${arr(d.voorwaarden).slice(0,4).map(v=>`<li>${esc(v)}</li>`).join('')}</ul>`)}
      ${blk('Monitoring tijdens de looptijd',`<ul class="list-dash">${arr(d.monitoring).slice(0,4).map(v=>`<li>${esc(v)}</li>`).join('')}</ul>`)}
    </div>`
  });
}

/* ─── 09 EINDADVIES ───────────────────────────────────────────────── */
function pageBewijsVervolg(d){
  const lvl=d.assurance_niveau||1;
  const tiles=[
    {l:'Prestatie',v:(d.beoordeling&&d.beoordeling.prestatie!=null?d.beoordeling.prestatie:'—')+'<small>/100</small>'},
    {l:'Onderbouwing',v:(d.beoordeling&&d.beoordeling.onderbouwing!=null?d.beoordeling.onderbouwing:'—')+'<small>/100</small>'},
    {l:'Cijfers in bron',v:(d.bronverificatie&&d.bronverificatie.totaal>0?d.bronverificatie.gevonden+'<small>/'+d.bronverificatie.totaal+'</small>':'—')},
    {l:'Bewijsniveau',v:esc(String(lvl))+'<small>/4</small>'}
  ];
  if(d.rentekorting_bps&&d.rentekorting_bron) tiles.push({l:'Rentevoordeel volgens bron',v:'−'+esc(String(d.rentekorting_bps))+'<small>bps</small>',s:esc(d.rentekorting_bron)});
  const levels=[
    {nr:1,l:'Ruwe scan',s:'Beperkte bron'},
    {nr:2,l:'Bronrapport',s:'Leesbaar rapport en afgeleide berekeningen'},
    {nr:3,l:'Interne controle',s:'Rapport, offertes en consistentiecontrole'},
    {nr:4,l:'Uitvoering',s:'Facturen, oplevering, nieuw label, meterdata'}
  ];
  const att=buildAttention(d);
  const missing=arr(d.missing).slice(0,4);
  const vervolg=arr(d.vervolg).slice(0,4).map(v=>String(v).replace(/^\s*\d+[.)]\s*/,''));
  return article(d,'advies','',{
    head:missing.length?`Nog ${missing.length} stuk${missing.length===1?'':'ken'} nodig om het dossier ${lvl<4?'naar bewijsniveau '+(lvl+1)+' te brengen':'af te ronden'}.`:'Het dossier is compleet voor de financieringsaanvraag.',
    html:`
    <div class="panel-dark advice">
      <div class="pd-l">Eindadvies</div>
      <p class="pd-big">${esc(d.executive_conclusie||d.object_naam||'Dit dossier')}</p>
      <p class="pd-text">${esc(d.assurance_tekst||buildEvidenceConclusion(d))}</p>
      <div class="pd-tiles">${tiles.map(t=>`<div><div class="pd-tv">${t.v}</div><div class="pd-tl">${t.l}</div>${t.s?`<div class="pd-ts optional-detail">${t.s}</div>`:''}</div>`).join('')}</div>
    </div>
    ${att.length?`<div class="callout warn"><div class="callout-h">Aandachtspunten vóór de financieringsaanvraag</div><ul class="list-dash">${att.map(x=>`<li>${esc(x)}</li>`).join('')}</ul></div>`:''}
    <div class="grid-2">
      ${blk('Nog aan te leveren',`<ul class="todo">${missing.map(m=>`<li><div><b>${esc(m.stuk||'')}</b><span>${esc(m.actie||'')}</span></div>${chip(m.prio||'',m.prio==='Hoog'?'bad':m.prio==='Middel'?'warn':'good')}</li>`).join('')||'<li class="muted">Geen openstaande stukken.</li>'}</ul>`)}
      ${blk('Vervolgstappen',`<ol class="steps">${vervolg.map(v=>`<li>${esc(v)}</li>`).join('')}</ol>`)}
    </div>
    ${blk('Bewijsniveau',`<ol class="levels">${levels.map(lv=>`<li class="${lv.nr<lvl?'done':lv.nr===lvl?'now':lv.nr===lvl+1?'next':''}"><div class="lv-n">${lv.nr}</div><div class="lv-l">${lv.l}</div><div class="lv-s">${lv.s}</div>${lv.nr===lvl?'<div class="lv-tag">Huidig</div>':lv.nr===lvl+1?'<div class="lv-tag">Volgende stap</div>':''}</li>`).join('')}</ol>`,'','Huidig niveau '+lvl+' van 4')}
    <div class="closing">
      <img src="${LOGO_SRC}" alt="MB Adviesgroep">
      <p>Dit dossier gaat, samen met de onderliggende stukken, naar de kredietbeoordeling van de financier. Vragen over de inhoud? <b>info@mbadviesgroep.nl</b></p>
    </div>`
  });
}

/* ═══════════════════════════════════════════════════════════════════
   Kwaliteitsbanner, nummering, A4-fit en layoutcontrole
   ═══════════════════════════════════════════════════════════════════ */
function renderQualityBanner(warnings){
  warnings=arr(warnings);
  if(!warnings.length) return '';
  const errors=warnings.filter(w=>w.severity==='error');
  const n=warnings.length;
  return `<div class="quality-banner no-print ${errors.length?'is-error':''}" id="qualityBanner">
    <button type="button" class="qb-head" onclick="this.parentNode.classList.toggle('open')">
      <span class="qb-dot"></span>
      <span class="qb-title">${n} controlepunt${n===1?'':'en'} in dit dossier${errors.length?', waarvan '+errors.length+' met voorrang':''}</span>
      <span class="qb-toggle">Details</span>
    </button>
    <ul class="qb-body">${warnings.map(w=>`<li><b class="sev-${esc(w.severity)}">${w.severity==='error'?'Controleren':w.severity==='warning'?'Let op':'Info'}</b>${esc(w.message)}</li>`).join('')}</ul>
  </div>`;
}

function renumberPages(){
  const stage=document.getElementById('rptStage');
  if(!stage) return;
  const arts=[...stage.querySelectorAll('.a4')];
  const N=arts.length;
  arts.forEach((a,i)=>{ const st=a.querySelector('.page-stamp'); if(st) st.textContent=(i+1)+' / '+N; });
}

/* A4-fit: meet per pagina de inhoud tegen de beschikbare hoogte van
   .page-body (flex-kolom tussen kop en voet) en zet stapsgewijs
   compact-1…6 (eerst witruimte, dan secundaire tekst, nooit transform). */
function fitAllPagesToA4(){
  const stage=document.getElementById('rptStage');
  if(!stage) return [];
  const classes=['compact-1','compact-2','compact-3','compact-4','compact-5','compact-6'];
  const overflow=[];
  const all=[...stage.querySelectorAll('.a4')];
  [...stage.querySelectorAll('.a4.content')].forEach(page=>{
    const i=all.indexOf(page);
    page.classList.remove(...classes);
    const body=page.querySelector('.page-body');
    if(!body) return;
    let ci=0;
    while(body.scrollHeight>body.clientHeight+1 && ci<classes.length){ page.classList.add(classes[ci]); ci++; }
    if(body.scrollHeight>body.clientHeight+1) overflow.push({page:i+1,overflowPx:Math.round(body.scrollHeight-body.clientHeight)});
  });
  return overflow;
}

function runLayoutQualityChecks(){
  const stage=document.getElementById('rptStage');
  const warnings=[];
  if(!stage) return warnings;
  const push=(code,severity,message,page)=>warnings.push({code,severity,message,page});
  // Typografische ondergrenzen (ongewijzigd t.o.v. de vorige versie).
  const FLOORS=[
    {sel:'.page-title',minPx:21,label:'paginatitel'},
    {sel:'.blk-h',minPx:13.5,label:'tussenkop'},
    {sel:'.page-body,.body-text,.page-body p,.page-body li',minPx:11.6,label:'lopende tekst',skip:'.note,.disclaimer-note,.optional-note,.optional-detail,.chart,.toc,.fig-s,.sub-row,.dn-t,.lv-s,.ph-s,.tl-s'},
    {sel:'table td,table th',minPx:10.9,label:'tabeltekst',skip:'.optional-detail,.pill,small'},
    {sel:'.optional-note,.optional-detail,.disclaimer-note,.note',minPx:10.3,label:'voetnoot'},
    {sel:'.pill',minPx:9.9,label:'label'}
  ];
  const allPages=[...stage.querySelectorAll('.a4')];
  [...stage.querySelectorAll('.a4.content')].forEach(page=>{
    const nr=allPages.indexOf(page)+1, body=page.querySelector('.page-body'), foot=page.querySelector('.page-foot');
    if(body&&body.scrollHeight>body.clientHeight+2) push('LAYOUT_OVERFLOW','error','Pagina '+nr+' bevat na compactie nog meer inhoud dan op één A4 past.',nr);
    if(body&&foot){
      const last=[...body.children].pop();
      if(last&&last.getBoundingClientRect().bottom>foot.getBoundingClientRect().top+1) push('LAYOUT_FOOTER_OVERLAP','error','Inhoud op pagina '+nr+' raakt de voettekst.',nr);
    }
    const pb=page.getBoundingClientRect();
    if(body)[...body.children].forEach(c=>{const cb=c.getBoundingClientRect();if(cb.right>pb.right+2)push('LAYOUT_TEXT_OUTSIDE_PAGE','error','Een blok op pagina '+nr+' valt buiten de paginagrenzen.',nr);});
    FLOORS.forEach(f=>{
      page.querySelectorAll(f.sel).forEach(el=>{
        if(f.skip&&el.closest(f.skip)&&!el.matches('.page-body')) return;
        if(!el.textContent||!el.textContent.trim()) return;
        const cs=getComputedStyle(el);
        if(cs.display==='none') return;
        const fs=parseFloat(cs.fontSize);
        if(fs&&fs<f.minPx-0.3) push('LAYOUT_FONT_TOO_SMALL','error','Tekst op pagina '+nr+' is kleiner dan de ondergrens voor '+f.label+' ('+fs.toFixed(1)+'px).',nr);
      });
    });
    if(page.classList.contains('page-risk')) page.querySelectorAll('.matrix .ml').forEach(r=>{ if(!r.textContent.trim()) push('LAYOUT_EMPTY_RISK_NAME','error','Een risicoregel op pagina '+nr+' heeft geen naam.',nr); });
    page.querySelectorAll('.disclaimer-note').forEach(el=>{ if(el.scrollHeight>el.clientHeight+2) push('LAYOUT_DISCLAIMER_TRUNCATED','error','Een disclaimer op pagina '+nr+' wordt afgekapt.',nr); });
    page.querySelectorAll('.blk').forEach(c=>{ if(!(c.textContent||'').trim()) push('LAYOUT_EMPTY_CARD','warning','Een leeg blok op pagina '+nr+'.',nr); });
  });
  if(/[�￾￿\u0000-\u0008\u000B\u000C\u000E-\u001F​-‍⁠]/.test(stage.textContent||'')) push('LAYOUT_RARE_UNICODE','warning','Er staan onzichtbare of ongeldige tekens in het rapport.');
  if(/\bNaN\b|\bInfinity\b|\bundefined\b/.test(stage.textContent||'')) push('LAYOUT_NAN_INFINITY','error','“NaN”, “Infinity” of “undefined” is zichtbaar in het rapport.');
  // Dubbele meldingen samenvoegen (zelfde code + pagina)
  const seen=new Set();
  return warnings.filter(w=>{const k=w.code+'|'+(w.page||'')+'|'+w.message;if(seen.has(k))return false;seen.add(k);return true;});
}

/* ═══════════════════════════════════════════════════════════════════
   Render, print en reset
   ═══════════════════════════════════════════════════════════════════ */
function renderReport(d){
  const stage=document.getElementById('rptStage');
  stage.innerHTML=stripStrayUnicode(
    pageCover(d)+
    pageBanksamenvatting(d)+
    pageEnergie(d)+
    pageMaatregelenAdvies(d)+
    pageFinancieel(d)+
    pageSubsidies(d)+
    pageDuurzaamheid(d)+
    pageRisico(d)+
    pageBeoordeling(d)+
    pageBewijsVervolg(d)
  );
  renumberPages();
  const finish=()=>{
    d.validation=arr(d.validation).filter(w=>!/^(LAYOUT_|PAGE_OVERFLOW)/.test(w.code||''));
    fitAllPagesToA4().forEach(o=>d.validation.push({code:'PAGE_OVERFLOW',severity:'error',page:o.page,overflowPx:o.overflowPx,message:'Pagina '+o.page+' bevat meer inhoud dan op één A4 past.'}));
    try{ d.validation=d.validation.concat(runLayoutQualityChecks()); }
    catch(e){ d.validation.push({code:'LAYOUT_CHECK_FAILED',severity:'warning',message:'De automatische layoutcontrole kon niet volledig worden uitgevoerd.'}); }
    window._lastLayoutValidation=d.validation;
    const old=document.getElementById('qualityBanner'); if(old) old.remove();
    const html=renderQualityBanner(d.validation);
    if(html) stage.insertAdjacentHTML('afterbegin',html);
    updateToolbarMeta(d);
  };
  finish();
  // Webfonts kunnen na de eerste render nog binnenkomen: daarna opnieuw meten.
  if(document.fonts&&document.fonts.status!=='loaded') document.fonts.ready.then(finish);
}

function updateToolbarMeta(d){
  const el=document.getElementById('rptMeta');
  if(!el) return;
  const pages=document.querySelectorAll('#rptStage .a4').length;
  const issues=arr(d.validation).length;
  el.innerHTML=`${esc(d.object_naam||'Dossier')}<span>${pages} pagina’s${issues?` · <a href="#qualityBanner" onclick="document.getElementById('qualityBanner')?.classList.add('open')">${issues} controlepunt${issues===1?'':'en'}</a>`:' · geen controlepunten'}</span>`;
}

function printReport(){
  const orig=document.title;
  const t=currentData?.object_naam||'MB Adviesgroep';
  document.title='Duurzaamheidsdossier '+String(t).replace(/\s*MB\s+Adviesgroep\b.*/i,'').trim();
  try{ fitAllPagesToA4(); }catch(e){}
  let errs=[];
  try{ errs=runLayoutQualityChecks().filter(w=>w.severity==='error'); }catch(e){}
  if(errs.length){
    if(!window.confirm('Dit dossier bevat nog '+errs.length+' layoutfout'+(errs.length===1?'':'en')+' (bijv. tekst die niet volledig zichtbaar is).\n\nToch opslaan als PDF?')) return;
  }
  setTimeout(()=>{ window.print(); setTimeout(()=>{document.title=orig;},800); },120);
}

function resetTool(){
  pdfText='';pdfPages=[];pdfFile=null;brochureFiles=[];photoDataUrl='';currentData=null;
  ['filePdf','filePhoto','fileBroch','extraNotes','eigenInbreng'].forEach(id=>{const e=document.getElementById(id);if(e)e.value='';});
  ['pdfPill','photoPill','brochPill'].forEach(id=>document.getElementById(id)?.classList.remove('on'));
  ['zonePdf','zonePhoto','zoneBroch'].forEach(id=>document.getElementById(id)?.classList.remove('has-file'));
  document.getElementById('pdfTitle').textContent='Sleep het energierapport hierheen';
  document.getElementById('pdfSub').innerHTML='of <u>kies een PDF</u> van je computer';
  document.getElementById('photoTitle').textContent='Foto van het pand';
  document.getElementById('photoSub').textContent='Voor de voorkant · JPG of PNG';
  document.getElementById('brochTitle').textContent='Brochures';
  document.getElementById('brochSub').textContent='Gebouwinfo · één of meer PDF’s';
  document.getElementById('generateBtn').disabled=true;
  document.getElementById('rptStage').innerHTML='';
  document.body.classList.remove('report-mode');
  document.getElementById('appPage').style.display='';
  document.getElementById('uploadBody').style.display='';
  document.getElementById('loading').classList.remove('on');
  document.querySelectorAll('.loading-step').forEach(s=>s.classList.remove('active','done'));
  hideError();
  if(typeof onAppStateChange==='function') onAppStateChange();
  window.scrollTo({top:0,behavior:'instant'});
}
