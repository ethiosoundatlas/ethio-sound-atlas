// Only reviewed, human-entered event metadata. Never fetch or render remote HTML.
const OPEN='<!--ESA_EVENTS_START-->', CLOSE='<!--ESA_EVENTS_END-->';
const MAX_AGE=7*24*60*60*1000;
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const fields=['id','status','title','category','venue','city','organizer','start','end','timezone','source','source_url','reviewed_on'].sort();
const bounded=(s,n)=>typeof s==='string'&&s.trim()===s&&s.length>0&&s.length<=n&&!/[\u0000-\u001f\u007f]/u.test(s);
const time=s=>typeof s==='string'&&/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:Z|[+-]\d\d:\d\d)$/.test(s)&&Number.isFinite(Date.parse(s));
const date=s=>typeof s==='string'&&/^\d{4}-\d\d-\d\d$/.test(s)&&Number.isFinite(Date.parse(s+'T00:00:00Z'))&&new Date(s+'T00:00:00Z').toISOString().slice(0,10)===s;
const timezones=new Set(['Europe/Copenhagen','America/New_York','America/Chicago','America/Denver','America/Phoenix','America/Los_Angeles','America/Toronto','America/Edmonton','America/Vancouver','Europe/London','Europe/Paris','Europe/Berlin','Europe/Stockholm','Africa/Addis_Ababa','Africa/Asmara','Asia/Dubai','Australia/Sydney','UTC']);
const categories=new Set(['Nightlife','Concert','Festival','Culture','Community','Cinema','Fashion','Exhibition','Religious event','Other']);
function safeSource(e){
 try{
  const u=new URL(e.source_url);
  if(u.protocol!=='https:'||u.username||u.password||u.port||u.search||u.hash)return false;
  return (e.source==='POSH'&&u.hostname==='posh.vip'&&/^\/e\/[a-z0-9-]+\/?$/.test(u.pathname))||
         (e.source==='Eventbrite'&&u.hostname==='www.eventbrite.com'&&/^\/e\/[a-z0-9-]+-tickets-\d+\/?$/.test(u.pathname))||
         (e.source==='Lincoln Center'&&u.hostname==='lincolncenter.org'&&u.pathname==='/series/lincoln-center-presents/globalfest-320')||
         (e.source==='Spillestedet Stengade'&&u.hostname==='www.stengade.dk'&&u.pathname==='/show/2027/1/29/vinterjazz-debre-damo-dining-orchestra');
 }catch{return false}
}
function eventClock(value,timezone){
 return new Intl.DateTimeFormat('en-US',{timeZone:timezone,weekday:'short',month:'short',day:'numeric',year:'numeric',hour:'numeric',minute:'2-digit',timeZoneName:'short'}).format(new Date(value));
}
const cutoff=e=>Date.parse(e.end??e.start);
const expiry=e=>Date.parse(e.reviewed_on+'T00:00:00Z')+MAX_AGE;
const attrs=e=>' data-event-end="'+new Date(cutoff(e)).toISOString()+'" data-event-expiry="'+new Date(expiry(e)).toISOString()+'"';
export function validateEvents(data,now,archive=false){
 if(!data||data.schema_version!==1||Object.keys(data).sort().join(',')!=='items,schema_version'||!Array.isArray(data.items)||data.items.length>200)throw Error('Invalid reviewed event schema');
 const ids=new Set(),urls=new Set(),out=[];
 for(const e of data.items){
  if(!e||Object.keys(e).sort().join(',')!==fields.join(',')||
   !bounded(e.id,100)||!/^[a-z0-9-]+$/.test(e.id)||!['approved','withdrawn'].includes(e.status)||
   !bounded(e.title,200)||!bounded(e.venue,200)||!bounded(e.city,150)||!bounded(e.organizer,150)||
   !categories.has(e.category)||!timezones.has(e.timezone)||!time(e.start)||(e.end!==null&&(!time(e.end)||Date.parse(e.end)<=Date.parse(e.start)||Date.parse(e.end)-Date.parse(e.start)>14*86400000))||
   !date(e.reviewed_on)||Date.parse(e.reviewed_on+'T00:00:00Z')>now||
   !bounded(e.source_url,500)||!safeSource(e))throw Error('Invalid reviewed event record');
  if(ids.has(e.id)||urls.has(e.source_url))throw Error('Duplicate reviewed event');
  ids.add(e.id);urls.add(e.source_url);
  if(e.status==='approved'&&(archive===null||(archive?cutoff(e)<=now:cutoff(e)>now&&expiry(e)>now)))out.push(e);
 }
 return out.sort((a,b)=>Date.parse(a.start)-Date.parse(b.start));
}
function slot(html,open,close,body){
 const i=html.indexOf(open),j=html.indexOf(close);
 if(i<0||j<i||html.indexOf(open,i+open.length)>=0||html.indexOf(close,j+close.length)>=0)throw Error('Expected one reviewed event slot');
 return html.slice(0,i+open.length)+body+html.slice(j);
}
const empty='<div class="nofeed" data-reviewed-empty><strong>No current reviewed listings.</strong><p>See event providers below or <a href="submit.html">share an event</a>.</p></div>';
export function renderEvents(html,data,now=new Date()){
 if(!Number.isFinite(now.getTime()))throw Error('Invalid build date');
 const items=validateEvents(data,now.getTime());
 const cards=items.map(e=>'<article class="card feature"'+attrs(e)+'><div><span class="pill">'+esc(e.category)+'</span></div><h3>'+esc(e.title)+'</h3><p><strong>'+esc(e.city)+'</strong> · '+esc(e.venue)+'</p><p><time datetime="'+esc(e.start)+'">'+esc(eventClock(e.start,e.timezone))+'</time>'+(e.end?' to <time datetime="'+esc(e.end)+'">'+esc(eventClock(e.end,e.timezone))+'</time>':' · End time not listed')+'</p><p>Organizer: '+esc(e.organizer)+'</p><p class="muted">Source: '+esc(e.source)+' · Listing reviewed '+esc(e.reviewed_on)+'</p><a href="'+esc(e.source_url)+'" target="_blank" rel="noopener noreferrer">Original event listing ↗</a></article>').join('');
 const body='<section class="section" data-reviewed-events><div class="section-head"><div><h2>Upcoming events</h2><p><span data-reviewed-count>'+items.length+' current listing'+(items.length===1?'':'s')+'</span> · Confirm availability and changes with the organizer.</p></div></div><div class="grid">'+cards+'</div>'+empty.replace('data-reviewed-empty','data-reviewed-empty'+(items.length?' hidden':''))+'<p class="muted spaced">Listings are reviewed against original sources and expire after seven days without review, at the event end, or at the start time when no end is listed.</p></section>';
 return slot(html,OPEN,CLOSE,body);
}
export function renderHomeEvents(html,data,now=new Date()){
 if(!Number.isFinite(now.getTime()))throw Error('Invalid build date');
 const items=validateEvents(data,now.getTime()).slice(0,3);
 const cards=items.map(e=>'<a href="event.html#event-'+esc(e.id)+'" class="event-preview"'+attrs(e)+'><time datetime="'+esc(e.start)+'">'+esc(new Intl.DateTimeFormat('en-US',{timeZone:e.timezone,month:'short',day:'numeric',year:'numeric'}).format(new Date(e.start)))+'</time><strong>'+esc(e.title)+'</strong><small>'+esc(e.city)+'</small></a>').join('');
 const body='<div class="event-preview-list" data-reviewed-events>'+cards+'<p class="muted" data-reviewed-empty'+(items.length?' hidden':'')+'>See <a href="events.html">the events page</a> for current sources or share a listing.</p></div>';
 return slot(html,'<!--ESA_HOME_EVENTS_START-->','<!--ESA_HOME_EVENTS_END-->',body);
}

// Archive only source-reviewed listings whose original end (or start when no end exists) has passed.
export function renderArchiveEvents(html,data,now=new Date()){
 if(!Number.isFinite(now.getTime()))throw Error('Invalid build date');
 const items=validateEvents(data,now.getTime(),true).reverse();
 const cards=items.map(e=>'<article class="card"><span class="pill">Past scheduled listing</span><h3><a href="event.html#event-'+esc(e.id)+'">'+esc(e.title)+'</a></h3><p>'+esc(e.city)+' · '+esc(e.venue)+'</p><p><time datetime="'+esc(e.start)+'">'+esc(eventClock(e.start,e.timezone))+'</time></p><p class="muted">Original source: '+esc(e.source)+' · reviewed '+esc(e.reviewed_on)+'</p><a href="'+esc(e.source_url)+'" target="_blank" rel="noopener noreferrer">Original event listing ↗</a></article>').join('');
 return slot(html,'<!--ESA_ARCHIVE_EVENTS_START-->','<!--ESA_ARCHIVE_EVENTS_END-->',items.length?'<div class="grid">'+cards+'</div>':'<p class="notice">No past reviewed event listings are available yet.</p>');
}
