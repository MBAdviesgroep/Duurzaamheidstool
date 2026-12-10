/* ============================================================================
 * MB Bewerkmodus — volledig zelfstandige "alles bewerkbaar"-editor
 * ============================================================================
 * Vervangt de eerdere externe editor-koppeling (report-editor-core.js /
 * report-editor-ui.js / template-manager.js — deze bestanden bestonden niet
 * op de server en werden dus nooit geladen, waardoor er in de praktijk geen
 * enkele bewerkfunctie actief was). Deze versie werkt volledig inline, zonder
 * externe bestanden, en dekt alle tekst, opmaak (lettergrootte/vet/cursief/
 * onderstreping/uitlijning) en groottes (afbeeldingen, kaarten, tabellen) in
 * het gegenereerde rapport binnen #rptStage — naar het voorbeeld van de
 * bewerkmodus uit de Credion-financieringsrapportgenerator (contenteditable
 * per tekstblad + een generiek selectie-/resize-/verplaatskader met undo/redo).
 * ============================================================================ */
(function(){
  'use strict';

  var editOn=false;
  var seq=1;
  var history=[];
  var histIdx=-1;
  var suspend=false;
  var selectedId=null;
  var frameEl,dragHandleEl,resizeHandleEl,toolbarEl;

  function stageEl(){ return document.getElementById('rptStage'); }
  function $id(id){ return document.getElementById(id); }

  var SKIP_TAGS={SCRIPT:1,STYLE:1,INPUT:1,TEXTAREA:1,SELECT:1,OPTION:1,BUTTON:1,IFRAME:1,CANVAS:1};
  var BLOCK_RE=/\b(panel|card|kpi|box|tile|matrix|chart|table|verdict|stat|badge|pill|grid|summary|hero|banner|score|docrow|two-col)\b/i;

  function isSvg(el){ return el.namespaceURI==='http://www.w3.org/2000/svg'; }
  function hasDirectText(el){
    var nodes=el.childNodes;
    for(var i=0;i<nodes.length;i++){
      if(nodes[i].nodeType===3 && nodes[i].textContent.trim().length>0) return true;
    }
    return false;
  }
  function newId(){ return 'ed'+Date.now().toString(36)+(seq++).toString(36); }
  function ensureId(el){ if(!el.dataset.edId) el.dataset.edId=newId(); return el.dataset.edId; }
  function byId(id){ var s=stageEl(); return s?s.querySelector('[data-ed-id="'+id+'"]'):null; }

  /* ── Stap 1: contenteditable toekennen aan élk tekstblad, tot op het
     diepste niveau (labels, waardes, tabelcellen, alinea's, koppen, …) —
     geen geneste contenteditable-elementen, dus geen dubbele cursors. ── */
  function annotateText(root){
    (function walk(node){
      var kids=node.children; if(!kids) return;
      for(var i=0;i<kids.length;i++){
        var el=kids[i];
        if(!el || el.nodeType!==1) continue;
        if(SKIP_TAGS[el.tagName]) continue;
        if(isSvg(el)) continue;
        if(el.classList && (el.classList.contains('no-print')||el.id==='editToolbar'||el.id==='rpt-toolbar')) continue;
        if(hasDirectText(el)){
          el.setAttribute('contenteditable','true');
          el.classList.add('mb-ed-text');
          continue; // niet verder afdalen: voorkomt geneste contenteditable
        }
        walk(el);
      }
    })(root);
  }
  function removeText(root){
    root.querySelectorAll('[contenteditable="true"]').forEach(function(el){
      el.removeAttribute('contenteditable'); el.classList.remove('mb-ed-text');
    });
  }

  /* ── Stap 2: selecteerbare "objecten" (kaarten, tabellen, afbeeldingen) —
     te verplaatsen, te schalen, te dupliceren of te verwijderen. ── */
  function annotateBlocks(root){
    root.querySelectorAll('img').forEach(function(img){
      img.classList.add('mb-ed-img'); ensureId(img);
    });
    root.querySelectorAll('[class]').forEach(function(el){
      if(SKIP_TAGS[el.tagName]) return;
      if(isSvg(el)) return;
      if(!BLOCK_RE.test(el.className)) return;
      if(el.offsetWidth<40 || el.offsetHeight<16) return;
      el.classList.add('mb-ed-block'); ensureId(el);
    });
    root.querySelectorAll('table').forEach(function(t){ t.classList.add('mb-ed-block'); ensureId(t); });
  }
  function removeBlocks(root){
    root.querySelectorAll('.mb-ed-block,.mb-ed-img').forEach(function(el){
      el.classList.remove('mb-ed-block','mb-ed-img','mb-ed-selected');
    });
  }
  function annotateAll(root){ if(root) { annotateText(root); annotateBlocks(root); } }

  /* ── Bewerkmodus aan/uit ── */
  function setEditMode(on){
    editOn=on;
    document.body.classList.toggle('mb-edit-on',on);
    var s=stageEl();
    if(s){
      if(on){ annotateAll(s); history=[]; histIdx=-1; pushHistory(true); }
      else { deselect(); removeText(s); removeBlocks(s); }
    }
    updateToggleLabel();
    updateHistButtons();
  }
  function updateToggleLabel(){
    var btn=$id('toggleEdit'); if(!btn) return;
    btn.classList.toggle('active', editOn);
    var span=btn.querySelector('span');
    var txt = editOn ? 'Klaar met bewerken' : 'Bewerken';
    if(span) span.textContent=txt; else btn.textContent=txt;
  }

  /* ── Geschiedenis (undo/redo) — DOM-snapshots van #rptStage ── */
  function pushHistory(isBaseline){
    if(suspend) return;
    var s=stageEl(); if(!s) return;
    var html=s.innerHTML;
    if(!isBaseline && history[histIdx]===html) return;
    history=history.slice(0,histIdx+1);
    history.push(html);
    if(history.length>60) history.shift();
    histIdx=history.length-1;
    setDirty(!isBaseline && histIdx>0);
    updateHistButtons();
  }
  function restoreHistory(idx){
    var s=stageEl(); if(!s || idx<0 || idx>=history.length) return;
    suspend=true;
    deselect();
    s.innerHTML=history[idx];
    annotateAll(s);
    suspend=false;
    histIdx=idx;
    updateHistButtons();
    setDirty(idx>0);
  }
  function undo(){ if(histIdx>0) restoreHistory(histIdx-1); }
  function redo(){ if(histIdx<history.length-1) restoreHistory(histIdx+1); }
  function updateHistButtons(){
    var u=$id('etUndo'), r=$id('etRedo');
    if(u) u.disabled = histIdx<=0;
    if(r) r.disabled = histIdx>=history.length-1;
  }
  function setDirty(on){
    var st=$id('etStatus'); if(!st) return;
    st.textContent = on ? 'Niet-opgeslagen wijzigingen' : 'Geen wijzigingen';
    st.classList.toggle('dirty',!!on);
  }

  /* ── Tekstwijzigingen loggen bij verlaten van een veld ── */
  document.addEventListener('focusout',function(e){
    if(!editOn) return;
    var el=e.target;
    if(el && el.getAttribute && el.getAttribute('contenteditable')==='true'){ pushHistory(false); }
  },true);

  /* ── Selectiekader + zwevende mini-werkbalk ── */
  function ensureFrame(){
    if(frameEl) return;
    frameEl=document.createElement('div'); frameEl.className='mb-ed-frame no-print';
    dragHandleEl=document.createElement('div'); dragHandleEl.className='mb-ed-drag'; dragHandleEl.textContent='⠿'; dragHandleEl.title='Slepen om te verplaatsen';
    resizeHandleEl=document.createElement('div'); resizeHandleEl.className='mb-ed-handle'; resizeHandleEl.title='Slepen om te schalen';
    frameEl.appendChild(dragHandleEl); frameEl.appendChild(resizeHandleEl);
    document.body.appendChild(frameEl);
    toolbarEl=document.createElement('div'); toolbarEl.className='mb-ed-toolbar no-print';
    document.body.appendChild(toolbarEl);
    resizeHandleEl.addEventListener('pointerdown',function(e){ e.preventDefault(); e.stopPropagation(); var el=byId(selectedId); if(el) beginResize(el,e); });
    dragHandleEl.addEventListener('pointerdown',function(e){ e.preventDefault(); e.stopPropagation(); var el=byId(selectedId); if(el) beginMove(el,e); });
  }
  function select(el){
    if(!el) return;
    ensureId(el);
    var s=stageEl(); if(s) s.querySelectorAll('.mb-ed-selected').forEach(function(x){x.classList.remove('mb-ed-selected');});
    selectedId=el.dataset.edId;
    el.classList.add('mb-ed-selected');
    reposition();
  }
  function deselect(){
    selectedId=null;
    var s=stageEl(); if(s) s.querySelectorAll('.mb-ed-selected').forEach(function(x){x.classList.remove('mb-ed-selected');});
    if(frameEl) frameEl.style.display='none';
    if(toolbarEl) toolbarEl.style.display='none';
  }
  function reposition(){
    var el=byId(selectedId);
    if(!el){ if(frameEl) frameEl.style.display='none'; if(toolbarEl) toolbarEl.style.display='none'; return; }
    ensureFrame();
    var r=el.getBoundingClientRect();
    frameEl.style.display='block';
    frameEl.style.left=(r.left-2)+'px'; frameEl.style.top=(r.top-2)+'px';
    frameEl.style.width=(r.width+4)+'px'; frameEl.style.height=(r.height+4)+'px';
    var isTextOnly = el.classList.contains('mb-ed-text') && !el.classList.contains('mb-ed-block') && !el.classList.contains('mb-ed-img');
    dragHandleEl.style.display = isTextOnly ? 'none' : 'flex';
    dragHandleEl.style.alignItems='center'; dragHandleEl.style.justifyContent='center';
    resizeHandleEl.style.display = isTextOnly ? 'none' : 'block';
    buildToolbar(el,r);
  }
  window.addEventListener('scroll',function(){ if(selectedId) reposition(); },{passive:true});
  window.addEventListener('resize',function(){ if(selectedId) reposition(); });

  function currentScale(el){ var m=/scale\(([\d.]+)\)/.exec(el.style.transform||''); return m?parseFloat(m[1]):1; }
  function setScale(el,v){
    v=Math.max(.4,Math.min(3,v));
    el.style.transformOrigin='top left';
    var t=(el.style.transform||'').replace(/\s*scale\([^)]*\)/,'');
    el.style.transform=(t+' scale('+v.toFixed(2)+')').trim();
  }
  function currentFontPx(el){
    var v=parseFloat(el.style.fontSize); if(v) return v;
    return parseFloat(window.getComputedStyle(el).fontSize)||13;
  }
  function setFontPx(el,v){ el.style.fontSize=Math.max(6,Math.min(72,v))+'px'; }

  function buildToolbar(el,rect){
    ensureFrame();
    var isText=el.classList.contains('mb-ed-text');
    var isImg=el.tagName==='IMG';
    var html='';
    if(isText){
      var isBold=el.style.fontWeight==='700', isItalic=el.style.fontStyle==='italic', isUnderline=el.style.textDecoration==='underline';
      var align=el.style.textAlign||'';
      html += '<button type="button" data-a="fdec" title="Tekst kleiner">A−</button>'
            + '<button type="button" data-a="finc" title="Tekst groter">A+</button>'
            + '<span class="mb-sep"></span>'
            + '<button type="button" class="'+(isBold?'mb-active':'')+'" data-a="b" title="Vet"><b>V</b></button>'
            + '<button type="button" class="'+(isItalic?'mb-active':'')+'" data-a="i" title="Cursief"><i>C</i></button>'
            + '<button type="button" class="'+(isUnderline?'mb-active':'')+'" data-a="u" title="Onderstrepen"><u>O</u></button>'
            + '<span class="mb-sep"></span>'
            + '<button type="button" class="'+(align==='left'?'mb-active':'')+'" data-a="al" title="Links uitlijnen">L</button>'
            + '<button type="button" class="'+(align==='center'?'mb-active':'')+'" data-a="ac" title="Centreren">M</button>'
            + '<button type="button" class="'+(align==='right'?'mb-active':'')+'" data-a="ar" title="Rechts uitlijnen">R</button>';
    } else if(isImg){
      html += '<button type="button" data-a="wdec" title="Kleiner">⤡−</button>'
            + '<button type="button" data-a="winc" title="Groter">⤡+</button>'
            + '<span class="mb-sep"></span>'
            + '<button type="button" data-a="replace" title="Andere afbeelding kiezen">Vervangen</button>';
    } else {
      html += '<button type="button" data-a="sdec" title="Kleiner">⤡−</button>'
            + '<button type="button" data-a="sinc" title="Groter">⤡+</button>';
    }
    html += '<span class="mb-sep"></span>'
          + '<button type="button" data-a="dup" title="Dupliceren">Dupliceren</button>'
          + '<button type="button" class="et-danger" data-a="del" title="Verwijderen">Verwijderen</button>';
    toolbarEl.innerHTML=html;
    toolbarEl.style.display='flex';
    var top=Math.max(6, rect.top-40);
    toolbarEl.style.left=rect.left+'px'; toolbarEl.style.top=top+'px';
    toolbarEl.querySelectorAll('button').forEach(function(btn){
      btn.addEventListener('pointerdown',function(e){e.stopPropagation();});
      btn.addEventListener('click',function(e){ e.stopPropagation(); runAction(btn.dataset.a, el); });
    });
  }

  function runAction(a, el){
    switch(a){
      case 'fdec': setFontPx(el, currentFontPx(el)-1); break;
      case 'finc': setFontPx(el, currentFontPx(el)+1); break;
      case 'b': el.style.fontWeight = el.style.fontWeight==='700' ? '' : '700'; break;
      case 'i': el.style.fontStyle = el.style.fontStyle==='italic' ? '' : 'italic'; break;
      case 'u': el.style.textDecoration = el.style.textDecoration==='underline' ? '' : 'underline'; break;
      case 'al': el.style.textAlign='left'; break;
      case 'ac': el.style.textAlign='center'; break;
      case 'ar': el.style.textAlign='right'; break;
      case 'wdec': resizeImgBy(el,-24); break;
      case 'winc': resizeImgBy(el, 24); break;
      case 'sdec': setScale(el, currentScale(el)-.1); break;
      case 'sinc': setScale(el, currentScale(el)+.1); break;
      case 'replace': replaceImage(el); return; // asynchroon, pushHistory gebeurt in de callback
      case 'dup': duplicateEl(el); return;
      case 'del': deleteEl(el); return;
    }
    reposition();
    pushHistory(false);
  }

  function resizeImgBy(img,delta){
    var w=img.getBoundingClientRect().width + delta;
    w=Math.max(40,w);
    img.style.width=w+'px'; img.style.height='auto'; img.style.maxWidth='none';
  }
  function replaceImage(img){
    var inp=document.createElement('input'); inp.type='file'; inp.accept='image/*';
    inp.addEventListener('change',function(){
      var f=inp.files && inp.files[0]; if(!f) return;
      var reader=new FileReader();
      reader.onload=function(){ img.src=reader.result; pushHistory(false); };
      reader.readAsDataURL(f);
    });
    inp.click();
  }
  function duplicateEl(el){
    var clone=el.cloneNode(true);
    clone.removeAttribute('data-ed-id');
    clone.querySelectorAll('[data-ed-id]').forEach(function(x){x.removeAttribute('data-ed-id');});
    el.parentNode.insertBefore(clone, el.nextSibling);
    ensureId(clone);
    annotateBlocks(clone); annotateText(clone);
    select(clone);
    pushHistory(false);
  }
  function deleteEl(el){
    if(!window.confirm('Dit onderdeel verwijderen?')) return;
    el.remove();
    deselect();
    pushHistory(false);
  }

  /* ── Klik-om-te-selecteren via event delegation ── */
  document.addEventListener('pointerdown',function(e){
    if(!editOn) return;
    if(e.target.closest('.mb-ed-frame,.mb-ed-toolbar,.edit-toolbar,.rpt-toolbar')) return;
    var textHit=e.target.closest('[contenteditable="true"]');
    if(textHit){ select(textHit); return; }
    var hit=e.target.closest('.mb-ed-block,.mb-ed-img');
    if(hit){ select(hit); }
    else if(e.target.closest('#rptStage')){ deselect(); }
  });

  function beginMove(el,e){
    // Het rapport gebruikt een vaste A4-gridopbouw, dus "verplaatsen" werkt
    // via een translate-verschuiving (geen vrije positionering) — dit is
    // met undo/redo terug te draaien en houdt de paginaflow intact.
    var startX=e.clientX,startY=e.clientY;
    var startT=el.style.transform||'';
    var baseX=0, baseY=0;
    var m=/translate\(([-\d.]+)px,\s*([-\d.]+)px\)/.exec(startT);
    if(m){ baseX=parseFloat(m[1]); baseY=parseFloat(m[2]); }
    var scalePart = startT.replace(/translate\([^)]*\)\s*/,'');
    function move(ev){
      var dx=ev.clientX-startX, dy=ev.clientY-startY;
      el.style.transform='translate('+(baseX+dx)+'px,'+(baseY+dy)+'px) '+scalePart;
      reposition();
    }
    function up(){
      document.removeEventListener('pointermove',move);
      document.removeEventListener('pointerup',up);
      pushHistory(false);
    }
    document.addEventListener('pointermove',move);
    document.addEventListener('pointerup',up);
  }
  function beginResize(el,e){
    var startX=e.clientX,startY=e.clientY;
    if(el.tagName==='IMG'){
      function movei(ev){ resizeImgBy(el, (ev.clientX-startX)); startX=ev.clientX; reposition(); }
      function upi(){ document.removeEventListener('pointermove',movei); document.removeEventListener('pointerup',upi); pushHistory(false); }
      document.addEventListener('pointermove',movei);
      document.addEventListener('pointerup',upi);
    } else {
      var startScale=currentScale(el);
      function move(ev){
        var d=(ev.clientX-startX)+(ev.clientY-startY);
        setScale(el, startScale + d/220);
        reposition();
      }
      function up(){ document.removeEventListener('pointermove',move); document.removeEventListener('pointerup',up); pushHistory(false); }
      document.addEventListener('pointermove',move);
      document.addEventListener('pointerup',up);
    }
  }

  /* ── Toetsenbord ── */
  document.addEventListener('keydown',function(e){
    if(!editOn) return;
    var mod=e.ctrlKey||e.metaKey;
    var inText = document.activeElement && document.activeElement.getAttribute && document.activeElement.getAttribute('contenteditable')==='true';
    if(mod && e.key.toLowerCase()==='z' && !e.shiftKey){ e.preventDefault(); undo(); return; }
    if(mod && (e.key.toLowerCase()==='y' || (e.shiftKey && e.key.toLowerCase()==='z'))){ e.preventDefault(); redo(); return; }
    if(e.key==='Delete' && selectedId && !inText){ var el=byId(selectedId); if(el) deleteEl(el); }
    if(e.key==='Escape'){ deselect(); }
  });

  /* ── Toggle-knop + toolbarknoppen wiren ── */
  function mbWireUi(){
    var t=$id('toggleEdit'); if(t) t.addEventListener('click',function(){ setEditMode(!editOn); });
    var u=$id('etUndo'); if(u) u.addEventListener('click',undo);
    var r=$id('etRedo'); if(r) r.addEventListener('click',redo);
    var reset=$id('etReset'); if(reset) reset.addEventListener('click',function(){
      if(history.length && window.confirm('Alle bewerkingen in dit dossier ongedaan maken en teruggaan naar de oorspronkelijke versie?')) restoreHistory(0);
    });
  }
  if (document.readyState === 'loading') {
    window.addEventListener('DOMContentLoaded', mbWireUi);
  } else {
    // DOM is al klaar (script staat aan het einde van <body>) — direct wiren.
    mbWireUi();
  }

  /* ── Meeliften op elke (her)render: bewerkmodus blijft actief na
     "Genereer ESG-dossier" — nieuwe data reset uiteraard de geschiedenis. ── */
  if (typeof renderReport === 'function') {
    var __mbOrigRenderReport = renderReport;
    renderReport = function (d) {
      __mbOrigRenderReport(d);
      deselect();
      if (editOn) { annotateAll(stageEl()); history=[]; histIdx=-1; pushHistory(true); }
    };
  } else {
    console.warn('[MBEdit] renderReport() niet gevonden bij het laden van de bewerkmodus — de koppeling na render is niet actief. De rest van de pagina blijft normaal werken.');
  }

  window.MBEdit={
    setEditMode:setEditMode, undo:undo, redo:redo, deselect:deselect,
    /* Wordt aangeroepen nadat externe code (bijv. het openen van een
       opgeslagen rapport) #rptStage.innerHTML rechtstreeks heeft vervangen
       zonder via renderReport() te gaan. Verwijdert eventuele verouderde
       bewerkmarkeringen en brengt de bewerkstatus/geschiedenis in lijn met
       de huidige editOn-status, exact zoals na een normale (her)render. */
    refresh:function(){
      var s=stageEl();
      deselect();
      if(s){ removeText(s); removeBlocks(s); if(editOn){ annotateAll(s); } }
      history=[]; histIdx=-1; pushHistory(true);
    }
  };
})();
