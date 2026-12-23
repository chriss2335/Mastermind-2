const $=id=>document.getElementById(id);
const canvas=$('canvas'), ctx=canvas.getContext('2d'), reveal=$('revealCanvas'), rctx=reveal.getContext('2d');
let mappings=JSON.parse(localStorage.getItem('mindmaster-mappings')||'[]');
let recognition=null, listening=false, currentImage=null;

function setupCanvas(c, context){
  context.fillStyle='#fff';context.fillRect(0,0,c.width,c.height);
  let drawing=false,last=null;
  function point(e){const r=c.getBoundingClientRect();return {x:(e.clientX-r.left)*c.width/r.width,y:(e.clientY-r.top)*c.height/r.height}}
  c.addEventListener('pointerdown',e=>{drawing=true;c.setPointerCapture(e.pointerId);last=point(e)});
  c.addEventListener('pointermove',e=>{if(!drawing)return;const p=point(e);context.strokeStyle='#151515';context.lineWidth=12;context.lineCap='round';context.lineJoin='round';context.beginPath();context.moveTo(last.x,last.y);context.lineTo(p.x,p.y);context.stroke();last=p});
  const stop=()=>drawing=false;c.addEventListener('pointerup',stop);c.addEventListener('pointercancel',stop);
}
function clearCanvas(c,context){context.fillStyle='#fff';context.fillRect(0,0,c.width,c.height)}
setupCanvas(canvas,ctx);setupCanvas(reveal,rctx);
$('clearBtn').onclick=()=>clearCanvas(canvas,ctx);
$('clearRevealBtn').onclick=()=>{clearCanvas(reveal,rctx);currentImage=null};
$('saveDrawingBtn').onclick=()=>{const a=document.createElement('a');a.download='mindmaster-drawing.png';a.href=canvas.toDataURL();a.click()};
$('settingsBtn').onclick=()=>{$('performer').classList.add('hidden');$('settings').classList.remove('hidden');renderMappings()};
$('backBtn').onclick=()=>{$('settings').classList.add('hidden');$('performer').classList.remove('hidden')};
$('imageUpload').onchange=e=>{const f=e.target.files[0];if(!f)return;const img=new Image();img.onload=()=>{clearCanvas(reveal,rctx);rctx.drawImage(img,0,0,reveal.width,reveal.height);currentImage=null};img.src=URL.createObjectURL(f)};
function saveMappings(){localStorage.setItem('mindmaster-mappings',JSON.stringify(mappings));renderMappings()}
$('addMappingBtn').onclick=()=>{const word=$('keyword').value.trim().toLocaleLowerCase('el');if(!word){alert('Γράψε πρώτα μια λέξη ή φράση.');return}const image=reveal.toDataURL('image/png');mappings=mappings.filter(m=>m.word!==word);mappings.push({word,image});saveMappings();$('keyword').value='';clearCanvas(reveal,rctx);alert('Η αντιστοίχιση αποθηκεύτηκε!')};
function renderMappings(){$('mappingList').innerHTML='';if(!mappings.length){$('mappingList').textContent='Δεν έχεις αποθηκεύσει ακόμη αντιστοιχίσεις.';return}mappings.forEach((m,i)=>{const row=document.createElement('div');row.className='mapping';const img=document.createElement('img');img.src=m.image;const word=document.createElement('div');word.className='word';word.textContent=m.word;const del=document.createElement('button');del.textContent='Διαγραφή';del.onclick=()=>{mappings.splice(i,1);saveMappings()};row.append(img,word,del);$('mappingList').append(row)})}
function showMatch(text){const spoken=text.toLocaleLowerCase('el');const found=mappings.find(m=>spoken.includes(m.word));if(!found)return;$('result').textContent='Αντιστοίχιση ενεργοποιήθηκε.';const img=new Image();img.onload=()=>{clearCanvas(canvas,ctx);ctx.drawImage(img,0,0,canvas.width,canvas.height)};img.src=found.image}
function stopListening(){if(recognition){recognition.stop();recognition=null}listening=false;$('micBtn').textContent='Έναρξη ακρόασης';$('micStatus').textContent='Μικρόφωνο ανενεργό';$('micBtn').classList.remove('secondary')}
$('micBtn').onclick=()=>{if(listening){stopListening();return}const SR=window.SpeechRecognition||window.webkitSpeechRecognition;if(!SR){$('micStatus').textContent='Η αναγνώριση φωνής δεν υποστηρίζεται σε αυτόν τον browser. Δοκίμασε Chrome.';return}recognition=new SR();recognition.lang='el-GR';recognition.continuous=true;recognition.interimResults=true;recognition.onresult=e=>{let text='';for(let i=e.resultIndex;i<e.results.length;i++)text+=e.results[i][0].transcript+' ';showMatch(text)};recognition.onerror=e=>{$('micStatus').textContent='Σφάλμα μικροφώνου: '+e.error;stopListening()};recognition.onend=()=>{if(listening){try{recognition.start()}catch(_){stopListening()}}};try{recognition.start();listening=true;$('micBtn').textContent='Διακοπή ακρόασης';$('micStatus').textContent='Το μικρόφωνο ακούει — πάτησε διακοπή όταν τελειώσεις.'}catch(e){$('micStatus').textContent='Δεν ήταν δυνατή η έναρξη ακρόασης.';stopListening()}};
document.addEventListener('visibilitychange',()=>{if(document.hidden&&listening)stopListening()});
renderMappings();
if('serviceWorker'in navigator)window.addEventListener('load',()=>navigator.serviceWorker.register('./sw.js').catch(()=>{}));
