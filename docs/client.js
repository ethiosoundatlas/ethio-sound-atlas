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
  for(const item of items){const match=(!item.dataset.broadcastDate||Date.parse(item.dataset.broadcastDate+'T00:00:00Z')+2*86400000>Date.now())&&normalize(item.dataset.search).includes(q)&&selects.every(s=>!s.value||item.dataset[s.dataset.filter]===s.value)&&(!initial||item.dataset.initial===initial);item.hidden=!match;if(match)count++}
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
 let snapshot=null,agreed=false,busy=false;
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
  busy=true;refresh.disabled=true;load.disabled=true;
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
 // Do not poll upstream; clear expired items and indicate delayed data while open.
 setInterval(()=>{if(snapshot)render();},60000);
 document.addEventListener('visibilitychange',()=>{if(!document.hidden&&snapshot)render();});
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
 let clockFormatters=[],headerFormatter,gregorianFormat,ethiopicFormat,amharicFormat;
 const makeTime=(zone,hour12,seconds=false)=>new Intl.DateTimeFormat('en-US',{timeZone:zone,hour:'numeric',minute:'2-digit',...(seconds?{second:'2-digit'}:{}),...(hour12?{hour12:true}:{hourCycle:'h23'})});
 const makeDate=zone=>new Intl.DateTimeFormat('en-US',{timeZone:zone,weekday:'short',month:'short',day:'numeric',year:'numeric'});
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
  if(amharicFormat&&month&&day&&year){native.textContent=amharicFormat.format(now);native.hidden=false;}else native.hidden=true;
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
   try{ethiopicFormat=calendarFormat('en-US');amharicFormat=calendarFormat('am-ET');if(amharicFormat&&!amharicFormat.resolvedOptions().locale.startsWith('am'))amharicFormat=null;}catch{ethiopicFormat=null;amharicFormat=null;}
   configure();grid.hidden=false;formatField.hidden=false;status.hidden=true;
   format.addEventListener('change',()=>{try{configure();render()}catch{fail()}});
  }
  render();setInterval(()=>{try{render()}catch{fail()}},grid?1000:15000);
 }catch{fail()}
})();

// Market source carousel: never fetch or fabricate quotes. Move between existing
// references slowly; honor reduced motion, focus, pointer and pause controls.
(function marketPreview(){
 const bar=document.getElementById('market-preview'),list=document.getElementById('market-preview-quotes'),button=document.getElementById('market-preview-toggle');
 if(!bar||!list||!button)return;
 const controls=document.getElementById('atlas-market-rotation'),prev=document.getElementById('atlas-market-prev'),next=document.getElementById('atlas-market-next'),pause=document.getElementById('atlas-market-pause');
 button.hidden=false;
 button.addEventListener('click',()=>{
  const expanded=button.getAttribute('aria-expanded')==='true';
  list.hidden=expanded;
  if(controls)controls.hidden=expanded;
  if(expanded)bar.classList.add('market-preview-collapsed');else bar.classList.remove('market-preview-collapsed');
  button.setAttribute('aria-expanded',String(!expanded));button.textContent=expanded?'Show':'Hide';
 });
 if(!controls||!prev||!next||!pause||typeof matchMedia!=='function')return;
 const reduce=matchMedia('(prefers-reduced-motion: reduce)');
 let paused=reduce.matches,hover=false,focused=false,interacting=false;
 const state=()=>{pause.textContent=paused?'Play':'Pause';pause.setAttribute('aria-label',paused?'Resume market ticker':'Pause market ticker');pause.setAttribute('aria-pressed',String(paused));};
 const max=()=>Math.max(0,list.scrollWidth-list.clientWidth);
 function move(dir){
  if(list.hidden||max()<2)return;
  const first=list.querySelector('.market-preview-quote'),step=first?.getBoundingClientRect().width||120;
  let dest=dir>0?(list.scrollLeft>=max()-2?0:Math.min(max(),list.scrollLeft+step)):(list.scrollLeft<=2?max():Math.max(0,list.scrollLeft-step));
  list.scrollTo({left:dest,behavior:reduce.matches?'instant':'smooth'});
 }
 controls.hidden=false;state();
 prev.addEventListener('click',()=>move(-1));next.addEventListener('click',()=>move(1));
 pause.addEventListener('click',()=>{paused=!paused;state();});
 list.addEventListener('pointerenter',()=>{hover=true;});list.addEventListener('pointerleave',()=>{hover=false;});
 list.addEventListener('focusin',()=>{focused=true;});list.addEventListener('focusout',e=>{if(!list.contains(e.relatedTarget))focused=false;});
 list.addEventListener('pointerdown',()=>{interacting=true;});
 document.addEventListener('pointerup',()=>{interacting=false;});document.addEventListener('pointercancel',()=>{interacting=false;});
 reduce.addEventListener?.('change',e=>{if(e.matches){paused=true;state();}});
 setInterval(()=>{if(!paused&&!hover&&!focused&&!interacting&&!document.hidden&&!list.hidden&&max()>2)move(1);},4200);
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
(function atlasQuickSearch(){
 const trigger=document.getElementById('atlas-quick-search'),dialog=document.getElementById('atlas-quick-dialog'),input=document.getElementById('atlas-quick-input'),list=document.getElementById('atlas-quick-results'),status=document.getElementById('atlas-quick-status'),all=document.getElementById('atlas-quick-all'),closer=document.getElementById('atlas-quick-close');
 if(!trigger||!dialog||!input||!list||!status||!all||!closer||typeof dialog.showModal!=='function'||typeof ATLAS_SEARCH_INDEX==='undefined')return;
 const filters=Array.from(dialog.querySelectorAll('[data-quick-kind]'));
 const norm=s=>String(s??'').normalize('NFKD').replace(/\p{M}/gu,'').toLowerCase().trim();
 const validKinds=new Set(['Artist','Music','Watch','Events','Culture','Community','Archive','Guide']);
 const validPath=/^[a-z0-9-]+\.html(?:\?q=[A-Za-z0-9_%+.'’(),:;!~*\-]*)?$/u;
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
   left.append(name,desc);a.append(left,tag);li.append(a);list.append(li);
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
