/* ═══════════════════════════════════════════════════════════════════
   MB Adviesgroep — Subsidie- en regelingenmotor
   ------------------------------------------------------------------
   Eén gedateerde bron van waarheid voor regelingen (peildatum hieronder).
   Per maatregel wordt bepaald welke regeling geldt en wat die indicatief
   oplevert, op basis van het type aanvrager, de locatie, m² en kW.
   Alles wat niet uit een officiële bron volgt, krijgt geen bedrag.

   ONDERHOUD: werk SUBSIDIE_DB jaarlijks bij (ISDE/EIA wijzigen per 1 jan).
   Is de peildatum ouder dan 12 maanden, dan meldt de kwaliteitscontrole dat.
   ═══════════════════════════════════════════════════════════════════ */

const SUBSIDIE_DB = {
  peildatum: '10 december 2026',
  peildatumIso: '2026-12-10',
  uitvoeringsjaar: 2027,          // dossiers worden opgesteld voor uitvoering vanaf dit jaar
  bronnen: {
    isde2027:   {t:'RVO — ISDE: wat wijzigt er vanaf 2027', u:'https://www.rvo.nl/subsidies-financiering/isde-wat-wijzigt-er-2027'},
    isdeIso:    {t:'RVO — ISDE: isolatiemaatregelen woningeigenaren', u:'https://www.rvo.nl/subsidies-financiering/isde/woningeigenaren/isolatiemaatregelen'},
    saldering:  {t:'Rijksoverheid — Salderingsregeling stopt per 1 januari 2027', u:'https://www.rijksoverheid.nl/themas/klimaat-milieu-en-natuur/energie-thuis/salderingsregeling'},
    eia:        {t:'RVO — Energie-investeringsaftrek (EIA)', u:'https://www.rvo.nl/subsidies-financiering/eia/ondernemers'},
    mia:        {t:'RVO — MIA\\Vamil', u:'https://www.rvo.nl/subsidies-financiering/mia-vamil'},
    svve:       {t:'RVO — SVVE: verduurzamingsmaatregelen VvE', u:'https://www.rvo.nl/subsidies-financiering/svve/verduurzamingsmaatregelen'},
    svoh:       {t:'RVO — SVOH: verduurzaming huurwoningen', u:'https://www.rvo.nl/subsidies-financiering/svoh'},
    warmtefonds:{t:'Nationaal Warmtefonds — Energiebespaarlening', u:'https://www.warmtefonds.nl'},
    hypotheek:  {t:'Rijksoverheid — Hogere hypotheek voor energiebesparende maatregelen', u:'https://www.rijksoverheid.nl/themas/klimaat-milieu-en-natuur/duurzame-economie/vraag-en-antwoord/huis-kopen/hogere-hypotheek-energiebesparende-maatregelen'},
    btwPv:      {t:'Ondernemersplein — Btw op zonnepanelen', u:'https://ondernemersplein.overheid.nl/btw-op-zonnepanelen-naar-nul'},
    lokaal:     {t:'Verbeterjehuis — subsidiecheck per postcode', u:'https://www.verbeterjehuis.nl'},
    snn:        {t:'SNN — Maatregel 29 (isolatie Groningen en Noord-Drenthe)', u:'https://www.snn.nl'}
  },
  /* ISDE isolatie (woningeigenaren), bedrag per m² bij één maatregel.
     Bij twee of meer isolatiemaatregelen binnen 24 maanden, of isolatie
     gecombineerd met een warmtepomp/zonneboiler/warmtenet, verdubbelt het
     bedrag. Spouwmuur: € 6,00 vanaf 2027 (was € 5,25). */
  isdeIsolatie: {
    spouw:  {l:'Spouwmuurisolatie', t:6.00,  min:10, max:170, bio:1.5},
    gevel:  {l:'Gevelisolatie',      t:20.25, min:10, max:170, bio:6},
    dak:    {l:'Dakisolatie',        t:16.25, min:20, max:200, bio:5},
    zolder: {l:'Zolder-/vlieringvloerisolatie', t:4.00, min:20, max:130, bio:1.5},
    vloer:  {l:'Vloerisolatie',      t:5.50,  min:20, max:130, bio:2},
    bodem:  {l:'Bodemisolatie',      t:3.00,  min:20, max:130, bio:1}
  },
  /* ISDE glas vanaf 2027 (vast bedrag per m², min 3 m², max 45 m² glas totaal). */
  isdeGlas: {
    standaard: {l:'HR++, triple of vacuümglas (Ud ≤ 1,5)', t:30, min:3, max:45},
    kozijn:    {l:'Triple of vacuümglas in nieuw kozijn (Ud ≤ 1,0)', t:55, min:3, max:45}
  },
  /* ISDE lucht-waterwarmtepomp (incl. hybride) vanaf 2027, 1–70 kW:
     € 1.025 + € 120 per kW; bonus A+++ € 250; bonus slimme aansturing € 200. */
  isdeWarmtepomp: {basis:1025, perKw:120, bonusLabel:250, bonusSlim:200, perKw2026:225},
  ventilatie: 400,  // ISDE, alleen in combinatie met isolatie
  eia: {pct:0.455, pct2026:0.40, minInvestering:2500},
  warmtefonds: {max:28000, nulRenteInkomen:60000},
  hypotheekLeenruimte: {EFG:20000, CD:15000, AB:10000},
  /* Gangbare marktprijzen (€/m², incl. btw en plaatsing) — alleen gebruikt om
     een m²-bandbreedte te schatten als het bronrapport geen oppervlak noemt. */
  marktprijs: {
    spouw:[20,35], gevel:[120,220], dak:[50,130], zolder:[20,40], vloer:[25,45], bodem:[15,30],
    glasStandaard:[150,260], glasKozijn:[550,900]
  }
};

/* Regio's waar ISDE-isolatie niet geldt (koopwoningen); daar is SNN Maatregel 29 gunstiger. */
const SNN_GEMEENTEN=/\b(groningen|aa en hunze|noordenveld|tynaarlo|roden|peize|norg|zuidlaren|eelde|paterswolde|vries|gieten|annen|rolde|gasselte|stadskanaal|veendam|hoogezand|winschoten|delfzijl|appingedam|leek|zuidhorn|haren|ten boer|bedum|uithuizen|winsum|ter apel|oude pekela|nieuwe pekela|veendam)\b/i;

function _eurT(v){ v=Number(v)||0; return '€ '+(Number.isInteger(v)?v.toLocaleString('nl-NL'):v.toLocaleString('nl-NL',{minimumFractionDigits:2,maximumFractionDigits:2})); }
function _nf(n){ return Math.round(Number(n)||0); }
function _range(a,b){ const lo=Math.min(a,b), hi=Math.max(a,b); return {min:_nf(lo), max:_nf(hi)}; }
function _fmtRange(r){ if(!r) return '—'; return r.min===r.max?eurC(r.min):eurC(r.min)+' – '+eurC(r.max).replace('€ ',''); }
function _txt(m){ return _norm([m.naam,m.toelichting,m.categorie,m.uitvoering,m.technische_aannames].filter(Boolean).join(' ')); }

/* Classificeer een maatregel naar subsidiecategorie */
function classifyMeasure(m){
  const n=_norm(m.naam||''), t=_txt(m);
  if(/zonnepane|\bpv\b|zonnestroom|wattpiek|\bwp\b.*panel/.test(n)) return {kind:'pv'};
  if(/zonneboiler/.test(t)) return {kind:'zonneboiler'};
  if(/warmtepomp/.test(n)){
    const sub=/bodem|grond|water[- ]?water|brine/.test(t)?'bodem':/hybride/.test(t)?'hybride':/lucht/.test(t)?'lucht':'lucht';
    return {kind:'warmtepomp',sub};
  }
  if(/ventilat|wtw|warmteterug|co2[- ]?gestuurd|vraaggestuurd/.test(n)) return {kind:'ventilatie'};
  if(/glas|beglazing|kozijn|raam|ramen/.test(n)){
    const kozijn=/kozijn/.test(t) || (/triple|vacuum|vacuüm/.test(t) && /nieuw/.test(t));
    return {kind:'glas',sub:kozijn?'kozijn':'standaard'};
  }
  if(/spouw/.test(t)&&/gevel|muur|spouw/.test(n)) return {kind:'iso',sub:'spouw'};
  if(/gevel|buitenmuur|muurisolatie/.test(n)) return {kind:'iso',sub:'gevel'};
  if(/zolder\s*vloer|zoldervloer|vliering/.test(n)) return {kind:'iso',sub:'zolder'};
  if(/\bdak|dakisolatie|plat dak|hellend dak/.test(n)) return {kind:'iso',sub:'dak'};
  if(/bodem/.test(n)) return {kind:'iso',sub:'bodem'};
  if(/vloer|kruipruimte/.test(n)&&!/vloerverwarm/.test(n)) return {kind:'iso',sub:'vloer'};
  if(/thermostaat|regeling|inregel|led|verlicht|kierdicht|tochtwer/.test(n)) return {kind:'overig',sub:'klein'};
  return {kind:'overig'};
}

/* m² uit AI-veld of uit de naam/toelichting ("30 m²", "30m2") */
function measureArea(m){
  for(const k of ['hoeveelheid_m2','oppervlakte_m2','m2','oppervlak_m2']){ if(hasVal(m[k])&&Number(m[k])>0) return Number(m[k]); }
  const mm=String((m.naam||'')+' '+(m.toelichting||'')).match(/(\d{1,4}(?:[.,]\d+)?)\s*(?:m²|m2|vierkante meter)/i);
  return mm?Number(mm[1].replace(',','.')):null;
}
function measureKw(m){
  for(const k of ['vermogen_kw','kw']){ if(hasVal(m[k])&&Number(m[k])>0) return Number(m[k]); }
  const mm=String((m.naam||'')+' '+(m.toelichting||'')).match(/(\d{1,2}(?:[.,]\d+)?)\s*kw\b(?!h)/i);
  return mm?Number(mm[1].replace(',','.')):null;
}
function _gebruiksopp(d){ const mm=String(d.oppervlakte||'').match(/(\d{2,5})/); return mm?Number(mm[1]):null; }

/* Oppervlak-bandbreedte: bekend → exact; anders uit investering ÷ marktprijs */
function areaRange(m, key, priceKey, lim, go){
  const a=measureArea(m);
  if(a) { const v=Math.max(0,Math.min(a,lim.max)); return {min:v,max:v,exact:true,below:a<lim.min}; }
  const capex=Number(m.capex)||0; const p=SUBSIDIE_DB.marktprijs[priceKey];
  if(!capex||!p) return null;
  let lo=capex/p[1], hi=capex/p[0];
  const capGo = go ? go*({dak:1.0,zolder:0.9,vloer:0.9,bodem:0.9,gevel:1.3,spouw:1.3,glasStandaard:0.35,glasKozijn:0.35}[priceKey]||1) : null;
  if(capGo){ hi=Math.min(hi,capGo); lo=Math.min(lo,hi); }
  hi=Math.min(hi,lim.max); lo=Math.min(lo,hi);
  return {min:Math.round(lo),max:Math.round(hi),exact:false,below:hi<lim.min};
}

function buildSubsidyPlan(d){
  const DB=SUBSIDIE_DB, B=DB.bronnen;
  const aanvr=String(d.aanvrager_type||'particulier');
  const verhuurd=!!(d.aanvrager_context&&d.aanvrager_context.verhuurd);
  const adres=String(d.object_adres||'');
  const pc=(adres.match(/\b(\d{4})\s?[A-Z]{2}\b/)||[])[1];
  const snnRegio = SNN_GEMEENTEN.test(adres) || (pc && Number(pc)>=9500 && Number(pc)<=9999);
  const isWoning = !/kantoor|bedrijf|winkel|bedrijfs|utiliteit|hal|praktijk|horeca|loods/i.test(String(d.functie||'')) ;
  const go=_gebruiksopp(d);
  const ms=arr(d.maatregelen).filter(m=>!m.reeds_aanwezig);
  const cls=ms.map(m=>({m,c:classifyMeasure(m)}));
  const nIso=cls.filter(x=>x.c.kind==='iso'||x.c.kind==='glas').length;
  const heeftWarmte=cls.some(x=>x.c.kind==='warmtepomp'||x.c.kind==='zonneboiler');
  const verdubbelingBasis = cls.filter(x=>x.c.kind==='iso').length>0 && (nIso>=2 || heeftWarmte);

  // Welke hoofdregeling geldt voor gebouwmaatregelen?
  let route='isde';
  if(aanvr==='vve') route='svve';
  else if(aanvr==='ondernemer') route = (isWoning&&verhuurd)?'svoh':'zakelijk';
  else if(verhuurd) route='svoh';
  const verdubbeling = route==='isde' && verdubbelingBasis;

  const rows=[]; let totMin=0, totMax=0, eiaBase=0; const used=new Set(); const letop=[];
  const addReg=id=>used.add(id);

  cls.forEach(({m,c},i)=>{
    const row={nr:i+1,naam:m.naam||'',regeling:'—',grondslag:'',bedrag:null,status:'geen',noot:''};
    const capex=Number(m.capex)||0;
    if(c.kind==='pv'){
      row.regeling= isWoning?'0% btw':'Btw aftrekbaar';
      row.status='fiscaal';
      row.grondslag= isWoning?'Geen btw op aanschaf en installatie':'21% btw, aftrekbaar voor btw-ondernemers';
      row.noot='Geen aanschafsubsidie. Saldering stopt per 1-1-2027.';
      if(route==='zakelijk'&&capex>=DB.eia.minInvestering){ row.regeling='EIA + btw-aftrek'; eiaBase+=capex; }
    }
    else if(route==='isde' && !snnRegio && (c.kind==='iso'||c.kind==='glas')){
      if(c.kind==='iso'){
        const s=DB.isdeIsolatie[c.sub]; const ar=areaRange(m,c.sub,c.sub,s,go);
        const tarief=s.t*(verdubbeling?2:1);
        row.regeling='ISDE';
        if(ar && !ar.below){
          const r=_range(Math.max(ar.min,s.min)*tarief, Math.max(ar.max,s.min)*tarief);
          row.bedrag=r; totMin+=r.min; totMax+=r.max; row.status='subsidiabel';
          row.grondslag=(ar.exact?ar.min+' m²':ar.min+'–'+ar.max+' m² (geschat)')+' × '+_eurT(tarief)+'/m²'+(verdubbeling?' (verdubbeld)':'');
        } else { row.status='voorwaarde'; row.grondslag=_eurT(s.t)+'/m², minimaal '+s.min+' m²'; row.noot='Oppervlak onbekend of onder het minimum.'; }
        row.noot=row.noot||('Min. '+s.min+' m², max. '+s.max+' m²; Rd ≥ '+(c.sub==='spouw'?'1,1':'3,5')+'.');
      } else {
        const g=DB.isdeGlas[c.sub]; const ar=areaRange(m,'glas',c.sub==='kozijn'?'glasKozijn':'glasStandaard',g,go);
        row.regeling='ISDE';
        if(ar && !ar.below){
          const r=_range(Math.max(ar.min,g.min)*g.t, Math.max(ar.max,g.min)*g.t);
          row.bedrag=r; totMin+=r.min; totMax+=r.max; row.status='subsidiabel';
          row.grondslag=(ar.exact?ar.min+' m²':ar.min+'–'+ar.max+' m² (geschat)')+' × € '+g.t+'/m²';
        } else { row.status='voorwaarde'; row.grondslag='€ '+g.t+'/m², minimaal 3 m²'; }
        row.noot=g.l+'. Max. 45 m² glas.';
      }
      addReg('isde');
    }
    else if((route==='isde'||route==='zakelijk'||route==='svoh') && c.kind==='warmtepomp'){
      const W=DB.isdeWarmtepomp;
      if(c.sub==='bodem'){
        row.regeling='ISDE'; row.status='voorwaarde'; row.grondslag='Bedrag per kW volgens meldcodelijst (ongewijzigd in 2027)'; row.noot='Exact bedrag volgt uit de meldcode van het toestel.';
      } else {
        const kw=measureKw(m); const lo=kw||(c.sub==='hybride'?3:5), hi=kw||(c.sub==='hybride'?5:9);
        const r=_range(W.basis+W.perKw*lo, W.basis+W.perKw*hi+W.bonusLabel+W.bonusSlim);
        row.regeling='ISDE'; row.bedrag=r; totMin+=r.min; totMax+=r.max; row.status='subsidiabel';
        row.grondslag='€ 1.025 + € 120 × '+(kw?kw+' kW':lo+'–'+hi+' kW (geschat)')+(', + bonussen A+++ en slim');
        row.noot='Gekocht vóór 31-12-2026: € 225/kW (overgangsregeling).';
      }
      if(route==='zakelijk'&&capex>=DB.eia.minInvestering){ row.regeling+=' + EIA'; eiaBase+=capex; }
      addReg('isde');
    }
    else if(route==='isde' && c.kind==='zonneboiler'){
      row.regeling='ISDE'; row.status='voorwaarde'; row.grondslag='Bedrag volgens meldcodelijst zonneboilers'; addReg('isde');
    }
    else if(route==='isde' && c.kind==='ventilatie'){
      if(nIso>0){ row.regeling='ISDE'; row.bedrag={min:DB.ventilatie,max:DB.ventilatie}; totMin+=DB.ventilatie; totMax+=DB.ventilatie; row.status='subsidiabel'; row.grondslag='Vast bedrag, in combinatie met isolatie'; addReg('isde'); }
      else { row.regeling='—'; row.status='geen'; row.noot='Alleen subsidiabel in combinatie met een isolatiemaatregel.'; }
    }
    else if(route==='isde' && snnRegio && (c.kind==='iso'||c.kind==='glas')){
      row.regeling='SNN Maatregel 29'; row.status='voorwaarde'; row.grondslag='Regionale regeling i.p.v. ISDE-isolatie'; addReg('snn');
    }
    else if(route==='svve' && (c.kind==='iso'||c.kind==='glas'||c.kind==='warmtepomp'||c.kind==='ventilatie')){
      row.regeling='SVVE'; row.status='voorwaarde'; row.grondslag='Bedrag per m² of toestel volgens meldcode'; row.noot='Vooraf aanvragen, vóór uitvoering.'; addReg('svve');
    }
    else if(route==='svoh' && (c.kind==='iso'||c.kind==='glas'||c.kind==='ventilatie')){
      row.regeling='SVOH'; row.status='voorwaarde'; row.grondslag=c.kind==='glas'?(c.sub==='kozijn'?'€ 111/m² triple met nieuw kozijn (2026)':'€ 25/m² HR++ (2026)'):'Bedrag per m² volgens SVOH-tabel'; addReg('svoh');
    }
    else if(route==='zakelijk' && (c.kind==='iso'||c.kind==='glas'||c.kind==='ventilatie'||c.kind==='overig')){
      if(capex>=DB.eia.minInvestering && c.kind!=='overig'){ row.regeling='EIA'; row.status='fiscaal'; row.grondslag='45,5% van '+eurC(capex)+' extra aftrekbaar'; eiaBase+=capex; }
      else { row.regeling='—'; row.status='geen'; row.noot=capex<DB.eia.minInvestering?'Onder de EIA-drempel van € 2.500.':'Niet op de Energielijst als losse maatregel.'; }
    }
    else {
      row.regeling='—'; row.status='geen';
      row.noot = c.sub==='klein'?'Geen landelijke regeling; mogelijk lokale regeling.':'Geen landelijke regeling gevonden voor deze maatregel.';
    }
    rows.push(row);
  });

  /* ── Regelingenkaarten ─────────────────────────────────────────── */
  const R={
    isde:{id:'isde',naam:'ISDE',sub:'Investeringssubsidie duurzame energie en energiebesparing',type:'subsidie',
      bedrag: totMax>0?_fmtRange({min:totMin,max:totMax}):null,
      punten:[
        route==='zakelijk'?'Zakelijke aanvrager: voor warmtepompen en zonneboilers. Een aanvraag die uiterlijk 31-12-2026 is ingediend, houdt de voorwaarden en bedragen van 2026.':'Voor eigenaren van een bestaande woning (gebouwd vóór 2019); een bedrijf voert de isolatie uit. Verhuurders gebruiken de SVOH.',
        ...(route==='isde'?[verdubbeling?'Twee of meer maatregelen binnen 24 maanden: het isolatiebedrag per m² verdubbelt.':'Bij twee of meer isolatiemaatregelen (of isolatie + warmtepomp) binnen 24 maanden verdubbelt het bedrag per m².']:[]),
        'Warmtepomp (lucht-water en hybride) vanaf 2027: € 1.025 + € 120 per kW, plus € 250 bonus bij A+++ en € 200 bij slimme aansturing.'
      ],
      wanneer: route==='zakelijk'?'Via het zakelijke aanvraagproces van RVO; ISDE 2027 opent 5 januari, 12:00 uur.':'Na uitvoering, binnen 24 maanden. ISDE 2027 opent 5 januari, 12:00 uur.',
      bron:B.isde2027},
    snn:{id:'snn',naam:'SNN Maatregel 29',sub:'Isolatie koopwoningen Groningen en Noord-Drenthe',type:'subsidie',bedrag:null,
      punten:['In deze regio geldt ISDE niet voor isolatie van koopwoningen; Maatregel 29 heeft volgens RVO betere voorwaarden.','Warmtepompen vallen wel onder ISDE.'],
      wanneer:'Volgens de voorwaarden van SNN.',bron:B.snn},
    svve:{id:'svve',naam:'SVVE',sub:'Subsidie verduurzaming voor VvE’s',type:'subsidie',bedrag:null,
      punten:['Voor (gemengde) VvE’s, woonverenigingen en wooncoöperaties; ook voor advies en onderzoek.','De VvE vraagt aan, op basis van een ALV-besluit.','In 2027 komt er € 25 miljoen extra budget bij en wordt de regeling vereenvoudigd.'],
      wanneer:'Vóór de uitvoering aanvragen.',bron:B.svve},
    svoh:{id:'svoh',naam:'SVOH',sub:'Subsidie verduurzaming en onderhoud huurwoningen',type:'subsidie',bedrag:null,
      punten:['Voor particuliere en zakelijke verhuurders van bestaande huurwoningen.','Per 31 oktober 2026 was nog ruim € 101 miljoen beschikbaar.','UF-schuim is uitgesloten van subsidie.'],
      wanneer:'Onder € 25.000 subsidie: eerst uitvoeren, daarna aanvragen.',bron:B.svoh},
    eia:{id:'eia',naam:'EIA',sub:'Energie-investeringsaftrek',type:'fiscaal',
      bedrag: eiaBase>0?eurC(eiaBase*DB.eia.pct)+' extra aftrek':null,
      punten:['Vanaf 2027 mag 45,5% van de investering extra van de fiscale winst worden afgetrokken (was 40%).','Het bedrijfsmiddel staat op de Energielijst en kost minimaal € 2.500.','Netto voordeel = aftrek × belastingtarief. Combinatie met ISDE op hetzelfde bedrijfsmiddel vooraf fiscaal laten toetsen.'],
      wanneer:'Binnen 3 maanden na de opdracht of koopovereenkomst melden bij RVO.',bron:B.eia},
    mia:{id:'mia',naam:'MIA\\Vamil',sub:'Milieu-investeringsaftrek en willekeurige afschrijving',type:'fiscaal',bedrag:null,
      punten:['Alleen voor bedrijfsmiddelen op de Milieulijst, zoals biobased isolatie of circulaire renovatie.','Het budget is in 2026 verlaagd; check de actuele Milieulijst-code.'],
      wanneer:'Binnen 3 maanden na de investeringsverplichting melden.',bron:B.mia},
    warmtefonds:{id:'warmtefonds',naam:'Energiebespaarlening',sub:'Nationaal Warmtefonds',type:'lening',
      bedrag:'Tot € 28.000',
      punten:['0% rente bij een verzamelinkomen tot € 60.000 per jaar.','Geen afsluitkosten; de lening wordt uitgekeerd via een bouwdepot.','Een lening, geen subsidie: verlaagt de eigen inbreng, niet de investering.'],
      wanneer:'Vóór uitvoering, op basis van offertes.',bron:B.warmtefonds},
    hypotheek:{id:'hypotheek',naam:'Extra hypotheekruimte',sub:'Leennormen energiebesparende maatregelen',type:'lening',bedrag:null,
      punten:['Label E, F of G: € 20.000 extra; C of D: € 15.000; A++ tot en met B: € 10.000. Met NHG wordt bij E, F of G standaard met € 20.000 gerekend.'],
      wanneer:'Bij aankoop of oversluiten, via de hypotheekverstrekker.',bron:B.hypotheek},
    btw:{id:'btw',naam:isWoning?'0% btw op zonnepanelen':'Btw op zonnepanelen',sub:'Fiscale regeling, geen subsidie',type:'fiscaal',bedrag:null,
      punten:isWoning?['Op of bij een woning: 0% btw op aanschaf en installatie.','Het voordeel zit al in de offerteprijs; er valt niets terug te vragen.']:['Op een bedrijfspand zonder woonfunctie: 21% btw, aftrekbaar voor btw-ondernemers.'],
      wanneer:'Automatisch via de factuur.',bron:B.btwPv},
    lokaal:{id:'lokaal',naam:'Gemeente en provincie',sub:'Lokale subsidies en duurzaamheidsleningen',type:'lokaal',bedrag:null,
      punten:['Veel gemeenten hebben een eigen isolatie- of duurzaamheidsregeling, soms aanvullend op ISDE. Check per postcode wat er voor dit adres openstaat.'],
      wanneer:'Meestal vóór uitvoering aanvragen.',bron:B.lokaal}
  };
  const lbl=String(d.huidig_label||'').toUpperCase();
  const leenruimte = /^[EFG]$/.test(lbl)?DB.hypotheekLeenruimte.EFG:/^[CD]$/.test(lbl)?DB.hypotheekLeenruimte.CD:/^(A\+\+|A\+|A|B)$/.test(lbl)?DB.hypotheekLeenruimte.AB:null;
  if(leenruimte) R.hypotheek.bedrag='Tot '+eurC(leenruimte)+' extra';

  const ids=[];
  if(route==='isde'){ if(used.has('isde')) ids.push('isde'); if(used.has('snn')) ids.push('snn'); ids.push('warmtefonds'); if(isWoning) ids.push('hypotheek'); }
  if(route==='svve'){ ids.push('svve'); R.warmtefonds.naam='VvE Energiebespaarlening'; R.warmtefonds.bedrag='Lening voor de VvE'; R.warmtefonds.punten=['Financiert het eigen deel van de VvE, aanvullend op de SVVE.','Een lening, geen subsidie.']; ids.push('warmtefonds'); }
  if(route==='svoh'){ ids.push('svoh'); if(used.has('isde')) ids.push('isde'); }
  if(route==='zakelijk'){ if(eiaBase>0) ids.push('eia'); if(used.has('isde')) ids.push('isde'); ids.push('mia'); }
  if(cls.some(x=>x.c.kind==='pv')) ids.push('btw');
  ids.push('lokaal');
  const kaarten=[...new Set(ids)].map(id=>R[id]).filter(Boolean);

  /* ── Aandachtspunten ───────────────────────────────────────────── */
  if(cls.some(x=>x.c.kind==='pv')) letop.push({h:'Salderen stopt per 1 januari 2027',t:'Teruggeleverde stroom kan dan niet meer worden weggestreept tegen verbruik. Tot 2030 geldt een terugleververgoeding van minimaal 50% van de kale leveringsprijs. Toets of de opbrengst van zonnepanelen in het bronrapport nog uitgaat van saldering.',bron:B.saldering});
  if(cls.some(x=>x.c.kind==='warmtepomp'&&x.c.sub!=='bodem')) letop.push({h:'Warmtepomp vóór 31 december 2026 kopen scheelt subsidie',t:'Bij aankoop uiterlijk 31-12-2026 en installatie in 2027 geldt nog € 225 per kW in plaats van € 120. Bij een warmtepomp van 5 kW is dat € 525 meer.',bron:B.isde2027});
  if(cls.some(x=>x.c.kind==='glas'&&x.c.sub==='kozijn')) letop.push({h:'Triple glas met nieuw kozijn: subsidie halveert in 2027',t:'Van € 111 naar € 55 per m². Glas dat uiterlijk 31-12-2026 is gekocht, valt nog onder het bedrag van 2026.',bron:B.isde2027});
  if(route==='isde'&&!snnRegio&&!verdubbeling&&cls.filter(x=>x.c.kind==='iso').length===1) letop.push({h:'Tweede isolatiemaatregel verdubbelt de subsidie',t:'Wordt binnen 24 maanden nog een isolatiemaatregel of een warmtepomp uitgevoerd, dan verdubbelt het bedrag per m² voor de isolatie.',bron:B.isdeIso});

  /* ── Bewijsstukken voor de aanvraag ────────────────────────────── */
  const bewijs = route==='isde'
    ? ['Bewijs van aanschaf (getekende offerte of opdrachtbevestiging)','Facturen met m² en meldcode per maatregel, apart van niet-subsidiabel werk','Betaalbewijzen (bankafschrift)','Bij een warmtepomp: installatiegegevens en vermogen in kW']
    : route==='zakelijk'
    ? ['Offertes en opdrachtbevestiging met datum (start van de 3-maandentermijn)','Energielijst- of Milieulijstcode per bedrijfsmiddel','Facturen en betaalbewijzen','Fiscale verwerking via de aangifte']
    : route==='svve'
    ? ['ALV-besluit over de maatregelen','Offertes en (bij grotere projecten) een verduurzamingsadvies','Facturen, betaalbewijzen en meetstaten na uitvoering']
    : ['Bewijs van verhuur van de woning','Offertes, facturen en betaalbewijzen','Meetstaten en meldcodes per maatregel'];

  const plan={
    peildatum:DB.peildatum, jaar:DB.uitvoeringsjaar, route, aanvrager:aanvr, verhuurd, snnRegio, isWoning,
    rows, kaarten, letop, bewijs, verdubbeling,
    totaal: totMax>0?{min:_nf(totMin),max:_nf(totMax)}:null,
    eiaAftrek: eiaBase>0?_nf(eiaBase*DB.eia.pct):null,
    bronnen:[...new Set([...kaarten.map(k=>k.bron),...letop.map(l=>l.bron)])].filter(Boolean)
  };
  d.subsidie_plan=plan;

  // Compatibel met de rest van de pipeline (bewijsregels, controles, teksten)
  d.subsidies=kaarten.filter(k=>k.type==='subsidie'||k.type==='fiscaal').map(k=>({
    naam:k.naam,type:k.type,status:k.bedrag?'mogelijk relevant':'te controleren',bron:k.bron?k.bron.t:'',bron_datum:DB.peildatum,
    voor:k.sub,voorwaarden:k.punten[0],bedrag:k.bedrag||null
  }));
  d.subsidies_extra=[];

  // Indicatieve subsidie meenemen in de financiële analyse — conservatief
  // (ondergrens), alleen als het bronrapport zelf geen subsidiebedrag gaf.
  const capex=Number(d.capex_totaal)||0;
  if(plan.totaal && !(Number(d.capex_subsidie)>0) && capex>0){
    d.capex_subsidie=Math.min(plan.totaal.min, Math.round(capex*0.45));
    d._subsidie_indicatief=true;
  }
  if(Number(d.capex_subsidie)>0) d.subsidie_tekst=eurC(d.capex_subsidie)+(d._subsidie_indicatief?' (indicatief, ondergrens)':'');

  d.subsidies_disclaimer='Bedragen zijn indicatief, op basis van de officiële tarieven per '+DB.peildatum+' voor uitvoering in '+DB.uitvoeringsjaar+'. Het definitieve bedrag hangt af van m², meldcode en toekenning door RVO, gemeente of financier. Subsidie is niet gegarandeerd.';
  d.subsidie_conclusie=plan.totaal?('Op basis van de geadviseerde maatregelen is indicatief '+_fmtRange(plan.totaal)+' subsidie mogelijk. '+d.subsidies_disclaimer):d.subsidies_disclaimer;
  return d;
}

/* Kwaliteitscontrole: waarschuw als de regelingendatabase verouderd is. */
function subsidyFreshnessWarning(){
  const age=(Date.now()-new Date(SUBSIDIE_DB.peildatumIso).getTime())/864e5;
  return age>365?{code:'SUBSIDIE_DB_VEROUDERD',severity:'warning',message:'De subsidiegegevens zijn ouder dan 12 maanden (peildatum '+SUBSIDIE_DB.peildatum+'). Werk SUBSIDIE_DB in subsidies.js bij.'}:null;
}
