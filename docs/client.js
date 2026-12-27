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
 const normalize=s=>String(s??'').normalize('NFKC').toLowerCase().trim();
 const params=new URLSearchParams(location.search);input.value=(params.get('q')||'').slice(0,200);
 function update(){const q=normalize(input.value);let count=0;for(const item of items){const match=(!item.dataset.broadcastDate||Date.parse(item.dataset.broadcastDate+'T00:00:00Z')+2*86400000>Date.now())&&normalize(item.dataset.search).includes(q)&&selects.every(s=>!s.value||item.dataset[s.dataset.filter]===s.value);item.hidden=!match;if(match)count++}root.querySelector('[data-count]').textContent=count+' of '+items.length+' entries';root.querySelector('[data-empty]').hidden=count!==0;}
 input.addEventListener('input',update);selects.forEach(s=>s.addEventListener('change',update));root.querySelector('[data-reset]').addEventListener('click',()=>{input.value='';selects.forEach(s=>s.value='');update()});update();
}
for(const e of document.querySelectorAll('[data-event-end]'))if(!(Date.parse(e.dataset.eventEnd)>Date.now()&&Date.parse(e.dataset.eventExpiry)>Date.now()))e.hidden=true;
const $=id=>document.getElementById(id);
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
 const form=$('submit-form');
 form.addEventListener('submit',e=>{
 e.preventDefault();
 const fd=new FormData(form),field=k=>String(fd.get(k)||'').trim(),data={type:field('type'),title:field('title'),source:field('source'),event_details:field('event_details'),tickets:field('tickets'),notes:field('notes')};
 const valid=v=>{try{const u=new URL(v);return v.length<=1000&&!/[\u0000-\u0020\u007f\\]/.test(v)&&u.protocol==='https:'&&!u.username&&!u.password&&!u.port&&/^([a-z0-9-]+\.)+[a-z][a-z0-9-]*$/.test(u.hostname)&&!(/\.(local|localhost|internal|lan|home|test|invalid|onion|arpa)$/.test(u.hostname))}catch{return false}};
 const textOK=(v,n)=>v.length<=n&&!/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f\u202a-\u202e\u2066-\u2069]/.test(v);
 if(!['Event','Artist','Recording','Film','Fashion','Broadcast','Announcement','Correction','Other'].includes(data.type)||!data.title||!data.notes||!textOK(data.title,180)||!textOK(data.event_details,240)||!textOK(data.notes,1600)||!fd.get('confirm')||!valid(data.source)||(data.tickets&&!valid(data.tickets))){$('submit-status').textContent='Check the required fields, limits and public HTTPS links.';return}
 const blob=new Blob([JSON.stringify({schema:'esa-submission-v1',status:'pending',created_at:new Date().toISOString(),...data},null,2)],{type:'application/json'}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='ethio-sound-atlas-submission.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);$('submit-status').textContent='Submission file prepared. It has not been sent or published.';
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
