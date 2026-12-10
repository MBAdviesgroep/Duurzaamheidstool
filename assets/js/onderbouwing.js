/* ═══════════════════════════════════════════════════════════════════
   MB Adviesgroep — Onderbouwing: bronverificatie, primaire energie,
   taxonomietoets en dossierbeoordeling.
   ------------------------------------------------------------------
   Uitgangspunt: elk getal moet herleidbaar zijn. Wat uit het bronrapport
   komt, wordt teruggezocht in de PDF. Wat de tool zelf afleidt, gebeurt
   met officiële grenswaarden of kentallen mét bron, en wordt als
   afgeleid gemarkeerd.
   ═══════════════════════════════════════════════════════════════════ */

/* Energielabel woningen: primair fossiel energiegebruik (EP2) per klasse,
   kWh/m² per jaar (NTA 8800, Omgevingsregeling bijlage IX). */
const LABEL_EP2 = {
  'A++++':[null,0], 'A+++':[0,50], 'A++':[50,75], 'A+':[75,105], 'A':[105,160],
  'B':[160,190], 'C':[190,250], 'D':[250,290], 'E':[290,335], 'F':[335,380], 'G':[380,null]
};
/* CO₂-emissiefactoren (CO2emissiefactoren.nl, lijst 2026), directe emissie. */
const CO2_FACTOREN = { gas:1.779, stroom:0.401, bron:'CO2emissiefactoren.nl 2026: aardgas 1,779 kg/m³, grijze stroom 0,401 kg/kWh' };
const TAXONOMIE_PED_DREMPEL = 30; // EU-taxonomie activiteit 7.2: ≥ 30% minder primaire energievraag

/* ── 1. Bronverificatie ─────────────────────────────────────────────── */
function _numbersInText(t){
  const out=[];
  String(t||'').replace(/(\d{1,3}(?:[.\s]\d{3})+|\d+)(?:,(\d+))?/g,(m,int,dec)=>{
    const n=Number(String(int).replace(/[.\s]/g,'')+(dec?'.'+dec:''));
    if(isFinite(n)) out.push(n);
    return m;
  });
  // Ook "3.7" (decimale punt) en "3,700" (Engelse notatie) meenemen
  String(t||'').replace(/(\d+)\.(\d{1,2})(?!\d)/g,(m,a,b)=>{ out.push(Number(a+'.'+b)); return m; });
  String(t||'').replace(/(\d{1,3}),(\d{3})(?!\d)/g,(m,a,b)=>{ out.push(Number(a+b)); return m; });
  return out;
}
function _normTxt(s){ return String(s||'').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g,'').replace(/[^a-z0-9]+/g,' ').trim(); }

function verifyValue(v, pages, hint){
  const n=Number(v);
  if(!isFinite(n)||n===0) return null;
  const tol=Math.max(0.51, Math.abs(n)*0.005);
  const order=[...pages.keys()];
  if(hint&&hint>=1&&hint<=pages.length){ order.splice(order.indexOf(hint-1),1); order.unshift(hint-1); }
  for(const i of order){
    if(pages[i]._nums.some(x=>Math.abs(x-n)<=tol)) return {status:'gevonden',pagina:i+1};
  }
  return {status:'niet gevonden',pagina:null};
}

function verifySources(d, rawPages){
  const pages=arr(rawPages).map(t=>{ const o=new String(t||''); o._nums=_numbersInText(t); o._norm=_normTxt(t); return o; });
  const leesbaar=pages.length>0 && pages.reduce((a,p)=>a+p.length,0)>400;
  const items=[];
  const add=(groep,label,waarde,hint,fmt,ref)=>{
    if(!hasVal(waarde)||!(Number(waarde)>0)) return;
    const r=leesbaar?verifyValue(waarde,pages,hint):{status:'niet gecontroleerd',pagina:null};
    if(!r) return;
    const it={groep,label,waarde:Number(waarde),weergave:fmt?fmt(waarde):String(waarde),status:r.status,pagina:r.pagina};
    items.push(it); if(ref) ref(it);
  };
  arr(d.maatregelen).forEach(m=>{
    const hint=Number(m.bron_pagina)||null;
    m._bron={};
    const capexBron = hasVal(m.investering)?Number(m.investering):(hasVal(m.capex)?Number(m.capex):null);
    const besBron   = hasVal(m.besparing)?Number(m.besparing):(hasVal(m.bes)?Number(m.bes):null);
    add('Maatregel',(m.naam||'')+' · investering',capexBron,hint,eurC,it=>m._bron.capex=it);
    add('Maatregel',(m.naam||'')+' · besparing',besBron,hint,eurC,it=>m._bron.bes=it);
    if(m.bron_citaat && leesbaar){
      const q=_normTxt(m.bron_citaat).split(' ').filter(w=>w.length>2).slice(0,8).join(' ');
      m._bron.citaat = q && pages.some(p=>p._norm.includes(q)) ? 'gevonden' : 'niet gevonden';
    }
  });
  const bp=d.bron_paginas||{};
  add('Object','Energiekosten per jaar',d.energiekosten_huidig,Number(bp.energiekosten)||null,eurC);
  add('Object','Gasverbruik (m³)',String(d.gasverbruik||'').replace(/[^\d.,]/g,'').replace(/\./g,'').replace(',','.'),null,v=>Number(v).toLocaleString('nl-NL')+' m³');
  add('Object','Stroomverbruik (kWh)',String(d.stroomverbruik||'').replace(/[^\d.,]/g,'').replace(/\./g,'').replace(',','.'),null,v=>Number(v).toLocaleString('nl-NL')+' kWh');
  add('Object','EP2 vóór (kWh/m²·jr)',d.ep2_voor,Number(bp.ep2)||null,v=>num1(v));
  add('Object','EP2 na (kWh/m²·jr)',d.ep2_na,Number(bp.ep2)||null,v=>num1(v));
  add('Object','CO₂ vóór (ton/jr)',d.co2_voor_ton,Number(bp.co2)||null,v=>num1(v));
  const gecontroleerd=items.filter(i=>i.status!=='niet gecontroleerd');
  d.bronverificatie={
    leesbaar, paginas:pages.length,
    items, totaal:gecontroleerd.length, gevonden:gecontroleerd.filter(i=>i.status==='gevonden').length
  };
  return d;
}

/* ── 2. Primaire energie en taxonomietoets ──────────────────────────── */
function applyPrimaryEnergy(d){
  const ev=hasVal(d.ep2_voor)?Number(d.ep2_voor):null, en=hasVal(d.ep2_na)?Number(d.ep2_na):null;
  let ped=null;
  if(ev>0 && en!=null && ev>en){
    const p=Math.round((ev-en)/ev*100);
    ped={basis:'bron',min:p,max:p,ep2_voor:ev,ep2_na:en,tekst:'EP2 '+num1(ev)+' → '+num1(en)+' kWh/m² per jaar (bronrapport)'};
  } else if(d.huidig_label && d.streef_label && LABEL_EP2[d.huidig_label] && LABEL_EP2[d.streef_label]){
    const [vLo,vHi]=LABEL_EP2[d.huidig_label], [nLo,nHi]=LABEL_EP2[d.streef_label];
    if(vLo!=null && vLo>0){
      const naHoog = nHi==null?null:nHi, naLaag = nLo==null?0:Math.max(0,nLo);
      const min = naHoog==null?null:Math.max(0,Math.round((vLo-naHoog)/vLo*100));
      const max = vHi==null?null:Math.min(100,Math.round((vHi-naLaag)/vHi*100));
      if(min!=null) ped={basis:'labelgrenzen',min,max,tekst:'Afgeleid uit de officiële labelgrenzen: '+d.huidig_label+' ('+(vLo)+(vHi!=null?'–'+vHi:'+')+') → '+d.streef_label+' ('+(nLo==null?'≤ 0':nLo)+(nHi!=null?'–'+nHi:'')+' kWh/m²·jr)'};
    }
  } else if(hasVal(d._ped_uit_brontekst)){
    const p=Number(d._ped_uit_brontekst); ped={basis:'brontekst',min:p,max:p,tekst:'Percentage zoals genoemd in de tekst van het bronrapport'};
  }
  d.ped=ped;
  d.primaire_energie_reductie_pct = ped ? ped.min : null;

  const tax=d.taxonomie=d.taxonomie||{};
  let status='niet beoordeeld', uitleg='Onvoldoende gegevens over de primaire energievraag vóór en na renovatie.';
  if(ped){
    if(ped.min>=TAXONOMIE_PED_DREMPEL){ status=ped.basis==='bron'?'voldoet':'voldoet waarschijnlijk'; uitleg=ped.basis==='bron'
        ?'De primaire energievraag daalt met '+ped.min+'%, boven de drempel van 30%.'
        :'Op basis van de labelgrenzen daalt de primaire energievraag met minimaal '+ped.min+'%. Bevestigen met de EP2-waarden van het energielabel vóór en na.'; }
    else if(ped.max!=null && ped.max>=TAXONOMIE_PED_DREMPEL){ status='twijfel'; uitleg='De reductie ligt tussen '+ped.min+'% en '+ped.max+'%: of de drempel van 30% wordt gehaald, blijkt pas uit de EP2-waarden.'; }
    else { status='voldoet niet'; uitleg='De verwachte reductie van de primaire energievraag ('+ped.min+(ped.max!==ped.min&&ped.max!=null?'–'+ped.max:'')+'%) blijft onder de drempel van 30%.'; }
  }
  tax.ped_toets={status,uitleg,drempel:TAXONOMIE_PED_DREMPEL};
  if(/voldoet/.test(status) && status!=='voldoet niet') tax.eligibility_status='mogelijk relevant';
  tax.alignment_status='niet vastgesteld';
  return d;
}

/* ── 3. Dossierbeoordeling: prestatie × onderbouwing ───────────────── */
const LABEL_PUNTEN={'A++++':100,'A+++':95,'A++':90,'A+':85,'A':75,'B':60,'C':45,'D':30,'E':20,'F':10,'G':0};

function computeDossierBeoordeling(d, context){
  context=context||{};
  const lvl=computeAssuranceLevel(d, context);
  d.assurance_niveau=lvl;
  const comp=[];
  const push=(as,l,v,w,regel)=>comp.push({as,l,v:v==null?null:Math.round(Math.max(0,Math.min(100,v))),w,regel,beschikbaar:v!=null});

  // Prestatie — wat levert de verduurzaming op?
  const sl=String(d.streef_label||'').toUpperCase();
  push('Prestatie','Energielabel na uitvoering',LABEL_PUNTEN[sl]!=null?LABEL_PUNTEN[sl]:null,0.40,
    LABEL_PUNTEN[sl]!=null?('Label '+sl+' = '+LABEL_PUNTEN[sl]+' punten (G = 0, A = 75, A++++ = 100)'):'Geen streeflabel in het bronrapport');
  const ped=d.ped;
  const pedPts=ped?(ped.min>=30?70+Math.min(30,ped.min-30):ped.min/30*70):null;
  push('Prestatie','Minder primaire energie',pedPts,0.35,
    ped?(ped.min+'%'+(ped.basis==='labelgrenzen'?' (minimaal, uit labelgrenzen)':'')+'; 30% (taxonomiedrempel) = 70 punten, 60% = 100'):'Niet te bepalen zonder EP2 of labeltraject');
  const co2Twijfel=!!d._co2_reductie_onwaarschijnlijk_hoog;
  const co2=d._co2_betrouwbaar&&hasVal(d.co2_reductie_pct)&&!co2Twijfel?Number(d.co2_reductie_pct):null;
  push('Prestatie','Minder CO₂ (scope 1 en 2)',co2,0.25,co2!=null?(co2+'% reductie = '+Math.round(Math.min(100,co2))+' punten (1 punt per procent)'):
    (co2Twijfel?'Niet meegeteld: '+d.co2_reductie_pct+'% is onwaarschijnlijk hoog voor dit pakket':'Geen betrouwbare CO₂-cijfers'));

  // Onderbouwing — hoe hard zijn de cijfers?
  const lvlPts={1:0,2:35,3:70,4:100}[lvl];
  push('Onderbouwing','Bewijsniveau',lvlPts,0.35,'Niveau '+lvl+' van 4 = '+lvlPts+' punten (alleen bronrapport = 35, met offertes = 70, na uitvoering = 100)');
  const bv=d.bronverificatie;
  const bvPts=(bv&&bv.totaal>0)?bv.gevonden/bv.totaal*100:null;
  push('Onderbouwing','Cijfers teruggevonden in bron',bvPts,0.30,
    bvPts!=null?(bv.gevonden+' van '+bv.totaal+' getallen letterlijk teruggevonden in het bronrapport'):'Niet gecontroleerd: de tekst van de PDF was niet leesbaar');
  const kern=[
    ['huidig label',!!d.huidig_label],['streeflabel',!!d.streef_label],['energiekosten',Number(d.energiekosten_huidig)>0&&!d._kosten_indicatief],
    ['verbruik',!!(Number(String(d.gasverbruik||'').replace(/\D/g,''))||Number(String(d.stroomverbruik||'').replace(/\D/g,'')))],
    ['investering',Number(d.capex_totaal)>0],['besparing',Number(d.bes_jaar)>0],['CO₂ vóór/na',!!d._co2_betrouwbaar&&!d._co2_uit_verbruik],['EP2 vóór/na',!!(d.ped&&d.ped.basis==='bron')]
  ];
  const nKern=kern.filter(k=>k[1]).length;
  push('Onderbouwing','Volledigheid kerngegevens',nKern/kern.length*100,0.15,nKern+' van '+kern.length+' kerngegevens aanwezig'+(nKern<kern.length?' (ontbreekt: '+kern.filter(k=>!k[1]).map(k=>k[0]).join(', ')+')':''));

  // Plausibiliteit: tegenstrijdige of onwaarschijnlijke broncijfers kosten punten.
  const afw=[];
  if(d._bes_gecapt) afw.push(['besparing in de bron hoger dan realistisch t.o.v. de energiekosten',50]);
  if(d._co2_reductie_onwaarschijnlijk_hoog) afw.push(['CO₂-reductie uitzonderlijk hoog voor dit pakket',30]);
  if(d._co2_scope_mismatch) afw.push(['CO₂-totaal en scope 1+2 sluiten niet op elkaar aan',20]);
  if(d._co2_som_afwijkt) afw.push(['CO₂ per maatregel telt niet op tot het totaal',10]);
  const plaus=Math.max(0,100-afw.reduce((a,x)=>a+x[1],0));
  push('Onderbouwing','Plausibiliteit van de cijfers',plaus,0.20,afw.length?('Aftrek voor: '+afw.map(x=>x[0]+' (−'+x[1]+')').join('; ')):'Geen tegenstrijdige of onwaarschijnlijke cijfers gevonden (100 punten)');

  const axis=as=>{ const c=comp.filter(x=>x.as===as&&x.beschikbaar); if(!c.length) return null; const W=c.reduce((a,x)=>a+x.w,0); return Math.round(c.reduce((a,x)=>a+x.v*x.w,0)/W); };
  const P=axis('Prestatie'), O=axis('Onderbouwing');
  let oordeel;
  if(O==null||O<40) oordeel='Onvoldoende onderbouwd: eerst aanvullende stukken nodig';
  else if(P==null) oordeel='Verduurzamingseffect niet te beoordelen: label- en energiegegevens ontbreken';
  else if(P>=60&&O>=60&&afw.length) oordeel='Kansrijk: duidelijke verduurzaming, maar niet alle cijfers kloppen met elkaar';
  else if(P>=60&&O>=60) oordeel='Sterk dossier: duidelijke verduurzaming, goed onderbouwd';
  else if(P>=60) oordeel='Kansrijk: duidelijke verduurzaming, onderbouwing nog aanvullen';
  else if(O>=60) oordeel='Goed onderbouwd, met een beperkt verduurzamingseffect';
  else oordeel='Beperkt effect en beperkte onderbouwing: aanvullen vóór gebruik als duurzaamheidsbijlage';

  d.beoordeling={prestatie:P,onderbouwing:O,componenten:comp,oordeel,kern};
  d.bankscore=(P!=null&&O!=null)?Math.round((P+O)/2):(P!=null?P:O);
  d._oordeel_vast=oordeel;
  d.radar=comp.filter(c=>c.beschikbaar).map(c=>({l:c.l,v:c.v}));
  const tax=(d.taxonomie&&d.taxonomie.ped_toets)||{status:'niet beoordeeld'};
  d.bankscore_componenten=[
    {l:'Prestatie (wat levert het op)',v:P!=null?P+' / 100':'niet te beoordelen'},
    {l:'Onderbouwing (hoe hard zijn de cijfers)',v:O!=null?O+' / 100':'niet te beoordelen'},
    {l:'Bewijsniveau',v:'Niveau '+lvl+' van 4'},
    {l:'Cijfers teruggevonden in bronrapport',v:(bv&&bv.totaal>0)?bv.gevonden+' van '+bv.totaal:'niet gecontroleerd'},
    {l:'EU-taxonomie 7.2 (≥ 30% minder primaire energie)',v:tax.status}
  ];
  return d;
}
