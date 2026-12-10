/* ============================================================================
 * MB Opgeslagen rapporten — dossiers bewaren op het beginscherm en terughalen
 * ============================================================================
 * Slaat het canonieke datamodel (currentData) én een volledige HTML-snapshot
 * van #rptStage (dus inclusief eventuele handmatige bewerkingen uit de
 * bewerkmodus hierboven) op in localStorage. Werkt volledig lokaal in de
 * browser — rapporten zijn dus per browser/computer, niet gedeeld.
 * ============================================================================ */
(function(){
  'use strict';
  var STORAGE_KEY='mb_esg_saved_reports_v1';

  function loadAll(){
    try{
      var raw=localStorage.getItem(STORAGE_KEY);
      var arr=raw?JSON.parse(raw):[];
      return Array.isArray(arr)?arr:[];
    }catch(e){
      console.warn('[MBSavedReports] kon opgeslagen rapporten niet lezen:',e);
      return [];
    }
  }
  function saveAll(list){ localStorage.setItem(STORAGE_KEY, JSON.stringify(list)); }

  function esc(s){
    return String(s==null?'':s).replace(/[&<>"']/g,function(c){
      return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];
    });
  }
  function fmtDate(iso){
    try{
      var d=new Date(iso);
      return d.toLocaleDateString('nl-NL',{day:'numeric',month:'long',year:'numeric'})+
        ', '+d.toLocaleTimeString('nl-NL',{hour:'2-digit',minute:'2-digit'});
    }catch(e){ return String(iso||''); }
  }

  var toastTimer=null;
  function showToast(msg,isError){
    var t=document.getElementById('mbToast');
    if(!t){
      t=document.createElement('div');
      t.id='mbToast';
      t.className='mb-toast';
      document.body.appendChild(t);
    }
    t.textContent=msg;
    t.classList.toggle('err',!!isError);
    t.classList.remove('show');
    void t.offsetWidth; // forceer reflow zodat de fade-in opnieuw start
    t.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer=setTimeout(function(){ t.classList.remove('show'); },3200);
  }

  function renderList(){
    var wrap=document.getElementById('savedReports');
    var list=document.getElementById('savedList');
    if(!wrap||!list) return;
    var items=loadAll().slice().sort(function(a,b){
      return String(b.savedAt||'').localeCompare(String(a.savedAt||''));
    });
    if(!items.length){ wrap.style.display='none'; list.innerHTML=''; return; }
    wrap.style.display='block';
    list.innerHTML=items.map(function(it){
      var naam=it.objectNaam||'Naamloos dossier';
      var adres=it.objectAdres||'';
      var metaBits=[];
      if(adres && adres!==naam) metaBits.push(adres);
      metaBits.push('Opgeslagen '+fmtDate(it.savedAt));
      return '<div class="saved-item" data-id="'+esc(it.id)+'">'+
          '<div class="saved-item-info">'+
            '<div class="saved-item-name">'+esc(naam)+'</div>'+
            '<div class="saved-item-meta">'+esc(metaBits.join(' · '))+'</div>'+
          '</div>'+
          '<div class="saved-item-actions">'+
            '<button type="button" class="saved-item-btn saved-item-open">Openen</button>'+
            '<button type="button" class="saved-item-btn saved-item-delete">Verwijderen</button>'+
          '</div>'+
        '</div>';
    }).join('');
  }

  function saveCurrentReport(){
    if(typeof currentData==='undefined' || !currentData){
      showToast('Er is nog geen dossier om op te slaan.',true);
      return;
    }
    var stage=document.getElementById('rptStage');
    if(!stage || !stage.innerHTML.trim()){
      showToast('Er is nog geen dossier om op te slaan.',true);
      return;
    }
    if(window.MBEdit && typeof window.MBEdit.deselect==='function'){ window.MBEdit.deselect(); }
    var items=loadAll();
    var entry={
      id:'sr'+Date.now().toString(36)+Math.random().toString(36).slice(2,7),
      savedAt:new Date().toISOString(),
      objectNaam: currentData.object_naam || null,
      objectAdres: currentData.object_adres || null,
      data: currentData,
      html: stage.innerHTML
    };
    items.push(entry);
    try{
      saveAll(items);
    }catch(e){
      console.error('[MBSavedReports] opslaan mislukt:',e);
      showToast('Opslaan mislukt: de browseropslag zit vol. Verwijder een ouder opgeslagen rapport en probeer het opnieuw.',true);
      return;
    }
    renderList();
    showToast('Dossier opgeslagen — terug te vinden op het beginscherm bij "Opgeslagen rapporten".');
  }

  function openSavedReport(id){
    var items=loadAll();
    var entry=null;
    for(var i=0;i<items.length;i++){ if(items[i].id===id){ entry=items[i]; break; } }
    if(!entry){
      showToast('Dit opgeslagen rapport is niet meer beschikbaar.',true);
      renderList();
      return;
    }
    currentData=entry.data;
    var stage=document.getElementById('rptStage');
    if(stage) stage.innerHTML=entry.html;
    if(window.MBEdit && typeof window.MBEdit.refresh==='function'){ window.MBEdit.refresh(); }
    document.getElementById('appPage').style.display='none';
    document.body.classList.add('report-mode');
    if(typeof updateToolbarMeta==='function') updateToolbarMeta(currentData);
    window.scrollTo({top:0,behavior:'instant'});
  }

  function deleteSavedReport(id){
    if(!window.confirm('Dit opgeslagen rapport definitief verwijderen? Dit kan niet ongedaan worden gemaakt.')) return;
    var items=loadAll().filter(function(it){ return it.id!==id; });
    saveAll(items);
    renderList();
    showToast('Opgeslagen rapport verwijderd.');
  }

  document.addEventListener('click',function(e){
    var openBtn=e.target && e.target.closest ? e.target.closest('.saved-item-open') : null;
    var delBtn=e.target && e.target.closest ? e.target.closest('.saved-item-delete') : null;
    if(openBtn){
      var row=openBtn.closest('.saved-item');
      if(row) openSavedReport(row.getAttribute('data-id'));
    } else if(delBtn){
      var row2=delBtn.closest('.saved-item');
      if(row2) deleteSavedReport(row2.getAttribute('data-id'));
    }
  });

  function wire(){
    var btn=document.getElementById('saveReportBtn');
    if(btn) btn.addEventListener('click', saveCurrentReport);
    renderList();
  }
  if(document.readyState==='loading'){ window.addEventListener('DOMContentLoaded', wire); }
  else { wire(); }

  window.MBSavedReports={
    save:saveCurrentReport, open:openSavedReport, remove:deleteSavedReport, renderList:renderList
  };
})();
