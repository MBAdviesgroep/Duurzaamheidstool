/* ─── CIJFER-RECONCILIATIE — één consistente bron voor alle pagina's ─── */
/* ═══════════════════════════════════════════════════════════════════
   CANONIEKE OPMAAK — overal exact dezelfde formattering
   ═══════════════════════════════════════════════════════════════════ */
function NBSP(s){return String(s).replace(/ /g,'\u00A0');}
function eurC(v){return '\u20AC\u00A0'+Math.round(Number(v)||0).toLocaleString('nl-NL');}
function num1(v){return (Number(v)||0).toLocaleString('nl-NL',{minimumFractionDigits:1,maximumFractionDigits:1});}
function num2(v){return (Number(v)||0).toLocaleString('nl-NL',{minimumFractionDigits:2,maximumFractionDigits:2});}
function pctC(v){return (Math.round(Number(v)||0))+'%';}
function tonC(v){const n=Number(v)||0;return (n>=10?Math.round(n).toLocaleString('nl-NL'):num1(n))+'\u00A0t';}
function jrC(v){return num1(v)+'\u00A0jr';}
function _norm(v){return String(v||'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'');}

/* ═══════════════════════════════════════════════════════════════════
   reconcileNumbers — ÉÉN BRON VAN WAARHEID
   De maatregelentabel uit het verduurzamingsrapport is leidend. Alle
   kerncijfers worden hier vastgezet en zijn daarna door het hele dossier
   identiek. Validatieregels vangen onlogische combinaties af.
   ═══════════════════════════════════════════════════════════════════ */
/* Maatregelen die het pand AL heeft (uit het instructieveld) deterministisch uitsluiten. */
/* Maatregelen die het pand AL heeft, uitsluiten van de investeringstotalen.
   Gebruikersnotities wegen ALTIJD zwaarder dan automatisch herkende tekst
   (zowel de eigen tekstherkenning hieronder als een "reeds_aanwezig"-vlag
   dat de AI meegeeft). Uitgesloten posten verdwijnen niet stilzwijgend,
   maar worden apart bewaard in d.reeds_aanwezig_voorzieningen zodat de
   frontend ze kan tonen als "Reeds aanwezig en daarom niet meegenomen
   als nieuwe investering." */
function applyExclusions(d, notes){
  if(!d || !Array.isArray(d.maatregelen)) return d;
  d.reeds_aanwezig_voorzieningen=Array.isArray(d.reeds_aanwezig_voorzieningen)?d.reeds_aanwezig_voorzieningen:[];
  const norm=s=>String(s||'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'');

  // 1) Expliciet gemarkeerd door de AI (reeds_aanwezig:true op de post zelf).
  const splitFlagged=(list)=>{
    const keep=[]; const removed=[];
    (list||[]).forEach(m=>{ if(m&&m.reeds_aanwezig===true) removed.push(m); else keep.push(m); });
    return {keep,removed};
  };
  let r1=splitFlagged(d.maatregelen);
  d.maatregelen=r1.keep;
  d.reeds_aanwezig_voorzieningen=d.reeds_aanwezig_voorzieningen.concat(r1.removed);
  if(Array.isArray(d.maatregelen_extra)){
    const r1b=splitFlagged(d.maatregelen_extra);
    d.maatregelen_extra=r1b.keep;
    d.reeds_aanwezig_voorzieningen=d.reeds_aanwezig_voorzieningen.concat(r1b.removed);
  }

  // 2) Gebruikersnotities — wegen zwaarder dan alles hierboven. Zoek
  //    expliciete "heeft al ..." / "al aanwezig" / "neem ... niet op" passages.
  const t=String(notes||'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'');
  if(!t) return d;
  const triggers=/(heeft\s+al|al\s+aanwezig|reeds\s+aanwezig|aanwezig:|al\s+voorzien|niet\s+op(?:nemen)?|uitsluiten|exclude|al\s+geisoleerd|al\s+gedaan)/.test(t);
  const KW=[
    {re:/dakisolat|dak\s*geisoleerd|dak\b/, kw:/dakisolat|dak/},
    {re:/zonnepane|zonnepv|\bpv\b|zonnestroom|zonne[- ]?energie|panelen/, kw:/zonnepane|\bpv\b|zonnestroom|zonne|panelen/},
    {re:/cv[- ]?ketel|hr[- ]?ketel|combiketel|nieuwe\s+ketel/, kw:/cv[- ]?ketel|hr[- ]?ketel|combiketel|\bketel\b/},
    {re:/hr\+\+|hr\s*\+\+|triple|isolatieglas|hr\+\+\s*glas|dubbel\s*glas|beglazing/, kw:/hr\+\+|triple|isolatieglas|beglazing|\bglas\b/},
    {re:/spouw|gevelisolat/, kw:/spouw|gevelisolat|gevel/},
    {re:/vloerisolat|bodemisolat/, kw:/vloerisolat|bodemisolat|vloer/},
    {re:/warmtepomp/, kw:/warmtepomp/},
    {re:/zonneboiler/, kw:/zonneboiler/},
    {re:/ventilat|wtw/, kw:/ventilat|wtw/}
  ];
  const excl=[];
  if(triggers){ KW.forEach(k=>{ if(k.re.test(t)) excl.push(k.kw); }); }
  if(!excl.length) return d;
  const isExcluded=m=>{ const n=norm(m&&m.naam); return excl.some(re=>re.test(n)); };
  const r2keep=[]; const r2removed=[];
  d.maatregelen.forEach(m=>{ if(isExcluded(m)) r2removed.push(m); else r2keep.push(m); });
  d.maatregelen=r2keep;
  d.reeds_aanwezig_voorzieningen=d.reeds_aanwezig_voorzieningen.concat(r2removed);
  if(Array.isArray(d.maatregelen_extra)) d.maatregelen_extra=d.maatregelen_extra.filter(m=>!isExcluded(m));
  return d;
}

function getAanvragerType(){
  const el=document.querySelector('input[name="aanvrager"]:checked');
  const v=el?el.value:'particulier';
  return (v==='ondernemer'||v==='vve'||v==='particulier')?v:'particulier';
}
function aanvragerLabel(t){
  return t==='ondernemer'?'Ondernemer / zakelijk':t==='vve'?'VvE':'Particulier';
}

/* ═══════════════════════════════════════════════════════════════════
   dedupeAndPrioritizeMeasures — voorkomt dubbeltelling van technisch
   identieke maatregelen en bepaalt een adviesprioritering die niet
   uitsluitend op terugverdientijd is gebaseerd (financieel, label,
   technische volgorde, risico op dubbel werk, comfort).
   ═══════════════════════════════════════════════════════════════════ */
function dedupeAndPrioritizeMeasures(d){
  if(!d || !Array.isArray(d.maatregelen)) return d;
  const norm=s=>String(s||'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'');

  // Alleen letterlijke/technisch identieke dubbelen samenvoegen: gevel- en
  // spouwmuurisolatie zijn vrijwel altijd dezelfde ingreep.
  const isGevel=n=>/gevel/.test(n), isSpouw=n=>/spouw/.test(n);
  const gevelIdx=d.maatregelen.findIndex(m=>isGevel(norm(m.naam)));
  const spouwIdx=d.maatregelen.findIndex(m=>isSpouw(norm(m.naam)));
  if(gevelIdx>-1 && spouwIdx>-1 && gevelIdx!==spouwIdx){
    const keepIdx=(d.maatregelen[gevelIdx].capex||0)>=(d.maatregelen[spouwIdx].capex||0)?gevelIdx:spouwIdx;
    const dropIdx=keepIdx===gevelIdx?spouwIdx:gevelIdx;
    d.maatregelen[keepIdx].toelichting=(d.maatregelen[keepIdx].toelichting||'')+' (Gevel- en spouwmuurisolatie zijn hier als één post samengevoegd om dubbeltelling te voorkomen.)';
    d.maatregelen.splice(dropIdx,1);
  }

  // ── TECHNISCHE VOLGORDE (hard, niet financieel te overrulen) ──
  // 1 = isoleren (schil), 2 = glas, 3 = ventilatie, 4 = warmtepomp/installatie,
  // 5 = zonnepanelen/opwek. Comfortmaatregelen (thermostaten e.d.) hebben geen
  // technische afhankelijkheid en worden als fase 1 behandeld (kunnen altijd
  // meteen, hoeven nergens op te wachten). Een warmtepomp mag NOOIT vóór
  // openstaande isolatie/glas komen te staan, ook niet als zijn eigen
  // terugverdientijd korter is dan die van de isolatiemaatregel.
  const phaseOf=(n)=>{
    if(/glas|beglazing|kozijn/.test(n)) return 2;
    if(/isolat|spouw|gevel|dak|vloer|bodem|hr\+|triple|kierdicht/.test(n)) return 1;
    if(/thermosta|zoneregel|led|verlicht|inregel|waterzijdig/.test(n)) return 1;
    if(/ventilat|wtw/.test(n)) return 3;
    if(/warmtepomp|zonneboiler/.test(n)) return 4;
    if(/zonnepane|\bpv\b|zonnestroom/.test(n)) return 5;
    return 3;
  };
  const classify=(m)=>{
    const n=norm(m.naam); const tvt=Number(m.tvt)||0;
    const phase=phaseOf(n);
    const isSchil=phase<=2;
    const isOpwek=phase===5;
    const isComfort=/thermosta|zoneregel|led|verlicht|inregel|waterzijdig/.test(n);
    // Staat er nog een niet-reeds-aanwezige maatregel uit een eerdere technische
    // fase in het pakket? Dan mag deze maatregel niet als "eerst uitvoeren" gelden.
    const heeftEerdereFase=d.maatregelen.some(x=>!x.reeds_aanwezig && phaseOf(norm(x.naam))<phase);
    // Sub-scores 0-100
    const financial=Math.max(0,Math.min(100,100-tvt*4));
    const label=(isSchil||phase===4)?90:(isOpwek?55:35);
    const technical=isSchil?85:(phase===3?60:(phase===4?55:(isComfort?45:40)));
    const risk=(phase>=4 && heeftEerdereFase)?35:75;
    const comfort=(isSchil||isComfort)?80:45;
    const priority_score=Math.round(financial*0.35+label*0.20+technical*0.20+risk*0.15+comfort*0.10);
    let tier, volgorde;
    if(tvt>20){ tier=5; volgorde='Alleen na nader onderzoek'; }
    else if(phase<=2){ tier=(tvt<=10)?1:2; volgorde='Eerst uitvoeren'; }
    else if(phase===3){ tier=heeftEerdereFase?2:((tvt<=10)?1:2); volgorde=tier===1?'Eerst uitvoeren':'Daarna uitvoeren'; }
    else if(phase===4){ tier=heeftEerdereFase?3:((tvt<=10)?1:2); volgorde=tier<=2?(tier===1?'Eerst uitvoeren':'Daarna uitvoeren'):'Daarna uitvoeren'; }
    else if(phase===5){ tier=4; volgorde='Optioneel'; }
    else { tier=(tvt<=10)?1:3; volgorde=(tvt<=10)?'Eerst uitvoeren':'Daarna uitvoeren'; }
    return {priority_score,priority_tier:tier,technical_phase:phase,volgorde};
  };
  // Sorteer PRIMAIR op technische fase (isolatie/glas altijd vóór installatie/opwek),
  // en pas binnen dezelfde fase op priority_score. Zo kan een gunstige eigen
  // terugverdientijd een warmtepomp nooit vóór openstaande isolatie plaatsen.
  d.maatregelen=d.maatregelen.map(m=>({...m,...classify(m)})).sort((a,b)=>
    (a.technical_phase||3)-(b.technical_phase||3) || (b.priority_score||0)-(a.priority_score||0)
  );
  if(Array.isArray(d.maatregelen_extra)) d.maatregelen_extra=d.maatregelen_extra.map(m=>({...m,...classify(m)}));
  return d;
}

/* Bewijsniveau (1-4) wordt uitsluitend bepaald door daadwerkelijk aanwezige
   documenten/signalen — nooit standaard op 3 gezet. Een enkel leesbaar
   energierapport zonder offertes, facturen of oplevering blijft op niveau 2. */
function computeAssuranceLevel(d, context){
  context = context || {};
  const notes=_norm(context.notes||'');
  const docs=(d && d.assurance_documenten_aanwezig) || {};
  const hasReadableSource = (context.pdfTextLength||0) > 400;
  let level = hasReadableSource ? 2 : 1;
  const offerteSignal = !!(docs.offertes || (context.brochureCount||0) > 0 || /offerte/.test(notes));
  const factuurSignal = !!(docs.facturen || /\bfactu(u|re)r/.test(notes));
  const opleveringSignal = !!(docs.oplevering || /opgeleverd|oplevering|uitgevoerd en afgerond/.test(notes));
  const labelSignal = !!(docs.nieuw_energielabel || /nieuw energielabel|ep-online/.test(notes));
  const meterdataSignal = !!(docs.meterdata || /meterdata|meterstand/.test(notes));
  if(offerteSignal && level<3) level=3;
  if((opleveringSignal||labelSignal) && (factuurSignal||meterdataSignal)) level=4;
  return Math.max(1,Math.min(4,Math.round(level)));
}

/* Interne, indicatieve dossierbeoordeling (GEEN externe rating/certificering).
   Reproduceerbaar uit reële kenmerken van het pand + het dossier zelf.
   Ontbrekende informatie verlaagt de score; boven 85 alleen bij uitzonderlijk
   sterke onderbouwing (niveau 4 + volledige cijferset + ruime labelsprong). */
function computeEsgScore(d, context){
  context = context || {};
  const clamp=(v,lo,hi)=>Math.max(lo,Math.min(hi,v));
  const toN=v=>{const n=Number(String(v==null?'':v).replace(/[^0-9.,-]/g,'').replace(',','.'));return isFinite(n)?n:0;};
  const lvl=computeAssuranceLevel(d, context);
  d.assurance_niveau=lvl;
  const huidig=Number(d.label_huidig_idx); const streef=Number(d.label_streef_idx);
  const heeftLabels=isFinite(huidig)&&isFinite(streef);
  const stappen=heeftLabels?Math.max(0,streef-huidig):0;
  const co2pct=toN(d.co2_reductie_pct);
  const heeftCo2=!!(d.co2_reductie_ton||d.co2_reductie_pct);
  const tvt=toN(d.tvt_jaar)|| (toN(d.capex_totaal)&&toN(d.bes_jaar)?toN(d.capex_totaal)/toN(d.bes_jaar):0);
  const nMaat=Array.isArray(d.maatregelen)?d.maatregelen.length:0;
  const heeftVerbruik=!!(toN(d.gasverbruik)||toN(d.stroomverbruik));
  const heeftKosten=toN(d.energiekosten_huidig)>0 && !d._kosten_indicatief;
  const capexOk=toN(d.capex_totaal)>0 && toN(d.bes_jaar)>0;
  const heeftAdres=!!(d.object_adres && String(d.object_adres).trim());

  // 5 dimensies (0-100). Ontbrekende data trekt de dimensie omlaag i.p.v. hem
  // op een optimistisch gemiddelde te houden.
  const transitie = heeftLabels
    ? clamp(30 + streef*4.0 + stappen*3.0, 25, 88)
    : 35; // geen labeltraject bekend -> laag, niet geraden
  const datakwaliteit = clamp(30 + (heeftVerbruik?16:0) + (heeftKosten?14:0) + (capexOk?12:0) + (heeftAdres?6:0), 25, 88);
  const bewijs = clamp(18 + lvl*15, 25, 85); // niveau 2 -> 48, niveau 3 -> 63, niveau 4 -> 78
  const klimaat = heeftCo2 ? clamp(35 + co2pct*0.40, 30, 88) : 35; // "niet beoordeeld" i.p.v. optimistisch geraden
  const rapportage = clamp(28 + Math.min(nMaat,8)*4.5 + (capexOk?10:0) + (tvt>0&&tvt<=15?6:0), 25, 88);

  const radar=[
    {l:'Transitierisico',v:Math.round(transitie)},
    {l:'Datakwaliteit',v:Math.round(datakwaliteit)},
    {l:'Bewijsniveau',v:Math.round(bewijs)},
    {l:'Klimaatprestatie',v:Math.round(klimaat)},
    {l:'Rapportage',v:Math.round(rapportage)}
  ];
  const W=[0.25,0.20,0.20,0.15,0.20];
  let score=Math.round(radar.reduce((s,r,i)=>s+r.v*W[i],0));

  // Harde bovengrenzen: nooit >85 zonder uitzonderlijk sterke onderbouwing
  // (niveau 4 + volledige cijferset + ruime labelsprong), en een lager
  // bewijsniveau begrenst de score altijd naar beneden.
  const uitzonderlijkSterk = lvl>=4 && capexOk && heeftVerbruik && heeftKosten && heeftCo2 && stappen>=3;
  let hardCap = uitzonderlijkSterk ? 92 : 85;
  if(lvl<=1) hardCap=Math.min(hardCap,55);
  else if(lvl===2) hardCap=Math.min(hardCap,70);
  else if(lvl===3) hardCap=Math.min(hardCap,82);
  score=clamp(score,0,hardCap);

  d.radar=radar;
  d.bankscore=score;
  d.bankscore_componenten=[
    {l:'Interne dossierbeoordeling (gewogen)',v:d.bankscore+' / 100'},
    {l:'Bewijsniveau',v:'Niveau '+lvl+' / 4'},
    {l:'Datakwaliteit',v:heeftVerbruik?'Werkelijk verbruik verwerkt':'Niet meegenomen in deze indicatieve berekening'},
    {l:'Labeltraject',v:heeftLabels?'Bekend uit bronrapport':'Niet meegenomen in deze indicatieve berekening'},
    {l:'Klimaatindicatie',v:heeftCo2?'CO₂-cijfers rekenkundig gecontroleerd':'Niet meegenomen in deze indicatieve berekening'},
    {l:'Rapportagegereedheid',v:lvl>=3?'Voorwaardelijk — bewijsstukken nog aan te leveren':'Aanvullende onderbouwing nodig'}
  ];
  return d;
}
function reconcileNumbers(d){
  const num=v=>{ if(typeof v==='number') return isFinite(v)?v:0;
    const n=Number(String(v==null?'':v).replace(/[^0-9.,-]/g,'').replace(/\.(?=\d{3}(\D|$))/g,'').replace(',','.'));
    return isNaN(n)?0:n; };
  const hasVal=v=>v!==null&&v!==undefined&&String(v).trim()!=='' && !(typeof v==='number'&&isNaN(v));
  const r1=n=>Math.round((Number(n)||0)*10)/10;
  const r2=n=>Math.round((Number(n)||0)*100)/100;
  d._assumptions=Array.isArray(d._assumptions)?d._assumptions:[];
  const noteAssumption=(field,explanation,source_type)=>{ d._assumptions.push({field,explanation,source_type:source_type||'aanname'}); };

  const ms=Array.isArray(d.maatregelen)?d.maatregelen:[];
  ms.forEach(m=>{ m.capex=num(m.capex); m.bes=num(m.bes); m.opwek=num(m.opwek); m.co2=r2(num(m.co2)); m.tvt=num(m.tvt); });

  // ── OPWEKMAATREGELEN (zonnepanelen e.d.): het financiële voordeel is
  //    "opbrengst uit opwek", GEEN energiebesparing — ook als de bron of AI
  //    dit abusievelijk in het besparingsveld heeft gezet. Herclassificeer
  //    dit hier één keer, zodat de rest van het dossier consistent leest. ──
  const isOpwekMaatregel=m=>/zonnepaneel|zonnepanelen|pv|zonnestroom|zonne[- ]?energie|zonneweide|zonnecollector/i.test(String(m.naam||m.name||''));
  ms.forEach(m=>{
    if(isOpwekMaatregel(m) && m.bes>0){
      m.opwek=(m.opwek>0?m.opwek:0)+m.bes;
      m.bes=0;
      m._opwek_geherclassificeerd=true;
    }
    m.total_financial_benefit_year=r2(m.bes+m.opwek);
  });

  // ── INVESTERING: som van de maatregelen is leidend ──
  const sumCapex=ms.reduce((a,m)=>a+m.capex,0);
  let capex=num(d.capex_totaal);
  if(sumCapex>0) capex=sumCapex; else if(capex<=0) capex=sumCapex;

  // ── JAARLIJKSE BESPARING: som van de maatregelen is leidend (exclusief
  //    opwekrendement, dat apart wordt opgeteld als "opbrengst uit opwek"). ──
  const sumBes=ms.reduce((a,m)=>a+m.bes,0);
  let bes=num(d.bes_jaar);
  if(sumBes>0) bes=sumBes; else if(bes<=0 && !ms.some(isOpwekMaatregel)) bes=sumBes;

  // ── OPBRENGST UIT OPWEK — apart van energiebesparing, nooit samengevoegd
  //    tot één "besparing" tenzij de bron dit expliciet zo aanlevert. Som van
  //    de (eventueel geherclassificeerde) opwekmaatregelen is leidend. ──
  const sumOpwek=ms.reduce((a,m)=>a+m.opwek,0);
  const opwek=sumOpwek>0?sumOpwek:num(d.opbrengst_opwek_jaar);

  // ── VALIDATIE: huidige energiekosten. De BRONWAARDE is leidend en wordt
  //    NOOIT opgehoogd. Ontbreekt ze én ontbreekt verbruik, dan blijft de
  //    waarde NULL ("niet uit bron vastgesteld") — nooit €0. Is er wel
  //    verbruik bekend, dan wordt een indicatieve schatting berekend en
  //    duidelijk als zodanig gemarkeerd. ──
  let kosten=num(d.energiekosten_huidig);
  let kostenIndicatief=false;
  let kostenOnbekend=false;
  if(kosten<=0){
    const gas=num(d.gasverbruik), stroom=num(d.stroomverbruik);
    if(gas>0||stroom>0){
      kosten=Math.round((gas*1.45+stroom*0.40)/10)*10;
      kostenIndicatief=true;
      noteAssumption('energiekosten_huidig','Indicatief berekend uit het opgegeven gas-/stroomverbruik (geen bronwaarde).','berekend');
    } else {
      kostenOnbekend=true;
    }
  }
  // ── VALIDATIE: jaarlijkse besparing kan nooit een onrealistisch deel van de
  //    huidige energiekosten beslaan (tenzij opbrengst uit opwek dit verklaart).
  //    Alleen toepassen als de energiekosten daadwerkelijk bekend zijn. ──
  let besGecapt=false;
  if(!kostenOnbekend && bes>0 && kosten>0 && bes>kosten*0.75){
    const capped=Math.max(10,Math.round(kosten*0.70/10)*10);
    const factor=capped/bes;
    ms.forEach(m=>{ m.bes=Math.round(m.bes*factor); });
    bes=ms.reduce((a,m)=>a+m.bes,0);
    besGecapt=true;
    noteAssumption('bes_jaar','Besparing besloeg een onrealistisch deel van de energiekosten en is begrensd op ±70% van de energiekosten; opbrengst uit opwek wordt apart getoond.','berekend');
  }

  // ── PER MAATREGEL: TVT consistent met eigen capex/besparing + opwek ──
  ms.forEach(m=>{ m.total_financial_benefit_year=r2(m.bes+m.opwek); if(m.total_financial_benefit_year>0){ m.tvt=r1(m.capex/m.total_financial_benefit_year); } else m.tvt=m.tvt||0; });

  // ── PAKKET-TVT & BREAK-EVEN: één basis = bruto investering ──
  const totJaarEffect = bes + opwek;
  const tvt = totJaarEffect>0 ? r1(capex/totJaarEffect) : 0;
  const breakEven = totJaarEffect>0 ? Math.ceil(capex/totJaarEffect) : 0;

  // ── CO₂: gescheiden velden co2_voor_ton / co2_na_ton / co2_reductie_ton /
  //    co2_reductie_pct. Alleen een reductiecijfer tonen als het aantoonbaar
  //    is afgeleid uit scope-cijfers, brondata of werkelijk verbruik — nooit
  //    puur geraden uit het aantal labelstappen. Ontbreekt betrouwbare data,
  //    dan blijven de CO₂-velden NULL en toont de tekstlaag de vaste zin
  //    "kan nog niet betrouwbaar worden vastgesteld". ──
  const sumCo2=r2(ms.reduce((a,m)=>a+m.co2,0));
  const gasV=num(d.gasverbruik), stroomV=num(d.stroomverbruik);

  // ── SCOPE 1/2 EXPLICIET: als losse scope-cijfers zijn aangeleverd
  //    (co2_voor_scope1/2, co2_na_scope1/2), is het totaal ALTIJD de som
  //    daarvan — nooit een apart aangeleverd totaal dat kan afwijken. ──
  const heeftScopeVoor=hasVal(d.co2_voor_scope1)&&hasVal(d.co2_voor_scope2);
  const heeftScopeNa=hasVal(d.co2_na_scope1)&&hasVal(d.co2_na_scope2);
  let scopeVoor1=heeftScopeVoor?r1(num(d.co2_voor_scope1)):null;
  let scopeVoor2=heeftScopeVoor?r1(num(d.co2_voor_scope2)):null;
  let scopeNa1=heeftScopeNa?r1(num(d.co2_na_scope1)):null;
  let scopeNa2=heeftScopeNa?r1(num(d.co2_na_scope2)):null;
  let co2ScopeMismatch=false;

  let voorTot=heeftScopeVoor?r1(scopeVoor1+scopeVoor2):(d.scope_voor?num(d.scope_voor.tot):0);
  let naTot=heeftScopeNa?r1(scopeNa1+scopeNa2):(d.scope_na?num(d.scope_na.tot):0);
  if(!voorTot && hasVal(d.co2_voor_ton)) voorTot=num(d.co2_voor_ton);
  if(!naTot && hasVal(d.co2_na_ton)) naTot=num(d.co2_na_ton);
  // Als scope 1+2 én een los aangeleverd totaal allebei bestaan en meer dan
  // een afrondingsmarge uiteenlopen: totaal blijft leidend op scope-som,
  // maar de afwijking wordt gemeld via runQualityChecks (CO2_SCOPE_MISMATCH).
  if(heeftScopeVoor && hasVal(d.co2_voor_ton) && Math.abs(num(d.co2_voor_ton)-voorTot)>0.15) co2ScopeMismatch=true;
  if(heeftScopeNa && hasVal(d.co2_na_ton) && Math.abs(num(d.co2_na_ton)-naTot)>0.15) co2ScopeMismatch=true;
  let co2t=null, co2pct=null, co2Betrouwbaar=false, co2UitVerbruik=false;
  if(gasV>0 || stroomV>0){
    // Indicatieve schatting uit werkelijk verbruik — alleen gebruikt als er
    // geen directe scope-cijfers uit de bron beschikbaar zijn, en duidelijk
    // als afgeleide berekening gemarkeerd (geen labelstappen-gok).
    if(!(voorTot>0 && voorTot>=naTot && voorTot>0)){
      const s1=gasV*1.78/1000, s2=stroomV*0.34/1000; // ton CO2/jr scope 1/2, kentallen
      const baseline=r1(s1+s2);
      if(baseline>0){
        voorTot=baseline;
        // Zonder een bron-reductiepercentage kunnen we de "na"-situatie niet
        // betrouwbaar ramen; dan tonen we alleen de huidige uitstoot en géén
        // reductiecijfer, i.p.v. een gegokt percentage.
        d.scope_voor={s1:r1(s1),s2:r1(s2),tot:baseline};
        noteAssumption('co2_voor_ton','Indicatief berekend uit het opgegeven gas-/stroomverbruik (kentallen), niet uit het bronrapport.','berekend');
        co2UitVerbruik=true;
      }
    }
  }
  if(voorTot>0 && naTot>=0 && voorTot>naTot){
    co2t=r1(voorTot-naTot);
    co2pct=Math.round((co2t/voorTot)*100);
    co2Betrouwbaar=true;
  } else if(sumCo2>0 && hasVal(d.co2_reductie_ton)){
    co2t=sumCo2; co2pct=hasVal(d.co2_reductie_pct)?num(d.co2_reductie_pct):null;
    co2Betrouwbaar=true;
  } else if(hasVal(d.co2_reductie_ton) && num(d.co2_reductie_ton)>0){
    co2t=num(d.co2_reductie_ton); co2pct=hasVal(d.co2_reductie_pct)?num(d.co2_reductie_pct):null;
    co2Betrouwbaar=true;
  }
  d._co2_uit_verbruik=co2UitVerbruik;
  d._co2_betrouwbaar=co2Betrouwbaar;
  // CO₂ per maatregel evenredig schalen naar het canonieke totaal, zodat de
  // maatregelsom aansluit op de leidende scope 1+2-reductie.
  let co2SomAfwijkt=false;
  if(co2Betrouwbaar && co2t>0 && sumCo2>0){
    const cf=co2t/sumCo2;
    if(Math.abs(cf-1)>0.08) co2SomAfwijkt=true;
    ms.forEach(m=>{ m.co2=r2(m.co2*cf); });
  }

  // ── PRIMAIRE ENERGIE — alleen een indicatieve reductie tonen als het
  //    labeltraject daadwerkelijk bekend is; anders NULL i.p.v. een gegokt
  //    percentage. ──
  const heeftLabels=Number.isFinite(Number(d.label_huidig_idx)) && Number.isFinite(Number(d.label_streef_idx)) && d.label_huidig_idx!==null && d.label_streef_idx!==null;
  let primPct=null;
  if(heeftLabels){
    const stappenLabel=Math.max(0,Number(d.label_streef_idx)-Number(d.label_huidig_idx));
    primPct=Math.min(60,Math.max(10,stappenLabel*8+10));
    noteAssumption('primaire_energie_reductie_pct','Indicatief afgeleid uit het aantal labelstappen — nader te bevestigen na uitvoering.','berekend');
  }

  // ── OPPERVLAKTE altijd mét m² (als bekend) ──
  let opp=String(d.oppervlakte||'').trim();
  if(opp){ if(!/m²|m2|㎡/i.test(opp)) opp=opp.replace(/[^\d.,]/g,'')+' m²'; opp=opp.replace(/\s*m2/i,' m²').replace(/\s*m²/,' m²'); }

  // ── WEGSCHRIJVEN ──
  d.maatregelen=ms;
  d.capex_totaal=Math.round(capex);
  d.bes_jaar=Math.round(bes);
  d.opbrengst_opwek_jaar=Math.round(opwek);
  d.totale_financiele_opbrengst_jaar=Math.round(bes+opwek);
  d.energiekosten_huidig=kostenOnbekend?null:Math.round(kosten);
  d._kosten_indicatief=kostenIndicatief;
  d._kosten_onbekend=kostenOnbekend;
  d._bes_gecapt=besGecapt;
  d.bes_maand=bes>0?Math.round(bes/12):0;
  d.tvt_jaar=tvt||null; d.tvt_afgeleid=true;
  d.break_even_jaar=breakEven||null; d.break_even_afgeleid=true;
  d.co2_reductie_ton=co2t;
  d.co2_reductie_pct=co2pct;
  d.co2_voor_ton=voorTot>0?r1(voorTot):null;
  d.co2_na_ton=(voorTot>0&&naTot>=0)?r1(naTot):null;
  d.co2_som_maatregelen=r2(ms.reduce((a,m)=>a+m.co2,0));
  d._co2_som_afwijkt=co2SomAfwijkt;
  d.primaire_energie_reductie_pct=primPct;
  if(opp) d.oppervlakte=opp;
  if(voorTot>0){ d.scope_voor=d.scope_voor||{}; d.scope_voor.tot=r1(voorTot); if(naTot>=0){ d.scope_na=d.scope_na||{}; d.scope_na.tot=r1(naTot); } }
  // ── SCOPE 1/2-canonieke velden — alleen gevuld als er daadwerkelijk een
  //    scope-uitsplitsing bekend is (uit expliciete invoer of brontekst-regex);
  //    anders null i.p.v. een gegokte 0/0-verdeling. ──
  if(heeftScopeVoor){ d.co2_voor_scope1=scopeVoor1; d.co2_voor_scope2=scopeVoor2; d.scope_voor={s1:scopeVoor1,s2:scopeVoor2,tot:r1(voorTot)}; }
  else if(d.scope_voor && hasVal(d.scope_voor.s1) && hasVal(d.scope_voor.s2) && (d.scope_voor.s1>0||d.scope_voor.s2>0)){ d.co2_voor_scope1=r1(num(d.scope_voor.s1)); d.co2_voor_scope2=r1(num(d.scope_voor.s2)); }
  else { d.co2_voor_scope1=null; d.co2_voor_scope2=null; }
  if(heeftScopeNa){ d.co2_na_scope1=scopeNa1; d.co2_na_scope2=scopeNa2; d.scope_na={s1:scopeNa1,s2:scopeNa2,tot:r1(naTot)}; }
  else if(d.scope_na && hasVal(d.scope_na.s1) && hasVal(d.scope_na.s2) && (d.scope_na.s1>0||d.scope_na.s2>0)){ d.co2_na_scope1=r1(num(d.scope_na.s1)); d.co2_na_scope2=r1(num(d.scope_na.s2)); }
  else { d.co2_na_scope1=null; d.co2_na_scope2=null; }
  d._co2_scope_mismatch=co2ScopeMismatch;
  // ── PLAUSIBILITEITSCONTROLE: een reductie >75% zonder dat scope 1 (gas)
  //    vrijwel volledig is weggevallen, duidt op een niet-volledig
  //    geëlektrificeerd pakket (bv. hybride warmtepomp) met een te hoog
  //    berekend reductiepercentage — wordt gemeld, niet stilzwijgend
  //    doorgelaten. ──
  d._co2_reductie_onwaarschijnlijk_hoog=false;
  if(co2Betrouwbaar && co2pct!=null && co2pct>75){
    const volledigElektrisch = (d.co2_na_scope1!=null) ? (d.co2_na_scope1<=0.05) : null;
    if(volledigElektrisch===false || volledigElektrisch===null){
      d._co2_reductie_onwaarschijnlijk_hoog=true;
    }
  }

  // ── GRAFIEKDATA — alleen bouwen als er echte basisgetallen zijn. ──
  d.cashflow=(capex>0)?Array.from({length:16},(_,i)=>Math.round(-capex+(bes+opwek)*i)):[];
  d.co2_pad=(voorTot>0&&naTot>=0)?Array.from({length:16},(_,i)=>r1(voorTot-(voorTot-naTot)*Math.min(1,i/2))):[];

  // ── DATUM dynamisch ──
  d.datum_rapport=formatDutchDate(d.datum_rapport);
  // ── POSTCODE-notatie: altijd "1234 AB" met exact één spatie, nooit aan elkaar. ──
  if(d.object_adres) d.object_adres=formatDutchPostcode(d.object_adres);
  return d;
}
/* Nederlandse postcode altijd met precies één spatie tussen cijfers en
   letters ("1791 GG"), ook als de bron "1791GG" (geen spatie) of
   "1791  GG" (dubbele spatie) aanlevert. */
function formatDutchPostcode(s){
  return String(s||'').replace(/\b(\d{4})\s*([A-Za-z]{2})\b/g,'$1 $2');
}
/* ═══════════════════════════════════════════════════════════════════
   NULL-VEILIGE FORMATTERS — nooit €0 / 0% tonen wanneer "onbekend"
   bedoeld wordt. Gebruikt door alle teksthelpers en paginafuncties.
   ═══════════════════════════════════════════════════════════════════ */
/* ═══════════════════════════════════════════════════════════════════
   TEKSTLIMIETEN & UNICODE-SANITIZING — de frontend kort AI-tekst zelf
   veilig in, i.p.v. te vertrouwen op de AI om zich aan lengtes te houden.
   ═══════════════════════════════════════════════════════════════════ */
/* splitSentences — deelt tekst op in complete zinnen (op punt/uitroep-/
   vraagteken gevolgd door een spatie of het einde van de tekst). Gebruikt
   door truncateWords/truncateChars om NOOIT midden in een zin af te breken:
   liever een grammaticaal complete, kortere tekst dan een zin met "…". */
function splitSentences(s){
  const parts=s.match(/[^.!?]+[.!?]+(\s+|$)/g);
  if(!parts || !parts.length) return [s];
  return parts.map(p=>p.trim()).filter(Boolean);
}
function truncateWords(text,maxWords){
  const s=String(text||'').trim();
  if(!s) return s;
  const words=s.split(/\s+/);
  if(words.length<=maxWords) return s;
  // Bouw de tekst op uit complete zinnen zolang die binnen de limiet passen —
  // korten door samen te vatten (weglaten van latere zinnen), niet door
  // af te breken midden in een zin.
  const sentences=splitSentences(s);
  if(sentences.length>1){
    let out='', wc=0;
    for(const sent of sentences){
      const sw=sent.split(/\s+/).length;
      if(wc+sw>maxWords) break;
      out+=(out?' ':'')+sent; wc+=sw;
    }
    if(out) return out.trim();
  }
  // Fallback (één lange zin zonder punt binnen de limiet): woord-inkorting.
  return words.slice(0,maxWords).join(' ').replace(/[.,;:!?]*$/,'')+'…';
}
function truncateChars(text,maxChars){
  const s=String(text||'').trim();
  if(s.length<=maxChars) return s;
  const sentences=splitSentences(s);
  if(sentences.length>1){
    let out='';
    for(const sent of sentences){
      if((out+sent).length>maxChars) break;
      out+=(out?' ':'')+sent;
    }
    if(out) return out.trim();
  }
  return s.slice(0,maxChars).replace(/\s+\S*$/,'')+'…';
}
function limitArray(items,maxItems){
  return Array.isArray(items)?items.slice(0,maxItems):[];
}
function compactSentence(text,maxChars){
  return truncateChars(text,maxChars);
}
/* formatDutchDate — normaliseert ELKE redelijke datuminvoer (ISO
   "2026-07-14", "14-07-2026", "14/07/2026", of al-Nederlandse tekst) naar
   de vaste lange Nederlandse notatie "14 juli 2026". Onherkenbare of lege
   invoer valt terug op de datum van vandaag — nooit een rauwe ISO-string
   tonen. ═══════════════════════════════════════════════════════════ */
function formatDutchDate(v){
  const fmt=(d)=>d.toLocaleDateString('nl-NL',{day:'numeric',month:'long',year:'numeric'});
  if(!v) return fmt(new Date());
  const s=String(v).trim();
  // Al in Nederlandse langvorm ("14 juli 2026" of "14 juli 2026 ") — direct gebruiken.
  if(/^\d{1,2}\s+[a-zA-Zé]+\s+\d{4}$/.test(s)) return s;
  let m;
  if((m=s.match(/^(\d{4})-(\d{2})-(\d{2})/))){ const d=new Date(+m[1],+m[2]-1,+m[3]); if(!isNaN(d)) return fmt(d); }
  if((m=s.match(/^(\d{1,2})[-\/](\d{1,2})[-\/](\d{4})/))){ const d=new Date(+m[3],+m[2]-1,+m[1]); if(!isNaN(d)) return fmt(d); }
  const d=new Date(s);
  if(!isNaN(d)) return fmt(d);
  return fmt(new Date());
}

function sanitizeText(value){
  return String(value==null?'':value)
    .replace(/\uFFFE|\uFFFF/g,'')
    .replace(/\u00AD/g,'')
    .replace(/[\u200B-\u200D\u2060]/g,'')
    .replace(/\bdnsh\b/gi,'DNSH')
    .replace(/\s+/g,' ')
    .normalize('NFC')
    .trim();
}

function fmtEurOrNA(v){ return (v===null||v===undefined||isNaN(Number(v))||Number(v)===0&&v!=='0'&&false)?'niet meegenomen in deze berekening':(v?eurC(v):'niet meegenomen in deze berekening'); }
function fmtPctOrNA(v){ return (v===null||v===undefined||isNaN(Number(v)))?'niet meegenomen in deze berekening':pctC(v); }
function fmtJrOrNA(v){ return (v===null||v===undefined||isNaN(Number(v))||Number(v)<=0)?'niet meegenomen in deze berekening':jrC(v); }
function fmtTonOrNA(v){ return (v===null||v===undefined||isNaN(Number(v)))?'niet meegenomen in deze berekening':tonC(v); }

/* ═══════════════════════════════════════════════════════════════════
   buildCo2Sentence — DE ENIGE plek die CO₂-teksten formuleert. Voorkomt
   de "reductie% naar X ton"-fout door voor/na/reductie/percentage altijd
   in dezelfde, ondubbelzinnige volgorde te noemen. Toont géén cijfer als
   de brongegevens onvoldoende betrouwbaar zijn.
   ═══════════════════════════════════════════════════════════════════ */
function buildCo2Sentence(d){
  if(!d || !d._co2_betrouwbaar || !(Number(d.co2_voor_ton)>0) || d.co2_na_ton===null || d.co2_na_ton===undefined || d.co2_reductie_ton===null || d.co2_reductie_ton===undefined){
    return 'Een kwantitatieve CO₂-reductie kan op basis van de aangeleverde gegevens nog niet betrouwbaar worden vastgesteld.';
  }
  const voor=num1(d.co2_voor_ton), na=num1(d.co2_na_ton), red=num1(d.co2_reductie_ton);
  const pctTxt=(d.co2_reductie_pct!==null&&d.co2_reductie_pct!==undefined)?`, oftewel ongeveer ${pctC(d.co2_reductie_pct)}`:'';
  const waarschuwing=d._co2_reductie_onwaarschijnlijk_hoog?' De geraamde CO₂-reductie is uitzonderlijk hoog voor het voorgestelde maatregelenpakket en moet technisch worden bevestigd.':'';
  return `De geraamde uitstoot daalt van ${voor} ton naar ${na} ton CO₂-equivalent per jaar. Dit is een reductie van ongeveer ${red} ton${pctTxt}.${waarschuwing}`;
}

/* Managementsamenvatting — één centrale bron; elke pagina die deze tekst
   toont, gebruikt dezelfde functie en dus dezelfde cijfers. */
function buildManagementSummary(d){
  const obj=String(d.object_naam||'Het object').trim();
  const n=arr(d.maatregelen).length;
  const capexTxt=fmtEurOrNA(d.capex_totaal);
  const besTxt=fmtEurOrNA(d.bes_jaar);
  const tvtTxt=fmtJrOrNA(d.tvt_jaar);
  const heeftLabels=!!(d.huidig_label&&d.streef_label);
  const labelTxt=heeftLabels?`${esc(d.huidig_label)} → ${esc(d.streef_label)}`:'niet meegenomen in deze indicatieve berekening';
  const beTxt=d.break_even_jaar?('rond jaar '+d.break_even_jaar):'niet meegenomen in deze indicatieve berekening';
  const tekst=`De verduurzaming van ${esc(obj)} omvat ${n||'geen'} maatregel${n===1?'':'en'} met een bruto investering van ${capexTxt} en een jaarlijkse besparing van ${besTxt}. Terugverdientijd ${tvtTxt}; break-even ${beTxt}. Labeltraject ${labelTxt}. ${buildCo2Sentence(d)} Dit dossier is indicatief bruikbaar als duurzaamheidsbijlage; een definitieve beoordeling vraagt aanvullende technische en financiële bewijsstukken.`;
  return truncateWords(tekst,110);
}

/* buildDiagnosis — korte, pandspecifieke diagnose (max. 80 woorden) voor de
   energiepagina. Uitsluitend opgebouwd uit canonieke velden en de
   maatregelenlijst — geen vrije AI-tekst. Gebruikt voorzichtige taal
   ("wijst op", "suggereert", "nader onderzoek moet dit bevestigen") en
   presenteert vermoedens nooit als vaststaand feit. */
function buildDiagnosis(d){
  const ms=arr(d.maatregelen).filter(m=>!m.reeds_aanwezig);
  const nrm=s=>_norm(s||'');
  const isSchil=m=>/isolatie|dak|gevel|vloer|spouw|kozijn|glas|beglazing|kierdicht/.test(nrm(m.naam));
  const isVentilatie=m=>/ventilatie|wtw/.test(nrm(m.naam));
  const isOpwek=m=>/warmtepomp|ketel|cv-ketel/.test(nrm(m.naam));
  const schilMs=ms.filter(isSchil);
  const eersteMs=ms.filter(m=>m.priority_tier===1).sort((a,b)=>(b.total_financial_benefit_year||b.bes||0)-(a.total_financial_benefit_year||a.bes||0));
  const heeftSchil=schilMs.length>0;
  const heeftInstallatie=ms.some(isOpwek)||ms.some(isVentilatie);

  // Signalen: uitsluitend op basis van kwalitatieve, pandspecifieke gegevens
  // (energielabel, gasverbruik, maatregelenpakket) — nooit uitsluitend het
  // bouwjaar, en zonder cijfers te herhalen die al in de kernkaarten staan.
  const signalen=[];
  if(d.huidig_label) signalen.push(`het energielabel ${d.huidig_label}`);
  if(Number(d.gasverbruik)>0) signalen.push('het gasverbruik');
  signalen.push('de geadviseerde maatregelen');
  const signalenTxt=signalen.length>1
    ? signalen.slice(0,-1).join(', ')+' en '+signalen[signalen.length-1]
    : signalen[0];

  const zinnen=[];
  zinnen.push(`${esc(signalenTxt)} wijzen erop dat verbetering van de gebouwschil${heeftSchil?'':' mogelijk'} de eerste prioriteit vormt.`);
  if(heeftSchil){
    const namen=schilMs.slice(0,2).map(m=>String(m.naam||'').toLowerCase()).join(' en ');
    zinnen.push(`${esc(namen||'Gevel- en dakisolatie')} bieden volgens de beschikbare gegevens het beste gecombineerde effect.`);
  } else {
    zinnen.push('Nader onderzoek moet bevestigen welke schilmaatregel het beste gecombineerde effect biedt.');
  }
  if(heeftSchil && heeftInstallatie){
    zinnen.push('Installatiemaatregelen worden daarna afgestemd op de lagere warmtevraag.');
  } else if(eersteMs.length){
    zinnen.push(`${esc(eersteMs[0].naam||'De eerst geadviseerde maatregel')} vormt op basis van het rendement de logische eerste stap.`);
  }

  return truncateWords(zinnen.join(' '), 55);
}

/* Financieringsconclusie — gebruikt in de ESG-duiding en het eindadvies. */
function buildFinancingConclusion(d){
  const obj=String(d.object_naam||'Dit object').trim();
  return `Het geadviseerde maatregelenpakket levert bij ${esc(obj)} een indicatieve bijdrage aan de duurzaamheidsdoelstellingen van de financier, onder voorbehoud van offertes, uitvoering en het nieuwe energielabel.`;
}

/* buildExecutiveConclusion — de executive conclusie (max. 100 woorden) op
   de eindadviespagina. Beantwoordt expliciet: belangrijkste bevinding,
   eerste uitvoeringsprioriteit, maatregel met de grootste onzekerheid,
   ontbrekende stukken en bruikbaarheid voor de financieringsbeoordeling.
   Uitsluitend opgebouwd uit canonieke velden. */
function buildExecutiveConclusion(d){
  const obj=String(d.object_naam||'Dit dossier').trim();
  const ms=arr(d.maatregelen).filter(m=>!m.reeds_aanwezig);
  const eersteMs=ms.filter(m=>m.priority_tier===1).sort((a,b)=>(b.total_financial_benefit_year||b.bes||0)-(a.total_financial_benefit_year||a.bes||0));

  // Grootste onzekerheid: primair de maatregel met de hoogste terugverdientijd
  // (het meest objectieve, cijfermatige signaal). Alleen als geen enkele
  // maatregel een bekende TVT heeft, valt dit terug op technische-
  // onzekerheidskenmerken (aanvullend advies, alleen-na-nader-onderzoek,
  // ontbrekende investeringsspecificatie) — nooit een willekeurige/eerste
  // maatregel uit de lijst.
  const metTvt=ms.filter(m=>m&&m.naam&&Number(m.tvt)>0);
  let onzekerMs=null;
  if(metTvt.length){
    onzekerMs=metTvt.slice().sort((a,b)=>(Number(b.tvt)||0)-(Number(a.tvt)||0))[0];
  } else {
    onzekerMs=ms.find(m=>m&&m.naam&&(m.eigen_advies||m.priority_tier===5||!(hasVal(m.capex)&&Number(m.capex)>0)&&!(hasVal(m.investering_min)&&hasVal(m.investering_max))));
  }
  const ontbrekend=arr(d.evidence).filter(e=>/ontbreken|aanleveren|verzamelen|controleren|gewenst/i.test(String(e.actie||''))).map(e=>String(e.ond||'').toLowerCase()).slice(0,2);

  const zinnen=[];
  zinnen.push(`${esc(obj)} is voorlopig bruikbaar als duurzaamheidsbijlage bij een financieringsaanvraag.`);
  if(eersteMs.length){
    zinnen.push(`${esc(eersteMs[0].naam||'De eerst geadviseerde maatregel')} vormt de eerste uitvoeringsprioriteit.`);
  }
  if(onzekerMs){
    zinnen.push(`${esc(onzekerMs.naam||'Eén van de maatregelen')} kent de grootste onzekerheid en vraagt aanvullende onderbouwing vóór uitvoering.`);
  }
  if(ontbrekend.length){
    zinnen.push(`Voor een definitieve beoordeling zijn nog ${ontbrekend.join(' en ')} nodig, naast offertes en het nieuwe energielabel na uitvoering.`);
  } else {
    zinnen.push('Voor een definitieve beoordeling zijn offertes, een bevestigde uitvoeringsopzet en na uitvoering het nieuwe energielabel nodig.');
  }
  return truncateWords(zinnen.join(' '), 80);
}

/* SFDR / Pillar 3 / Taxonomie-uitleg — terughoudend en consistent, gebouwd
   uit dezelfde canonieke cijfers als de rest van het dossier. */
function buildRegulatoryExplanation(d){
  const labelTxt=(d.huidig_label&&d.streef_label)?`${esc(d.huidig_label)} → ${esc(d.streef_label)}`:'niet meegenomen in deze indicatieve berekening';
  const co2Sentence=buildCo2Sentence(d);
  const sfdr=truncateWords(`Input voor de eigen SFDR-rapportage: ${co2Sentence} Labeltraject ${labelTxt}. Geen automatische classificatie.`,42);
  const pillar3=truncateWords(`Input voor de eigen Pillar 3-rapportage: bruto investering ${fmtEurOrNA(d.capex_totaal)}, jaarlijkse besparing ${fmtEurOrNA(d.bes_jaar)}, labeltraject ${labelTxt}.`,35);
  const taxonomieContribution=truncateWords(`Activiteit 7.2 (renovatie bestaande gebouwen) mogelijk relevant op basis van de geraamde energiereductie. Alignment vereist o.a. bewijsstukken, DNSH-beoordeling en minimale waarborgen.`,45);
  return {sfdr,pillar3,taxonomieContribution};
}

/* Bewijs/assurance-conclusie — het bewijsniveau spreekt zichzelf tegen als
   de tekst "gevalideerd" zegt; deze functie gebruikt bewust voorzichtige taal. */
/* generateFallbackRisks — bouwt een beperkte, maatregelspecifieke risicoset
   wanneer de AI geen (of een leeg) risico-array aanlevert. De risicomatrix
   mag nooit leeg blijven (spec-eis). Baseert zich uitsluitend op de
   daadwerkelijk aanwezige maatregelen/subsidies in dit dossier — verzint
   geen pandspecifieke feiten. */
/* buildEvidenceRows — DE ENIGE plek die de bewijsstukkentabel vult. Leest
   uitsluitend de finale, gereconcilieerde canonieke velden (na
   reconcileNumbers/dedupeAndPrioritizeMeasures/computeEsgScore), zodat de
   tabel altijd exact dezelfde cijfers toont als de rest van het dossier.
   De AI mag hier alleen status/bron/actie/prioriteit voor aanleveren via
   het losse d._evidence_ai-array (naam/bewijsstatus per onderdeel) — nooit
   het bedrag of cijfer zelf. */
function buildEvidenceRows(d){
  // Professionele, concrete bewijsstatus i.p.v. overal "nog te bevestigen":
  // laat zien wat we weten, hoe zeker we dat weten, en wat nog ontbreekt.
  // Gebaseerd op de daadwerkelijk aanwezige documenten (assurance_documenten_aanwezig),
  // niet op een vaste voorzichtige tekst voor elk onderdeel.
  const docs=d.assurance_documenten_aanwezig||{};
  const heeftOffertes=!!docs.offertes;
  const heeftFacturen=!!docs.facturen;
  const heeftOplevering=!!docs.oplevering;
  const heeftLabels=!!(d.huidig_label&&d.streef_label);

  const rows=[];
  rows.push({
    ond:'Objectgegevens',
    w:d.object_adres||d.object_naam||'Aan te leveren',
    actie: (d.object_adres||d.object_naam)? 'Overgenomen uit bronrapport':'Aanleveren voor volledig dossier', z:'Laag'
  });
  rows.push({
    ond:'Energielabel',
    w:heeftLabels?(esc(d.huidig_label)+' → '+esc(d.streef_label)):'Aan te leveren',
    actie: heeftLabels?'Bronrapport, nieuw label na uitvoering':'Energielabel aanleveren', z:'Middel'
  });
  rows.push({
    ond:'Investering',
    w:(hasVal(d.capex_totaal)&&Number(d.capex_totaal)>0)?eurC(d.capex_totaal):'Aan te leveren',
    actie: d.capex_totaal>0?(heeftOffertes?'Bevestigd met offerte(s)':'Offertes ontbreken'):'Nog te ramen',
    z: heeftOffertes?'Laag':'Middel'
  });
  rows.push({
    ond:'Jaarlijkse opbrengst',
    w:(()=>{const o=(d.totale_financiele_opbrengst_jaar!=null?d.totale_financiele_opbrengst_jaar:d.bes_jaar); return (hasVal(o)&&Number(o)>0)?eurC(o)+'/jaar':'Aan te leveren';})(),
    actie: (d.bes_jaar>0||d.opbrengst_opwek_jaar>0)?(heeftFacturen?'Bevestigd met facturen':'Meterdata na uitvoering gewenst'):'Nog te ramen',
    z: heeftFacturen?'Laag':'Middel'
  });
  rows.push({
    ond:'CO₂-reductie',
    w:(d._co2_betrouwbaar && d.co2_reductie_pct!=null && d.co2_reductie_ton!=null)?(pctC(d.co2_reductie_pct)+' · ca. '+tonC(d.co2_reductie_ton)+'/jaar'):'Aan te leveren',
    actie: d._co2_betrouwbaar?'Rekenkundig bepaald':'Niet meegenomen in deze berekening',
    z:'Middel'
  });
  rows.push({
    ond:'Subsidies',
    w:arr(d.subsidies).length?(arr(d.subsidies).length+' mogelijk relevante regeling(en)'):'Geen regelingen bepaald',
    actie:'Actuele voorwaarden controleren', z:'Middel'
  });
  rows.push({
    ond:'DNSH',
    w:'Niet beoordeeld',
    actie:'Alleen uitwerken indien vereist', z:'Laag'
  });
  return rows.slice(0,7);
}

function generateFallbackRisks(d){
  const names=arr(d.maatregelen).map(m=>_norm(m.naam||m.name||''));
  const has=re=>names.some(n=>re.test(n));
  const bouwjaar=Number(d.bouwjaar)||null;
  const functie=_norm(d.functie||'');
  const verhuurd=!!(d.aanvrager_context&&d.aanvrager_context.verhuurd);
  const out=[];
  // Basisrisico's — altijd van toepassing op een verduurzamingstraject.
  out.push({risk:'Werkelijke besparing kan afwijken van de geraamde besparing (gebruikersgedrag, energieprijzen).',kans:'Middel',impact:'Middel',ernst:'Middel',horizon:'Middel',action:'Meterdata monitoren tijdens en na uitvoering.'});
  out.push({risk:'Investeringskosten kunnen hoger uitvallen dan geraamd.',kans:'Middel',impact:'Middel',ernst:'Middel',horizon:'Kort',action:'Vaste-prijsofferte per maatregel vastleggen vóór opdracht.'});
  // Maatregelspecifiek.
  if(has(/zonnepaneel|zonnepanelen|pv[- ]?paneel/)){
    out.push({risk:'Rendement zonnepanelen valt lager uit door lage eigen consumptie of terugleverbeperkingen.',kans:'Middel',impact:'Laag',ernst:'Laag-Middel',horizon:'Middel',action:'Eigen verbruik en terugleverregeling vooraf doorrekenen.'});
    out.push({risk:'Constructieve geschiktheid van het dak voor zonnepanelen is niet afzonderlijk getoetst.',kans:'Laag',impact:'Middel',ernst:'Laag-Middel',horizon:'Kort',action:'Dakconstructie laten beoordelen door de installateur vóór plaatsing.'});
  }
  if(has(/warmtepomp/)){
    out.push({risk:'Warmtepomp sluit niet goed aan op het bestaande afgiftesysteem (radiatoren/vloerverwarming) of veroorzaakt geluidshinder.',kans:'Middel',impact:'Middel',ernst:'Middel',horizon:'Kort',action:'Afgiftesysteem en plaatsing laten beoordelen door de installateur vóór opdracht.'});
  }
  if(has(/isolatie|dak|gevel|vloer|spouw/)){
    out.push({risk:'Onvoldoende ventilatie of vochtophoping na isolatie.',kans:'Laag',impact:'Middel',ernst:'Laag-Middel',horizon:'Middel',action:'Ventilatie laten beoordelen als onderdeel van de uitvoering.'});
  }
  if(has(/kozijn|glas|beglazing/)){
    out.push({risk:'Vervanging van kozijnen/beglazing kan leiden tot vertraging bij monumentale of beeldbepalende gevels.',kans:'Laag',impact:'Middel',ernst:'Laag-Middel',horizon:'Middel',action:'Vergunningsplicht vooraf toetsen bij de gemeente.'});
  }
  // Bouwjaar-gerelateerd. Asbest wordt uitsluitend bij naam genoemd als het
  // bronrapport (of de aanvullende notities) daar concrete aanleiding toe
  // geeft — het bouwjaar alleen is onvoldoende basis om dit als risico te
  // kwalificeren.
  const bronTekst=(typeof pdfText!=='undefined'?pdfText:'');
  const asbestGenoemd=/asbest/i.test(bronTekst);
  if(bouwjaar && bouwjaar<1994){
    if(asbestGenoemd){
      out.push({risk:'Asbest wordt genoemd in het bronrapport en vraagt aandacht vóór start van de werkzaamheden.',kans:'Middel',impact:'Middel',ernst:'Middel',horizon:'Kort',action:'Asbestinventarisatie laten uitvoeren vóór aanvang van de werkzaamheden.'});
    } else {
      out.push({risk:'Bij ingrepen in dak, gevel of vloer van een pand van vóór 1994 kunnen materialen worden aangetroffen die nader onderzoek vereisen.',kans:'Laag',impact:'Middel',ernst:'Laag-Middel',horizon:'Kort',action:'Vooronderzoek laten uitvoeren bij ingrepen in de bestaande constructie.'});
    }
  } else if(bouwjaar && bouwjaar>=2015){
    out.push({risk:'Recent gebouwde panden hebben doorgaans een beperkter besparingspotentieel; de terugverdientijd is gevoeliger voor afwijkingen.',kans:'Laag',impact:'Laag',ernst:'Laag',horizon:'Middel',action:'Besparingsraming laten toetsen aan de actuele isolatiewaarden.'});
  }
  // Object-/gebruikstype-gerelateerd.
  if(verhuurd){
    out.push({risk:'Bij verhuur kan de verdeling van kosten en baten tussen eigenaar en huurder(s) de uitvoering vertragen.',kans:'Middel',impact:'Middel',ernst:'Middel',horizon:'Kort',action:'Afspraken met huurder(s) vastleggen vóór opdrachtverlening.'});
  }
  if(/kantoor|bedrijf|winkel|bedrijfspand|utiliteit/.test(functie)){
    out.push({risk:'Uitvoering tijdens bedrijfsvoering kan tot bedrijfsonderbreking of overlast leiden.',kans:'Laag',impact:'Middel',ernst:'Laag-Middel',horizon:'Kort',action:'Uitvoeringsplanning afstemmen met de bedrijfsactiviteiten.'});
  }
  // Regelgeving — algemeen, altijd relevant.
  out.push({risk:'Wijzigingen in wet- en regelgeving (bijvoorbeeld energielabelverplichtingen) kunnen de businesscase beïnvloeden.',kans:'Laag',impact:'Middel',ernst:'Laag-Middel',horizon:'Lang',action:'Ontwikkelingen in regelgeving volgen tot aan uitvoering.'});
  if(arr(d.subsidies).some(s=>/te controleren|mogelijk relevant/i.test(String(s.status||'')))){
    out.push({risk:'Subsidie of regeling valt lager uit of is niet (meer) beschikbaar.',kans:'Middel',impact:'Middel',ernst:'Middel',horizon:'Kort',action:'Actuele voorwaarden en bedragen controleren bij de bevoegde instantie vóór opdrachtverlening.'});
  }
  out.push({risk:'Uitvoering kan afwijken van de technische specificaties in het bronrapport.',kans:'Laag',impact:'Middel',ernst:'Laag-Middel',horizon:'Kort',action:'Oplevering laten toetsen aan de oorspronkelijke specificaties per maatregel.'});
  out.push({risk:'Bewijsstukken (offertes, facturen, oplevering) ontbreken nog voor een hoger bewijsniveau.',kans:'Hoog',impact:'Laag',ernst:'Laag-Middel',horizon:'Kort',action:'Bewijsstukken verzamelen conform het bewijsniveaupad.'});
  return out;
}

function buildEvidenceConclusion(d){
  const lvl=d.assurance_niveau||1;
  const lvlTxt={
    1:'niveau 1 — alleen een ruwe scan of beperkte bron',
    2:'niveau 2 — leesbaar bronrapport en afgeleide berekeningen',
    3:'niveau 3 — bronrapport, specificaties/offertes en interne consistentiecontrole',
    4:'niveau 4 — uitvoering, facturen, oplevering, nieuw energielabel en meterdata'
  }[lvl]||'niveau 1 — alleen een ruwe scan of beperkte bron';
  return `Dit dossier is opgesteld op bewijsniveau ${lvl} (${lvlTxt}). De cijfers zijn overgenomen uit het aangeleverde bronrapport en intern op rekenkundige samenhang gecontroleerd — dit is niet onafhankelijk geverifieerd. Een hoger bewijsniveau volgt pas na aanvullende bewijsstukken (offertes, facturen, oplevering, nieuw energielabel, meterdata).`;
}

function sanitizeNarratives(d){
  const ms=arr(d.maatregelen);
  const obj=String(d.object_naam||'het object').trim();
  const has=re=>ms.some(m=>re.test(_norm(m.naam)));

  // ── PER MAATREGEL: toelichting én SDG-uitleg ALTIJD opnieuw opbouwen uit
  //    nette sjablonen + canonieke (herschaalde) cijfers. Zo verschijnen er
  //    nooit kromme zinnen of verouderde bedragen, voor élke casus. ──
  const measureDesc=name=>{
    const x=_norm(name);
    if(/warmtepomp/.test(x)) return 'Neemt een deel van de warmtevraag over en verlaagt het aardgasverbruik.';
    if(/zonneboiler/.test(x)) return 'Verwarmt een deel van het tapwater met zonne-energie.';
    if(/zonnepane|\bpv\b|zonnestroom|zonne energie/.test(x)) return 'Wekt duurzame stroom op voor eigen verbruik; de opbrengst hangt af van dakligging, netcapaciteit en de geldende teruglever-/salderingsregeling.';
    if(/dakisolat|dak/.test(x)) return 'Beperkt het warmteverlies via het dak en verhoogt het comfort. De definitieve besparing hangt af van de bestaande dakopbouw, isolatiewaarde, kierdichting en uitvoering.';
    if(/gevel|spouw/.test(x)) return 'Beperkt het warmteverlies via de muren; bij een oud of mogelijk monumentaal pand moet vooraf bouwfysisch, vergunningstechnisch en esthetisch worden beoordeeld of dit verantwoord uitvoerbaar is.';
    if(/vloer|bodem|kruipruimte/.test(x)) return 'Beperkt het warmteverlies via de begane grond.';
    if(/glas|beglazing|hr\+|triple|isolatieglas/.test(x)) return 'Beperkt het warmteverlies via de ramen.';
    if(/wtw|warmteterugwin|balansventilat/.test(x)) return 'Mechanische ventilatie met warmteterugwinning verbetert de luchtkwaliteit met minder warmteverlies.';
    if(/ventilat/.test(x)) return 'Verbetert de ventilatie en daarmee de luchtkwaliteit en het binnenklimaat.';
    if(/waterzijdig|inregel|inregelen|hydraulisch/.test(x)) return 'Verdeelt het warme water gelijkmatiger over de radiatoren, zodat de cv efficiënter werkt.';
    if(/thermosta|zoneregel|slimme regel|klokthermosta/.test(x)) return 'Vermindert onnodig stoken door de verwarming af te stemmen op aanwezigheid en dagritme.';
    if(/\bled\b|verlichting/.test(x)) return 'Verlaagt het stroomverbruik voor verlichting en gaat langer mee.';
    if(/kierdicht|tocht/.test(x)) return 'Beperkt ongewenst warmteverlies door tocht.';
    if(/isolat/.test(x)) return 'Beperkt het warmteverlies van het pand en verbetert het comfort.';
    return 'Verlaagt het energieverbruik van het pand en verbetert de energieprestatie.';
  };
  const sdgText=(nr,m)=>{ switch(String(nr).replace(/\D/g,'')){
    case '3': return 'Kan bijdragen aan een beter binnenklimaat en meer comfort.';
    case '7': return 'Lagere energievraag of hogere energie-efficiëntie.';
    case '9': return 'Inzet van efficiënte, moderne installatie- of bouwtechniek.';
    case '11': return 'Een comfortabeler en toekomstbestendiger gebouw.';
    case '12': return 'Efficiënter materiaal- en energiegebruik in de gebouwschil.';
    case '13': return 'Kan bijdragen aan lagere CO₂-uitstoot'+(m.co2>0?' (indicatief ≈ '+num1(m.co2)+' t/jr).':'.');
    default: return 'Kan bijdragen aan dit duurzame ontwikkelingsdoel.';
  }};
  ms.forEach(m=>{
    if(!m.toelichting || /kWh|undefined|NaN/i.test(String(m.toelichting))) m.toelichting=measureDesc(m.naam);
    if(Number(m.tvt)>20) m.toelichting += ' Bij de langere terugverdientijd vooral relevant voor comfort en toekomstbestendigheid.';
    if(Array.isArray(m.sdg_koppelingen)){
      m.sdg_koppelingen=m.sdg_koppelingen.slice(0,4).map(s=>({...s,uitleg:sdgText(s.sdg_nr||s.sdg||s.nr,m)}));
    }
  });

  // ── Interne dossierscore: kwalificatie zonder externe-ratingtaal ──
  const sc=Number(d.bankscore);
  d.bankscore_oordeel = !isFinite(sc)?'Onvoldoende gegevens voor een indicatieve score'
    : sc>=78?'Indicatief goed bruikbaar als onderbouwende duurzaamheidsbijlage, onder voorwaarden'
    : sc>=62?'Indicatief bruikbaar als duurzaamheidsbijlage — aanvullende onderbouwing gewenst'
    : sc>=45?'Beperkt bruikbaar — aanvullende onderbouwing nodig'
    : 'Onvoldoende onderbouwd voor een indicatieve dossierbeoordeling';

  // ── UITGANGSPUNTEN — feitelijk, geen conclusies ──
  const verbruik=[];
  if(d.stroomverbruik) verbruik.push(String(d.stroomverbruik).replace(/[^\d.]/g,'')+' kWh stroom');
  if(d.gasverbruik) verbruik.push(String(d.gasverbruik).replace(/[^\d.]/g,'')+' m³ gas');
  const heeftLabels=!!(d.huidig_label&&d.streef_label);
  const stappen=heeftLabels?Math.max(0,(d.label_streef_idx||0)-(d.label_huidig_idx||0)):null;
  // Precies 4 uitgangspunten, elk max. 24 woorden (afgedwongen bij render
  // op pageEnergie via truncateWords) — geen cijfers die al in de
  // KPI-tegels of objectkaarten op dezelfde pagina staan.
  d.uitgangspunten=[
    `${esc(obj)} is ${d.functie?'een '+String(d.functie).toLowerCase():'een object'}${d.bouwjaar?' uit bouwjaar '+esc(d.bouwjaar):''}${d.oppervlakte?' met een gebruiksoppervlak van '+esc(d.oppervlakte):''}.`,
    heeftLabels
      ? `Het doellabel is indicatief en afhankelijk van technische uitvoerbaarheid en labelopname na uitvoering.`
      : 'Het huidige en beoogde energielabel zijn niet meegenomen in deze indicatieve berekening.',
    d._bes_gecapt
      ? 'De jaarlijkse besparing is begrensd op een realistisch deel van de energiekosten en wordt na uitvoering met meterdata bevestigd.'
      : 'De jaarlijkse besparing is overgenomen uit het bronrapport en na uitvoering te bevestigen met meterdata.',
    'De cijfers in dit dossier zijn intern op rekenkundige samenhang gecontroleerd, niet onafhankelijk geverifieerd.'
  ];

  // ── CENTRALE TEKSTHELPERS — dezelfde cijfers overal ──
  d.samenvatting=buildManagementSummary(d);
  d.diagnose=buildDiagnosis(d);
  d.executive_conclusie=buildExecutiveConclusion(d);
  d.samenvatting_punten=[
    `${arr(d.maatregelen).length} maatregel(en) · ${fmtEurOrNA(d.capex_totaal)} investering · ${fmtEurOrNA(d.bes_jaar)} besparing per jaar.`,
    `Eenvoudige terugverdientijd ${fmtJrOrNA(d.tvt_jaar)}${d.break_even_jaar?' · break-even rond jaar '+d.break_even_jaar:''}.`,
    `Labeltraject ${heeftLabels?esc(d.huidig_label)+' → '+esc(d.streef_label):'niet meegenomen in deze indicatieve berekening'}.`
  ];

  d.groene_paragraaf=d.groene_paragraaf||{};
  d.groene_paragraaf.titel='ESG-duiding & financieringsadvies';
  d.groene_paragraaf.conclusie=buildFinancingConclusion(d);
  d.groene_paragraaf.esg_score=d.bankscore;
  d.groene_paragraaf.oordeel=d.bankscore_oordeel;

  const reg=buildRegulatoryExplanation(d);
  d.sfdr=reg.sfdr;
  d.pillar3=reg.pillar3;
  d.pai=[
    `PAI 1 — CO₂-uitstoot scope 1+2: ${d._co2_betrouwbaar?fmtPctOrNA(d.co2_reductie_pct)+' indicatieve reductie':'niet meegenomen in deze indicatieve berekening'}.`,
    `PAI 17 — Energieprestatie: ${heeftLabels?'labeltraject '+esc(d.huidig_label)+' → '+esc(d.streef_label):'niet meegenomen in deze indicatieve berekening'}.`,
    'PAI 18 — Fossiel-afhankelijk vastgoed: beoordeling onder voorbehoud van uitvoering en nieuw energielabel.'
  ];
  d.taxonomie=d.taxonomie||{};
  d.taxonomie.activiteit=d.taxonomie.activiteit||'7.2 Renovatie van bestaande gebouwen';
  d.taxonomie.eligibility_status=heeftLabels?'mogelijk relevant':'onvoldoende informatie';
  d.taxonomie.alignment_status='niet vastgesteld';
  d.taxonomie.contribution=reg.taxonomieContribution;
  if(!d.taxonomie.dnsh || typeof d.taxonomie.dnsh!=='object' || Array.isArray(d.taxonomie.dnsh)){
    d.taxonomie.dnsh={
      klimaatadaptatie:{status:'niet beoordeeld',toelichting:'Niet afzonderlijk onderzocht binnen dit dossier.',benodigd_bewijs:'Klimaatrisicoscan van de locatie.'},
      water:{status:'niet beoordeeld',toelichting:'Niet afzonderlijk onderzocht binnen dit dossier.',benodigd_bewijs:'Beoordeling waterverbruik/-impact.'},
      circulaire_economie:{status:'niet beoordeeld',toelichting:'Niet afzonderlijk onderzocht binnen dit dossier.',benodigd_bewijs:'Materiaalspecificaties en afvalplan.'},
      vervuiling:{status:'niet beoordeeld',toelichting:'Niet afzonderlijk onderzocht binnen dit dossier.',benodigd_bewijs:'Onderzoek naar emissies; bij een ouder pand ook een asbestinventarisatie als aandachtspunt.'},
      biodiversiteit:{status:'niet beoordeeld',toelichting:'Niet afzonderlijk onderzocht binnen dit dossier.',benodigd_bewijs:'Ecologische quickscan van de locatie.'},
      sociale_waarborgen:{status:'niet beoordeeld',toelichting:'Niet afzonderlijk onderzocht binnen dit dossier.',benodigd_bewijs:'Bevestiging van arbeidsomstandigheden bij de uitvoerende partijen.'}
    };
  }

  // ── SUBSIDIES — opnieuw opbouwen o.b.v. de maatregelen ÉN het type
  //    aanvrager. Elke regeling krijgt type/status/bron/peildatum-metadata
  //    en een expliciete disclaimer; geen bedrag zonder brondekking. ──
  const aanvr=String(d.aanvrager_type||(typeof getAanvragerType==='function'?getAanvragerType():'particulier'));
  d.aanvrager_type=aanvr;
  const heeftIso=has(/warmtepomp|isolat|glas|kierdicht|gevel|dak|spouw|hr\+|vloer|bodem|beglazing|triple|zonneboiler/);
  const heeftWp=has(/warmtepomp/);
  const heeftPv=has(/zonnepane|\bpv\b|zonne/);
  const heeftVent=has(/ventilat|wtw|warmteterug/);
  const heeftLed=has(/led|verlicht/);
  const mk=(o)=>({type:o.type||'subsidie',status:o.status||'te controleren',bron:o.bron||'algemene kennis — geen brondocument aangeleverd',bron_datum:o.bron_datum||null,gecontroleerd_op:null,target_group:o.target_group||(aanvr==='ondernemer'?'Zakelijk':aanvr==='vve'?'VvE':'Particulier'),application_moment:o.application_moment||'Vóór start uitvoering, tenzij anders vermeld',...o});
  const subs=[]; const extra=[];
  if(aanvr==='ondernemer'){
    if(heeftIso||heeftPv||heeftLed||heeftVent) subs.push(mk({naam:'EIA — Energie-investeringsaftrek',voor:'Energiebesparende bedrijfsmiddelen',type:'fiscaal',bedrag:null,status:'mogelijk relevant',voorwaarden:'Bedrijfsmiddel moet op de Energielijst staan; melden bij RVO binnen de geldende termijn; zakelijke eigenaar/ondernemer.',bewijs:'Offertes, EIA-melding, RVO-verklaring.',uitleg:'Extra fiscale aftrek naast de reguliere afschrijving; percentage en voorwaarden wijzigen jaarlijks.'}));
    if(has(/gevel|dak|isolat|biobased/)) subs.push(mk({naam:'MIA/Vamil — Milieu-investeringsaftrek + vrije afschrijving',voor:'Milieuvriendelijke/biobased maatregelen',type:'fiscaal',bedrag:null,status:'te controleren',voorwaarden:'Maatregel moet op de Milieulijst staan; melden bij RVO binnen de geldende termijn.',bewijs:'Offertes, Milieulijst-code, RVO-melding.',uitleg:'Extra aftrek én versnelde afschrijving; alleen van toepassing als de maatregel op de actuele Milieulijst staat.'}));
    if(heeftWp||has(/zonneboiler/)) subs.push(mk({naam:'ISDE (zakelijk)',voor:'Warmtepomp · zonneboiler',type:'subsidie',bedrag:null,status:'mogelijk relevant',voorwaarden:'Aanvraag via RVO; gecertificeerde installatie; huidige regeling en bedragen controleren.',bewijs:'Facturen, installatiecertificaat.',uitleg:'Directe subsidie; hoogte is afhankelijk van vermogen/type installatie en de actuele regeling.'}));
    subs.push(mk({naam:'BMKB-Groen — Borgstelling MKB-krediet',voor:'Financiering verduurzaming',type:'lening',bedrag:null,status:'te controleren',voorwaarden:'Via de bank aan te vragen.',bewijs:'Financieringsaanvraag bank.',uitleg:'Overheidsgarantie op een lening — dit is geen subsidie.'}));
    if(heeftPv) extra.push({naam:'SDE++',note:'exploitatiesubsidie voor grotere zonne-/energie-installaties; alleen relevant boven een bepaalde schaal en tijdens een openstellingsronde.'});
    extra.push({naam:'SVOH',note:'verduurzaming van verhuurde woningen — alleen relevant bij verhuur.'});
  } else if(aanvr==='vve'){
    subs.push(mk({naam:'SVVE — Subsidie verduurzaming VvE’s',voor:'Isolatie · (hybride) warmtepomp · advies/procesbegeleiding',type:'subsidie',bedrag:null,status:'mogelijk relevant',voorwaarden:'Aanvrager is de VvE; ALV-besluit; aanvraag via RVO; minimumeisen aan maatregelen.',bewijs:'ALV-besluit, offertes, meetstaat isolatie.',uitleg:'Specifiek voor VvE’s; dekt naast maatregelen ook advies en procesbegeleiding.'}));
    if(heeftWp||has(/zonneboiler|isolat|dak|gevel|vloer|glas/)) subs.push(mk({naam:'ISDE',voor:'Warmtepomp · zonneboiler · isolatie',type:'subsidie',bedrag:null,status:'mogelijk relevant',voorwaarden:'Per maatregel aan te vragen door de VvE.',bewijs:'Facturen, installatiecertificaat.',uitleg:'Uitdrukkelijk niet van toepassing op zonnepanelen.'}));
    subs.push(mk({naam:'Nationaal Warmtefonds — VvE-Energiebespaarlening',voor:'Volledig maatregelenpakket',type:'lening',bedrag:null,status:'te controleren',voorwaarden:'VvE-financiering.',bewijs:'ALV-besluit, offertes.',uitleg:'Financiert het eigen deel van de VvE — dit is een lening, geen subsidie.'}));
    if(heeftPv) subs.push(mk({naam:'0%-btw-tarief zonnepanelen',voor:'Zonnepanelen',type:'fiscaal',bedrag:'Fiscale regeling — geen subsidie',status:'te controleren',voorwaarden:'Fiscale behandeling vooraf controleren.',bewijs:'Aankoopfactuur installateur.',uitleg:'Btw-tarief, geen subsidie of teruggave.'}));
  } else {
    if(heeftIso||heeftWp) subs.push(mk({naam:'ISDE',voor:'Warmtepomp · zonneboiler · isolatie (per onderdeel)',type:'subsidie',bedrag:null,status:'mogelijk relevant',voorwaarden:'Eigenaar-bewoner; gecertificeerde maatregel/installatie; aanvraag via RVO.',bewijs:'Facturen, installatiecertificaat, meetstaat isolatie.',uitleg:'Per onderdeel afzonderlijk aan te vragen — uitdrukkelijk niet op zonnepanelen.'}));
    subs.push(mk({naam:'Nationaal Warmtefonds — Energiebespaarlening',voor:'Volledig maatregelenpakket',type:'lening',bedrag:null,status:'te controleren',voorwaarden:'Toets op inkomen en object.',bewijs:'Offertes, inkomenstoets.',uitleg:'Financiert het eigen deel — dit is een lening, geen subsidie.'}));
    if(heeftPv){
      subs.push(mk({naam:'0%-btw-tarief zonnepanelen',voor:'Zonnepanelen',type:'fiscaal',bedrag:'Fiscale regeling — geen subsidie',status:'te controleren',voorwaarden:'Fiscale behandeling vooraf controleren.',bewijs:'Aankoopfactuur installateur.',uitleg:'Btw-tarief, geen subsidie of teruggave.'}));
      subs.push(mk({naam:'Teruglever-/salderingsregeling zonnepanelen',voor:'Zonnepanelen',type:'energieregeling',bedrag:null,status:'te controleren',voorwaarden:'Regeling en voorwaarden wijzigen; slimme meter vereist.',bewijs:'Meterdata netbeheerder.',uitleg:'Rendement is afhankelijk van eigen verbruik, terugleverkosten en de geldende regeling in het installatiejaar; dit is geen subsidie of fiscaal voordeel.'}));
    }
    extra.push({naam:'SVOH',note:'verduurzaming/onderhoud huurwoningen — alleen relevant bij verhuur.'});
  }
  subs.push(mk({naam:'Gemeentelijke/provinciale regelingen',voor:'Wisselend per maatregel',type:'lokaal',bedrag:null,status:'te controleren',voorwaarden:'Beschikbaarheid en voorwaarden verschillen per gemeente/provincie en per jaar.',bewijs:'Lokale aanvraag.',uitleg:'Te controleren bij de gemeente van het object.'}));
  d.subsidies=subs.slice(0,5);
  d.subsidies_extra=extra.slice(0,4);
  d.subsidies_disclaimer='De genoemde regelingen zijn gebaseerd op algemene kennis van bestaande subsidie- en fiscale kaders, niet op een geverifieerde actuele bron. De actuele voorwaarden, aanvraagtermijnen en bedragen moeten vóór opdrachtverlening worden gecontroleerd bij de bevoegde instantie (RVO, gemeente of financier).';
  d.subsidie_conclusie=`Voor ${esc(obj)} zijn bovenstaande regelingen mogelijk relevant op basis van het geadviseerde maatregelenpakket. ${d.subsidies_disclaimer}`;

  // ── ASSURANCE-TEKST — via de centrale helper, geen "gevalideerd" meer ──
  d.assurance_tekst=buildEvidenceConclusion(d);

  // ── VERVOLGSTAPPEN: dubbele nummering verwijderen ──
  if(Array.isArray(d.vervolg)) d.vervolg=d.vervolg.map(v=>String(v).replace(/^[\s•·–-]*\d+[\.\)]?\s*\d*[\.\)]?\s*/,'').trim()).filter(Boolean);

  // ── GLOBALE SCRUB: verboden of dubbelzinnige formuleringen wegnemen,
  //    ook als deze via een tussenstap alsnog binnenkomen. ──
  const fix=s=>String(s)
    .replace(/€\s*NaN|NaN\s*%|NaN/g, '—')
    .replace(/\bundefined\b/g,'')
    .replace(/\bInfinity\b/gi,'—')
    .replace(/voldoet aantoonbaar aan/gi,'sluit onder voorwaarden aan op')
    .replace(/voldoet aan de EU[- ]?Taxonomie/gi,'kan onder voorwaarden relevant zijn voor de EU-Taxonomie')
    .replace(/voldoet aan/gi,'sluit onder voorwaarden aan op')
    .replace(/\bgarandeert\b/gi,'kan bijdragen aan')
    .replace(/\b(definitief|potentieel)\s+aligned\b/gi,'niet vastgesteld (alignment vereist nadere onderbouwing)')
    .replace(/\bis groen financierbaar\b/gi,'is onder voorwaarden indicatief bruikbaar als duurzaamheidsbijlage')
    .replace(/\bgroen financierbaar\b/gi,'indicatief bruikbaar als onderbouwende duurzaamheidsbijlage, onder voorwaarden')
    .replace(/\bbankwaardig\b/gi,'indicatief bruikbaar als duurzaamheidsbijlage')
    .replace(/\bgevalideerd\b/gi,'intern op rekenkundige samenhang gecontroleerd')
    .replace(/\bmarktconform\b/gi,'indicatief marktconform (niet extern getoetst)')
    .replace(/\baantoonbaar\b/gi,'naar verwachting')
    .replace(/geschikt\s+voor\s+sfdr\s+artikel\s*8/gi,'mogelijk input voor de SFDR-rapportage van de financier (geen classificatie van het object zelf)')
    .replace(/btw[- ]?(?:teruggave|teruggaaf)\s*(?:bij|voor|op)?\s*zonnepanelen(?:\s*aanvragen|\s*aan(?:vragen)?)?/gi,'het 0%-btw-tarief voor zonnepanelen (te controleren op basis van actuele fiscale regels)')
    .replace(/\bbtw[- ]?(?:teruggave|teruggaaf)\b/gi,'0%-btw-tarief (fiscale regeling, geen subsidie)')
    .replace(/[ \t]{2,}/g,' ')
    .trim();
  const walk=o=>{ if(Array.isArray(o)){for(let i=0;i<o.length;i++){if(typeof o[i]==='string')o[i]=fix(o[i]);else if(o[i]&&typeof o[i]==='object')walk(o[i]);}}
    else if(o&&typeof o==='object'){for(const k in o){if(typeof o[k]==='string')o[k]=fix(o[k]);else if(o[k]&&typeof o[k]==='object')walk(o[k]);}} };
  walk(d);

  // ── 0%-btw / zonnepanelen alleen vermelden als er ook PV in het pakket zit ──
  const hasPV=arr(d.maatregelen).some(m=>/zonnepane|\bpv\b|zonnestroom|zonnepv|fotovolta|panelen/i.test(String(m&&m.naam)));
  if(!hasPV && Array.isArray(d.subsidies)) d.subsidies=d.subsidies.filter(s=>!/0%[- ]?btw|btw[- ]?tarief zonnepane|teruglever|saldering/i.test(String(s&&s.naam)));

  ['vervolg','voorwaarden','monitoring','samenvatting_punten'].forEach(k=>{ if(Array.isArray(d[k])) d[k]=d[k].filter(x=>typeof x!=='string'||x.trim()); });
  return d;
}
/* ═══════════════════════════════════════════════════════════════════
   mapAiFields — vertaalt het (feiten-only) AI-schema van de backend
   naar de interne veldnamen die de rest van de pipeline gebruikt.
   Zo blijft er precies één plek die met AI-veldnamen hoeft om te gaan.
   ═══════════════════════════════════════════════════════════════════ */
function mapAiFields(apiData){
  if(!apiData || typeof apiData!=='object') return {};
  const out={...apiData};
  if(Array.isArray(apiData.maatregelen)){
    out.maatregelen=apiData.maatregelen.map(m=>{
      const hasBand=hasVal(m.investering_min)&&hasVal(m.investering_max);
      const capex=hasVal(m.investering)?Number(m.investering):(hasBand?(Number(m.investering_min)+Number(m.investering_max))/2:0);
      const hasBesBand=hasVal(m.besparing_min)&&hasVal(m.besparing_max);
      return {
        ...m,
        naam:m.naam||'',
        capex:capex||0,
        investering_min:hasVal(m.investering_min)?Number(m.investering_min):null,
        investering_max:hasVal(m.investering_max)?Number(m.investering_max):null,
        bes:hasVal(m.besparing)?Number(m.besparing):(hasBesBand?(Number(m.besparing_min)+Number(m.besparing_max))/2:0),
        bes_min:hasVal(m.besparing_min)?Number(m.besparing_min):null,
        bes_max:hasVal(m.besparing_max)?Number(m.besparing_max):null,
        bes_afgeleid_van_bandbreedte:!hasVal(m.besparing)&&hasBesBand,
        opwek:hasVal(m.opbrengst_opwek)?Number(m.opbrengst_opwek):0,
        co2:hasVal(m.co2_reductie)?Number(m.co2_reductie):0,
        reeds_aanwezig:!!m.reeds_aanwezig,
        eigen_advies:!!m.eigen_advies,
        op_verzoek_adviseur:!!m.op_verzoek_adviseur,
        categorie:m.categorie||'',
        technische_aannames:m.technische_aannames||'',
        afhankelijkheden:m.afhankelijkheden||'',
        comforteffect:m.comforteffect||'',
        toelichting:m.toelichting||''
      };
    });
  }
  if(Array.isArray(apiData.risicos) && apiData.risicos.length>0){
    const cap=s=>{ s=String(s||'').toLowerCase(); return s?s.charAt(0).toUpperCase()+s.slice(1):''; };
    // Robuuste veldmapping: de AI levert risiconamen soms onder een andere
    // sleutel aan (risico/risk/naam/titel/omschrijving) dan verwacht. Een
    // risicoregel mag NOOIT zonder naam worden gerenderd — regels die na
    // deze mapping alsnog geen bruikbare naam hebben, worden hier direct
    // verwijderd (en zo nodig later aangevuld door generateFallbackRisks()).
    out.risicos=apiData.risicos.map(r=>({
      ...r,
      risk:r.risico||r.risk||r.naam||r.titel||r.omschrijving||'',
      ernst:cap(r.impact)||'Middel',
      horizon:cap(r.termijn)||'Kort',
      action:r.beheersmaatregel||r.action||r.mitigatie||r.maatregel||'',
      kans:cap(r.kans)||cap(r.probability)||'Middel',
      impact:cap(r.impact)||'Middel',
      categorie:r.categorie||''
    })).filter(r=>r.risk && String(r.risk).trim().length>1);
  }
  // Als de AI een leeg risico-array levert (of niets), NIET overschrijven met
  // leeg: de default-risico's blijven staan en worden later, indien nodig,
  // aangevuld met maatregelspecifieke risico's via generateFallbackRisks().
  else if(Array.isArray(apiData.risicos) && apiData.risicos.length===0){
    out._ai_leverde_geen_risicos=true;
  }
  if(hasVal(apiData.co2_voor_ton)) out.co2_voor_ton=Number(apiData.co2_voor_ton);
  if(hasVal(apiData.co2_na_ton)) out.co2_na_ton=Number(apiData.co2_na_ton);
  if((!out.scope_voor || !hasVal(out.scope_voor.tot)) && hasVal(apiData.co2_voor_ton)) out.scope_voor={s1:0,s2:0,tot:Number(apiData.co2_voor_ton)};
  if((!out.scope_na || !hasVal(out.scope_na.tot)) && hasVal(apiData.co2_na_ton)) out.scope_na={s1:0,s2:0,tot:Number(apiData.co2_na_ton)};
  out.opbrengst_opwek_jaar=hasVal(apiData.opbrengst_opwek_jaar)?Number(apiData.opbrengst_opwek_jaar):0;
  if(apiData.dnsh && typeof apiData.dnsh==='object'){
    out.taxonomie=out.taxonomie||{};
    out.taxonomie.dnsh=apiData.dnsh;
  }
  if(apiData.taxonomie_activiteit){ out.taxonomie=out.taxonomie||{}; out.taxonomie.activiteit=apiData.taxonomie_activiteit; }
  if(apiData.taxonomie_eligibility_status){ out.taxonomie=out.taxonomie||{}; out.taxonomie.eligibility_status=apiData.taxonomie_eligibility_status; }
  return out;
}

/* ═══════════════════════════════════════════════════════════════════
   normalizeAndValidateReportData — DE centrale normalisatie- en
   validatiefunctie. Alle pagina's lezen uitsluitend uit de dataset die
   hier wordt teruggegeven. Bestaande platte velden blijven voor
   achterwaartse compatibiliteit behouden; d.canonical bevat daarnaast
   de genormaliseerde, geneste weergave.
   ═══════════════════════════════════════════════════════════════════ */
function normalizeAndValidateReportData(rawData, context){
  context=context||{};
  let d=rawData||{};
  d=enrichSdgMappings(d);
  d.aanvrager_type=context.aanvragerType||(typeof getAanvragerType==='function'?getAanvragerType():'particulier');
  d.eigen_inbreng=(hasVal(context.eigenInbreng)&&Number(context.eigenInbreng)>0)?Math.round(Number(context.eigenInbreng)):null;
  d=applyExclusions(d, context.notes||'');
  d=alignReportConsistency(d);
  d=reconcileNumbers(d);
  d=dedupeAndPrioritizeMeasures(d);
  if(!Array.isArray(d.risicos)) d.risicos=[];
  if(d.risicos.length<4){
    const bestaandeNorm=d.risicos.map(r=>_norm(r.risk||r.risico||''));
    const aanvullend=generateFallbackRisks(d).filter(fr=>!bestaandeNorm.includes(_norm(fr.risk||'')));
    const need=4-d.risicos.length;
    d.risicos=d.risicos.concat(aanvullend.slice(0,Math.max(need,0)));
    d._risicos_fallback=true;
  }
  d=computeEsgScore(d, context);
  d=sanitizeNarratives(d);
  d=applyExclusions(d, context.notes||'');
  if(typeof buildSubsidyPlan==='function') d=buildSubsidyPlan(d);
  d.evidence=buildEvidenceRows(d);
  d.validation=runQualityChecks(d);
  if(typeof subsidyFreshnessWarning==='function'){ const fw=subsidyFreshnessWarning(); if(fw) d.validation.push(fw); }
  d.assumptions=Array.isArray(d._assumptions)?d._assumptions:[];
  d.canonical=buildCanonicalView(d);
  return d;
}

function buildCanonicalView(d){
  return {
    source:{document_type:'verduurzamingsrapport', assurance_niveau:d.assurance_niveau},
    object:{naam:d.object_naam,adres:d.object_adres,functie:d.functie,bouwjaar:d.bouwjaar,oppervlakte:d.oppervlakte},
    applicant:{type:d.aanvrager_type},
    energy:{energiekosten_huidig:d.energiekosten_huidig,gasverbruik:d.gasverbruik,stroomverbruik:d.stroomverbruik,kosten_indicatief:!!d._kosten_indicatief,kosten_onbekend:!!d._kosten_onbekend},
    labels:{huidig:d.huidig_label,streef:d.streef_label,pad:d.label_pad,huidig_idx:d.label_huidig_idx,streef_idx:d.label_streef_idx},
    measures:arr(d.maatregelen),
    measures_existing:arr(d.reeds_aanwezig_voorzieningen),
    financial:{capex_totaal:d.capex_totaal,capex_subsidie:d.capex_subsidie,capex_eigen:d.capex_eigen,capex_lening:d.capex_lening,bes_jaar:d.bes_jaar,opbrengst_opwek_jaar:d.opbrengst_opwek_jaar,tvt_jaar:d.tvt_jaar,break_even_jaar:d.break_even_jaar},
    emissions:{
      co2_voor_ton:d.co2_voor_ton,co2_na_ton:d.co2_na_ton,co2_reductie_ton:d.co2_reductie_ton,co2_reductie_pct:d.co2_reductie_pct,betrouwbaar:!!d._co2_betrouwbaar,
      co2_voor_scope1:d.co2_voor_scope1,co2_voor_scope2:d.co2_voor_scope2,co2_na_scope1:d.co2_na_scope1,co2_na_scope2:d.co2_na_scope2,
      onwaarschijnlijk_hoog:!!d._co2_reductie_onwaarschijnlijk_hoog
    },
    subsidies:arr(d.subsidies),
    evidence:arr(d.evidence),
    esg:{score:d.bankscore,oordeel:d.bankscore_oordeel,radar:d.radar},
    regulatory:{sfdr:d.sfdr,pillar3:d.pillar3,taxonomie:d.taxonomie},
    risks:arr(d.risicos),
    monitoring:arr(d.monitoring),
    validation:d.validation||[],
    assumptions:d.assumptions||[]
  };
}

/* ═══════════════════════════════════════════════════════════════════
   runQualityChecks — kwaliteitscontrole vóór de rapportweergave. Bij een
   ernstige fout ("error") wordt het rapport niet stilzwijgend getoond:
   renderQualityBanner() toont een waarschuwingsblok boven het dossier.
   ═══════════════════════════════════════════════════════════════════ */
function runQualityChecks(d){
  const warnings=[];
  const push=(code,severity,message)=>warnings.push({code,severity,message});
  const ms=arr(d.maatregelen);
  const num=v=>Number(v)||0;

  const sumCapex=ms.reduce((a,m)=>a+num(m.capex),0);
  if(sumCapex>0 && d.capex_totaal>0 && Math.abs(sumCapex-d.capex_totaal)>Math.max(5,d.capex_totaal*0.02)){
    push('CAPEX_MISMATCH','warning','Som van de investeringen per maatregel wijkt af van het totaal ('+eurC(sumCapex)+' vs '+eurC(d.capex_totaal)+').');
  }
  const sumBes=ms.reduce((a,m)=>a+num(m.bes),0);
  if(sumBes>0 && d.bes_jaar>0 && Math.abs(sumBes-d.bes_jaar)>Math.max(5,d.bes_jaar*0.05)){
    push('BES_MISMATCH','info','Som van de besparingen per maatregel wijkt licht af van het jaartotaal (kan door afronding of gedeelde opwek komen).');
  }
  if(hasVal(d.co2_voor_ton) && hasVal(d.co2_na_ton) && hasVal(d.co2_reductie_ton)){
    const expected=Math.round((d.co2_voor_ton-d.co2_na_ton)*10)/10;
    if(Math.abs(expected-d.co2_reductie_ton)>0.15) push('CO2_MISMATCH','error','CO₂-reductie sluit niet aan op voor- en na-uitstoot.');
  }
  if(hasVal(d.co2_na_ton) && Number(d.co2_na_ton)<0){
    push('CO2_NEGATIEF','error','Resterende CO₂-uitstoot na uitvoering is negatief — niet mogelijk.');
  }
  if(hasVal(d.co2_reductie_ton) && hasVal(d.co2_voor_ton) && Number(d.co2_reductie_ton)>Number(d.co2_voor_ton)+0.05){
    push('CO2_REDUCTIE_TE_GROOT','error','De CO₂-reductie is groter dan de uitstoot vóór uitvoering — niet mogelijk.');
  }
  if(d._co2_scope_mismatch){
    push('CO2_SCOPE_MISMATCH','warning','De som van scope 1 en scope 2 wijkt af van het apart aangeleverde CO₂-totaal; de scope-som is aangehouden als leidend.');
  }
  if(d._co2_reductie_onwaarschijnlijk_hoog){
    push('CO2_REDUCTION_UNUSUALLY_HIGH','warning','De berekende CO₂-reductie is uitzonderlijk hoog voor het opgegeven maatregelenpakket en moet technisch worden gecontroleerd.');
  }
  if(!d._kosten_onbekend && num(d.energiekosten_huidig)>0 && num(d.bes_jaar)>num(d.energiekosten_huidig) && !num(d.opbrengst_opwek_jaar)){
    push('BES_BOVEN_KOSTEN','warning','Jaarlijkse besparing is hoger dan de huidige energiekosten, zonder aparte opbrengst uit opwek.');
  }
  if(hasVal(d.label_huidig_idx) && hasVal(d.label_streef_idx) && Number(d.label_streef_idx)<=Number(d.label_huidig_idx)){
    push('LABEL_ONLOGISCH','error','Het streeflabel is niet beter dan het huidige label.');
  }
  if(num(d.capex_subsidie)<0) push('NEGATIEVE_SUBSIDIE','error','Subsidiebedrag is negatief.');
  const tvtCalc=(num(d.bes_jaar)>0)?Math.round((num(d.capex_totaal)/num(d.bes_jaar))*10)/10:null;
  if(tvtCalc!==null && hasVal(d.tvt_jaar) && Math.abs(tvtCalc-d.tvt_jaar)>0.3){
    push('TVT_MISMATCH','info','Terugverdientijd wijkt licht af van capex/besparing (mogelijk door opbrengst uit opwek).');
  }
  const seenNames=new Set(); let dup=false;
  ms.forEach(m=>{ const n=_norm(m.naam); if(n && seenNames.has(n)) dup=true; seenNames.add(n); });
  if(dup) push('DUPLICATE_MEASURE','warning','Mogelijk dubbele maatregel gevonden in het pakket.');
  if(!d.object_adres) push('MISSING_ADDRESS','info','Geen adres uit de bron vastgesteld.');
  if(!ms.length) push('NO_MEASURES','warning','Geen maatregelen gevonden in het bronrapport.');
  if(Number(d.assurance_niveau)>=3){
    const docs=d.assurance_documenten_aanwezig||{};
    if(!docs.offertes && !docs.facturen && !docs.oplevering){
      push('ASSURANCE_TE_HOOG','warning','Bewijsniveau 3 of hoger zonder offertes, facturen of opleverbewijs in de aangeleverde documenten — controleer de onderbouwing.');
    }
  }
  if(Number(d.bankscore)>85) push('ESG_SCORE_TE_HOOG','error','Interne dossierbeoordeling boven 85 zonder uitzonderlijk sterke onderbouwing.');
  if(arr(d.subsidies).some(s=>s && typeof s.bedrag==='number' && s.bedrag>0 && !s.bron_datum)) push('SUBSIDIE_ZONDER_PEILDATUM','info','Eén of meer subsidies tonen een bedrag zonder peildatum/bron — controleer vóór opdrachtverlening.');
  if(d.rentekorting_bps && !d.rentekorting_bron) push('RENTE_ZONDER_BRON','warning','Rentekorting getoond zonder bronvermelding.');
  if(!arr(d.uitgangspunten).length) push('LEGE_UITGANGSPUNTEN','info','Geen uitgangspunten gegenereerd.');
  ['capex_totaal','bes_jaar','tvt_jaar','co2_reductie_ton'].forEach(k=>{
    const v=d[k];
    if(typeof v==='number' && !isFinite(v)) push('NAN_INFINITY','error','Veld "'+k+'" bevat een ongeldige waarde (NaN/Infinity).');
  });
  // Dubbele adressen: object_naam en object_adres mogen niet identiek zijn
  // (pageTop() splitst object_adres al op de eerste komma om dit visueel te
  // voorkomen; deze check signaleert het onderliggende databronprobleem).
  if(d.object_naam && d.object_adres && _norm(d.object_naam)===_norm(d.object_adres)){
    push('DUPLICATE_ADDRESS','info','Objectnaam en objectadres zijn identiek — controleer de brongegevens.');
  }
  // Vreemde/onzichtbare Unicode-tekens in kernvelden (sanitizeText hoort dit al
  // op te ruimen; deze check vangt eventuele restanten of nieuw ingevoerde tekst).
  const rareUnicodeRe=/[\uFFFD\uFFFE\uFFFF\u0000-\u0008\u000B\u000C\u000E-\u001F\u200B-\u200D\u2060]/;
  const textFields=[d.object_naam,d.object_adres,d.functie,d.samenvatting,d.diagnose,d.executive_conclusie].filter(Boolean);
  if(textFields.some(t=>rareUnicodeRe.test(String(t)))){
    push('RARE_UNICODE','warning','Een of meer kernvelden bevatten onzichtbare of ongeldige Unicode-tekens.');
  }
  return warnings;
}


function alignReportConsistency(d){
  // Deze functie maakt het ESG/SDG-dossier consistent met het ingelezen
  // verduurzamingsrapport. Belangrijk: geen casus-specifieke hardcoding.
  // Het bronrapport is leidend; alleen als bronwaarden ontbreken wordt gerekend.
  const r0=n=>Math.round((Number(n)||0));
  const r1=n=>Math.round((Number(n)||0)*10)/10;
  const cleanTxt=v=>String(v||'').replace(/\s+/g,' ').trim();
  const norm=v=>cleanTxt(v).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9+]+/g,' ').trim();
  const toN=v=>{
    if(v===null||v===undefined) return 0;
    if(typeof v==='number') return isNaN(v)?0:v;
    let x=String(v).replace(/\s/g,'').replace(/€/g,'').replace(/jr|jaar|ton|kg|%|\/mnd|\/jaar/gi,'');
    // Europese notatie: 29.800,50 -> 29800.50 ; 7,0 -> 7.0
    if(/^-?\d{1,3}(\.\d{3})+(,\d+)?$/.test(x)) x=x.replace(/\./g,'').replace(',','.');
    else x=x.replace(',','.');
    const n=parseFloat(x.replace(/[^0-9.-]/g,''));
    return isNaN(n)?0:n;
  };
  const labelIdx=l=>['G','F','E','D','C','B','A','A+','A++','A+++','A++++'].indexOf(String(l||'').toUpperCase());
  const findAll=(text,re)=>{const out=[];let m;while((m=re.exec(text))!==null){out.push(m); if(m.index===re.lastIndex) re.lastIndex++;} return out;};
  const firstNumAfter=(text,patterns)=>{
    for(const re of patterns){const m=text.match(re); if(m) return toN(m[1]);}
    return 0;
  };
  const getSource=()=>{
    const t=cleanTxt(typeof pdfText!=='undefined'?pdfText:'');
    const src={measures:[]};
    if(!t) return src;

    // Labeltraject uit bronrapport is leidend. Dit moet robuust zijn voor PDF-tekst,
    // OCR-achtige spaties en varianten zoals C → A++, C naar A++, huidig label C / streeflabel A++.
    const normLabel=s=>String(s||'').toUpperCase().replace(/\s+/g,'').replace(/[＋]/g,'+');
    const validLabel=s=>/^[A-G](?:\+{0,4})$/.test(normLabel(s));
    const setLabels=(a,b)=>{
      a=normLabel(a); b=normLabel(b);
      if(validLabel(a) && validLabel(b)){src.huidig_label=a; src.streef_label=b; return true;}
      return false;
    };
    const compact=t.replace(/\s+/g,' ');
    const compactNoSpaces=t.replace(/\s+/g,'');
    let lm=null;
    const labelPatterns=[
      /(?:labeltraject|energielabel[-\s]*traject|energieprestatie\s*verbetering)[^A-G]{0,80}([A-G](?:\s*\+\s*\+?\s*\+?\s*\+?)?)\s*(?:→|➔|->|–>|—>|naar|tot)\s*([A-G](?:\s*\+\s*\+?\s*\+?\s*\+?)?)/i,
      /([A-G](?:\s*\+\s*\+?\s*\+?\s*\+?)?)\s*(?:→|➔|->|–>|—>|naar|tot)\s*([A-G](?:\s*\+\s*\+?\s*\+?\s*\+?)?)\s*(?:energieprestatie\s*verbetering|energielabel[-\s]*traject|labeltraject)/i,
      /(?:van|huidig(?:e)?\s*(?:energie)?label)\s*([A-G](?:\s*\+\s*\+?\s*\+?\s*\+?)?)[^A-G]{0,80}(?:naar|tot|streef(?:label)?|doel(?:label)?)\s*([A-G](?:\s*\+\s*\+?\s*\+?\s*\+?)?)/i,
      /([A-G](?:\+{0,4})?)(?:→|->|naar|tot)([A-G](?:\+{0,4})?)/i
    ];
    for(const re of labelPatterns){lm=compact.match(re) || compactNoSpaces.match(re); if(lm && setLabels(lm[1],lm[2])) break;}
    if(!src.huidig_label || !src.streef_label){
      // Fallback: combineer losse bronvelden, maar gebruik geen label-ladder als bron.
      const hm=compact.match(/(?:huidig(?:e)?\s*(?:energie)?label|energielabel\s*(?:is|:)?|heeft\s+energielabel)\s*([A-G](?:\s*\+\s*\+?\s*\+?\s*\+?)?)/i);
      const sm=compact.match(/(?:streef(?:\s|-)?label|doel(?:\s|-)?label|label\s+([A-G](?:\s*\+\s*\+?\s*\+?\s*\+?)?)\s+haalbaar|naar\s+label)\s*([A-G](?:\s*\+\s*\+?\s*\+?\s*\+?)?)/i);
      const h=hm?hm[1]:'';
      const st=sm?(sm[2]||sm[1]):'';
      if(validLabel(h) && validLabel(st)) setLabels(h,st);
    }
    if(!src.huidig_label || !src.streef_label){
      // Covervariant uit de Duurzaamheidstool: "C A+ Energielabeltraject".
      const cm=compact.match(/([A-G])\s+([A-G](?:\s*\+\s*\+?\s*\+?\s*\+?)?)\s+(?:Energielabeltraject|Labeltraject)/i);
      if(cm) setLabels(cm[1],cm[2]);
    }

    // Totaalregels: liefst uit expliciete totaalpakketregel, anders KPI-blokken.
    let total=t.match(/Totaal\s+pakket\s*€\s*([0-9.]+(?:,[0-9]+)?)\s*€\s*([0-9.]+(?:,[0-9]+)?)\s*([0-9]+(?:,[0-9]+)?)\s*(?:jr|jaar)/i);
    if(total){src.capex_totaal=toN(total[1]); src.bes_jaar=toN(total[2]); src.tvt_jaar=toN(total[3]);}

    // KPI-varianten in verduurzamingsrapport.
    if(!src.capex_totaal){
      src.capex_totaal=firstNumAfter(t,[
        /TOTAAL\s+INVESTERING\s*€\s*([0-9.]+(?:,[0-9]+)?)/i,
        /I\s*N\s*V\s*E\s*S\s*T\s*E\s*R\s*I\s*N\s*G\s*€\s*([0-9.]+(?:,[0-9]+)?)/i,
        /Bruto\s+investering\s*€\s*([0-9.]+(?:,[0-9]+)?)/i
      ]);
    }
    if(!src.bes_jaar){
      src.bes_jaar=firstNumAfter(t,[
        /BESPARING\s*\/\s*JAAR\s*€\s*([0-9.]+(?:,[0-9]+)?)/i,
        /JAARLIJKSE\s+BESPARING\s*€\s*([0-9.]+(?:,[0-9]+)?)/i,
        /J\s*A\s*A\s*R\s*L\s*I\s*J\s*K\s*S\s*E\s*B\s*E\s*S\s*P\s*A\s*R\s*I\s*N\s*G\s*€\s*([0-9.]+(?:,[0-9]+)?)/i
      ]);
    }
    if(!src.tvt_jaar){
      src.tvt_jaar=firstNumAfter(t,[
        /GEM\.?\s*(?:TERUGVERDIENTIJD|TVT)\s*([0-9]+(?:,[0-9]+)?)/i,
        /T\s*E\s*R\s*U\s*G\s*V\s*E\s*R\s*D\s*I\s*E\s*N\s*T\s*I\s*J\s*D\s*(?:±|\+\/\-|circa)?\s*([0-9]+(?:,[0-9]+)?)/i,
        /gewogen\s+gemiddelde[^0-9]{0,40}([0-9]+(?:,[0-9]+)?)\s*(?:jaar|jr)/i
      ]);
    }
    const bm=t.match(/(?:✓\s*)?Break\s*-?\s*even\s*[:\-]?\s*(?:jaar\s*)?([0-9]{1,2})/i)
          || t.match(/B\s*R\s*E\s*A\s*K\s*-?\s*E\s*V\s*E\s*N\s*(?:jaar\s*)?([0-9]{1,2})/i);
    if(bm) src.break_even_jaar=toN(bm[1]);

    // Reducties uit het bronrapport. Energie en CO2 blijven aparte definities.
    let em=t.match(/(?:energie(?:reductie|besparing)|primaire\s*[- ]?energie)[^%]{0,55}([0-9]+(?:,[0-9]+)?)\s*%/i);
    if(em) src.primaire_energie_reductie_pct=toN(em[1]);

    // CO2: neem CO2-waarden uit het bronrapport over. Niet opnieuw optellen
    // of uit de maatregelentabel afleiden als het bronrapport een totaal noemt.
    // Herken meerdere PDF-varianten:
    // - CO2-reductie scope 1+2 61% / 7,3 ton per jaar
    // - CO2-reductie t.o.v. nu 61% ≈ 7,3 ton
    // - C O 2 - R E D U C T I E T . O . V . N U 61% ... 7,3 ton
    const looseCo2=t.replace(/CO₂/g,'CO2').replace(/C\s*O\s*2/gi,'CO2').replace(/\s+/g,' ');
    const co2Patterns=[
      /CO2\s*-?\s*reductie\s*(?:scope\s*1\s*\+\s*2|t\.?\s*o\.?\s*v\.?\s*nu)?[^%]{0,120}([0-9]+(?:[,.][0-9]+)?)\s*%[^0-9]{0,80}(?:ca\.?|circa|≈|~)?\s*([0-9]+(?:[,.][0-9]+)?)\s*(?:ton|t)\b/i,
      /CO2\s*-?\s*reductie\s*(?:scope\s*1\s*\+\s*2|t\.?\s*o\.?\s*v\.?\s*nu)?[^%]{0,120}([0-9]+(?:[,.][0-9]+)?)\s*%/i,
      /([0-9]+(?:[,.][0-9]+)?)\s*%\s*(?:\/|·|,|en)\s*(?:ca\.?|circa|≈|~)?\s*([0-9]+(?:[,.][0-9]+)?)\s*(?:ton|t)\b[^.]{0,80}(?:CO2|scope\s*1\s*\+\s*2)/i
    ];
    for(const re of co2Patterns){
      const m=looseCo2.match(re);
      if(m){
        src.co2_reductie_pct=toN(m[1]);
        if(m[2]) src.co2_reductie_ton=toN(m[2]);
        src.co2_source=/scope\s*1\s*\+\s*2/i.test(m[0])?'scope_explicit':'bron_explicit';
        break;
      }
    }
    // Als percentage en ton los staan in hetzelfde CO2-blok, koppel ze alsnog.
    if(src.co2_reductie_pct && !src.co2_reductie_ton){
      const idx=looseCo2.search(/CO2\s*-?\s*reductie/i);
      const block=idx>=0?looseCo2.slice(idx,idx+300):looseCo2;
      const tm=block.match(/(?:ca\.?|circa|≈|~)?\s*([0-9]+(?:[,.][0-9]+)?)\s*(?:ton|t)\b/i);
      if(tm) src.co2_reductie_ton=toN(tm[1]);
    }

    // Scope voor/na uit staafgrafiek-achtige tekst: Voor x y z t Na a b c t.
    let sm=t.match(/Voor\s+([0-9]+(?:[,.][0-9]+)?)\s+([0-9]+(?:[,.][0-9]+)?)\s+([0-9]+(?:[,.][0-9]+)?)\s*t\s+Na\s+([0-9]+(?:[,.][0-9]+)?)\s+([0-9]+(?:[,.][0-9]+)?)\s+([0-9]+(?:[,.][0-9]+)?)\s*t/i);
    if(sm){
      src.scope_voor={s1:toN(sm[1]),s2:toN(sm[2]),tot:toN(sm[3])};
      src.scope_na={s1:toN(sm[4]),s2:toN(sm[5]),tot:toN(sm[6])};
      const diff=Math.max(0,src.scope_voor.tot-src.scope_na.tot);
      // Als het rapport geen expliciete scope 1+2-reductie noemt, is de scopegrafiek leidend boven generieke CO2-claims.
      if(diff>0 && src.co2_source!=='scope_explicit'){
        src.co2_reductie_ton=r1(diff);
        src.co2_reductie_pct=r0(diff/src.scope_voor.tot*100);
        src.co2_source='scope_bars';
      }
    }

    // Maatregelentabel. Volgorde in bronrapport: Maatregel | Besparing/jr | Investering | TVT | CO2.
    const tableStart=t.search(/(?:GEADVISEERDE\s+MAATREGELEN|Maatregel\s+Besparing|M\s*A\s*A\s*T\s*R\s*E\s*G\s*E\s*L\s+B\s*E\s*S\s*P\s*A\s*R\s*I\s*N\s*G)/i);
    const tableEnd=t.search(/(?:TOELICHTING\s+PER\s+MAATREGEL|T\s*O\s*E\s*L\s*I\s*C\s*H\s*T\s*I\s*N\s*G\s+P\s*E\s*R\s+M\s*A\s*A\s*T\s*R\s*E\s*G\s*E\s*L|BESPARING\s+PER\s+MAATREGEL|CUMULATIEVE\s+BESPARING|NETTO\s+INVESTERING)/i);
    const sec=(tableStart>=0?t.slice(tableStart, tableEnd>tableStart?tableEnd:Math.min(t.length,tableStart+3500)):t);
    const rowRe=/([A-Za-zÀ-ÿ0-9+\/'().\-\s]{3,70}?)\s+€\s*([0-9.]+(?:,[0-9]+)?)\s+€\s*([0-9.]+(?:,[0-9]+)?)\s+([0-9]+(?:,[0-9]+)?)\s*(?:jaar|jr)\s+((?:[0-9]+(?:[,.][0-9]+)?)\s*(?:kg|ton|t)|—|-)?/gi;
    const badName=/^(maatregel|besparing|investering|tvt|co2|co₂|totaal|bruto|geselecteerde|gem|aantal|huidige|jaarlijkse|post|bedrag|toelichting|besparing per maatregel)$/i;
    let rows=findAll(sec,rowRe).map((m,i)=>{
      let name=cleanTxt(m[1]).replace(/^(?:M\d+\s*)/i,'').replace(/\s{2,}/g,' ').trim();
      name=name.replace(/^(M\s*A\s*A\s*T\s*R\s*E\s*G\s*E\s*L\s*)/i,'').trim();
      const co2raw=cleanTxt(m[5]||'');
      let co2=0;
      if(/kg/i.test(co2raw)) co2=r1(toN(co2raw)/1000);
      else if(/ton|t/i.test(co2raw)) co2=r1(toN(co2raw));
      return {nr:'M'+(i+1),naam:name,bes:r0(toN(m[2])),capex:r0(toN(m[3])),tvt:r1(toN(m[4])),co2};
    }).filter(x=>x.naam && !badName.test(x.naam) && x.capex>0 && x.bes>=0 && x.tvt>0);

    // Dedupliceer op naam; de eerste tabelrij is doorgaans de juiste bronrij.
    const seen=new Set();
    rows=rows.filter(x=>{const k=norm(x.naam); if(seen.has(k)) return false; seen.add(k); return true;});
    if(rows.length) src.measures=rows;

    // Als geen totaal uit KPI of totaalrij is gevonden, gebruik maatregelensom.
    if(!src.capex_totaal && rows.length) src.capex_totaal=r0(rows.reduce((a,m)=>a+(m.capex||0),0));
    if(!src.bes_jaar && rows.length) src.bes_jaar=r0(rows.reduce((a,m)=>a+(m.bes||0),0));
    if(!src.tvt_jaar && src.capex_totaal>0 && src.bes_jaar>0){ src.tvt_jaar=r1(src.capex_totaal/src.bes_jaar); src.tvt_afgeleid=true; }
    if(!src.break_even_jaar && src.tvt_jaar>0){ src.break_even_jaar=Math.ceil(src.tvt_jaar); src.break_even_afgeleid=true; }

    return src;
  };

  function mergeSdg(oldM,name){
    const n=norm(name);
    const old=Array.isArray(oldM)?oldM:[];
    const found=old.find(x=>{
      const ox=norm(x&&x.naam);
      if(!ox) return false;
      if(n.includes('hr') && /glas|beglazing/.test(ox)) return true;
      if(n.includes('buitendeur') && /deur/.test(ox)) return true;
      if(n.includes('zonne') && /zonne|pv/.test(ox)) return true;
      if(n.includes('warmtepomp') && /warmtepomp/.test(ox)) return true;
      if(n.includes('gevel') && /gevel|spouw/.test(ox)) return true;
      if(n.includes('dak') && /dak/.test(ox)) return true;
      if(n.includes('vloer') && /vloer/.test(ox)) return true;
      if(n.includes('thermost') && /thermost/.test(ox)) return true;
      return ox===n;
    });
    return found&&Array.isArray(found.sdg_koppelingen)?found.sdg_koppelingen:[];
  }

  function applySource(src){
    // ── FILL-GAP-ONLY (bugfix): dit blok las vroeger de ruwe PDF-tekst
    // via regex opnieuw uit en overschreef daarmee ONVOORWAARDELIJK wat de
    // AI al had geleverd — in strijd met de bedoelde volgorde ("AI-data
    // overschrijft lokale data waar aanwezig", zie de merge vóór
    // normalizeAndValidateReportData). Dat veroorzaakte een onvoorspelbaar
    // dubbel-canoniek dossier: bij een bronrapport dat toevallig op de
    // verwachte tabelvorm leek, verdween een deel van de door de AI (en dus
    // ook een deel van de door de adviseur expliciet gevraagde) maatregelen
    // stilletjes. Nu geldt overal: bestaat er al een AI-waarde, dan blijft
    // die leidend; de regex-extractie uit de ruwe PDF-tekst vult alleen aan
    // wat de AI niet kon bepalen.
    const oldMeasures=Array.isArray(d.maatregelen)?d.maatregelen:[];
    const aiHeeftMaatregelen=oldMeasures.length>0;

    if(!hasVal(d.huidig_label) && src.huidig_label) d.huidig_label=src.huidig_label;
    if(!hasVal(d.streef_label) && src.streef_label) d.streef_label=src.streef_label;
    const hi=labelIdx(d.huidig_label), si=labelIdx(d.streef_label);
    if(hi>=0) d.label_huidig_idx=hi;
    if(si>=0) d.label_streef_idx=si;
    if(hi>=0 && si>=0) d.label_stappen=Math.max(0,si-hi);

    if(!aiHeeftMaatregelen && Array.isArray(src.measures) && src.measures.length){
      // Alleen als de AI zelf GEEN enkele maatregel leverde, valt dit terug
      // op de rechtstreeks uit de PDF-tekst geregexte tabel.
      const pdfMeasures=src.measures.map((m,i)=>({
        ...m,
        nr:m.nr||('M'+(i+1)),
        sdg_koppelingen:mergeSdg(oldMeasures,m.naam)
      }));
      d.maatregelen=pdfMeasures;
    }
    const ms=Array.isArray(d.maatregelen)?d.maatregelen:[];
    const capexSum=ms.reduce((a,m)=>a+toN(m.capex),0);
    const besSum=ms.reduce((a,m)=>a+toN(m.bes),0);
    const co2Sum=ms.reduce((a,m)=>a+toN(m.co2),0);

    if(hasVal(d.capex_totaal)){ /* AI-waarde blijft leidend */ }
    else if(capexSum) d.capex_totaal=r0(capexSum);
    else if(src.capex_totaal) d.capex_totaal=r0(src.capex_totaal);

    if(hasVal(d.bes_jaar)){ /* AI-waarde blijft leidend */ }
    else if(besSum) d.bes_jaar=r0(besSum);
    else if(src.bes_jaar) d.bes_jaar=r0(src.bes_jaar);

    d.bes_jaar_total=d.bes_jaar;
    d.bes_jaar_additioneel=besSum? r0(besSum):d.bes_jaar;
    d.bestaande_opwek_besparing=(d.bes_jaar && besSum && d.bes_jaar>besSum+50)?r0(d.bes_jaar-besSum):0;
    d.besparing_definitie=d.bestaande_opwek_besparing
      ? 'Totale jaarlijkse besparing volgens bronrapport: '+eur(d.bes_jaar)+'. Additionele besparing uit nieuwe maatregelen: '+eur(d.bes_jaar_additioneel)+'.'
      : 'Jaarlijkse besparing volgens het bronrapport: '+eur(d.bes_jaar)+' per jaar.';

    // TVT-regel: een reeds vastgestelde waarde (AI of eerder berekend) is leidend.
    // Alleen herrekenen/aanvullen als TVT nog ontbreekt.
    d.tvt_afgeleid=!!src.tvt_afgeleid;
    d.break_even_afgeleid=!!src.break_even_afgeleid;
    if(hasVal(d.tvt_jaar)){ /* al bekend, niet overschrijven */ }
    else if(src.tvt_jaar) d.tvt_jaar=r1(src.tvt_jaar);
    else if(d.capex_totaal>0 && d.bes_jaar>0){ d.tvt_jaar=r1(d.capex_totaal/d.bes_jaar); d.tvt_afgeleid=true; }

    if(hasVal(d.break_even_jaar)){ /* al bekend, niet overschrijven */ }
    else if(src.break_even_jaar) d.break_even_jaar=r0(src.break_even_jaar);
    else if(d.tvt_jaar>0){ d.break_even_jaar=Math.ceil(d.tvt_jaar); d.break_even_afgeleid=true; }

    if(!hasVal(d.primaire_energie_reductie_pct) && src.primaire_energie_reductie_pct) d.primaire_energie_reductie_pct=r0(src.primaire_energie_reductie_pct);
    if(!hasVal(d.co2_reductie_pct) && src.co2_reductie_pct) d.co2_reductie_pct=r0(src.co2_reductie_pct);
    if(!hasVal(d.co2_reductie_ton) && src.co2_reductie_ton) d.co2_reductie_ton=r1(src.co2_reductie_ton);
    if(!hasVal(d.scope_voor) && src.scope_voor) d.scope_voor=src.scope_voor;
    if(!hasVal(d.scope_na) && src.scope_na) d.scope_na=src.scope_na;
    d.co2_reductie_maatregelen_ton=co2Sum?r1(co2Sum):0;
    if(!d.co2_reductie_ton && co2Sum){
      // Alleen als er geen totaal-CO2 bekend is (AI noch bronrapport), mag de maatregelensom als afgeleide indicatie worden gebruikt.
      d.co2_reductie_ton=r1(co2Sum);
      d.co2_afgeleid=true;
    }
    d.co2_uitleg='CO₂-definitie: de totale scope 1+2-reductie uit het verduurzamingsrapport is leidend voor de ESG-output.' + (d.co2_afgeleid ? ' Omdat geen totaalwaarde is gevonden, is de tonnage afgeleid uit de maatregelentabel.' : '') + (co2Sum && d.co2_reductie_ton && Math.abs(co2Sum-d.co2_reductie_ton)>0.1 ? ' De maatregelensom ('+String(r1(co2Sum)).replace('.',',')+' ton/jaar) wordt apart behandeld en kan door afronding, bestaande opwek of definitieverschil afwijken.' : '');

    // Cashflow consistent met bron-TVT: capex en jaarlijkse besparing uit bronrapport.
    if(d.capex_totaal && d.bes_jaar){
      d.cashflow=Array.from({length:16},(_,i)=>r0(-d.capex_totaal+(d.bes_jaar*i)));
    }
    d.hoofdmaatregelen=ms.length;
    return {ms,capexSum,besSum,co2Sum};
  }

  function deepClean(obj){
    if(!obj||typeof obj!=='object') return obj;
    Object.keys(obj).forEach(k=>{
      const v=obj[k];
      if(typeof v==='string'){
        obj[k]=v
          .replace(/\$\{labelVan\}/g, d.huidig_label||'')
          .replace(/\$\{labelNaar\}/g, d.streef_label||'')
          .replace(/\$\{energiePct\}%?/g, String(d.primaire_energie_reductie_pct||'')+'%')
          .replace(/\$\{co2Pct\}%?/g, String(d.co2_reductie_pct||'')+'%')
          .replace(/\$\{capex\}/g, eur(d.capex_totaal||0))
          .replace(/\$\{besparing\}/g, eur(d.bes_jaar||0));
      }else if(v&&typeof v==='object') deepClean(v);
    });
    return obj;
  }

  // Eerste schoonmaak, daarna bronrapport toepassen.
  deepClean(d);
  // Strip per ongeluk meegegeven "(eigen advies)"-tekst uit maatregelnamen.
  const stripAdviesTag=(s)=>String(s||'')
    .replace(/[\(\[\{]?\s*eigen[\s_\-]*advies\s*[\)\]\}]?/ig,'')
    .replace(/\s{2,}/g,' ').replace(/\s*[·\-–—,:]\s*$/,'').trim();
  // Filter maatregelen die niet thuishoren in een financierbaar verduurzamingsdossier:
  // niet-gebouwgebonden of niet-energiebesparende posten, en absurde terugverdientijden.
  const isJunkMeasure=(m)=>{
    if(!m||!m.naam) return true;
    const n=String(m.naam).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'');
    if(/laadpaal|laadpunt|laadstation|wallbox|elektrische auto|\bev[-\s]?charg|thuisbatterij|thuisaccu|accupakket|powerwall|huisbatterij|domotica|smart\s?home/.test(n)) return true;
    if(/(groen|sedum|begroeid|biodivers).{0,12}dak|gevelgroen|groene gevel/.test(n)) return true;
    const tvt=Number(m.tvt)||0;
    if(tvt>40) return true; // onrealistisch lange terugverdientijd
    return false;
  };
  const src=getSource();
  const calc=applySource(src);
  const ms=calc.ms||[];

  // Als API toch duplicaten of strings heeft meegegeven: normaliseer ná bronapply.
  if(Array.isArray(d.maatregelen)){
    const seen=new Set();
    d.maatregelen=d.maatregelen.filter(m=>m && typeof m==='object' && m.naam).map(m=>{
      if(/\(?\s*eigen[\s_-]*advies\s*\)?/i.test(String(m.naam))) m.eigen_advies=true;
      m.naam=stripAdviesTag(m.naam);
      m.capex=toN(m.capex); m.bes=toN(m.bes); m.co2=toN(m.co2); m.tvt=toN(m.tvt);
      if((!m.tvt || m.tvt<=0) && m.capex>0 && m.bes>0){ m.tvt=r1(m.capex/m.bes); m.tvt_afgeleid=true; }
      return m;
    }).filter(m=>{
      const key=norm(m.naam);
      if(seen.has(key)) return false;
      seen.add(key); return true;
    }).filter(m=>!isJunkMeasure(m));
  }
  if(Array.isArray(d.maatregelen_extra)){
    d.maatregelen_extra=d.maatregelen_extra.filter(m=>m&&m.naam);
    d.maatregelen_extra.forEach(m=>{ if(m&&m.naam) m.naam=stripAdviesTag(m.naam); });
    d.maatregelen_extra=d.maatregelen_extra.filter(m=>!isJunkMeasure(m));
  }

  // Subsidie/fiscaal voordeel: geen hard bedrag claimen als het niet direct uit de brontabel sluitend volgt.
  if(toN(d.capex_subsidie)>toN(d.capex_totaal)*0.45) d.capex_subsidie=0;
  d.subsidie_tekst = toN(d.capex_subsidie)>0 ? eur(d.capex_subsidie) : 'te toetsen';

  // LET OP: de managementtekst, SFDR-/Pillar3-tekst en PAI-lijst worden NIET
  // hier gebouwd. Dat gebeurde vroeger op dit punt (met risicovolle
  // formuleringen als "geschikt voor groene financiering" en "past binnen
  // SFDR Artikel 8"), maar werd later in sanitizeNarratives() altijd
  // overschreven door de veilige, canonieke builders (buildManagementSummary,
  // buildRegulatoryExplanation). Om dubbele/dode code met risicovolle taal
  // te vermijden is dit blok verwijderd — de builders zijn de enige bron.
  if(!d.taxonomie || typeof d.taxonomie!=='object') d.taxonomie={};
  d.taxonomie.eligibility_status=(d.huidig_label&&d.streef_label)?'mogelijk relevant':'onvoldoende informatie';
  d.taxonomie.alignment_status='niet vastgesteld';
  d.taxonomie.contribution=`Op basis van de geraamde energiereductie kan activiteit 7.2 (renovatie van bestaande gebouwen) mogelijk relevant zijn. Formele taxonomie-alignment is niet vastgesteld en vereist onder meer technische bewijsstukken, een DNSH-beoordeling en de toepasselijke minimale waarborgen.`;

  // LET OP: de bewijsstukkentabel wordt NIET hier gevuld. Dit gebeurde
  // vroeger op dit punt in de pijplijn, vóór reconcileNumbers() de
  // definitieve capex/besparing/CO2-cijfers vaststelde — met als gevolg dat
  // de bewijsstukkentabel afwijkende (verouderde) cijfers toonde t.o.v. de
  // rest van het dossier. De canonieke bewijsregels worden nu helemaal aan
  // het eind van normalizeAndValidateReportData() gebouwd door
  // buildEvidenceRows(d), ná reconciliatie, dedupe en scoreberekening.
  if(Array.isArray(d.esrs)){
    d.esrs=d.esrs.map(e=>{ if(String(e.code||'').includes('E1-3')) e.bron='Verduurzamingsadvies, capex '+eur(d.capex_totaal); return e; });
  }

  // Risico's niet te snel "Laag": label- en subsidierisico's krijgen minimaal een passende weging.
  if(Array.isArray(d.risicos)){
    d.risicos.forEach(r=>{
      const t=_norm(r.risk); const e=String(r.ernst||'');
      if(/label/.test(t) && /(lager|tegenval|niet gehaald|onzeker|ontbreek|na oplever)/.test(t) && /^laag$/i.test(e)) r.ernst='Middel';
      if(/(subsidie|regeling|isde|eia|svoh|fiscaal|m²|m2)/.test(t) && /^laag$/i.test(e)) r.ernst='Laag-Middel';
    });
  }

  // Juridisch/regulatoir voorzichtig formuleren totdat DNSH, sociale waarborgen en oplevering bevestigd zijn.
  d.bankscore_oordeel=String(d.bankscore_oordeel||'Indicatief bruikbaar als duurzaamheidsbijlage')
    .replace(/^Sterk geschikt/i,'Indicatief sterk geschikt')
    .replace(/^Geschikt/i,'Indicatief geschikt')
    .replace(/^Kansrijk/i,'Indicatief kansrijk');

  ['sfdr','pillar3'].forEach(k=>{
    if(d[k]) d[k]=String(d[k])
      .replace(/voldoet aan/gi,'lijkt onder voorwaarden te passen binnen')
      .replace(/kwalificeert als/gi,'kan indicatief kwalificeren als')
      .replace(/is aligned/gi,'kan indicatief in aanmerking komen (alignment te bevestigen)')
      .replace(/Green Asset Ratio verhoogt/gi,'kan Green Asset Ratio ondersteunen');
  });
  if(Array.isArray(d.conclusie_punten)){
    d.conclusie_punten=d.conclusie_punten.map(x=>String(x).replace(/kwalificeert voor/gi,'lijkt onder voorwaarden geschikt voor'));
  }

  // Verboden stellige formuleringen opvangen, ook als de API ze alsnog teruggeeft.
  const softenString=v=>String(v||'')
    .replace(/green[- ]loan gereed/gi,'onder voorbehoud van bewijsstukken')
    .replace(/voldoet definitief/gi,'lijkt onder voorwaarden te voldoen')
    .replace(/voldoet aan/gi,'lijkt onder voorwaarden te passen binnen')
    .replace(/kwalificeert voor/gi,'lijkt onder voorwaarden geschikt voor')
    .replace(/kwalificeert als/gi,'kan indicatief kwalificeren als')
    .replace(/\buitstekend\s+(bruikbaar|geschikt|financierbaar)/gi,'goed $1')
    .replace(/\buitstekend\b/gi,'goed')
    .replace(/\bzeer\s+goed\s+(bruikbaar|geschikt)/gi,'goed $1')
    .replace(/is aligned/gi,'kan indicatief in aanmerking komen (alignment te bevestigen)');
  // BTW/fiscaal rond zonnepanelen: nooit als subsidie of teruggave presenteren.
  const scrubBtw=v=>String(v||'')
    // Combinaties "ISDE/btw", "ISDE en btw(-teruggave)", "subsidies ISDE/btw"
    .replace(/ISDE\s*\/\s*btw(?:[- ]?(?:teruggave|teruggaaf))?/gi,'ISDE en het 0%-btw-tarief voor zonnepanelen (fiscale regeling)')
    .replace(/ISDE\s+en\s+btw(?:[- ]?(?:teruggave|teruggaaf))?(?:\s+voor\s+zonnepanelen)?/gi,'ISDE-subsidie en het 0%-btw-tarief voor zonnepanelen (te controleren op basis van actuele fiscale regels)')
    // "Vraag ... btw-teruggave ... aan"
    .replace(/btw[- ]?(?:teruggave|teruggaaf)\s*(?:bij|voor|op)?\s*zonnepanelen(?:\s*aanvragen|\s*aan(?:vragen)?)?/gi,'het 0%-btw-tarief voor zonnepanelen (te controleren op basis van actuele fiscale regels)')
    .replace(/btw[- ]?(?:teruggave|teruggaaf)\s*(?:aanvragen|aanvraag)/gi,'de fiscale behandeling van zonnepanelen controleren')
    .replace(/\bbtw[- ]?(?:teruggave|teruggaaf)\b/gi,'0%-btw-tarief (fiscale regeling, geen subsidie)')
    .replace(/[ \t]{2,}/g,' ').trim();
  const polish=v=>scrubBtw(softenString(v));
  const polishField=(o,k)=>{ if(o&&typeof o[k]==='string') o[k]=polish(o[k]); };
  const polishArr=(o,k)=>{ if(o&&Array.isArray(o[k])) o[k]=o[k].map(x=>typeof x==='string'?polish(x):x); };
  ['samenvatting','assurance_tekst','bankscore_oordeel','sfdr','pillar3','afsluitende_conclusie','conclusie','oordeel','subsidie_conclusie','subsidie_tekst','eindadvies'].forEach(k=>polishField(d,k));
  ['vervolg','voorwaarden','monitoring','samenvatting_punten','conclusie_punten','uitgangspunten','aandachtspunten'].forEach(k=>polishArr(d,k));
  if(Array.isArray(d.risicos)) d.risicos.forEach(r=>{ polishField(r,'risk'); polishField(r,'action'); });
  if(Array.isArray(d.subsidies)) d.subsidies.forEach(s=>{ polishField(s,'voorwaarden'); polishField(s,'uitleg'); polishField(s,'bedrag'); });
  if(Array.isArray(d.subsidies_extra)) d.subsidies_extra.forEach(s=>{ polishField(s,'note'); polishField(s,'voorwaarden'); });
  if(d.groene_paragraaf&&typeof d.groene_paragraaf==='object'){ ['conclusie','afsluitende_conclusie','oordeel','mb_credion_haak'].forEach(k=>polishField(d.groene_paragraaf,k)); }


  // Geen eurobedragen als kWh presenteren in SDG-teksten.
  if(Array.isArray(d.maatregelen)){
    d.maatregelen=d.maatregelen.map(m=>{
      if(Array.isArray(m.sdg_koppelingen)){
        m.sdg_koppelingen=m.sdg_koppelingen.map(s=>{
          if(s && typeof s==='object'){
            let txt=String(s.toelichting||s.text||'');
            txt=txt.replace(/bespaart\s+€?\s*([0-9.]+(?:,[0-9]+)?)\s*kWh\s*\/\s*jr/gi,'levert een geraamde jaarlijkse energiekostenbesparing op van € $1 per jaar')
                   .replace(/bespaart\s+([0-9.]+(?:,[0-9]+)?)\s*kWh\s*\/\s*jr/gi,'verbetert de energieprestatie en verlaagt de jaarlijkse energiekosten')
                   .replace(/met\s+€\s*([0-9.]+(?:,[0-9]+)?)\s*kWh/gi,'met een geraamde besparing van € $1 per jaar');
            if(!txt || /kWh\s*\/\s*jr/i.test(txt)) txt='Verbetert de energieprestatie en verlaagt de jaarlijkse energiekosten met circa '+eur(m.bes)+' per jaar.';
            s.toelichting=txt; s.text=txt;
          }
          return s;
        });
      }
      return m;
    });
  }

  // Laatste cleanup voor placeholders.
  deepClean(d);
  return d;
}


function enrichSdgMappings(d){
  if(!d || !Array.isArray(d.maatregelen)) return d;

  const normName=(v)=>String(v||'').toLowerCase()
    .normalize('NFD').replace(/[\u0300-\u036f]/g,'')
    .replace(/\s+/g,' ').trim();

  const add=(list,nr,uitleg)=>{
    if(!Array.isArray(list)) list=[];
    const key=String(nr);
    if(!list.some(x=>String(x&&x.sdg_nr)===key)) list.push({sdg_nr:key,uitleg});
    return list;
  };

  d.maatregelen=d.maatregelen.map((m)=>{
    if(!m || typeof m!=='object') return m;
    const n=normName(m.naam);
    let kopp=Array.isArray(m.sdg_koppelingen) ? m.sdg_koppelingen.slice() : [];

    // Basis: elke energiemaatregel draagt aan energie-efficiëntie en CO2-reductie bij.
    if(/isolatie|glas|beglazing|warmtepomp|zonne|thermostaat|ventilatie|wtw|led|koeling|boiler|dak|vloer|gevel|deur|kozijnen/.test(n)){
      kopp=add(kopp,7,'De maatregel verlaagt het energieverbruik of vergroot duurzame opwekking.');
      kopp=add(kopp,13,'De maatregel draagt bij aan lagere CO₂-uitstoot en klimaatdoelen.');
    }

    // Schilmaatregelen: comfort, gebouwkwaliteit en materiaalkeuze.
    if(/isolatie|glas|beglazing|dak|vloer|gevel|deur|kozijnen/.test(n)){
      kopp=add(kopp,11,'De maatregel maakt het gebouw energiezuiniger, comfortabeler en toekomstbestendiger.');
      kopp=add(kopp,12,'De maatregel stimuleert efficiënter materiaal- en energiegebruik in de gebouwschil.');
    }

    // Installaties/techniek: innovatie en efficiënt energiesysteem.
    if(/warmtepomp|thermostaat|ventilatie|wtw|monitor|slim|led|zonne/.test(n)){
      kopp=add(kopp,9,'De maatregel gebruikt efficiënte techniek of slimme infrastructuur voor verduurzaming.');
    }

    // Gezond binnenklimaat.
    if(/ventilatie|wtw|lucht|vocht|comfort/.test(n)){
      kopp=add(kopp,3,'De maatregel kan bijdragen aan een gezonder binnenklimaat en meer comfort.');
    }

    // Zonnepanelen: duurzame opwek + gebouwkwaliteit.
    if(/zonne/.test(n)){
      kopp=add(kopp,11,'Lokale duurzame elektriciteitsopwekking ondersteunt een duurzamer gebouw.');
    }

    // Geen kWh verzinnen: als de bron alleen eurobesparing geeft, formuleer in euro's.
    kopp=kopp.map(k=>{
      const txt=String((k&&k.uitleg)||'');
      if(/kwh|m³|m3/i.test(txt) && m.bes){
        const euro='€ '+Number(m.bes||0).toLocaleString('nl-NL');
        const base=/zonne/i.test(n)
          ? 'Verhoogt de duurzame opwekking en verlaagt de jaarlijkse energiekosten met circa '+euro+' per jaar.'
          : 'Verbetert de energieprestatie en verlaagt de jaarlijkse energiekosten met circa '+euro+' per jaar.';
        return {...k,uitleg:base};
      }
      return k;
    });

    // Verwijder duplicaten, sorteer SDG's logisch en beperk niet: de pagina is compact genoeg.
    const seen=new Set();
    kopp=kopp.filter(k=>k&&k.sdg_nr!==undefined).filter(k=>{
      const key=String(k.sdg_nr);
      if(seen.has(key)) return false;
      seen.add(key); return true;
    }).sort((a,b)=>Number(a.sdg_nr)-Number(b.sdg_nr));

    return {...m, sdg_koppelingen:kopp};
  });
  return d;
}

/* ─── PAGINA 4 — SDG / ESRS / CSRD READINESS ─── */
/* ─── PAGINA — REGELGEVINGSDUIDING (SFDR/PILLAR 3/TAXONOMIE/DNSH) & SDG'S (COMPACT) ─── */

function buildAttention(d){
  const w=[]; const ms=arr(d.maatregelen);
  const nm=m=>_norm(m&&m.naam);
  const has=re=>ms.some(m=>re.test(nm(m)));
  if(d._bes_gecapt) w.push('De jaarlijkse besparing besloeg een onrealistisch deel van de energiekosten en is begrensd op een realistisch deel (±70%); de definitieve besparing wordt na uitvoering met meterdata bevestigd.');
  const langeTvt=ms.filter(m=>Number(m.tvt)>20).map(m=>m.naam);
  if(langeTvt.length) w.push('Terugverdientijd langer dan 20 jaar bij: '+langeTvt.join(', ')+' — weeg nut en rendement vóór financiering.');
  const wp=has(/warmtepomp/); const isolatie=ms.some(m=>/isolat|spouw|gevel|dak|vloer|glas|beglazing/.test(nm(m)));
  if(wp && !isolatie) w.push('Warmtepomp opgenomen zonder onderbouwde isolatiemaatregelen — bevestig of de schil geschikt is voor lagetemperatuurverwarming.');
  if(d.rentekorting_bps && !d.rentekorting_bron) w.push('Een rentekorting wordt getoond zonder bronvermelding — controleer dit bij de financier vóór gebruik.');
  if(Number(d.assurance_niveau)<3) w.push('Bewijsniveau lager dan 3 — de interne dossierbeoordeling blijft voorlopig en vraagt aanvullende brondata.');
  if(d._kosten_onbekend) w.push('Energiekosten zijn niet meegenomen in deze indicatieve berekening — dit beperkt de betrouwbaarheid van de financiële kengetallen.');
  if(!d._co2_betrouwbaar) w.push('De CO₂-reductie kan op basis van de aangeleverde gegevens nog niet betrouwbaar worden vastgesteld.');
  return w.slice(0,3);
}

/* stripStrayUnicode — laatste veiligheidsnet vóór DOM-invoeging. Verwijdert
   noncharacters, vervangingstekens en onzichtbare tekens uit de volledig
   samengestelde HTML-string, zodat corrupte tekens (zoals eerder gemelde
   "SCORE￾ONDERBOUWING"/"DNSH￾"-varianten) nooit vanuit de brontekst kunnen
   ontstaan. Dit werkt op de volledige gerenderde HTML, niet alleen op
   losse AI-velden (in tegenstelling tot sanitizeText hierboven). */
function stripStrayUnicode(html){
  return String(html||'')
    .replace(/[\uFFF9-\uFFFB]/g,'')
    .replace(/[\uFFFE\uFFFF]/g,'')
    .replace(/\uFFFD/g,'')
    .replace(/[\u200B-\u200D\u2060\uFEFF]/g,'')
    .replace(/\u00AD/g,'');
}
