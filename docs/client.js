'use strict';
// No third-party requests on page load. An explicit click loads the attributed
// Wikimedia photograph only; browser sends no referring page URL.
document.querySelectorAll('[data-load-photo]').forEach(button=>{
 const img=button.previousElementSibling,fallback=img?.previousElementSibling;
 if(!img||!img.dataset.src)return;
 button.addEventListener('click',()=>{
  if(!img.src){try{const u=new URL(img.dataset.src);if(u.protocol!=='https:'||u.hostname!=='upload.wikimedia.org'||u.username||u.password||u.port)throw Error();}catch{return}
   img.addEventListener('error',()=>{img.hidden=true;button.disabled=false;button.textContent='Photo unavailable';img.removeAttribute('src')},{once:true});
   img.addEventListener('load',()=>{img.hidden=false;button.hidden=true;if(fallback?.classList.contains('initial'))fallback.hidden=true;},{once:true});
   button.disabled=true;button.textContent='Loading photo…';img.src=img.dataset.src;
  }
 });
});
const homeSearch=document.getElementById('atlas-search-form');
if(homeSearch){homeSearch.addEventListener('submit',e=>{e.preventDefault();location.assign('search.html?q='+encodeURIComponent(homeSearch.elements.q.value.slice(0,200)))});homeSearch.querySelector('button[type=submit]').disabled=false;}
for(const root of document.querySelectorAll('[data-filter-root]')){
 const input=root.querySelector('[data-search-input]'), selects=[...root.querySelectorAll('[data-filter]')],items=[...root.querySelectorAll('[data-item]')];
 const normalize=s=>String(s??'').normalize('NFKD').replace(/\p{M}/gu,'').toLowerCase().trim();
 const params=new URLSearchParams(location.search);input.value=(params.get('q')||'').slice(0,200);
 if(root.hasAttribute?.('data-media-library')&&['audio','video'].includes(params.get('type'))){const format=selects.find(s=>s.dataset.filter==='mediaType');if(format)format.value=params.get('type');}
 const az=root.querySelector('[data-artist-az]'), directory=root.querySelector('[data-artist-directory]'), letters=az?[...az.querySelectorAll('[data-letter]')]:[];
 let initial='';
 if(directory&&az){
  const name=item=>item.querySelector('.directory-name')?.textContent||'';
  // The source is already alphabetical; new entries are sorted again at runtime.
  items.sort((a,b)=>name(a).localeCompare(name(b),'en',{sensitivity:'base'}));
  for(const item of items){item.dataset.initial=normalize(name(item)).charAt(0).toUpperCase();directory.append(item);}
  for(const button of letters){button.disabled=Boolean(button.dataset.letter&&!items.some(item=>item.dataset.initial===button.dataset.letter));button.addEventListener('click',()=>{initial=button.dataset.letter;update();});}
  az.hidden=false;
 }
 function update(){
  const q=normalize(input.value);let count=0;
  for(const item of items){const match=(!item.dataset.broadcastDate||Date.parse(item.dataset.broadcastDate+'T00:00:00Z')+2*86400000>Date.now())&&normalize(item.dataset.search).includes(q)&&selects.every(s=>!s.value||item.dataset[s.dataset.filter]===s.value)&&(!initial||item.dataset.initial===initial);item.hidden=!match;if(!match&&item.dataset.mediaType)item.querySelector('audio,video')?.pause();if(match)count++}
  for(const button of letters)button.setAttribute('aria-pressed',String(button.dataset.letter===initial));
  root.querySelector('[data-count]').textContent=count+' of '+items.length+(directory?' artists':' entries');root.querySelector('[data-empty]').hidden=count!==0;
 }
 input.addEventListener('input',update);selects.forEach(s=>s.addEventListener('change',update));root.querySelector('[data-reset]').addEventListener('click',()=>{input.value='';selects.forEach(s=>s.value='');initial='';update()});update();
}
for(const e of document.querySelectorAll('[data-event-end]'))if(!(Date.parse(e.dataset.eventEnd)>Date.now()&&Date.parse(e.dataset.eventExpiry)>Date.now()))e.hidden=true;
const $=id=>document.getElementById(id);
// Progressive enhancement: without JS, the navigation remains visible.
const menu=$('menu-toggle'),nav=$('atlas-nav');
if(menu&&nav){
 const narrow=matchMedia('(max-width: 760px)'),more=nav.querySelector('.more-menu');
 const close=()=>{menu.setAttribute('aria-expanded','false');nav.classList.remove('menu-open');if(more)more.open=false;};
 menu.hidden=false;nav.classList.add('nav-enhanced');close();
 menu.addEventListener('click',()=>{if(menu.getAttribute('aria-expanded')==='true')close();else{menu.setAttribute('aria-expanded','true');nav.classList.add('menu-open');}});
 narrow.addEventListener('change',close);
 document.addEventListener('keydown',e=>{if(e.key==='Escape'){if(nav.querySelector('[data-nav-panel]:not([hidden])')||document.getElementById('atlas-quick-dialog')?.open)return;if(more?.open){more.open=false;more.querySelector('summary').focus();}else if(narrow.matches&&menu.getAttribute('aria-expanded')==='true'){close();menu.focus();}}});
 document.addEventListener('click',e=>{if(more?.open&&!more.contains(e.target))more.open=false;});
}
function expireEvents(){
 for(const root of document.querySelectorAll('[data-reviewed-events]')){
  const entries=[...root.querySelectorAll('[data-event-end]')];
  for(const e of entries)e.hidden=!(Date.parse(e.dataset.eventEnd)>Date.now()&&Date.parse(e.dataset.eventExpiry)>Date.now());
  const empty=root.querySelector('[data-reviewed-empty]'),count=root.querySelector('[data-reviewed-count]');
  const visible=entries.filter(e=>!e.hidden).length;
  if(empty)empty.hidden=visible!==0;
  if(count)count.textContent=visible+' current listing'+(visible===1?'':'s');
 }
}
expireEvents();setInterval(expireEvents,60000);

if($('fx-data')){
 const {rates,date}=JSON.parse($('fx-data').dataset.json);
 const age=date?Date.now()-Date.parse(date+'T00:00:00Z'):Infinity, fresh=Number.isFinite(age)&&age>=-86400000&&age<4*86400000;
 if(!fresh&&date){document.querySelector('.tablewrap')?.setAttribute('hidden','');$('fx-fresh').textContent+=' — Older than the freshness limit or invalid; published-rate calculations and threshold checking are disabled.';}
 const num=v=>Number.isFinite(Number(v))&&String(v).trim()!==''&&Number(v)>0?Number(v):null;
 const fmt=new Intl.NumberFormat('en',{maximumFractionDigits:2,minimumFractionDigits:2});
 function calc(){const kind=$('fx-kind').value,manual=kind==='manual',amount=Number($('fx-amount').value);$('fx-manual-label').hidden=!manual;
  const rate=manual?num($('fx-manual').value):fresh?num(rates.find(r=>r.code===$('fx-code').value)?.[kind]):null;
  $('fx-result').textContent=rate!==null&&Number.isFinite(amount)&&amount>=0&&$('fx-amount').value!==''&&Number.isFinite(amount*rate)?fmt.format(amount*rate)+' ETB ('+(manual?'manual rate':date)+')':'Enter a valid amount and rate, or select a fresh available bank rate.';}
 ['fx-kind','fx-code','fx-amount','fx-manual'].forEach(id=>$(id).addEventListener('input',calc));calc();
 const key='esa-v3-local-threshold';
 let threshold=null;try{threshold=JSON.parse(localStorage.getItem(key)||'null')}catch{}
 if(threshold&&num(threshold.value)&&['USD','EUR','GBP','CAD','AED'].includes(threshold.code)){$('threshold-code').value=threshold.code;$('threshold-value').value=threshold.value;}else threshold=null;
 function check(){if(!threshold){$('threshold-result').textContent='No threshold saved.';return;}const rate=fresh?num(rates.find(r=>r.code===threshold.code)?.cash_buy):null;$('threshold-result').textContent=rate===null?'Threshold saved; no fresh bank rate to compare.':(rate>=threshold.value?'Threshold reached: ':'Threshold not reached: ')+threshold.code+' '+fmt.format(rate)+' ETB, source date '+date+'.';}
 $('threshold-save').addEventListener('click',()=>{const value=num($('threshold-value').value);if(value===null){$('threshold-result').textContent='Enter a positive numeric threshold.';return;}const pending={code:$('threshold-code').value,value};try{localStorage.setItem(key,JSON.stringify(pending));threshold=pending;check()}catch{$('threshold-result').textContent='Browser storage unavailable. Threshold was not saved.'}});
 $('threshold-clear').addEventListener('click',()=>{try{localStorage.removeItem(key);threshold=null;$('threshold-value').value='';check()}catch{$('threshold-result').textContent='Browser storage unavailable.'}});check();
}
if($('submit-form')){
 const form=$('submit-form');let prepared=null;
 form.addEventListener('input',()=>{prepared=null;$('submission-draft').hidden=true;$('submit-status').textContent='';});
 $('copy-submission').addEventListener('click',async()=>{
  if(!prepared)return;
  try{await navigator.clipboard.writeText($('submission-message').value);$('submit-status').textContent='Message copied. Open your email app, paste and send.'}
  catch{$('submission-message').focus();$('submission-message').select();$('submit-status').textContent='Select and copy the prepared message manually.'}
 });
 $('download-submission').addEventListener('click',()=>{
  if(!prepared)return;
  const blob=new Blob([JSON.stringify(prepared,null,2)],{type:'application/json'}),url=URL.createObjectURL(blob),a=document.createElement('a');
  a.href=url;a.download='ethio-sound-atlas-submission.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
  $('submit-status').textContent='Optional JSON file downloaded. The submission has not been sent.';
 });

 form.addEventListener('submit',e=>{
 e.preventDefault();
 const fd=new FormData(form),field=k=>String(fd.get(k)||'').trim(),data={type:field('type'),title:field('title'),source:field('source'),event_details:field('event_details'),tickets:field('tickets'),notes:field('notes')};
 const valid=v=>{try{const u=new URL(v);return v.length<=1000&&!/[\u0000-\u0020\u007f\\]/.test(v)&&u.protocol==='https:'&&!u.username&&!u.password&&!u.port&&/^([a-z0-9-]+\.)+[a-z][a-z0-9-]*$/.test(u.hostname)&&!(/\.(local|localhost|internal|lan|home|test|invalid|onion|arpa)$/.test(u.hostname))}catch{return false}};
 const textOK=(v,n)=>v.length<=n&&!/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f\u202a-\u202e\u2066-\u2069]/.test(v);
 if(!['Event','Artist','Recording','Film','Fashion','Broadcast','Announcement','Correction','Other'].includes(data.type)||!data.title||!data.notes||!textOK(data.title,180)||!textOK(data.event_details,240)||!textOK(data.notes,1600)||!fd.get('confirm')||!valid(data.source)||(data.tickets&&!valid(data.tickets))){prepared=null;$('submission-draft').hidden=true;$('submit-status').textContent='Check the required fields, limits and public HTTPS links.';return}
 prepared={schema:'esa-submission-v1',status:'pending',created_at:new Date().toISOString(),...data};
 $('submission-message').value=['Ethio Sound Atlas submission','Type: '+data.type,'Title: '+data.title,'Official source: '+data.source,'Event details: '+(data.event_details||'Not provided'),'Tickets: '+(data.tickets||'Not provided'),'Notes: '+data.notes].join('\n');
 $('submission-draft').hidden=false;$('submit-status').textContent='Message prepared. Copy it into an email to Atlas and send it yourself.';
 $('submission-message').focus();

 });
 form.querySelector('button[type=submit]').disabled=false;
}
for(const ticker of document.querySelectorAll('[data-ticker]')){
 const pause=ticker.parentElement.querySelector('[data-pause]');
 if(!pause)continue;
 let stopped=matchMedia('(prefers-reduced-motion: reduce)').matches, hovering=false, focused=false,last=0,position=0;
 function show(){pause.textContent=stopped?'Play':'Pause';pause.setAttribute('aria-pressed',String(stopped));pause.setAttribute('aria-label',stopped?'Resume scrolling ticker':'Pause scrolling ticker')}
 pause.addEventListener('click',()=>{stopped=!stopped;position=ticker.scrollLeft;show()});
 ticker.addEventListener('pointerenter',()=>hovering=true);ticker.addEventListener('pointerleave',()=>{hovering=false;position=ticker.scrollLeft});
 ticker.addEventListener('focusin',()=>focused=true);ticker.addEventListener('focusout',()=>{focused=false;position=ticker.scrollLeft});
 function tick(t){if(!stopped&&!hovering&&!focused&&!document.hidden&&last){position+=Math.min(t-last,50)*.038;const end=ticker.scrollWidth-ticker.clientWidth;if(end>0){if(position>=end)position=0;ticker.scrollLeft=position;}}last=t;requestAnimationFrame(tick)}
 show();requestAnimationFrame(tick);
}
function expire(){
 for(const e of document.querySelectorAll('[data-news-date]'))if(!Number.isFinite(Date.parse(e.dataset.newsDate))||Date.now()-Date.parse(e.dataset.newsDate)>30*86400000)e.hidden=true;
 for(const e of document.querySelectorAll('[data-broadcast-date]')){
  const expiry=Date.parse(e.dataset.broadcastDate+'T00:00:00Z')+2*86400000;
  if(!Number.isFinite(expiry)||expiry<=Date.now())e.hidden=true;
 }
 const list=document.querySelector('[data-watch-list]'),empty=document.querySelector('[data-watch-empty]');
 if(list&&empty)empty.hidden=!!list.querySelector('[data-broadcast-date]:not([hidden])');
 for(const e of document.querySelectorAll('[data-quote-expiry]')){
  const expiry=Date.parse(e.dataset.quoteExpiry);
  if(!Number.isFinite(expiry)||expiry<=Date.now()){
   e.querySelector('strong').textContent='Check source ↗';
   e.querySelector('[data-change]')?.setAttribute('hidden','');
  }
 }
}
expire();setInterval(expire,60000);
const watchRegion=$('watch-region');
if(watchRegion){
 function region(){for(const node of document.querySelectorAll('[data-us]'))node.hidden=watchRegion.value!=='US';for(const node of document.querySelectorAll('[data-int]'))node.hidden=watchRegion.value==='US'}
 watchRegion.addEventListener('change',region);region();
 for(const card of document.querySelectorAll('.watch-card')){
  const start=Date.parse(card.dataset.start||''),local=card.querySelector('[data-local-time]'),state=card.querySelector('[data-schedule-status]');
  if(local&&Number.isFinite(start))local.textContent='Your local time: '+new Intl.DateTimeFormat(undefined,{dateStyle:'full',timeStyle:'short'}).format(start);
  if(state&&Number.isFinite(start)&&start<=Date.now())state.textContent='Scheduled start has passed. Check the official source for live or replay status.';
  const btn=card.querySelector('[data-calendar]');
  if(!btn)continue;
  btn.disabled=false;
  btn.addEventListener('click',()=>{
   if(card.hidden)return;
   const date=card.dataset.broadcastDate, title=card.dataset.title;
   if(!/^\d{4}-\d{2}-\d{2}$/.test(date)||!title||/[\r\n]/.test(title))return;
   const esc=s=>String(s).replace(/\\/g,'\\\\').replace(/;/g,'\\;').replace(/,/g,'\\,').replace(/[\r\n]+/g,' ');
   const icalTime=d=>new Date(d).toISOString().replace(/[-:]/g,'').replace(/\.\d{3}Z$/,'Z');
   const dt=Number.isFinite(start)?'DTSTART:'+icalTime(start):'DTSTART;VALUE=DATE:'+date.replace(/-/g,'');
   const text=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Ethio Sound Atlas//Broadcast calendar//EN','BEGIN:VEVENT','UID:'+date+'-'+title.toLowerCase().replace(/[^a-z0-9]+/g,'-')+'@ethiosoundatlas.com','DTSTAMP:'+icalTime(Date.now()),dt,'SUMMARY:'+esc(title),'DESCRIPTION:Check the official broadcaster for updated schedule and territory availability.','URL:'+card.dataset.source,'END:VEVENT','END:VCALENDAR',''].join('\r\n');
   const url=URL.createObjectURL(new Blob([text],{type:'text/calendar;charset=utf-8'})),a=document.createElement('a');
   a.href=url;a.download='ethio-sound-atlas-event.ics';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
  });
 }
}

// Latest music pilot: nothing contacts Cloudflare until the user agrees.
// No visitor-controlled upstream URLs, cookies, persistence, or injected HTML.
if ($('latest-load')) {
 const FEED='https://atlas-music-feed.ethiosoundatlas.workers.dev/latest';
 const SOURCE_NAMES=new Map([
  ['UCeBWIR6qAv2itoiDWO4FHow','Nahom Records'],
  ['UCiu1YzJ2yO1Df8XhWEmANFw','Mastewal Eyayu'],
  ['UCyvGWLn_pitjjpqJyfEHKAg','Mesfin Gutu'],
  ['UCW_7ra6eKI7trb-bAzGjEQg','Kibrom Birhane']
 ]);
 const load=$('latest-load'),refresh=$('latest-refresh'),section=$('latest-feed'),status=$('latest-status'),
  checkedLabel=$('latest-checked'),controls=$('latest-controls'),search=$('latest-search'),
  channel=$('latest-channel'),list=$('latest-items'),empty=$('latest-empty');
 const DAY=86400000,DELAY=8*3600000,MAX_BYTES=128*1024;
 const fmt=new Intl.DateTimeFormat(undefined,{dateStyle:'medium',timeStyle:'short'});
 let snapshot=null,agreed=false,busy=false,lastAttempt=0;
 const dateValue=v=>typeof v==='string'&&/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(v)?Date.parse(v):NaN;
 const normalize=s=>s.normalize('NFKC').toLowerCase().trim();
 const text=(tag,value,classes)=>{const node=document.createElement(tag);node.textContent=value;if(classes)node.className=classes;return node;};
 function setStatus(message,state='ok'){status.textContent=message;status.dataset.state=state;}
 function discard(message){
  snapshot=null;list.replaceChildren();controls.hidden=true;empty.hidden=true;checkedLabel.textContent='';
  setStatus(message,'error');
 }
 function parseSnapshot(data){
  const now=Date.now(),checked=dateValue(data?.checked_at),expires=dateValue(data?.expires_at);
  if(data?.schema_version!==1||!['ok','delayed'].includes(data?.status)||data.source!=='YouTube'||
   !Number.isFinite(checked)||checked>now+60000||expires!==checked+DAY||expires<=now||
   !Array.isArray(data.items)||data.items.length>24)throw Error('Snapshot unavailable or invalid');
  const seen=new Set(),items=[];
  for(const item of data.items){
   const name=SOURCE_NAMES.get(item?.channel_id),id=item?.video_id,title=item?.title,published=dateValue(item?.published_at);
   if(!name||item.channel!==name||typeof id!=='string'||!/^[A-Za-z0-9_-]{11}$/.test(id)||seen.has(id)||
    typeof title!=='string'||!title.trim()||title.length>500||/[\u0000-\u001f\u007f]/.test(title)||
    !Number.isFinite(published)||published>checked||published<checked-30*DAY||
    item.url!=='https://www.youtube.com/watch?v='+id)throw Error('Invalid item');
   seen.add(id);items.push({id,channel_id:item.channel_id,name,title,published});
  }
  items.sort((a,b)=>b.published-a.published);
  return {checked,expires,items};
 }
 function render(){
  if(!snapshot)return;
  const now=Date.now();
  if(now>=snapshot.expires){discard('The last metadata snapshot expired. Check for updates or visit the selected channels directly.');return;}
  const delayed=now-snapshot.checked>DELAY;
  checkedLabel.textContent='Metadata checked '+fmt.format(snapshot.checked)+' (your local time).';
  const q=normalize(search.value.slice(0,200));
  const recent=snapshot.items.filter(i=>i.published>=now-30*DAY);
  const visible=recent.filter(i=>(!channel.value||i.channel_id===channel.value)&&normalize(i.title+' '+i.name).includes(q));
  const count=visible.length+' of '+recent.length+' available uploads.';
  setStatus(delayed?'Refresh delayed. Showing the last unexpired snapshot. '+count:count,delayed?'delayed':'ok');
  const fragment=document.createDocumentFragment();
  for(const item of visible){
   const card=document.createElement('article');card.className='card latest-upload';
   card.append(text('span',item.name+' · YouTube','pill'));
   const title=text('h3',item.title);title.dir='auto';card.append(title);
   const date=text('p','Video published: '+new Intl.DateTimeFormat(undefined,{dateStyle:'medium'}).format(item.published));card.append(date);
   const actions=document.createElement('div');actions.className='actions';
   const link=text('a','Watch on YouTube ↗','btn secondary small');link.href='https://www.youtube.com/watch?v='+item.id;
   link.target='_blank';link.rel='noopener noreferrer';link.referrerPolicy='no-referrer';
   actions.append(link);card.append(actions);fragment.append(card);
  }
  list.replaceChildren(fragment);controls.hidden=false;empty.hidden=visible.length!==0;
  empty.textContent=recent.length?'No uploads match these filters.':'No eligible recent uploads were found in the current snapshot.';
 }
 async function requestSnapshot(){
  if(!agreed||busy)return;
  busy=true;lastAttempt=Date.now();refresh.disabled=true;load.disabled=true;
  section.hidden=false;setStatus('Checking the cached music feed…');
  const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),12000);
  try{
   const reply=await fetch(FEED,{method:'GET',credentials:'omit',cache:'no-store',redirect:'error',referrerPolicy:'no-referrer',signal:controller.signal});
   if(!reply.ok||!reply.body||!/^application\/json(?:;|$)/i.test(reply.headers.get('content-type')||''))throw Error('Feed not available');
   const reader=reply.body.getReader(),decoder=new TextDecoder('utf-8',{fatal:true});
   let size=0,raw='';
   try{for(;;){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;
    if(size>MAX_BYTES){await reader.cancel();throw Error('Feed too large');}raw+=decoder.decode(value,{stream:true});}raw+=decoder.decode();}
   finally{reader.releaseLock();}
   snapshot=parseSnapshot(JSON.parse(raw));render();
  }catch{discard('The music feed is currently unavailable. Try again later or visit the selected channels below.');}
  finally{clearTimeout(timer);busy=false;refresh.disabled=false;load.disabled=false;}
 }
 load.disabled=false;
 load.addEventListener('click',()=>{agreed=true;load.textContent='Reload uploads';requestSnapshot();});
 refresh.addEventListener('click',requestSnapshot);
 search.addEventListener('input',render);channel.addEventListener('change',render);
 // After consent, request only the existing cached snapshot, at most every 30 minutes while visible.
 // The Worker handles upstream metadata checks. Never load or fetch recordings here.
 function refreshVisible(){if(snapshot)render();if(agreed&&!document.hidden&&!busy&&Date.now()-lastAttempt>=30*60000)requestSnapshot();}
 setInterval(refreshVisible,60000);
 document.addEventListener('visibilitychange',()=>{if(!document.hidden)refreshVisible();});
}

// Clock and Ethiopian calendar: no geolocation, network, storage or remote data.
// Explicitly verify calendar support; never show Gregorian dates as Ethiopian.
(function atlasClock(){
 const header=document.getElementById('atlas-header-clock');
 const grid=document.getElementById('clock-grid');
 if(!header&&!grid)return;
 const zones=new Set(['Africa/Addis_Ababa','America/New_York','Europe/London','Asia/Dubai','America/Toronto','Africa/Nairobi']);
 const addis='Africa/Addis_Ababa';
 const format=document.getElementById('clock-format'),formatField=document.getElementById('clock-format-field');
 const status=document.getElementById('clock-status'),ethiopic=document.getElementById('ethiopic-date'),native=document.getElementById('ethiopic-native'),gregorian=document.getElementById('gregorian-date');
 let clockFormatters=[],headerFormatter,gregorianFormat,ethiopicFormat,ethiopicNumeric;
 const makeTime=(zone,hour12,seconds=false)=>new Intl.DateTimeFormat('en-US',{timeZone:zone,hour:'numeric',minute:'2-digit',...(seconds?{second:'2-digit'}:{}),...(hour12?{hour12:true}:{hourCycle:'h23'})});
 const makeDate=zone=>new Intl.DateTimeFormat('en-US',{timeZone:zone,weekday:'short',month:'short',day:'numeric',year:'numeric'});
 // Traditional Ethiopic numerals for days and the calendar years 1–9999.
 function geez(n){
  if(!Number.isInteger(n)||n<1||n>9999)return '';
  const unit='፩፪፫፬፭፮፯፰፱',tens='፲፳፴፵፶፷፸፹፺';
  const low=v=>(v>=10?tens[Math.floor(v/10)-1]:'')+(v%10?unit[v%10-1]:'');
  return (n>=100?(Math.floor(n/100)===1?'':low(Math.floor(n/100)))+'፻':'')+low(n%100);
 }
 const months=['መስከረም','ጥቅምት','ኅዳር','ታኅሣሥ','ጥር','የካቲት','መጋቢት','ሚያዝያ','ግንቦት','ሰኔ','ሐምሌ','ነሐሴ','ጳጉሜን'];
 const weekdays={Monday:'ሰኞ',Tuesday:'ማክሰኞ',Wednesday:'ረቡዕ',Thursday:'ሐሙስ',Friday:'ዓርብ',Saturday:'ቅዳሜ',Sunday:'እሑድ'};

 function calendarFormat(locale){
  const f=new Intl.DateTimeFormat(locale,{calendar:'ethiopic',timeZone:addis,year:'numeric',month:'long',day:'numeric',numberingSystem:'latn'});
  return f.resolvedOptions().calendar==='ethiopic'?f:null;
 }
 function offsetFormat(zone){
  try{return new Intl.DateTimeFormat('en-US',{timeZone:zone,timeZoneName:'shortOffset'})}
  catch{return new Intl.DateTimeFormat('en-US',{timeZone:zone,timeZoneName:'short'})}
 }
 function configure(){
  if(!grid)return;
  const hour12=format.value!=='24';
  clockFormatters=[...grid.querySelectorAll('[data-clock-zone]')].map(card=>{
   const zone=card.dataset.clockZone;
   if(!zones.has(zone))throw Error('Unknown clock zone');
   return {card,time:makeTime(zone,hour12,true),date:makeDate(zone),offset:offsetFormat(zone)};
  });
 }
 function renderCalendar(now){
  gregorian.textContent=gregorianFormat.format(now);
  if(!ethiopicFormat){ethiopic.textContent='Ethiopian calendar unavailable on this browser';native.hidden=true;return}
  const parts=ethiopicFormat.formatToParts(now);
  const part=type=>parts.find(x=>x.type===type)?.value;
  const month=part('month'),day=part('day'),year=part('year');
  ethiopic.textContent=month&&day&&year?month+' '+day+', '+year+' E.C.':'Ethiopian calendar unavailable on this browser';
  const numeric=ethiopicNumeric?.formatToParts(now)||[];
  const m=Number(numeric.find(p=>p.type==='month')?.value),w=weekdays[numeric.find(p=>p.type==='weekday')?.value];
  const d=geez(Number(day)),y=geez(Number(year));
  if(w&&months[m-1]&&d&&y){native.textContent=w+'፣ '+months[m-1]+' '+d+' '+y+' ዓ.ም.';native.hidden=false;}else native.hidden=true;
 }
 function render(){
  const now=new Date();
  if(!Number.isFinite(now.getTime()))throw Error('Invalid device time');
  if(header&&headerFormatter){header.textContent='Addis '+headerFormatter.format(now);header.dateTime=now.toISOString();header.hidden=false;}
  if(!grid)return;
  for(const {card,time,date,offset} of clockFormatters){
   const t=card.querySelector('[data-clock-time]');t.textContent=time.format(now);t.dateTime=now.toISOString();
   card.querySelector('[data-clock-date]').textContent=date.format(now);
   card.querySelector('[data-clock-offset]').textContent=offset.formatToParts(now).find(x=>x.type==='timeZoneName')?.value||'Local time';
  }
  renderCalendar(now);
 }
 function fail(){
  if(header)header.hidden=true;
  if(grid){grid.hidden=true;formatField.hidden=true;status.hidden=false;status.textContent='Current time could not be displayed. Check your browser and device clock.';ethiopic.textContent='Unavailable';native.hidden=true;gregorian.textContent='Unavailable';}
 }
 try{
  if(header)headerFormatter=makeTime(addis,true);
  if(grid){
   gregorianFormat=new Intl.DateTimeFormat('en-US',{timeZone:addis,calendar:'gregory',weekday:'long',month:'long',day:'numeric',year:'numeric'});
   try{ethiopicFormat=calendarFormat('en-US');ethiopicNumeric=new Intl.DateTimeFormat('en-US',{calendar:'ethiopic',timeZone:addis,year:'numeric',month:'numeric',day:'numeric',weekday:'long',numberingSystem:'latn'});if(ethiopicNumeric.resolvedOptions().calendar!=='ethiopic')ethiopicNumeric=null;}catch{ethiopicFormat=null;ethiopicNumeric=null;}
   configure();grid.hidden=false;formatField.hidden=false;status.hidden=true;
   format.addEventListener('change',()=>{try{configure();render()}catch{fail()}});
  }
  render();setInterval(()=>{try{render()}catch{fail()}},grid?1000:15000);
 }catch{fail()}
})();

// Calendar month navigator. Derive month length and weekdays from the browser's
// calendar implementation, including the Ethiopian 13th month and leap day.
(function atlasCalendarMonth(){
 const panel=document.getElementById('calendar-month-controls');
 if(!panel)return;
 const fallback=document.getElementById('calendar-month-fallback');
 const title=document.getElementById('calendar-month-title'),body=document.getElementById('calendar-month-body');
 const eth=document.getElementById('calendar-ethiopic'),greg=document.getElementById('calendar-gregorian');
 const prev=document.getElementById('calendar-prev'),next=document.getElementById('calendar-next'),reset=document.getElementById('calendar-return-today');
 const DAY=86400000,zone='Africa/Addis_Ababa';
 let mode='ethiopic',anchor,lastToday,follow=true;
 try{
  const formatters={};
  function create(calendar){return new Intl.DateTimeFormat('en-US',{timeZone:zone,calendar,numberingSystem:'latn',year:'numeric',month:'long',day:'numeric'});}
  formatters.gregory=create('gregory');
  try{const f=create('ethiopic');if(f.resolvedOptions().calendar==='ethiopic')formatters.ethiopic=f;}catch{}
  if(!formatters.ethiopic){mode='gregory';eth.disabled=true;eth.title='Ethiopian calendar unavailable in this browser';}
  const dayformat=new Intl.DateTimeFormat('en-US',{timeZone:zone,calendar:'gregory',numberingSystem:'latn',year:'numeric',month:'numeric',day:'numeric'});
  const parts=(formatter,ms)=>Object.fromEntries(formatter.formatToParts(new Date(ms)).filter(p=>p.type!=='literal').map(p=>[p.type,p.value]));
  function today(){const d=parts(dayformat,Date.now());return Date.UTC(Number(d.year),Number(d.month)-1,Number(d.day),12);}
  const monthStart=ms=>ms-(Number(parts(formatters[mode],ms).day)-1)*DAY;
  function build(){
   const t=today();lastToday=t;
   const start=monthStart(anchor),first=parts(formatters[mode],start);
   if(first.day!=='1')throw Error('Unsupported calendar month');
   let total=1;
   while(total<=31&&Number(parts(formatters[mode],start+total*DAY).day)!==1)total++;
   if(total<5||total>31)throw Error('Unsupported month length');
   title.textContent=first.month+' '+first.year+(mode==='ethiopic'?' E.C.':'');
   eth.setAttribute('aria-pressed',String(mode==='ethiopic'));greg.setAttribute('aria-pressed',String(mode==='gregory'));
   const offset=(new Date(start).getUTCDay()+6)%7;
   const weeks=Math.ceil((offset+total)/7),rows=[];
   for(let w=0;w<weeks;w++){
    const tr=document.createElement('tr');
    for(let col=0;col<7;col++){
     const td=document.createElement('td'),n=w*7+col-offset+1;
     if(n>=1&&n<=total){
      const ms=start+(n-1)*DAY,pill=document.createElement('span');
      pill.className='calendar-day-pill';pill.textContent=String(n);
      pill.setAttribute('aria-label',formatters[mode].format(new Date(ms)));
      if(ms===t)pill.setAttribute('aria-current','date');
      td.append(pill);
     }
     tr.append(td);
    }
    rows.push(tr);
   }
   body.replaceChildren(...rows);
   return {start,total};
  }
  function change(nextMode){if(!formatters[nextMode])return;mode=nextMode;follow=true;anchor=today();build();}
  function navigate(dir){const {start,total}=build();anchor=dir<0?start-DAY:start+total*DAY;follow=false;build();}
  eth.addEventListener('click',()=>change('ethiopic'));greg.addEventListener('click',()=>change('gregory'));
  prev.addEventListener('click',()=>navigate(-1));next.addEventListener('click',()=>navigate(1));
  reset.addEventListener('click',()=>{anchor=today();follow=true;build();});
  anchor=today();build();
  panel.hidden=false;fallback.hidden=true;
  setInterval(()=>{const t=today();if(t!==lastToday){if(follow)anchor=t;build();}},15000);
 }catch{panel.hidden=true;fallback.hidden=false;fallback.textContent='Month view unavailable in this browser. The current date remains above.';}
})();

// Local photo galleries. Only the photographs rotate; city clocks remain in
// place. Manual navigation works even when motion is paused.
(function atlasCityPhotos(){
 const toggle=document.getElementById('clock-photo-toggle'),grid=document.getElementById('clock-grid');
 if(!toggle||!grid)return;
 const reduce=typeof matchMedia==='function'?matchMedia('(prefers-reduced-motion: reduce)'):null;
 const dialog=document.getElementById('atlas-city-photo-dialog'),dialogImg=document.getElementById('photo-dialog-image');
 let enlarged=null,paused=Boolean(reduce?.matches),cursor=0;
 function load(slide){const img=slide?.querySelector('img');if(img?.dataset.photoSrc&&!img.getAttribute('src'))img.src=img.dataset.photoSrc;return img;}
 function updateDialog(g){
  if(!dialog?.open||!dialogImg)return;
  const slide=g.slides[g.index],image=load(slide);
  if(!image)return;
  dialogImg.src=image.getAttribute('src');dialogImg.alt=image.alt;
  document.getElementById('photo-dialog-title').textContent=g.card.querySelector('h3')?.textContent||'City photo';
  document.getElementById('photo-dialog-caption').textContent=slide.querySelector('figcaption')?.textContent||'';
  document.getElementById('photo-dialog-count').textContent=(g.index+1)+' / '+g.slides.length;
 }
 const galleries=[...grid.querySelectorAll('[data-city-gallery]')].map(card=>({
  card,slides:[...card.querySelectorAll('[data-photo-slide]')],controls:card.querySelector('[data-photo-controls]'),
  prev:card.querySelector('[data-photo-prev]'),next:card.querySelector('[data-photo-next]'),count:card.querySelector('[data-photo-count]'),
  index:0,hover:false,focus:false,holdUntil:0
 })).filter(g=>g.slides.length>1&&g.controls&&g.prev&&g.next&&g.count);
 if(!galleries.length)return;
 function show(g,index){g.index=(index+g.slides.length)%g.slides.length;
  load(g.slides[g.index]);load(g.slides[(g.index+1)%g.slides.length]);
  g.slides.forEach((slide,i)=>{slide.classList.toggle('is-active',i===g.index);slide.setAttribute('aria-hidden',String(i!==g.index));});
  g.count.textContent=(g.index+1)+' / '+g.slides.length;if(enlarged===g)updateDialog(g);
 }
 function state(){toggle.textContent=paused?'Play photos':'Pause photos';toggle.setAttribute('aria-label',paused?'Resume rotating city photos':'Pause rotating city photos');}
 for(const g of galleries){
  const manual=dir=>{show(g,g.index+dir);g.holdUntil=Date.now()+15000;};
  g.prev.addEventListener('click',()=>manual(-1));g.next.addEventListener('click',()=>manual(1));
  g.card.addEventListener('pointerenter',e=>{if(e.pointerType==='mouse')g.hover=true;});
  g.card.addEventListener('pointerleave',()=>{g.hover=false;});
  g.card.addEventListener('focusin',()=>{g.focus=true;});
  g.card.addEventListener('focusout',e=>{if(!g.card.contains(e.relatedTarget))g.focus=false;});
  show(g,g.slides.length>2?Math.floor(Math.random()*g.slides.length):0);g.controls.hidden=false;
  const expand=g.card.querySelector('[data-photo-expand]');
  if(expand&&dialog&&typeof dialog.showModal==='function')expand.addEventListener('click',()=>{enlarged=g;dialog.showModal();updateDialog(g);});
  else if(expand)expand.hidden=true;
 }
 if(dialog&&dialogImg){
  document.getElementById('photo-dialog-close').addEventListener('click',()=>dialog.close());
  document.getElementById('photo-dialog-prev').addEventListener('click',()=>{if(enlarged)show(enlarged,enlarged.index-1);});
  document.getElementById('photo-dialog-next').addEventListener('click',()=>{if(enlarged)show(enlarged,enlarged.index+1);});
  dialog.addEventListener('close',()=>{if(enlarged){enlarged.holdUntil=Date.now()+15000;enlarged.card.querySelector('[data-photo-expand]')?.focus();}enlarged=null;dialogImg.removeAttribute('src');});
 }
 toggle.hidden=false;state();
 toggle.addEventListener('click',()=>{paused=!paused;state();});
 reduce?.addEventListener?.('change',e=>{if(e.matches){paused=true;state();}});
 setInterval(()=>{
  if(paused||document.hidden||grid.hidden||dialog?.open)return;
  const g=galleries[cursor++%galleries.length];
  if(!g.hover&&!g.focus&&Date.now()>=g.holdUntil)show(g,g.index+1);
 },1800);
})();

// Market source ticker: continuous motion, no network calls or invented quotes.
// Manual controls, touch/keyboard interaction and reduced motion pause movement.
(function marketPreview(){
 const bar=document.getElementById('market-preview'),list=document.getElementById('market-preview-quotes'),button=document.getElementById('market-preview-toggle');
 if(!bar||!list||!button)return;
 const controls=document.getElementById('atlas-market-rotation'),prev=document.getElementById('atlas-market-prev'),next=document.getElementById('atlas-market-next'),pause=document.getElementById('atlas-market-pause');
 button.hidden=false;
 const reduce=matchMedia('(prefers-reduced-motion: reduce)');
 let paused=reduce.matches,hover=false,focused=false,interacting=false,last=null,position=list.scrollLeft||0,applied=position;
 const sync=()=>{position=list.scrollLeft||0;applied=position;last=null;};
 const max=()=>Math.max(0,list.scrollWidth-list.clientWidth);
 button.addEventListener('click',()=>{
  const expanded=button.getAttribute('aria-expanded')==='true';
  list.hidden=expanded;
  if(controls)controls.hidden=expanded;
  if(expanded)bar.classList.add('market-preview-collapsed');else bar.classList.remove('market-preview-collapsed');
  button.setAttribute('aria-expanded',String(!expanded));button.textContent=expanded?'Show':'Hide';sync();
 });
 if(!controls||!prev||!next||!pause)return;
 const state=()=>{pause.textContent=paused?'Play':'Pause';pause.setAttribute('aria-label',paused?'Resume market ticker':'Pause market ticker');pause.setAttribute('aria-pressed',String(paused));};
 function move(dir){
  if(list.hidden||max()<2)return;
  const step=list.querySelector('.market-preview-quote')?.getBoundingClientRect().width||132;
  list.scrollLeft=dir>0?(list.scrollLeft>=max()-2?0:Math.min(max(),list.scrollLeft+step)):(list.scrollLeft<=2?max():Math.max(0,list.scrollLeft-step));sync();
 }
 controls.hidden=false;state();
 prev.addEventListener('click',()=>move(-1));next.addEventListener('click',()=>move(1));
 pause.addEventListener('click',()=>{paused=!paused;sync();state();});
 list.addEventListener('pointerenter',()=>{hover=true;sync();});list.addEventListener('pointerleave',()=>{hover=false;sync();});
 list.addEventListener('focusin',()=>{focused=true;sync();});list.addEventListener('focusout',e=>{if(!list.contains(e.relatedTarget)){focused=false;sync();}});
 list.addEventListener('pointerdown',()=>{interacting=true;sync();});
 document.addEventListener('pointerup',()=>{interacting=false;sync();});document.addEventListener('pointercancel',()=>{interacting=false;sync();});
 reduce.addEventListener?.('change',e=>{if(e.matches){paused=true;sync();state();}});
 function tick(t){
  const end=max(),actual=list.scrollLeft||0;
  if(Math.abs(actual-applied)>1){position=actual;applied=actual;last=t;}
  if(!paused&&!hover&&!focused&&!interacting&&!document.hidden&&!list.hidden&&end>2){
   if(last!==null){position+=Math.min(Math.max(t-last,0),50)*.040;if(position>end+1)position=0;list.scrollLeft=Math.min(end,position);applied=list.scrollLeft;}
  }else{position=actual;applied=actual;}
  last=t;requestAnimationFrame(tick);
 }
 requestAnimationFrame(tick);
})();
// V3.4 interface language pilot. Only tagged UI strings switch; the original
// article language remains untouched. Preference stays on the visitor's device.
(function atlasInterfaceLanguage(){
 const control=document.getElementById('atlas-interface-language');if(!control)return;
 const notice=document.getElementById('atlas-language-notice');
 const translated=Array.from(document.querySelectorAll('[data-am]')).map(el=>({el,en:el.textContent,am:el.dataset.am}));
 const key='esa-interface-language';
 function apply(value){const am=value==='am';control.value=am?'am':'en';
  for(const {el,en,am:label} of translated){el.textContent=am?label:en;el.lang=am?'am':'en';}
  if(notice)notice.hidden=!am;
  const search=document.querySelector('#atlas-search-form input');if(search){search.placeholder=am?'አርቲስቶችን፣ ሙዚቃን ወይም ባህልን ፈልግ':'Search artists, recordings or culture';search.lang=am?'am':'en';}
 }
 let saved='en';try{saved=localStorage.getItem(key)||'en'}catch{}
 if(!['en','am'].includes(saved))saved='en';
 control.disabled=false;apply(saved);
 control.addEventListener('change',()=>{apply(control.value);try{localStorage.setItem(key,control.value)}catch{}});
})();

// Contextual navigation: top-level anchors still navigate directly. Buttons
// disclose the supplementary menus; hover is enabled only on fine pointers.
(function atlasContextMenus(){
 const nav=document.getElementById('atlas-nav');if(!nav)return;
 const groups=Array.from(nav.querySelectorAll('[data-atlas-menu]')).map(root=>({root,button:root.querySelector('[data-nav-disclose]'),panel:root.querySelector('[data-nav-panel]')}));
 if(!groups.length||typeof matchMedia!=='function')return;
 const desktop=matchMedia('(min-width:761px) and (hover:hover) and (pointer:fine)');
 let active=null,timer;
 function cancel(){if(timer!==undefined){clearTimeout(timer);timer=undefined;}}
 function close(restore=false){
  cancel();if(!active)return;
  const n=active;active=null;n.button.setAttribute('aria-expanded','false');n.panel.hidden=true;n.root.classList.remove('flyout-active');
  if(restore)n.button.focus();
 }
 function open(n){cancel();if(active===n)return;close();active=n;n.panel.hidden=false;n.button.setAttribute('aria-expanded','true');n.root.classList.add('flyout-active');}
 function deferClose(n){cancel();timer=setTimeout(()=>{if(active===n&&!n.root.contains(document.activeElement))close();},300);}
 for(const n of groups){
  if(!n.button||!n.panel)continue;
  n.button.hidden=false;
  n.button.addEventListener('click',()=>active===n?close():open(n));
  n.root.addEventListener('pointerenter',e=>{if(desktop.matches&&e.pointerType==='mouse')open(n);});
  n.root.addEventListener('pointerleave',e=>{if(desktop.matches&&e.pointerType==='mouse')deferClose(n);});
  n.panel.addEventListener('pointerenter',cancel);
  n.panel.addEventListener('pointerleave',e=>{if(desktop.matches&&e.pointerType==='mouse')deferClose(n);});
 }
 nav.addEventListener('focusout',e=>{if(active&&!active.root.contains(e.relatedTarget))close();});
 document.addEventListener('click',e=>{if(active&&!active.root.contains(e.target))close();});
 document.addEventListener('keydown',e=>{if(e.key==='Escape'&&active){close(true);}});
 const mobile=document.getElementById('menu-toggle');mobile?.addEventListener('click',()=>{if(mobile.getAttribute('aria-expanded')==='false')close();});
 desktop.addEventListener?.('change',()=>close());
})();

// Fast local catalog suggestions. All result labels are rendered as text and
// every destination is restricted to a known relative HTML page and optional q.
// In-page playback is restricted to the reviewed, build-generated index.
// Public discovery metadata can never create a player by itself.
const AtlasPlayback=(()=>{
 const dialog=document.getElementById('atlas-playback-dialog');
 const entries=typeof ATLAS_PLAYBACK_INDEX==='undefined'?[]:ATLAS_PLAYBACK_INDEX;
 const idPattern=/^[a-z0-9]+(?:-[a-z0-9]+)*$/;
 const types={mp3:['audio','audio/mpeg'],wav:['audio','audio/wav'],ogg:['audio','audio/ogg'],m4a:['audio','audio/mp4'],mp4:['video','video/mp4'],webm:['video','video/webm']};
 const byId=new Map(),byPath=new Map(),byVideo=new Map();
 for(const e of entries){
  if(!e||typeof e.id!=='string'||!idPattern.test(e.id)||e.id.length>64||typeof e.title!=='string'||typeof e.creator!=='string'||e.path!=='media.html#media-'+e.id||byId.has(e.id)||!(e.recording===null||/^recording-[a-z0-9-]+\.html$/.test(e.recording)))continue;
  if(e.transport==='local'){
   const ext=typeof e.src==='string'?e.src.split('.').at(-1):'',type=types[ext];
   if(!type||type[0]!==e.kind||type[1]!==e.mime||e.src!=='atlas-media-'+e.id+'.'+ext||(e.captions!==null&&(e.kind!=='video'||e.captions?.src!=='atlas-media-'+e.id+'.vtt'||!/^([a-z]{2,3})(-[A-Z]{2})?$/.test(e.captions?.language))))continue;
  }else if(e.transport==='embed'){
   if(e.kind!=='video'||e.recording!==null||!/^[A-Za-z0-9_-]{11}$/.test(e.video_id))continue;
   byVideo.set(e.video_id,e);
  }else continue;
  byId.set(e.id,e);
  for(const path of [e.path,e.recording].filter(Boolean)){if(!byPath.has(path))byPath.set(path,[]);byPath.get(path).push(e);}
 }
 if(!dialog||typeof dialog.showModal!=='function')return {addFor(){},byVideo(){return null}};
 const title=document.getElementById('atlas-playback-title'),credit=document.getElementById('atlas-playback-credit'),body=document.getElementById('atlas-playback-body'),close=document.getElementById('atlas-playback-close'),status=document.getElementById('atlas-playback-status');
 if(!title||!credit||!body||!close||!status)return {addFor(){},byVideo(){return null}};
 let active=null,lastButton=null,player=null;
 const stop=()=>{if(player){if(player.localName==='audio'||player.localName==='video'){player.pause();player.removeAttribute('src');player.load();}player.remove();player=null;}body.replaceChildren();status.textContent='';active=null;};
 const button=(entry,label)=>{const b=document.createElement('button');b.className='btn small atlas-play-action';b.type='button';b.dataset.playbackId=entry.id;b.textContent=label||(entry.kind==='audio'?'Listen':'Watch');b.setAttribute('aria-label',b.textContent+' '+entry.title+' on Atlas');return b;};
 function addFor(container,path){
  for(const e of byPath.get(path)||[]){if(Array.from(container.querySelectorAll('[data-playback-id]')).some(b=>b.dataset.playbackId===e.id))continue;container.append(button(e));}
 }
 function open(entry,trigger){
  stop();lastButton=trigger;
  const quick=document.getElementById('atlas-quick-dialog');
  if(quick?.open)quick.close();
  for(const other of document.querySelectorAll('audio,video'))other.pause();
  title.textContent=entry.title;credit.textContent=entry.creator;active=entry;
  if(entry.transport==='local'){
   player=document.createElement(entry.kind);player.controls=true;player.preload='metadata';player.src=entry.src;player.setAttribute('aria-label',entry.title);
   if(entry.kind==='video'){player.playsInline=true;if(entry.captions){const track=document.createElement('track');track.kind='captions';track.src=entry.captions.src;track.srclang=entry.captions.language;track.label='Captions';track.default=true;player.append(track);}}
   player.addEventListener('error',()=>{status.textContent='Playback unavailable in this browser. Please contact Atlas.';});
   body.append(player);
  }else{
   const note=document.createElement('p'),load=document.createElement('button'),source=document.createElement('a');
   note.textContent='This reviewed video plays using YouTube. Load it only if you agree to connect to YouTube; its own privacy terms apply.';
   load.type='button';load.className='btn';load.textContent='Load video';
   source.className='btn secondary small';source.textContent='Original source ↗';source.href='https://www.youtube.com/watch?v='+entry.video_id;source.target='_blank';source.rel='noopener noreferrer';
   load.addEventListener('click',()=>{if(active!==entry||player)return;const frame=document.createElement('iframe');frame.title=entry.title;frame.src='https://www.youtube-nocookie.com/embed/'+entry.video_id;frame.allowFullscreen=true;frame.allow='encrypted-media; picture-in-picture';frame.referrerPolicy='strict-origin-when-cross-origin';frame.className='atlas-video-frame';player=frame;load.replaceWith(frame);status.textContent='Use the video player controls to watch.';});
   body.append(note,load,source);
  }
  if(!dialog.open)dialog.showModal();close.focus();
 }
 close.addEventListener('click',()=>dialog.close());
 dialog.addEventListener('close',()=>{stop();if(lastButton?.isConnected&&lastButton.getClientRects().length)lastButton.focus();else document.getElementById('atlas-quick-search')?.focus();});
 document.addEventListener('click',e=>{const b=e.target.closest?.('[data-playback-id]');if(!b)return;const entry=byId.get(b.dataset.playbackId);if(!entry)return;e.preventDefault();open(entry,b);});
 for(const b of document.querySelectorAll('[data-playback-id]'))if(byId.has(b.dataset.playbackId))b.disabled=false;
 for(const card of document.querySelectorAll('.card.record')){
  const a=card.querySelector('a[href^="recording-"],a[href^="media.html#media-"]');if(a)addFor(card,a.getAttribute('href'));
 }
 for(const link of document.querySelectorAll('.artist-recording-links a[href^="recording-"]'))addFor(link.parentElement,link.getAttribute('href'));
 return {addFor,byVideo:id=>byVideo.get(id)||null,button};
})();

(function atlasQuickSearch(){
 const trigger=document.getElementById('atlas-quick-search'),dialog=document.getElementById('atlas-quick-dialog'),input=document.getElementById('atlas-quick-input'),list=document.getElementById('atlas-quick-results'),status=document.getElementById('atlas-quick-status'),all=document.getElementById('atlas-quick-all'),closer=document.getElementById('atlas-quick-close');
 if(!trigger||!dialog||!input||!list||!status||!all||!closer||typeof dialog.showModal!=='function'||typeof ATLAS_SEARCH_INDEX==='undefined')return;
 const filters=Array.from(dialog.querySelectorAll('[data-quick-kind]'));
 const norm=s=>String(s??'').normalize('NFKD').replace(/\p{M}/gu,'').toLowerCase().trim();
 const validKinds=new Set(['Artist','Music','Watch','Events','Culture','Community','Archive','Guide']);
 const validPath=/^(?:[a-z0-9-]+\.html(?:\?q=[A-Za-z0-9_%+.'’(),:;!~*\-]*)?|media\.html#media-[a-z0-9-]+)$/u;
 const items=ATLAS_SEARCH_INDEX.filter(x=>x&&validKinds.has(x.kind)&&typeof x.title==='string'&&typeof x.path==='string'&&validPath.test(x.path));
 const current=x=>!x.until||Date.parse(x.until+'T00:00:00Z')+2*86400000>Date.now();
 const labels={Artist:'Artist',Music:'Music',Watch:'Watch',Events:'Events',Culture:'Culture',Community:'Community',Archive:'Archive',Guide:'Guide'};
 let kind='All';
 function dest(path){if(document.body.dataset.atlasPreview==='true'){const url=new URL(path,'https://ethiosoundatlas.com/');const section={'/community.html':'#preview-community','/archive.html':'#preview-archive','/contact.html':'#preview-contact'}[url.pathname];return section||url.href;}return path;}
 function render(){
  const q=norm(input.value).slice(0,200),terms=q.split(/\s+/).filter(Boolean);
  const candidates=items.filter(x=>current(x)&&(kind==='All'||x.kind===kind)&&terms.every(t=>norm(x.title+' '+x.terms+' '+x.description).includes(t)));
  if(q)candidates.sort((a,b)=>Number(!norm(a.title).startsWith(q))-Number(!norm(b.title).startsWith(q))||Number(!norm(a.title).includes(q))-Number(!norm(b.title).includes(q)));
  const result=candidates.slice(0,10);list.replaceChildren();
  for(const item of result){
   const li=document.createElement('li'),a=document.createElement('a'),left=document.createElement('div'),name=document.createElement('strong'),desc=document.createElement('small'),tag=document.createElement('span');
   a.href=dest(item.path);name.textContent=item.title;desc.textContent=item.description;tag.textContent=labels[item.kind];tag.className='quick-kind';
   left.append(name,desc);a.append(left,tag);li.append(a);if(typeof AtlasPlayback!=='undefined')AtlasPlayback.addFor(li,item.path);list.append(li);
   a.addEventListener('click',()=>{if(dialog.open)dialog.close();});
  }
  status.textContent=q?(candidates.length?candidates.length+' matching '+(candidates.length===1?'entry':'entries')+' · showing '+result.length:'No matching entries. Try a different title or category.'):(result.length?'Explore '+(kind==='All'?'the catalog':kind.toLowerCase())+' · '+result.length+' suggestions':'No reviewed entries in this category yet.');
  all.href=dest('search.html'+(input.value.trim()?'?q='+encodeURIComponent(input.value.trim().slice(0,200)):''));
 }
 trigger.setAttribute('aria-haspopup','dialog');trigger.setAttribute('aria-controls',dialog.id);
 trigger.addEventListener('click',e=>{
  if(e.ctrlKey||e.metaKey||e.shiftKey||e.altKey)return;
  e.preventDefault();if(!dialog.open){dialog.showModal();render();input.focus();}
 });
 closer.addEventListener('click',()=>dialog.close());
 dialog.addEventListener('close',()=>trigger.focus());
 dialog.addEventListener('click',e=>{if(e.target===dialog){const b=dialog.getBoundingClientRect();if(e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom)dialog.close();}});
 input.addEventListener('input',render);
 input.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();location.assign(all.href);}if(e.key==='ArrowDown'){const first=list.querySelector('a');if(first){e.preventDefault();first.focus();}}});
 filters.forEach(b=>b.addEventListener('click',()=>{kind=b.dataset.quickKind;for(const f of filters)f.setAttribute('aria-pressed',String(f===b));render();}));
})();

// Native Atlas players: one active player, no autoplay, no third-party embeds.
(function atlasMediaPlayers(){
 const library=document.querySelector('[data-media-library],[data-recording-media]');if(!library)return;
 const players=Array.from(library.querySelectorAll('audio,video'));
 for(const player of players){
  player.addEventListener('play',()=>{for(const other of players)if(other!==player)other.pause();});
  const unavailable=()=>{const row=player.closest('.atlas-media-card');if(!row||row.querySelector('[data-playback-error]'))return;const p=document.createElement('p');p.dataset.playbackError='';p.className='notice';p.setAttribute('role','status');p.textContent='This file could not be played in your browser. Please contact Atlas if the problem persists.';player.after(p);};
  player.addEventListener('error',unavailable);
  for(const src of player.querySelectorAll('source'))src.addEventListener('error',unavailable);
 }
})();

// Local-only contributor preview. No upload endpoint, no localStorage, no
// third-party requests. Object URLs are revoked whenever preview is replaced.
(function atlasMediaSubmission(){
 const file=document.getElementById('media-local-file'),preview=document.getElementById('media-local-preview'),status=document.getElementById('media-local-status'),clear=document.getElementById('media-local-clear');
 const form=document.getElementById('media-contribution-form'),prepare=document.getElementById('media-prepare'),draft=document.getElementById('media-contribution-draft'),message=document.getElementById('media-contribution-message'),result=document.getElementById('media-contribution-status'),copy=document.getElementById('media-copy-draft'),email=document.getElementById('media-open-email');
 if(!file||!preview||!status||!clear||!form||!prepare||!draft||!message||!result||!copy||!email)return;
 const formats=new Map([['mp3','audio'],['m4a','audio'],['wav','audio'],['ogg','audio'],['mp4','video'],['webm','video']]);
 let objectURL=null,player=null,selected=null;
 const tidy=(v,n)=>String(v||'').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f\u202a-\u202e\u2066-\u2069]/gu,'').trim().slice(0,n);
 function invalidate(){draft.hidden=true;message.value='';result.textContent='';email.href='mailto:contact@ethiosoundatlas.com';}
 function dispose(){if(player){player.pause();player.removeAttribute('src');player.load();player=null;}if(objectURL){URL.revokeObjectURL(objectURL);objectURL=null;}selected=null;preview.replaceChildren();preview.hidden=true;clear.hidden=true;}
 function reset(){dispose();file.value='';status.textContent='No file selected.';invalidate();}
 file.addEventListener('change',()=>{
  dispose();invalidate();
  const f=file.files?.[0];if(!f){status.textContent='No file selected.';return;}
  const ext=f.name.split('.').at(-1).toLowerCase(),kind=formats.get(ext);
  if(!kind||f.size<1||f.size>20*1024*1024){status.textContent='Choose a supported audio or video file no larger than 20 MB.';file.value='';return;}
  // A device file is previewed only on explicit selection; the browser decodes it.
  try{
   objectURL=URL.createObjectURL(f);player=document.createElement(kind);player.controls=true;player.preload='metadata';if(kind==='video')player.playsInline=true;
   player.src=objectURL;player.setAttribute('aria-label','Private preview of '+tidy(f.name,120));player.addEventListener('error',()=>{status.textContent='Your browser could not play this file. Try another supported encoding.';});
   preview.append(player);preview.hidden=false;clear.hidden=false;selected={name:tidy(f.name,120),kind,size:f.size};
   status.textContent='Local preview: '+selected.name+' · '+(f.size/1024/1024).toFixed(2)+' MB. Not uploaded.';
  }catch{dispose();status.textContent='Local preview is unavailable on this device.';}
 });
 clear.addEventListener('click',reset);
 form.addEventListener('input',invalidate);
 prepare.disabled=false;
 form.addEventListener('submit',e=>{
  e.preventDefault();invalidate();
  const fd=new FormData(form),title=tidy(fd.get('title'),180),creator=tidy(fd.get('creator'),120),category=tidy(fd.get('category'),40),description=tidy(fd.get('description'),650),access=tidy(fd.get('accessibility'),3000);
  if(!title||!creator||!description||!access||!['Music','Dance','Celebrations','Travel','Stories','Interviews','Heritage'].includes(category)||!fd.get('confirm')){result.textContent='Complete all fields and confirm your permission to submit.';return;}
  const body=['Media contribution for editorial review','Title: '+title,'Public credit: '+creator,'Category: '+category,'Description: '+description,'Accessibility description / transcript: '+access,'File: '+(selected?selected.name+' ('+selected.kind+', '+(selected.size/1024/1024).toFixed(2)+' MB; not attached)':'I will arrange file transfer'),'I confirm I own this material or have permission for public playback on Ethio Sound Atlas. Please provide instructions for secure file transfer and rights review.'].join('\n\n');
  message.value=body;email.href='mailto:contact@ethiosoundatlas.com?subject='+encodeURIComponent('Atlas media contribution: '+title.slice(0,80))+'&body='+encodeURIComponent(body);
  draft.hidden=false;result.textContent='Draft prepared locally. Nothing has been sent or uploaded.';
 });
 copy.addEventListener('click',async()=>{if(draft.hidden)return;try{await navigator.clipboard.writeText(message.value);result.textContent='Draft copied. Nothing has been sent.';}catch{message.focus();message.select();result.textContent='Copy the selected draft manually.';}});
 window.addEventListener('pagehide',dispose);
 window.addEventListener('pageshow',e=>{if(e.persisted)reset();});
})();

// Consent-gated, cached discovery. Query terms stay in the visitor's browser.
(function atlasVideoDiscovery(){
 const root=document.getElementById('discover-videos'),load=document.getElementById('atlas-discover-load'),input=document.getElementById('atlas-discover-query'),results=document.getElementById('atlas-discover-results'),status=document.getElementById('atlas-discover-status');
 if(!root||!load||!input||!results||!status)return;
 const normalize=s=>String(s??'').normalize('NFKD').replace(/\p{M}/gu,'').toLowerCase().trim();
 const query=new URLSearchParams(location.search).get('q');if(query)input.value=query.slice(0,200);
 const catalog=document.querySelector('main > [data-filter-root] [data-search-input]');
 if(catalog)catalog.addEventListener('input',()=>{input.value=catalog.value.slice(0,200);render();});
 let items=[],checked=null,expires=0;
 function render(){
  results.replaceChildren();if(!checked)return;
  if(expires<=Date.now()){checked=null;items=[];status.textContent='The saved video listings have expired. Load again to refresh.';return;}
  const words=normalize(input.value).split(/\s+/).filter(Boolean);
  const found=items.filter(x=>words.every(w=>normalize(x.title+' '+x.channel).includes(w)));
  status.textContent=found.length+' matching public '+(found.length===1?'listing':'listings')+' · showing '+Math.min(24,found.length)+' · Snapshot '+new Date(checked).toLocaleString();
  for(const item of found.slice(0,24)){
   const card=document.createElement('article'),h=document.createElement('h3'),p=document.createElement('p'),a=document.createElement('a');
   card.className='card atlas-discovery-card';h.textContent=item.title;p.textContent=item.channel+' · '+new Date(item.published_at).toLocaleDateString();
   a.className='btn secondary small';a.textContent='Original source ↗';a.href=item.url;a.target='_blank';a.rel='noopener noreferrer';
   card.append(h,p);
   const approved=AtlasPlayback.byVideo(item.video_id);if(approved)card.append(AtlasPlayback.button(approved,'Watch on Atlas'));
   card.append(a);results.append(card);
  }
 }
 input.addEventListener('input',render);
 load.addEventListener('click',async()=>{
  if(load.disabled)return;
  load.disabled=true;status.textContent='Loading cached public video listings…';results.replaceChildren();
  const controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),12000);
  try{
   const response=await fetch('https://atlas-music-feed.ethiosoundatlas.workers.dev/discover',{credentials:'omit',cache:'no-store',redirect:'error',referrerPolicy:'no-referrer',signal:controller.signal});
   if(!response.ok||!response.body)throw Error('Unavailable');
   const reader=response.body.getReader(),decoder=new TextDecoder('utf-8',{fatal:true});let raw='',n=0;
   try{while(true){const chunk=await reader.read();if(chunk.done)break;n+=chunk.value.byteLength;if(n>262144){await reader.cancel();throw Error('Too large');}raw+=decoder.decode(chunk.value,{stream:true});}raw+=decoder.decode();}finally{reader.releaseLock();}
   const data=JSON.parse(raw),now=Date.now(),start=Date.parse(data.checked_at),end=Date.parse(data.expires_at);
   if(data.schema_version!==1||data.source!=='YouTube'||!['ok','delayed'].includes(data.status)||!Number.isFinite(start)||start>now+60000||end!==start+36*3600000||end<=now||!Array.isArray(data.items)||data.items.length>130)throw Error('Invalid snapshot');
   const clean=(v,max)=>typeof v==='string'&&v.length>0&&v.length<=max&&!/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/u.test(v),ids=new Set();
   for(const x of data.items){if(!x||!clean(x.title,500)||!clean(x.channel,200)||!/^[A-Za-z0-9_-]{11}$/.test(x.video_id)||ids.has(x.video_id)||!/^UC[A-Za-z0-9_-]{22}$/.test(x.channel_id)||x.url!=='https://www.youtube.com/watch?v='+x.video_id||!Number.isFinite(Date.parse(x.published_at))||Date.parse(x.published_at)>start)throw Error('Invalid entry');ids.add(x.video_id);}
   items=data.items;checked=start;expires=end;load.textContent='Refresh listings';render();
  }catch{items=[];checked=null;results.replaceChildren();status.textContent='Video discovery is unavailable right now. The Atlas catalog is still available. Try again later.';}finally{clearTimeout(timeout);load.disabled=false;}
 });
})();

// Filter validated publisher headlines locally; no requests are made here.
(function atlasNewsFilter(){
 const grid=document.getElementById('news-grid'),bar=document.getElementById('news-filter');
 if(!grid||!bar)return;
 const category=document.getElementById('news-category'),region=document.getElementById('news-region'),status=document.getElementById('news-filter-status');
 const cards=[...grid.querySelectorAll('[data-news-category]')];
 function update(){let n=0;for(const card of cards){card.hidden=Boolean(category.value&&category.value!==card.dataset.newsCategory||region.value&&region.value!==card.dataset.newsRegion);if(!card.hidden)n++;}status.textContent=n+' matching headline'+(n===1?'':'s');}
 category.addEventListener('change',update);region.addEventListener('change',update);bar.hidden=false;update();
})();
// Home instrument gallery. First photo works without scripts; others load on demand.
(function atlasHomePhotos(){
 const root=document.getElementById('hero-photo-gallery');
 if(!root)return;
 const slides=[...root.querySelectorAll('[data-hero-slide]')],captions=[...root.querySelectorAll('[data-hero-caption]')];
 const controls=document.getElementById('hero-gallery-controls'),prev=document.getElementById('hero-photo-prev'),next=document.getElementById('hero-photo-next'),pause=document.getElementById('hero-photo-pause'),count=document.getElementById('hero-photo-count');
 if(slides.length<2||slides.length!==captions.length||!controls||!prev||!next||!pause||!count)return;
 const reduce=typeof matchMedia==='function'?matchMedia('(prefers-reduced-motion: reduce)'):null;
 let paused=Boolean(reduce?.matches),index=0,hover=false,focus=false,hold=0;
 function load(i){const img=slides[i].querySelector('img');if(img?.dataset.heroSrc&&!img.getAttribute('src'))img.src=img.dataset.heroSrc;}
 function show(n){index=(n+slides.length)%slides.length;load(index);load((index+1)%slides.length);
  slides.forEach((s,i)=>{s.classList.toggle('is-active',i===index);s.setAttribute('aria-hidden',String(i!==index));captions[i].hidden=i!==index;});
  count.textContent=(index+1)+' / '+slides.length;
 }
 function state(){pause.textContent=paused?'Play':'Pause';pause.setAttribute('aria-label',paused?'Resume rotating instrument photos':'Pause rotating instrument photos');}
 function manual(n){show(n);hold=Date.now()+12000;}
 prev.addEventListener('click',()=>manual(index-1));next.addEventListener('click',()=>manual(index+1));pause.addEventListener('click',()=>{paused=!paused;state();});
 root.addEventListener('pointerenter',e=>{if(e.pointerType==='mouse')hover=true});root.addEventListener('pointerleave',()=>hover=false);
 root.addEventListener('focusin',()=>focus=true);root.addEventListener('focusout',e=>{if(!root.contains(e.relatedTarget))focus=false;});
 reduce?.addEventListener?.('change',e=>{if(e.matches){paused=true;state();}});
 show(Math.floor(Math.random()*slides.length));controls.hidden=false;state();
 setInterval(()=>{if(!paused&&!document.hidden&&!hover&&!focus&&Date.now()>=hold)show(index+1)},7500);
})();

// Shared local event, collection and sharing tools.
if(document.head&&typeof document.createElement==='function'){
 const experienceScript=document.createElement('script');
 experienceScript.src='atlas-experience.js?v=370';
 document.head.append(experienceScript);
}
