/* ═══════════════════════════════════════════════════════════
   PDF.JS
   ═══════════════════════════════════════════════════════════ */
if (typeof pdfjsLib !== 'undefined') {
  pdfjsLib.GlobalWorkerOptions.workerSrc =
    'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';
}

let pdfText='';
let pdfPages=[];   // tekst per pagina, voor bronverificatie van getallen
let pdfFile=null;
let brochureFiles=[];
let photoDataUrl='';
let currentData=null;

/* HELPERS */
function esc(v){if(v===null||v===undefined)return '';return sanitizeText(String(v)).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');}
function fmtBytes(b){if(b<1024)return b+' B';if(b<1048576)return (b/1024).toFixed(0)+' KB';return (b/1048576).toFixed(1)+' MB';}
function arr(x){return Array.isArray(x)?x:[];}
function hasVal(v){return v!==null&&v!==undefined&&!(typeof v==='number'&&isNaN(v))&&String(v).trim()!=='';}
function findFirst(t,pats,fb=''){for(const re of pats){const m=t.match(re);if(m&&m[1])return m[1].replace(/\s{2,}/g,' ').trim().replace(/[|•]+$/,'').trim();}return fb;}

/* FILES */
const zonePdf=document.getElementById('zonePdf');
const filePdf=document.getElementById('filePdf');
filePdf.addEventListener('change',e=>{if(e.target.files[0])processPdf(e.target.files[0]);});
['dragover'].forEach(ev=>zonePdf.addEventListener(ev,e=>{e.preventDefault();zonePdf.classList.add('drag');}));
['dragleave','dragend','drop'].forEach(ev=>zonePdf.addEventListener(ev,e=>{e.preventDefault();zonePdf.classList.remove('drag');}));
zonePdf.addEventListener('drop',e=>{e.preventDefault();const f=e.dataTransfer.files[0];if(f)processPdf(f);});

const zonePhoto=document.getElementById('zonePhoto');
const filePhoto=document.getElementById('filePhoto');
filePhoto.addEventListener('change',e=>{if(e.target.files[0])processPhoto(e.target.files[0]);});
['dragover'].forEach(ev=>zonePhoto.addEventListener(ev,e=>{e.preventDefault();zonePhoto.classList.add('drag');}));
['dragleave','dragend','drop'].forEach(ev=>zonePhoto.addEventListener(ev,e=>{e.preventDefault();zonePhoto.classList.remove('drag');}));
zonePhoto.addEventListener('drop',e=>{e.preventDefault();const f=e.dataTransfer.files[0];if(f)processPhoto(f);});

const zoneBroch=document.getElementById('zoneBroch');
const fileBroch=document.getElementById('fileBroch');
fileBroch.addEventListener('change',e=>{if(e.target.files.length)processBroch(e.target.files);});
['dragover'].forEach(ev=>zoneBroch.addEventListener(ev,e=>{e.preventDefault();zoneBroch.classList.add('drag');}));
['dragleave','dragend','drop'].forEach(ev=>zoneBroch.addEventListener(ev,e=>{e.preventDefault();zoneBroch.classList.remove('drag');}));
zoneBroch.addEventListener('drop',e=>{e.preventDefault();if(e.dataTransfer.files.length)processBroch(e.dataTransfer.files);});

function processBroch(list){
  const items=[...list].filter(f=>f.name.toLowerCase().endsWith('.pdf'));
  if(!items.length){showError('Brochures moeten PDF-bestanden zijn.');return;}
  hideError();
  brochureFiles=items;
  document.getElementById('brochName').textContent=items.length+' bestand'+(items.length>1?'en':'');
  document.getElementById('brochSize').textContent=items.map(f=>f.name).join(', ').slice(0,52);
  document.getElementById('brochPill').classList.add('on');
  zoneBroch.classList.add('has-file');
  document.getElementById('brochTitle').textContent=items.length+' brochure'+(items.length>1?'s':'')+' toegevoegd';
  document.getElementById('brochSub').textContent='Worden meegelezen bij het opstellen';
  if(typeof onAppStateChange==='function') onAppStateChange();
}

async function processPdf(file){
  if(!file.name.toLowerCase().endsWith('.pdf')){showError('Alleen PDF-bestanden worden ondersteund.');return;}
  hideError();
  pdfFile=file;
  document.getElementById('pdfName').textContent=file.name;
  document.getElementById('pdfSize').textContent=fmtBytes(file.size);
  document.getElementById('pdfPill').classList.add('on');
  zonePdf.classList.add('has-file');
  document.getElementById('pdfTitle').textContent=file.name;
  document.getElementById('pdfSub').textContent='Rapport wordt gelezen…';

  const pw=document.getElementById('progress');
  const pf=document.getElementById('progressFill');
  pw.classList.add('on');pf.style.width='10%';

  try{
    const buf=await file.arrayBuffer();
    const pdf=await pdfjsLib.getDocument({data:buf}).promise;
    let txt=''; pdfPages=[];
    for(let i=1;i<=pdf.numPages;i++){
      const page=await pdf.getPage(i);
      const c=await page.getTextContent();
      const pt=c.items.map(s=>s.str).join(' ');
      pdfPages.push(pt);
      txt+=pt+'\n';
      pf.style.width=(10+(i/pdf.numPages)*85)+'%';
    }
    pdfText=txt.trim();
    pf.style.width='100%';
    document.getElementById('pdfSub').textContent=fmtBytes(file.size)+' · '+pdf.numPages+' pagina'+(pdf.numPages===1?'':'\'s')+' gelezen';
    if(typeof onAppStateChange==='function') onAppStateChange();
    setTimeout(()=>{pw.classList.remove('on');pf.style.width='0%';},500);
    document.getElementById('generateBtn').disabled=false;
  }catch(err){
    pw.classList.remove('on');
    document.getElementById('pdfSub').textContent=fmtBytes(file.size)+' · voorvertoning niet beschikbaar, de AI leest het rapport zelf';
    document.getElementById('generateBtn').disabled=false;
    if(typeof onAppStateChange==='function') onAppStateChange();
  }
}

function processPhoto(file){
  if(!/^image\//.test(file.type)){showError('Foto moet een afbeelding zijn (JPG/PNG).');return;}
  hideError();
  document.getElementById('photoName').textContent=file.name;
  document.getElementById('photoSize').textContent=fmtBytes(file.size);
  document.getElementById('photoPill').classList.add('on');
  zonePhoto.classList.add('has-file');
  document.getElementById('photoTitle').textContent=file.name;
  document.getElementById('photoSub').textContent='Komt op de voorkant';
  const r=new FileReader();
  r.onload=e=>{photoDataUrl=e.target.result;if(typeof onAppStateChange==='function') onAppStateChange();};
  r.readAsDataURL(file);
}

function showError(m){const e=document.getElementById('errorBox');document.getElementById('errorText').textContent=m;e.classList.add('on');e.scrollIntoView({block:'nearest',behavior:'smooth'});}
function hideError(){document.getElementById('errorBox').classList.remove('on');}

/* GENERATE */
document.getElementById('generateBtn').addEventListener('click',startGenerate);

/* Upload direct vanuit de browser naar Vercel Blob (omzeilt de 4.5MB serverless-limiet).
   /api/upload geeft een client-token terug; daarna PUT'en we het bestand rechtstreeks. */
async function uploadFile(file){
  const tokenRes = await fetch('/api/upload', {
    method:'POST',
    headers:{'Content-Type':'application/json'},
    body: JSON.stringify({ type:'blob.generate-client-token', payload:{ pathname:file.name } })
  });
  if(!tokenRes.ok){
    const err = await tokenRes.text().catch(()=> '');
    throw new Error('Token mislukt '+tokenRes.status+(err?': '+err:''));
  }
  const { clientToken } = await tokenRes.json();
  if(!clientToken) throw new Error('Geen clientToken ontvangen van /api/upload');
  const params = new URLSearchParams({ pathname:file.name });
  const blobRes = await fetch('https://vercel.com/api/blob/?'+params.toString(), {
    method:'PUT',
    headers:{ 'authorization':'Bearer '+clientToken, 'x-api-version':'10', 'x-content-type': file.type||'application/pdf' },
    body: file
  });
  if(!blobRes.ok){
    const err = await blobRes.text().catch(()=> String(blobRes.status));
    throw new Error('Upload mislukt '+blobRes.status+': '+err);
  }
  const result = await blobRes.json();
  if(!result.url) throw new Error('Geen URL ontvangen van Blob');
  return result.url;
}

async function startGenerate(){
  hideError();
  if(!pdfFile){ showError('Kies eerst het energie- of verduurzamingsrapport (PDF).'); return; }
  document.getElementById('uploadBody').style.display='none';
  const loading=document.getElementById('loading');
  loading.classList.add('on');
  window.scrollTo({top:0,behavior:'smooth'});
  const steps=['ls1','ls2','ls3','ls4','ls5','ls6'];
  let cur=-1;
  const setStep=n=>{
    n=Math.min(n,steps.length-1);
    if(n<=cur) return;
    cur=n;
    steps.forEach((id,i)=>{const e=document.getElementById(id);if(!e)return;e.classList.toggle('done',i<n);e.classList.toggle('active',i===n);});
    loading.style.setProperty('--progress',((n+0.5)/steps.length).toFixed(3));
  };
  setStep(0);
  let timer=null;

  try{
    // ── Stap 1: upload bron-PDF (+ optionele brochures) naar Vercel Blob ──
    const energiescanUrl = await uploadFile(pdfFile);
    const brochureUrls = brochureFiles.length ? await Promise.all(brochureFiles.map(f=>uploadFile(f))) : [];
    setStep(1);
    // Zolang het model werkt: rustig door de tussenstappen (stopt vóór de laatste).
    timer=setInterval(()=>{ if(cur<steps.length-2) setStep(cur+1); },9000);

    // ── Stap 2: model extraheert de feiten; de frontend schrijft het dossier ──
    const response = await fetch('/api/generate-report', {
      method: 'POST',
      headers: {'Content-Type': 'application/json'},
      body: JSON.stringify({
        energiescan_url: energiescanUrl,
        brochure_urls: brochureUrls,
        notities: (document.getElementById('extraNotes')?.value||'').trim()
      })
    });
    clearInterval(timer);

    if(!response.ok){
      const err=await response.json().catch(()=>({error:'Serverfout'}));
      throw new Error(err.error||'API-fout ('+response.status+')');
    }
    setStep(steps.length-1);

    const raw = await response.json();
    let apiData = {};
    const apiMeta = raw && raw.meta ? raw.meta : null;
    if(raw && typeof raw.data === 'string'){
      try{ apiData = JSON.parse(raw.data.replace(/```json|```/g,'').trim()); }catch(e){ apiData = {}; }
    } else if(raw && raw.data && typeof raw.data === 'object'){
      apiData = raw.data;
    } else if(raw && typeof raw === 'object'){
      apiData = raw;
    }
    if(apiMeta && Array.isArray(apiMeta.warnings) && apiMeta.warnings.length){
      console.warn('generate-report meta warnings:', apiMeta.warnings);
    }

    const mapped = mapAiFields(apiData);
    const localBase = buildLocalReport(pdfText||'');
    const merged = Object.assign({}, localBase, mapped);
    currentData = normalizeAndValidateReportData(merged, {
      notes: (document.getElementById('extraNotes')?.value||'').trim(),
      eigenInbreng: Number(document.getElementById('eigenInbreng')?.value||0)||0,
      aanvragerType: getAanvragerType(),
      brochureCount: brochureFiles.length,
      pdfTextLength: (pdfText||'').length,
      pdfPages: pdfPages
    });

    showReport(currentData);
  }catch(err){
    clearInterval(timer);
    console.error('Generate error:',err);
    document.getElementById('uploadBody').style.display='';
    loading.classList.remove('on');
    steps.forEach(id=>document.getElementById(id)?.classList.remove('active','done'));
    showError('Het dossier kon niet worden opgesteld: '+err.message+'. Probeer het opnieuw; blijft dit gebeuren, controleer dan of de PDF leesbaar en niet beveiligd is.');
  }
}

/* Rapport tonen (gedeeld door de live-flow, de demo en opgeslagen dossiers) */
function showReport(d){
  document.body.classList.add('report-mode');
  document.getElementById('appPage').style.display='none';
  renderReport(d);
  window.scrollTo({top:0,behavior:'instant'});
}

/* ═══════════════════════════════════════════════════════════
   DATA EXTRACTION
   ═══════════════════════════════════════════════════════════ */
function buildLocalReport(text){
  const t=String(text||'').replace(/\s+/g,' ').trim();
  const lower=t.toLowerCase();
  const today=new Date().toLocaleDateString('nl-NL',{day:'numeric',month:'long',year:'numeric'});
  const has=(...w)=>w.some(x=>lower.includes(x.toLowerCase()));

  // Labeltraject: alleen overnemen als het herkenbaar in de brontekst staat.
  // Geen standaard "E naar A" meer als het rapport dit niet aangeeft.
  const labelMatch=t.match(/(?:energielabel|label)\s*(?:is|:)?\s*([A-G](?:\+{1,4})?)/i);
  const huidigLabel=labelMatch?labelMatch[1].toUpperCase():null;
  const streefMatch=t.match(/(?:streef|doel)[\s-]*label\s*(?:is|:)?\s*([A-G](?:\+{1,4})?)/i);
  const streefLabel=streefMatch?streefMatch[1].toUpperCase():null;
  const labelLadder=['G','F','E','D','C','B','A','A+','A++','A+++','A++++'];
  const labelHuidigIdx=huidigLabel?Math.max(0,labelLadder.indexOf(huidigLabel)):null;
  const labelStreefIdx=streefLabel?Math.max(0,labelLadder.indexOf(streefLabel)):null;

  // Objectnaam: pak de naam zoals die in de PDF staat.
  const objectNaamRaw=findFirst(t,[
    /(?:object|gebouw|pand|project)\s*[:\-]\s*([^\n]{3,80})/i,
    /(?:verduurzamingsrapport|rapportage)\s+(?:voor\s+)?([^\n]{3,80})/i
  ],'');
  const objectNaam=objectNaamRaw
    .replace(/\s*\bMB\s+Adviesgroep\b.*/i,'')
    .replace(/\s*\bAdviesgroep\b.*/i,'')
    .trim() || null;

  const adres=findFirst(t,[
    /(?:adres|locatie)\s*[:\-]\s*([^\n]{6,120})/i
  ],'') || null;

  const bouwjaar=findFirst(t,[/bouwjaar\s*[:\-]?\s*(\d{4})/i,/gebouwd\s+in\s+(\d{4})/i],'') || null;
  const opp=findFirst(t,[/(\d{2,5}\s?m²\s?(?:BVO|GBO|VVO|WO))/i,/(\d{2,5}\s?m²\s?VVO)/i],'') || null;
  const functie=findFirst(t,[/functie\s*[:\-]\s*([^\n]{3,80})/i],'') || null;

  // ── Geen fictieve fallbackinhoud meer: alles wat hieronder ontbreekt in het
  //    bronrapport blijft leeg (null) of een lege lijst. De canonieke
  //    normalisatielaag (normalizeAndValidateReportData) vult teksten pas
  //    NA validatie op basis van de echte, herleidbare cijfers. Er wordt hier
  //    nooit meer een vast bewijsniveau, ESG-score, ondertekenaar, DNSH-conclusie
  //    of subsidiebedrag verzonnen. ──
  return {
    object_naam:objectNaam,
    object_adres:adres,
    functie:functie,
    bouwjaar:bouwjaar,
    oppervlakte:opp,
    datum_rapport:today,
    huidig_label:huidigLabel,
    streef_label:streefLabel,

    // ESG-score: pas berekend ná normalisatie (computeInternalDossierScore).
    // Geen vaste startwaarde die per ongeluk zichtbaar zou kunnen worden.
    bankscore:null,
    bankscore_oordeel:null,
    samenvatting:null,
    samenvatting_punten:[],
    bankscore_componenten:[],

    // Risico's: generieke, niet-pandspecifieke aandachtscategorieën. Worden
    // aangevuld met bron-specifieke risico's die de AI aanlevert; er wordt
    // hier niets als vaststaand feit over dít pand beweerd.
    risicos:[
      {risk:'Werkelijke besparing kan afwijken van de geraamde besparing (gebruikersgedrag, energieprijzen).',ernst:'Middel',horizon:'Middel',action:'Meterdata monitoren tijdens en na uitvoering.'},
      {risk:'Investeringskosten kunnen hoger uitvallen dan geraamd.',ernst:'Middel',horizon:'Kort',action:'Vaste-prijsofferte per maatregel vastleggen vóór opdracht.'},
      {risk:'Subsidie- of fiscale regelingen kunnen wijzigen of lager uitvallen dan verwacht.',ernst:'Middel',horizon:'Kort',action:'Actuele voorwaarden en bedragen controleren bij de bevoegde instantie vóór opdrachtverlening.'}
    ],
    voorwaarden:[
      'Offertes per maatregel aanleveren.',
      'Uitvoeringsplanning met concrete mijlpalen.',
      'Subsidie- of financieringsstatus bevestigen bij de bevoegde instantie.',
      'Na oplevering: facturen en (indien van toepassing) het nieuwe energielabel aanleveren.'
    ],
    monitoring:[
      'Voortgangsrapportage tijdens uitvoering.',
      'Meterdata (gas, elektra, opwek) na oplevering.',
      'Herbeoordeling van dit dossier na uitvoering, met bewijsstukken.'
    ],

    // SFDR/Pillar 3/Taxonomie/PAI: worden hierna volledig herschreven door
    // buildRegulatoryExplanation() uit de canonieke cijfers. Startwaarden
    // blijven voorzichtig en bevatten geen classificatie-claim.
    sfdr:null,
    pai:[],
    pillar3:null,
    taxonomie:{
      activiteit:'7.2 Renovatie van bestaande gebouwen',
      eligibility_status:'onvoldoende informatie',
      alignment_status:'niet vastgesteld',
      contribution:null,
      dnsh:{
        klimaatadaptatie:{status:'niet beoordeeld',toelichting:'Niet afzonderlijk onderzocht binnen dit dossier.',benodigd_bewijs:'Klimaatrisicoscan van de locatie.'},
        water:{status:'niet beoordeeld',toelichting:'Niet afzonderlijk onderzocht binnen dit dossier.',benodigd_bewijs:'Beoordeling waterverbruik/-impact.'},
        circulaire_economie:{status:'niet beoordeeld',toelichting:'Niet afzonderlijk onderzocht binnen dit dossier.',benodigd_bewijs:'Materiaalspecificaties en afvalplan.'},
        vervuiling:{status:'niet beoordeeld',toelichting:'Niet afzonderlijk onderzocht binnen dit dossier.',benodigd_bewijs:'Onderzoek naar emissies/vervuilende stoffen; bij een ouder pand ook een asbestinventarisatie als aandachtspunt.'},
        biodiversiteit:{status:'niet beoordeeld',toelichting:'Niet afzonderlijk onderzocht binnen dit dossier.',benodigd_bewijs:'Ecologische quickscan van de locatie.'},
        sociale_waarborgen:{status:'niet beoordeeld',toelichting:'Niet afzonderlijk onderzocht binnen dit dossier.',benodigd_bewijs:'Bevestiging van arbeidsomstandigheden bij de uitvoerende partijen.'}
      }
    },

    // Bewijs- en datagaps: neutrale checklist, geen "Geverifieerd"-claims.
    evidence:[
      {ond:'Object, functie, bouwjaar',w:'Nog te bevestigen',bron:'Bronrapport',z:'Middel',actie:'Overnemen uit bronrapport'},
      {ond:'Energielabel huidig → doel',w:'Nog te bevestigen',bron:'Bronrapport / energielabel',z:'Middel',actie:'Overnemen uit bronrapport'},
      {ond:'Maatregelenpakket en investering',w:'Nog te bevestigen',bron:'Bronrapport',z:'Middel',actie:'Overnemen uit bronrapport'},
      {ond:'Jaarlijkse besparing',w:'Nog te bevestigen',bron:'Bronrapport',z:'Middel',actie:'Overnemen uit bronrapport'},
      {ond:'CO₂-reductie',w:'Nog te bevestigen',bron:'Bronrapport',z:'Middel',actie:'Rekenkundig gecontroleerd, niet extern geverifieerd'},
      {ond:'DNSH-thema\'s',w:'Niet afzonderlijk onderzocht',bron:'—',z:'Laag',actie:'Bewijsstukken per thema verzamelen'}
    ],
    missing:[
      {stuk:'Offertes per maatregel',prio:'Hoog',actie:'Opvragen bij leverancier/installateur'},
      {stuk:'Uitvoeringsplanning',prio:'Hoog',actie:'Mijlpalen en trekkingsschema vastleggen'},
      {stuk:'Subsidiebeschikking of -toezegging',prio:'Middel',actie:'Aanvragen/bevestigen bij de bevoegde instantie'},
      {stuk:'Facturen na uitvoering',prio:'Middel',actie:'Verzamelen na oplevering'},
      {stuk:'Nieuw energielabel (indien van toepassing)',prio:'Middel',actie:'Registreren in EP-online na uitvoering'}
    ],
    // Bewijsniveau wordt hierna dynamisch bepaald (computeAssuranceLevel) op
    // basis van de daadwerkelijk aangeleverde documenten — geen vast niveau 3.
    assurance_niveau:null,
    assurance_tekst:null,

    maatregelen:[],
    capex_totaal:0,
    capex_subsidie:0,
    capex_eigen:0,
    capex_lening:0,
    // Geen standaard rentekorting of looptijd: alleen tonen als de gebruiker
    // dit zelf invult of als de bron dit expliciet en met bronvermelding geeft.
    rentekorting_bps:null,
    rentekorting_bron:null,
    rente_referentie:null,
    looptijd_jr:null,
    energiekosten_huidig:0,
    bes_jaar:0,
    opbrengst_opwek_jaar:0,
    co2_reductie_pct:0,
    co2_reductie_ton:0,
    co2_voor_ton:null,
    co2_na_ton:null,
    primaire_energie_reductie_pct:null,

    scope_voor:{s1:0,s2:0,tot:0},
    scope_na:{s1:0,s2:0,tot:0},

    co2_pad:[],
    cashflow:[],
    // Neutrale startwaarden (50) — worden direct hierna overschreven door
    // computeInternalDossierScore() op basis van echte pandkenmerken.
    radar:[
      {l:'Transitierisico',v:50},
      {l:'Datakwaliteit',v:50},
      {l:'Bewijsniveau',v:50},
      {l:'Klimaatprestatie',v:50},
      {l:'Rapportage',v:50}
    ],
    label_pad:labelLadder,
    label_huidig_idx:labelHuidigIdx,
    label_streef_idx:labelStreefIdx,

    vervolg:[
      'Offertes en uitvoeringsplanning aanleveren.',
      'Subsidie- of financieringsstatus bevestigen bij de bevoegde instantie.',
      'Aanvullende DNSH-onderbouwing alleen uitwerken indien de financier of regeling dit verlangt.',
      'Na uitvoering: facturen, opleverbewijs en (indien van toepassing) het nieuwe energielabel aanleveren voor een hoger bewijsniveau.'
    ]
  };
}
function eur(v){
  const n = Number(v || 0);
  return '€ ' + n.toLocaleString('nl-NL');
}
