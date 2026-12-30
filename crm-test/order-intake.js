(()=>{
'use strict';
const $=id=>document.getElementById(id),config=window.LEGI_INTAKE_CONFIG||{},embedded=new URLSearchParams(location.search).get('embedded')==='1'&&parent!==window;
let snapshot=null,lockedPayload=null,busy=false,reference='',manualImage=null;
const status=(message,error=false)=>{$('status').textContent=message;$('status').classList.toggle('error',error)};
const form=$('requestForm');
const roomPhotos=[];
let preparing=false;
const tx=(ka,en)=>document.documentElement.lang==='en'?en:ka;
function refreshPhotos(){
 $('aiLabel').textContent=tx('ატვირთეთ თქვენს მიერ ოთახის ხედზე AI გენერირებული ვარიანტი.','Upload an AI-generated design based on a photo of your room.');
 $('aiHint').textContent=tx('არასავალდებულო · მაქსიმუმ 3 ფოტო · თითო 15 მბ-მდე','Optional · Up to 3 photos · 15 MB each');
 $('aiAdd').disabled=$('aiFiles').disabled=preparing||roomPhotos.length>=3;
 $('aiAdd').textContent=preparing?tx('ფოტო მუშავდება…','Processing…'):tx('+ ფოტოს დამატება','+ Add photo')+'  ('+roomPhotos.length+'/3)';
 $('aiList').replaceChildren();
 roomPhotos.forEach((src,i)=>{
  const card=document.createElement('div'),img=new Image(),remove=document.createElement('button');
  img.src=src;img.alt=tx('ვარიანტი ','Option ')+(i+1);
  remove.type='button';remove.textContent='×';remove.disabled=preparing;
  remove.setAttribute('aria-label',tx('ფოტოს წაშლა ','Remove photo ')+(i+1));
  remove.onclick=()=>{roomPhotos.splice(i,1);$('aiError').textContent='';refreshPhotos()};
  card.append(img,remove);$('aiList').append(card);
 });
}
new MutationObserver(refreshPhotos).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
refreshPhotos();
$('aiAdd').onclick=()=>$('aiFiles').click();
async function roomPhoto(file){
 const budget=Math.min(360000,Math.floor((1950000-(embedded?snapshot?.renderDataUrl?.length||1500000:1500000))/3));
 if(!/^image\/(jpeg|png|webp)$/i.test(file.type)||file.size>15*1024*1024)throw Error();
 const url=URL.createObjectURL(file);
 try{
  const image=new Image();image.src=url;await image.decode();
  const c=document.createElement('canvas'),ctx=c.getContext('2d');
  for(const edge of [1280,1024,800,640,480]){
   const scale=Math.min(1,edge/Math.max(image.naturalWidth,image.naturalHeight));
   const w=Math.round(image.naturalWidth*scale),h=Math.round(image.naturalHeight*scale);
   c.width=Math.max(64,w);c.height=Math.max(64,h);
   ctx.fillStyle='white';ctx.fillRect(0,0,c.width,c.height);ctx.drawImage(image,(c.width-w)/2,(c.height-h)/2,w,h);
   for(const q of [.88,.76,.62]){
    const data=c.toDataURL('image/jpeg',q);
    if(data.startsWith('data:image/jpeg;base64,')&&data.length<=budget)return data;
   }
  }
  throw Error();
 }finally{URL.revokeObjectURL(url)}
}
$('aiFiles').onchange=async e=>{
 const files=Array.from(e.target.files);e.target.value='';
 if(preparing||busy||!files.length)return;
 $('aiError').textContent='';
 if(files.length+roomPhotos.length>3){$('aiError').textContent=tx('შეგიძლიათ ატვირთოთ სულ 3 ფოტო.','Choose up to 3 photos in total.');return}
 preparing=true;refreshPhotos();syncSend();
 try{for(const file of files){try{roomPhotos.push(await roomPhoto(file))}catch{$('aiError').textContent=tx('ფოტო ვერ დაემატა. აირჩიეთ JPG, PNG ან WebP, 15 მბ-მდე.','Could not add photo. Choose JPG, PNG or WebP up to 15 MB.')}}}
 finally{preparing=false;refreshPhotos();syncSend()}
};
function syncSend(){ $('send').disabled=!(config.enabled&&config.endpoint&&snapshot&&$('consent').checked&&!busy&&!preparing&&!reference); }
$('consent').addEventListener('change',syncSend);
syncSend();
function furnitureMaterials(items){return items.filter(m=>['ქვედა ფასადი','ზედა ფასადი','მესამე იარუსი — ანტრესოლი','სამუშაო ზედაპირი','თარო'].includes(m.label.trim()));}
function showSnapshot(data){if(!data||typeof data.renderDataUrl!=='string'||!data.renderDataUrl.startsWith('data:image/jpeg;base64,')||!Array.isArray(data.materials))return; snapshot={...data,materials:furnitureMaterials(data.materials).filter(m=>m.label.trim()!=='მესამე იარუსი — ანტრესოლი'||data.settings?.tier===true)};$('pic').src=data.renderDataUrl;$('pic').hidden=false;$('placeholder').hidden=true;$('materials').replaceChildren();for(const mat of snapshot.materials){const li=document.createElement('li'),label=document.createElement('span'),code=document.createElement('strong');label.textContent=mat.label;code.textContent=mat.code;li.append(label,code);$('materials').append(li)}syncSend();if(!config.enabled)status('CRM-თან გაგზავნა ჯერ სატესტო რეჟიმშია.');else status('')}
if(embedded){window.addEventListener('message',e=>{if(e.source!==parent||e.origin!==location.origin)return;if(e.data?.type==='LEGI_DESIGN')showSnapshot(e.data.snapshot);if(e.data?.type==='LEGI_CLOSE_REQUEST')closeForm()});parent.postMessage({type:'LEGI_ORDER_READY'},location.origin)}else{$('manualRender').hidden=false;$('placeholder').textContent='აირჩიეთ რენდერის სურათი';$('render').addEventListener('change',async()=>{try{const file=$('render').files[0];if(!file)return;if(!/^image\/(png|jpeg|webp)$/.test(file.type)||file.size>15*1024*1024)throw Error('აირჩიეთ PNG, JPEG ან WebP სურათი 15 მბ-მდე.');const url=URL.createObjectURL(file);try{const image=new Image();image.src=url;await image.decode();const canvas=document.createElement('canvas');const scale=Math.min(1,1280/image.width,720/image.height);canvas.width=Math.max(1,Math.round(image.width*scale));canvas.height=Math.max(1,Math.round(image.height*scale));const ctx=canvas.getContext('2d');ctx.fillStyle='#eee9e0';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(image,0,0,canvas.width,canvas.height);manualImage=canvas.toDataURL('image/jpeg',.85);showSnapshot({renderDataUrl:manualImage,materials:[],settings:{}})}finally{URL.revokeObjectURL(url)}}catch(err){snapshot=null;syncSend();status(err.message,true)}})}
function closeForm(){if(busy){status('მიმდინარეობს გაგზავნა. გთხოვთ, დაელოდოთ.',true);return}if(lockedPayload&&!reference&&!window.confirm('მიღების დადასტურება ჯერ არ გვაქვს. დახურვის შემდეგ ხელახლა გაგზავნამ შესაძლოა ახალი მოთხოვნა შექმნას. ნამდვილად გსურთ დახურვა?'))return;if(!lockedPayload&&!reference&&($('name').value||$('phone').value||$('comment').value)&&!window.confirm('შეუნახავი ინფორმაცია დაიკარგება. დაბრუნდეთ დიზაინზე?'))return;if(embedded)parent.postMessage({type:'LEGI_ORDER_CLOSE'},location.origin);else location.href='configurator.html'}
$('close').onclick=closeForm;
function getMaterials(){if(embedded)return furnitureMaterials(snapshot.materials);return $('manualMaterials').value.split('\n').map(s=>s.trim()).filter(Boolean).map(line=>{const pos=line.indexOf(':');return pos<0?{label:'მასალა',code:line}:{label:line.slice(0,pos).trim(),code:line.slice(pos+1).trim()}})}
function mapConfiguration(settings){const out={};const fields={lowerCabinets:'lowerCabinets',upperCabinets:'upperCabinets',tier:'mezzanine',lift:'plinthCm',handles:'lowerHandles',upperhandles:'upperHandles',tierhandles:'mezzanineHandles',fridgeHandles:'fridgeHandles',hobPosition:'hobPosition',sinkPosition:'sinkPosition',led:'worktopLed',power:'worktopLedPower',warm:'worktopLedWarmth',floorOn:'floorLed',floorPower:'floorLedPower',floorWarm:'floorLedKelvin',ceilingOn:'ceilingLed',ceilingPower:'ceilingLedPower',ceilingWarm:'ceilingLedKelvin'};for(const [from,to] of Object.entries(fields)){const value=settings[from];if(value!==undefined&&(!['hobPosition','sinkPosition'].includes(from)||value>=1&&value<=16))out[to]=value}if(settings.finish==='.65'||settings.finish==='.12')out.finish=settings.finish==='.65'?'matte':'gloss';return out}
function makePayload(){const full=getMaterials(),long=full.filter(m=>m.code.length>60&&m.sku),materials=full.map(m=>({label:m.label.trim(),code:long.includes(m)?String(m.sku):m.code.trim()}));if(!materials.length||materials.length>24||materials.some(m=>!m.label||!m.code||m.label.length>80||m.code.length>60))throw Error('გადაამოწმეთ არჩეული მასალების კოდები.');const phone=$('phone').value.trim(),digits=phone.replace(/\D/g,'');if(!(digits.length===9||(digits.length===12&&digits.startsWith('995'))||(phone.startsWith('+')&&digits.length>=10&&digits.length<=15)))throw Error('შეიყვანეთ საქართველოს 9-ნიშნა ან საერთაშორისო ტელეფონის ნომერი.');const settings=snapshot.settings||{},variants={blue:'ლურჯი',burgundy:'ბურგუნდი',green:'მწვანე'};const variant=Object.prototype.hasOwnProperty.call(variants,settings.islandPreset)?variants[settings.islandPreset]:'';const designInfo=variant?'სამზარეულოს ვარიანტი: '+variant+'\nკუნძული და სკამები: '+(settings.islandOn?'ჩართული ('+settings.islandWidthCm+' × '+settings.islandDepthCm+' სმ)':'გამორთული')+'\nგაზქურის მდებარეობა: '+(settings.hobLocation==='island'?'კუნძულზე':'ძირითად სამზარეულოში')+'\n':'';const comment=designInfo+long.map(m=>m.label+' — '+m.code+'\n').join('')+(snapshot.cabinetSummary?snapshot.cabinetSummary+'\n':'')+'სასურველი ფორმა: '+$('shape').value+'\nსასურველი შეთავაზება: '+$('offer').value+($('comment').value.trim()?'\nკომენტარი: '+$('comment').value.trim():'');if(comment.length>2000)throw Error('კომენტარი ზედმეტად გრძელია.');const payload={requestId:crypto.randomUUID(),name:$('name').value.trim(),phone,comment,consent:$('consent').checked,materials,configuration:mapConfiguration(snapshot.settings||{}),renderDataUrl:snapshot.renderDataUrl,source:'kitchen-v5.4',honeypot:$('website').value};if(roomPhotos.length)payload.roomPhotos=roomPhotos.slice();if(!payload.name||!payload.consent)throw Error('შეავსეთ სახელი და დაადასტურეთ დაკავშირების თანხმობა.');if(new TextEncoder().encode(JSON.stringify(payload)).length>2000000)throw Error('რენდერი ზედმეტად დიდია.');return payload}
function displayResult(ref){reference=ref;if(embedded)parent.postMessage({type:'LEGI_ORDER_SENT'},location.origin);$('reference').textContent=ref;form.hidden=true;$('success').hidden=false;$('placeholder').hidden=true;window.scrollTo({top:0,behavior:'smooth'})}
form.addEventListener('submit',async e=>{e.preventDefault();if(busy||reference||preparing)return;if(!$('consent').checked){syncSend();status('გაგზავნისთვის დაადასტურეთ მონაცემების გადაცემაზე თანხმობა.',true);return}if(!config.enabled||!config.endpoint){status('გაგზავნა ჯერ არ არის გააქტიურებული.',true);return}if(!snapshot){status('საჭიროა რენდერი.',true);return}if(!lockedPayload){if(!form.reportValidity())return;try{lockedPayload=makePayload()}catch(err){status(err.message,true);return}}busy=true;$('fields').disabled=true;$('send').disabled=true;$('close').disabled=true;$('progress').hidden=false;status('მოთხოვნა იგზავნება…');const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),35000);try{const response=await fetch(config.endpoint,{method:'POST',headers:{'Content-Type':'application/json',...(config.headers||{})},body:JSON.stringify(lockedPayload),signal:controller.signal,credentials:'omit',cache:'no-store',referrerPolicy:'no-referrer'});let parsed={};try{parsed=await response.json()}catch{}if(!response.ok){const definite=[400,413,415,422].includes(response.status);if(definite){lockedPayload=null;$('fields').disabled=false}if(response.status===429)throw Error('ძალიან ბევრი მოთხოვნაა. ცოტა ხანში სცადეთ ხელახლა.');if(response.status===409)throw Error('მოთხოვნის სტატუსი გაურკვეველია. გთხოვთ, შეინახოთ ეს ფანჯარა და დაუკავშირდეთ LEGI Furniture-ს.');if(definite)throw Error('მოთხოვნის მონაცემები ვერ დამუშავდა. გადაამოწმეთ ველები და რენდერი.');throw Error('სერვერმა მიღება ვერ დაადასტურა. სცადეთ ხელახლა.')}const ref=parsed.reference;if(![200,201].includes(response.status)||typeof ref!=='string'||!/^KD-[A-Z0-9]{8}$/.test(ref))throw Error('მიღების ნომერი ვერ დადასტურდა. სცადეთ ხელახლა.');displayResult(ref)}catch(err){status(err.name==='AbortError'?'კავშირი შეფერხდა. ხელახლა გაგზავნისას იგივე მოთხოვნის ნომერი გამოიყენება.':(err.message||'კავშირი შეფერხდა. სცადეთ ხელახლა.'),true);$('send').textContent=lockedPayload?'ხელახლა გაგზავნა':'შენახვა და გაგზავნა'}finally{clearTimeout(timer);busy=false;$('progress').hidden=true;syncSend();$('close').disabled=false}});
$('download').addEventListener('click',async()=>{if(!reference||!snapshot)return;try{const image=new Image();image.src=snapshot.renderDataUrl;await image.decode();const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d');const logo=document.querySelector('header img.legi-identity');
await logo.decode();
const lines=[];
ctx.font='18px sans-serif';
let y=210;
for(const m of getMaterials()){
 let line='';
 for(const word of (m.label+' — '+m.code).split(' ')){
  const next=line?line+' '+word:word;
  if(ctx.measureText(next).width>460&&line){lines.push([line,y]);y+=24;line=word}else line=next;
 }
 lines.push([line,y]);y+=31;
}
canvas.width=1660;canvas.height=Math.max(800,y+12);
const height=canvas.height;
ctx.fillStyle='#f4f1e9';ctx.fillRect(0,0,1660,height);
ctx.fillStyle='#263f35';ctx.fillRect(0,0,1660,64);
ctx.save();
ctx.shadowColor='rgba(22,79,56,0.38)';
ctx.shadowBlur=7;
ctx.shadowOffsetY=3;
const logoRadius=124*.105;
ctx.beginPath();
ctx.roundRect(23,4,126,126,logoRadius+1);
ctx.fillStyle='#35644f';
ctx.fill();
ctx.shadowColor='transparent';
ctx.strokeStyle='#35644f';
ctx.lineWidth=2;
ctx.stroke();
ctx.beginPath();
ctx.roundRect(24,5,124,124,logoRadius);
ctx.clip();
ctx.drawImage(logo,24,5,124,124);
ctx.restore();
ctx.fillStyle='white';ctx.font='bold 27px sans-serif';ctx.fillText(reference,170,42);
const scale=Math.min(1120/image.width,(height-80)/image.height);
ctx.drawImage(image,520+(1120-image.width*scale)/2,64+(height-64-image.height*scale)/2,image.width*scale,image.height*scale);
ctx.fillStyle='#263f35';ctx.font='bold 24px sans-serif';ctx.fillText('არჩეული მასალები',24,173);
ctx.font='18px sans-serif';for(const [line,top] of lines)ctx.fillText(line,24,top,460);
const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/jpeg',.94));if(!blob)throw Error();const a=document.createElement('a'),url=URL.createObjectURL(blob);a.href=url;a.download=reference.replace(/[^A-Za-z0-9_-]/g,'_')+'-render.jpg';if(/iPhone|iPad|iPod/.test(navigator.userAgent)||navigator.maxTouchPoints>1&&/Macintosh/.test(navigator.userAgent)){const file=new File([blob],a.download,{type:'image/jpeg'});const panel=document.createElement('dialog');panel.style.cssText='width:min(94vw,720px);max-height:90dvh;padding:12px;border:0;border-radius:10px;overflow:auto';const pic=document.createElement('img');pic.src=url;pic.style.cssText='display:block;width:100%;max-height:55dvh;object-fit:contain';const share=document.createElement('button');share.textContent='ფოტოს შენახვა / გაზიარება';share.onclick=async()=>{try{if(navigator.canShare?.({files:[file]})){await navigator.share({files:[file]})}else{a.click()}}catch(e){if(e.name!=='AbortError')a.click()}};const close=document.createElement('button');close.textContent='დახურვა';close.onclick=()=>panel.close();panel.append(pic,share,close);document.body.append(panel);panel.addEventListener('close',()=>{panel.remove();URL.revokeObjectURL(url)},{once:true});panel.showModal()}else{a.click();setTimeout(()=>URL.revokeObjectURL(url),30000)}}catch{alert('რენდერის შენახვა ვერ მოხერხდა. სცადეთ ხელახლა.')}});
})();
