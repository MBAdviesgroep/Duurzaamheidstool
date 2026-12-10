/* ═══════════════════════════════════════════════════════════════════
   Startscherm — live voorvertoning van de voorkant, demo-knop
   ═══════════════════════════════════════════════════════════════════ */
function onAppStateChange(){
  const title=document.getElementById('pvTitle');
  const photo=document.getElementById('pvPhoto');
  const top=document.getElementById('pvTop');
  const lbl=document.getElementById('pvLabel');
  if(!title) return;
  let naam='Jouw pand', hIdx=2, sIdx=6;
  if(typeof pdfFile!=='undefined' && pdfFile){
    const local=(typeof buildLocalReport==='function'&&pdfText)?buildLocalReport(pdfText):{};
    const localNaam=String(local.object_naam||'').split(/\s(?:energielabel|label|bouwjaar|adres|datum|functie|oppervlakte)\b/i)[0].trim();
    naam=(localNaam&&localNaam.length<=40?localNaam:pdfFile.name.replace(/\.pdf$/i,'').replace(/[_-]+/g,' ')).slice(0,48);
    if(Number.isFinite(local.label_huidig_idx)) hIdx=local.label_huidig_idx;
    if(Number.isFinite(local.label_streef_idx)) sIdx=local.label_streef_idx;
  }
  title.textContent=naam;
  title.classList.toggle('is-long',naam.length>22);
  if(typeof photoDataUrl!=='undefined' && photoDataUrl){ photo.src=photoDataUrl; top.classList.add('has-photo'); }
  else { photo.removeAttribute('src'); top.classList.remove('has-photo'); }
  if(lbl && typeof chartLabelStack==='function'){
    lbl.innerHTML=chartLabelStack(['G','F','E','D','C','B','A','A+','A++','A+++','A++++'],hIdx,Math.max(hIdx,sIdx),{w:420,huidigTxt:'Nu',streefTxt:'Straks'});
  }
  const btn=document.getElementById('generateBtn');
  if(btn) btn.textContent = (typeof pdfFile!=='undefined'&&pdfFile) ? 'Dossier opstellen voor '+naam : 'Dossier opstellen';
}

(function(){
  const demo=document.getElementById('demoBtn');
  if(demo) demo.addEventListener('click',()=>{ if(typeof runDemo==='function') runDemo(); });
  // Toetsenbord: Enter/spatie op een dropzone opent de bestandskiezer
  document.querySelectorAll('.dropzone').forEach(z=>{
    z.tabIndex=0;
    z.addEventListener('keydown',e=>{ if(e.key==='Enter'||e.key===' '){ e.preventDefault(); z.querySelector('input')?.click(); } });
  });
  onAppStateChange();
})();

/* Rapport passend maken op smalle schermen (printen blijft 100%) */
function fitStageToScreen(){
  const st=document.getElementById('rptStage'); if(!st) return;
  const z=Math.min(1,(window.innerWidth-16)/794);
  st.style.zoom = z<1 ? z.toFixed(3) : '';
}
window.addEventListener('resize',fitStageToScreen);
document.addEventListener('DOMContentLoaded',fitStageToScreen);
fitStageToScreen();
