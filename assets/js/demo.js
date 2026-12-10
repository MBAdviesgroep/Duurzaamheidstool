/* ═══════════════════════════════════════════════════════════════════
   DEMO / PREVIEW — render een voorbeelddossier zonder backend.
   Activeer met ?demo  (alleen voor visuele controle; productie gebruikt
   de echte upload+AI-flow). De data loopt door exact dezelfde
   normalisatie- en sanitatielaag als de live-flow.
   ═══════════════════════════════════════════════════════════════════ */
const DEMO_DATA={
  object_naam:'Beatrixlaan 138', object_adres:'Beatrixlaan 138, 1791 GG Den Burg',
  functie:'Woning', bouwjaar:'1963', oppervlakte:'127', stroomverbruik:'2.918', gasverbruik:'1.638',
  huidig_label:'E', streef_label:'A',
  label_pad:['G','F','E','D','C','B','A','A+','A++','A+++','A++++'], label_huidig_idx:2, label_streef_idx:6,
  energiekosten_huidig:2396, bes_jaar:0, capex_totaal:0,
  primaire_energie_reductie_pct:0, co2_reductie_pct:0, co2_reductie_ton:0,
  scope_voor:{s1:3.9,s2:0.9,tot:4.8}, scope_na:{s1:0.5,s2:0.3,tot:0.8},
  rentekorting_bps:25, rentekorting_bron:'Demo-scenario (fictief, uitsluitend ter illustratie van de rapportvorm)', looptijd_jr:15,
  maatregelen:[
    {naam:'Hybride warmtepomp',capex:4700,bes:580,co2:2.00,tvt:8.1,toelichting:'Een hybride warmtepomp neemt een groot deel van de warmtevraag over en verlaagt het gasverbruik fors.',sdg_koppelingen:[{sdg_nr:'7',uitleg:'Lager aardgasgebruik, € 580/jr besparing.'},{sdg_nr:'9',uitleg:'Efficiënte installatietechniek.'},{sdg_nr:'13',uitleg:'Minder CO₂ door elektrificatie van de verwarming.'}]},
    {naam:'Dakisolatie',capex:3700,bes:1100,co2:2.00,tvt:3.4,toelichting:'Dakisolatie beperkt het warmteverlies via het dak aanzienlijk en verhoogt het comfort.',sdg_koppelingen:[{sdg_nr:'7',uitleg:'Hogere energie-efficiëntie, € 1.100/jr besparing.'},{sdg_nr:'11',uitleg:'Gezonder en comfortabeler binnenklimaat.'},{sdg_nr:'13',uitleg:'Structureel lager warmteverlies.'}]},
    {naam:'Gevelisolatie',capex:4400,bes:1400,co2:3.00,tvt:3.1,toelichting:'Na-isolatie van de spouw verlaagt de warmtevraag sterk; grootste besparingspost van het pakket.',sdg_koppelingen:[{sdg_nr:'7',uitleg:'Sterk lagere ruimteverwarmingsbehoefte, € 1.400/jr.'},{sdg_nr:'11',uitleg:'Comfortabeler en droger.'},{sdg_nr:'13',uitleg:'Forse CO₂-reductie.'}]},
    {naam:'Zonnepanelen (4.000 Wp, 10 panelen)',capex:6100,bes:400,co2:0.86,tvt:15.3,toelichting:'Tien panelen wekken duurzame stroom op en verlagen de jaarlijkse energiekosten.',sdg_koppelingen:[{sdg_nr:'7',uitleg:'Duurzame opwek, € 400/jr lagere energiekosten.'},{sdg_nr:'9',uitleg:'Lokale opwekinfrastructuur.'},{sdg_nr:'13',uitleg:'Minder CO₂ bij de huidige stroommix.'}]},
    {naam:'Slimme thermostaten',capex:390,bes:88,co2:0.17,tvt:4.4,toelichting:'Slimme regeling optimaliseert het verwarmingsprofiel en verlaagt het verbruik.',sdg_koppelingen:[{sdg_nr:'7',uitleg:'Lager verbruik door optimalisatie.'},{sdg_nr:'9',uitleg:'Digitalisering van energiebeheer.'},{sdg_nr:'12',uitleg:'Bewuster energiegebruik via monitoring.'}]},
    {naam:'Isolatieglas (HR+ / triple, 30 m²)',capex:4200,bes:230,co2:0.38,tvt:18.3,toelichting:'Vervanging van oud glas door HR+/triple beperkt warmteverlies via de ramen.',sdg_koppelingen:[{sdg_nr:'7',uitleg:'Minder warmteverlies via ramen, € 230/jr.'},{sdg_nr:'11',uitleg:'Beter wooncomfort en geluidswering.'},{sdg_nr:'13',uitleg:'Lagere CO₂-uitstoot.'}]}
  ],
  maatregelen_extra:[
    {naam:'Vloerisolatie (kruipruimte)',capex:2400,bes:210,co2:0.42,tvt:11.4,eigen_advies:true,toelichting:'Niet in het bronrapport, maar sterk aan te raden: vloerisolatie pakt het koudeverlies via de begane grond aan en verhoogt het comfort merkbaar.'},
    {naam:'Zonneboiler (warm tapwater)',capex:2600,bes:185,co2:0.34,tvt:14.1,eigen_advies:true,toelichting:'Een zonneboiler verwarmt een groot deel van het warme tapwater met zonne-energie en verlaagt het gasverbruik verder bovenop de schilmaatregelen.'}
  ],
  radar:[{l:'Transitierisico',v:78},{l:'Datakwaliteit',v:74},{l:'Bewijsniveau',v:75},{l:'Klimaatprestatie',v:72},{l:'Rapportage',v:80}],
  bankscore_componenten:[{l:'ESG-score (gewogen)',v:'77 / 100'},{l:'Bewijsniveau',v:'Niveau 3 / 4'},{l:'Datakwaliteit',v:'Brondata verwerkt, intern gecontroleerd'},{l:'Beleidsrisico energie',v:'Laag · dalend'},{l:'Klimaatrisico (fysiek)',v:'Laag-middel'},{l:'Rapportagegereedheid',v:'Voorwaardelijk'}],
  risicos:[
    {risk:'Definitief energielabel kan na uitvoering lager uitvallen dan het streeflabel.',ernst:'Middel',horizon:'Kort',action:'Laat na oplevering het nieuwe label (EP-online) registreren en stuur bij waar nodig.'},
    {risk:'Niet alle subsidie- en fiscale regelingen worden (volledig) toegekend; subsidiabele m² nog te bevestigen.',ernst:'Laag-Middel',horizon:'Kort',action:'Bevestig de ISDE/EIA/SVOH-positie bij RVO en de gemeentelijke regeling vóór opdracht.'},
    {risk:'Technische uitvoerbaarheid warmtepomp: schil en afgiftesysteem moeten geschikt zijn voor een lagere aanvoertemperatuur.',ernst:'Middel',horizon:'Kort',action:'Laat de installateur de aanvoertemperatuur en isolatiegraad toetsen vóór plaatsing.'},
    {risk:'Werkelijke besparing hangt af van bewonersgedrag en energieprijzen.',ernst:'Middel',horizon:'Middel',action:'Monitor het energieverbruik tijdens en na oplevering met meterdata.'}
  ],
  voorwaarden:['Getekende opdracht tot uitvoering vóór financieringsuitkering.','Offertes per maatregel aanwezig.','ISDE-aanvraag voorbereid (toekenning na uitvoering, indien van toepassing).','Oplevering nieuw energielabel A, vastgelegd door een erkend energieadviseur.','Facturen en betaalbewijzen per maatregel.'],
  monitoring:['Jaarlijkse monitoring van energierekening en werkelijk gebruik.','Controle op registratie van het nieuwe energielabel na uitvoering.','Bijstelling van het financieel plan bij afwijkingen.','Verantwoording van de verduurzamingsbestedingen bij einde looptijd.'],
  evidence:[], missing:[
    {stuk:'Definitieve offertes (isolatieglas / voordeurisolatie)',prio:'Laag',actie:'Opvragen bij leverancier.'},
    {stuk:'ISDE-beschikking',prio:'Hoog',actie:'Aanvragen na opdrachtverstrekking.'},
    {stuk:'Nieuw energielabel na afronding',prio:'Hoog',actie:'Erkend energieadviseur inschakelen na uitvoering.'}
  ],
  vervolg:['1. Definitieve offertes opvragen en accorderen per maatregel.','2. Subsidieaanvraag ISDE voorbereiden en indienen (na opdracht).','3. Offertes, betaalbewijzen en opleverlabel aanleveren aan financier/adviseur.','4. Monitoring van energiebesparing en labelresultaat na afronding.']
};

/* Gesimuleerde tekst van een bronrapport (4 pagina's), zodat de demo de
   bronverificatie laat zien. Eén getal (besparing thermostaten) staat er
   bewust niet in, om te tonen hoe een niet-teruggevonden getal eruitziet. */
const DEMO_PDF_PAGES=[
  'Verduurzamingsadvies Beatrixlaan 138, 1791 GG Den Burg. Woning, bouwjaar 1963, gebruiksoppervlak 127 m². Huidig energielabel E. Streeflabel na maatregelen A.',
  'Huidige situatie. Gasverbruik 1.638 m³ per jaar, stroomverbruik 2.918 kWh per jaar. Energiekosten € 2.396 per jaar. CO2-uitstoot scope 1: 3,9 ton, scope 2: 0,9 ton, totaal 4,8 ton per jaar. Na uitvoering 0,8 ton per jaar.',
  'Maatregelen. Hybride warmtepomp investering € 4.700 besparing € 580 per jaar. Dakisolatie investering € 3.700 besparing € 1.100 per jaar. Gevelisolatie (na-isolatie spouw) investering € 4.400 besparing € 1.400 per jaar. Zonnepanelen 4.000 Wp, 10 panelen, investering € 6.100 opbrengst € 400 per jaar.',
  'Overige maatregelen. Slimme thermostaten investering € 390, besparing afhankelijk van gebruik. Isolatieglas HR+ / triple 30 m² investering € 4.200 besparing € 230 per jaar.'
];

function runDemo(){
  let d=JSON.parse(JSON.stringify(DEMO_DATA));
  currentData = normalizeAndValidateReportData(d, {
    notes:(document.getElementById('extraNotes')?.value||'').trim(),
    eigenInbreng: Number(document.getElementById('eigenInbreng')?.value||0)||0,
    aanvragerType:getAanvragerType(),
    brochureCount:0,
    pdfTextLength:5000,
    pdfPages:DEMO_PDF_PAGES
  });
  showReport(currentData);
}
if(/[?&]demo\b/.test(location.search)){ if(document.readyState==='loading') window.addEventListener('DOMContentLoaded',runDemo); else runDemo(); }
