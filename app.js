const $ = id => document.getElementById(id);
const canvas = $('canvas'), ctx = canvas.getContext('2d');
const reveal = $('revealCanvas'), rctx = reveal.getContext('2d');
const STORE_KEY = 'mindmaster-mappings';
let mappings = loadMappings();
let recognition = null, listening = false, editingId = null, currentImage = null;
let holdTimer = null, holdTriggered = false;

function uid(){ return 'mm-' + Date.now().toString(36) + Math.random().toString(36).slice(2,7); }
function loadMappings(){
  try {
    const raw = JSON.parse(localStorage.getItem(STORE_KEY) || '[]');
    if (!Array.isArray(raw)) return [];
    // Upgrade the previous one-keyword-per-image format without losing its entries.
    const grouped = new Map();
    raw.forEach(item => {
      if (!item || !item.image || !(item.word || (Array.isArray(item.keywords) && item.keywords.length))) return;
      const key = item.id || item.image;
      if (!grouped.has(key)) grouped.set(key, {id:item.id || uid(), keywords:[], image:item.image});
      const group = grouped.get(key);
      const words = Array.isArray(item.keywords) ? item.keywords : [item.word];
      words.forEach(w => { const clean=String(w).trim(); if(clean && !group.keywords.some(x=>normalize(x)===normalize(clean))) group.keywords.push(clean); });
    });
    return [...grouped.values()];
  } catch (_) { return []; }
}
function normalize(value){ return String(value || '').toLocaleLowerCase('el').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[ς]/g,'σ').replace(/[^\p{L}\p{N}\s]/gu,' ').replace(/\s+/g,' ').trim(); }
function persist(){ localStorage.setItem(STORE_KEY, JSON.stringify(mappings)); renderMappings(); updateHomeCount(); }
function updateHomeCount(){ $('savedCount').textContent = mappings.length ? `${mappings.length} αποθηκευμένα σχέδια · ${mappings.reduce((n,m)=>n+m.keywords.length,0)} λέξεις-κλειδιά` : 'Τα σχέδια και οι λέξεις σου αποθηκεύονται σε αυτή τη συσκευή.'; }
function toast(message){ const old=$('.toast'); if(old)old.remove(); const el=document.createElement('div');el.className='toast';el.textContent=message;document.body.append(el);setTimeout(()=>el.remove(),2300); }
function clearCanvas(c, context){ context.clearRect(0,0,c.width,c.height); context.fillStyle='#fff';context.fillRect(0,0,c.width,c.height); }
function setupCanvas(c, context){
  clearCanvas(c,context); let drawing=false,last=null;
  const point=e=>{const r=c.getBoundingClientRect();return{x:(e.clientX-r.left)*c.width/r.width,y:(e.clientY-r.top)*c.height/r.height};};
  c.addEventListener('pointerdown',e=>{drawing=true;c.setPointerCapture(e.pointerId);last=point(e);});
  c.addEventListener('pointermove',e=>{if(!drawing)return;const p=point(e);context.strokeStyle='#202020';context.lineWidth=13;context.lineCap='round';context.lineJoin='round';context.beginPath();context.moveTo(last.x,last.y);context.lineTo(p.x,p.y);context.stroke();last=p;});
  const stop=()=>drawing=false;c.addEventListener('pointerup',stop);c.addEventListener('pointercancel',stop);c.addEventListener('lostpointercapture',stop);
}
setupCanvas(canvas,ctx);setupCanvas(reveal,rctx);
function showScreen(which){['notesHome','editorScreen','settingsScreen'].forEach(id=>$(id).classList.toggle('hidden',id!==which));}
function openEditor(){showScreen('editorScreen');$('dateLabel').textContent=new Intl.DateTimeFormat('el-GR',{day:'numeric',month:'short'}).format(new Date());}
function openSettings(){showScreen('settingsScreen');renderMappings();}
$('openNoteBtn').onclick=openEditor;$('newNoteBtn').onclick=openEditor;$('homeBtn').onclick=()=>{if(listening)stopListening();showScreen('notesHome');};
$('settingsBtn').onclick=openSettings;$('editorSettingsBtn').onclick=openSettings;$('settingsBackBtn').onclick=()=>showScreen('notesHome');
$('clearBtn').onclick=()=>{clearCanvas(canvas,ctx);$('result').textContent='Η σελίδα καθαρίστηκε.';};
$('saveDrawingBtn').onclick=()=>{const a=document.createElement('a');a.download='mindmaster-sxedio.png';a.href=canvas.toDataURL('image/png');a.click();};
$('clearRevealBtn').onclick=()=>{clearCanvas(reveal,rctx);currentImage=null;$('imageUpload').value='';};
$('imageUpload').onchange=e=>{const f=e.target.files?.[0];if(!f)return;const url=URL.createObjectURL(f);const img=new Image();img.onload=()=>{clearCanvas(reveal,rctx);const scale=Math.min(reveal.width/img.width,reveal.height/img.height);const w=img.width*scale,h=img.height*scale;rctx.drawImage(img,(reveal.width-w)/2,(reveal.height-h)/2,w,h);currentImage=null;URL.revokeObjectURL(url);};img.onerror=()=>{URL.revokeObjectURL(url);toast('Δεν ήταν δυνατή η φόρτωση της εικόνας.');};img.src=url;};
function parseKeywords(value){return [...new Set(value.split(/[\n,;]+/).map(x=>x.trim()).filter(Boolean).map(x=>x.slice(0,80)))];}
function resetForm(){editingId=null;$('keywords').value='';clearCanvas(reveal,rctx);currentImage=null;$('imageUpload').value='';$('formTitle').textContent='Νέα αντιστοίχιση';$('addMappingBtn').textContent='Αποθήκευση';$('cancelEditBtn').classList.add('hidden');}
$('cancelEditBtn').onclick=resetForm;
$('addMappingBtn').onclick=()=>{
  const keywords=parseKeywords($('keywords').value);
  if(!keywords.length){toast('Γράψε τουλάχιστον μία λέξη-κλειδί.');return;}
  const image=reveal.toDataURL('image/png');
  const existing=editingId?mappings.find(m=>m.id===editingId):null;
  if(existing){existing.keywords=keywords;existing.image=image;}
  else mappings.push({id:uid(),keywords,image});
  persist();resetForm();toast('Η αντιστοίχιση αποθηκεύτηκε.');
};
function renderMappings(){
  const list=$('mappingList');list.replaceChildren();$('mappingCount').textContent=String(mappings.length);
  if(!mappings.length){const empty=document.createElement('div');empty.className='empty-state';empty.textContent='Δεν υπάρχουν ακόμη αποθηκευμένα σχέδια.';list.append(empty);return;}
  mappings.forEach(item=>{
    const card=document.createElement('article');card.className='mapping-card';
    const img=document.createElement('img');img.src=item.image;img.alt='Αποθηκευμένο σχέδιο';
    const info=document.createElement('div');info.className='mapping-info';
    const title=document.createElement('strong');title.textContent=`${item.keywords.length} λέξεις-κλειδιά`;
    const chips=document.createElement('div');chips.className='keyword-chips';
    item.keywords.forEach(word=>{const chip=document.createElement('span');chip.className='keyword-chip';chip.textContent=word;chips.append(chip);});
    info.append(title,chips);
    const actions=document.createElement('div');actions.className='mapping-actions';
    const edit=document.createElement('button');edit.textContent='Επεξεργασία';edit.onclick=()=>editMapping(item.id);
    const del=document.createElement('button');del.className='delete-btn';del.textContent='Διαγραφή';del.onclick=()=>{if(!confirm('Να διαγραφεί αυτό το σχέδιο και όλες οι λέξεις του;'))return;mappings=mappings.filter(m=>m.id!==item.id);persist();if(editingId===item.id)resetForm();};
    actions.append(edit,del);card.append(img,info,actions);list.append(card);
  });
}
function editMapping(id){const item=mappings.find(m=>m.id===id);if(!item)return;editingId=id;$('keywords').value=item.keywords.join('\n');const img=new Image();img.onload=()=>{clearCanvas(reveal,rctx);rctx.drawImage(img,0,0,reveal.width,reveal.height);};img.src=item.image;$('formTitle').textContent='Επεξεργασία αντιστοίχισης';$('addMappingBtn').textContent='Αποθήκευση αλλαγών';$('cancelEditBtn').classList.remove('hidden');window.scrollTo({top:0,behavior:'smooth'});}
function showMatch(transcript){const spoken=normalize(transcript);if(!spoken)return;let found=null;for(const group of mappings){for(const keyword of group.keywords){const key=normalize(keyword);if(key && (` ${spoken} `).includes(` ${key} `)){found=group;break;}}if(found)break;}if(!found)return;$('result').textContent='Το σχέδιο εμφανίστηκε.';const img=new Image();img.onload=()=>{clearCanvas(canvas,ctx);ctx.drawImage(img,0,0,canvas.width,canvas.height);};img.src=found.image;}
function updateMicUI(){const button=$('micInfoBtn');button.classList.toggle('active',listening);$('micDot').style.background=listening?'#d93636':'';$('micStatus').textContent=listening?'Ακρόαση ενεργή':'Ακρόαση ανενεργή';}
function startListening(){const SR=window.SpeechRecognition||window.webkitSpeechRecognition;if(!SR){toast('Η αναγνώριση φωνής δεν υποστηρίζεται. Δοκίμασε Chrome.');return;}try{recognition=new SR();recognition.lang='el-GR';recognition.continuous=true;recognition.interimResults=true;recognition.onresult=e=>{let words='';for(let i=e.resultIndex;i<e.results.length;i++)words+=e.results[i][0].transcript+' ';showMatch(words);};recognition.onerror=e=>{if(e.error!=='no-speech'&&e.error!=='aborted')toast('Η ακρόαση διακόπηκε: '+e.error);stopListening();};recognition.onend=()=>{if(listening&&recognition){try{recognition.start();}catch(_){stopListening();}}};recognition.start();listening=true;updateMicUI();$('result').textContent='Η ακρόαση ξεκίνησε.';}catch(_){recognition=null;listening=false;updateMicUI();toast('Δεν ήταν δυνατή η έναρξη ακρόασης.');}}
function stopListening(){listening=false;const old=recognition;recognition=null;if(old){old.onend=null;try{old.stop();}catch(_){}}updateMicUI();$('result').textContent='Η ακρόαση σταμάτησε.';}
function toggleListening(){if(listening)stopListening();else startListening();}
// Deliberate press-and-hold gesture near the lower-right edge; no accidental tap activation.
const zone=$('gestureZone');
function beginHold(e){if(e.type==='keydown'&&e.key!=='Enter'&&e.key!==' ')return;holdTriggered=false;zone.classList.add('pressed');holdTimer=setTimeout(()=>{holdTriggered=true;toggleListening();zone.classList.remove('pressed');},850);}
function cancelHold(){if(holdTimer){clearTimeout(holdTimer);holdTimer=null;}zone.classList.remove('pressed');}
zone.addEventListener('pointerdown',beginHold);zone.addEventListener('pointerup',cancelHold);zone.addEventListener('pointerleave',cancelHold);zone.addEventListener('pointercancel',cancelHold);
zone.addEventListener('keydown',e=>{if(e.repeat)return;if(e.key==='Enter'||e.key===' '){e.preventDefault();beginHold(e);}});zone.addEventListener('keyup',e=>{if(e.key==='Enter'||e.key===' ')cancelHold();});
$('searchNotes').addEventListener('input',e=>{const match=e.target.value.trim().toLocaleLowerCase('el');$('openNoteBtn').style.display=(!match||'σχέδιο σημειώσεις'.includes(match))?'':'none';});
document.addEventListener('visibilitychange',()=>{if(document.hidden&&listening)stopListening();});
updateMicUI();renderMappings();updateHomeCount();
if('serviceWorker'in navigator)window.addEventListener('load',()=>navigator.serviceWorker.register('./sw.js').catch(()=>{}));
