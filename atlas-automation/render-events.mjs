// Only reviewed, human-entered event metadata. Never fetch or render remote HTML.
const OPEN='<!--ESA_EVENTS_START-->', CLOSE='<!--ESA_EVENTS_END-->';
const MAX_AGE=7*24*60*60*1000;
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const fields=['id','status','title','category','venue','city','organizer','start','end','timezone','source','source_url','reviewed_on'].sort();
const bounded=(s,n)=>typeof s==='string'&&s.trim()===s&&s.length>0&&s.length<=n&&!/[\u0000-\u001f\u007f]/u.test(s);
const time=s=>typeof s==='string'&&/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:Z|[+-]\d\d:\d\d)$/.test(s)&&Number.isFinite(Date.parse(s));
const date=s=>typeof s==='string'&&/^\d{4}-\d\d-\d\d$/.test(s)&&Number.isFinite(Date.parse(s+'T00:00:00Z'))&&new Date(s+'T00:00:00Z').toISOString().slice(0,10)===s;
const timezones=new Set(['America/New_York','America/Chicago','America/Denver','America/Phoenix','America/Los_Angeles','America/Toronto','America/Edmonton','America/Vancouver','Europe/London','Europe/Paris','Europe/Berlin','Europe/Stockholm','Africa/Addis_Ababa','Africa/Asmara','Asia/Dubai','Australia/Sydney','UTC']);
const categories=new Set(['Nightlife','Concert','Festival','Culture','Community','Cinema','Fashion','Exhibition','Religious event','Other']);
function safeSource(e){
 try{
  const u=new URL(e.source_url);
  if(u.protocol!=='https:'||u.username||u.password||u.port||u.search||u.hash)return false;
  return (e.source==='POSH'&&u.hostname==='posh.vip'&&/^\/e\/[a-z0-9-]+\/?$/.test(u.pathname))||
         (e.source==='Eventbrite'&&u.hostname==='www.eventbrite.com'&&/^\/e\/[a-z0-9-]+-tickets-\d+\/?$/.test(u.pathname));
 }catch{return false}
}
function eventClock(value,timezone){
 return new Intl.DateTimeFormat('en-US',{timeZone:timezone,weekday:'short',month:'short',day:'numeric',year:'numeric',hour:'numeric',minute:'2-digit',timeZoneName:'short'}).format(new Date(value));
}
function validate(data,now){
 if(!data||data.schema_version!==1||Object.keys(data).sort().join(',')!=='items,schema_version'||!Array.isArray(data.items)||data.items.length>200)throw Error('Invalid reviewed event schema');
 const ids=new Set(),urls=new Set(),out=[];
 for(const e of data.items){
  if(!e||Object.keys(e).sort().join(',')!==fields.join(',')||
   !bounded(e.id,100)||!/^[a-z0-9-]+$/.test(e.id)||!['approved','withdrawn'].includes(e.status)||
   !bounded(e.title,200)||!bounded(e.venue,200)||!bounded(e.city,150)||!bounded(e.organizer,150)||
   !categories.has(e.category)||!timezones.has(e.timezone)||!time(e.start)||!time(e.end)||
   Date.parse(e.end)<=Date.parse(e.start)||Date.parse(e.end)-Date.parse(e.start)>14*86400000||
   !date(e.reviewed_on)||Date.parse(e.reviewed_on+'T00:00:00Z')>now||
   !bounded(e.source_url,500)||!safeSource(e))throw Error('Invalid reviewed event record');
  if(ids.has(e.id)||urls.has(e.source_url))throw Error('Duplicate reviewed event');
  ids.add(e.id);urls.add(e.source_url);
  if(e.status==='approved'&&Date.parse(e.end)>now&&now-Date.parse(e.reviewed_on+'T00:00:00Z')<MAX_AGE)out.push(e);
 }
 return out.sort((a,b)=>Date.parse(a.start)-Date.parse(b.start));
}
export function renderEvents(html,data,now=new Date()){
 if(!Number.isFinite(now.getTime()))throw Error('Invalid build date');
 const i=html.indexOf(OPEN),j=html.indexOf(CLOSE);
 if(i<0||j<i||html.indexOf(OPEN,i+OPEN.length)>=0||html.indexOf(CLOSE,j+CLOSE.length)>=0)throw Error('Expected one reviewed event slot');
 const items=validate(data,now.getTime());
 const cards=items.map(e=>'<article class="card feature"><div><span class="pill">'+esc(e.category)+'</span></div><h3>'+esc(e.title)+'</h3><p><strong>'+esc(e.city)+'</strong> · '+esc(e.venue)+'</p><p><time datetime="'+esc(e.start)+'">'+esc(eventClock(e.start,e.timezone))+'</time> to <time datetime="'+esc(e.end)+'">'+esc(eventClock(e.end,e.timezone))+'</time></p><p>Organizer: '+esc(e.organizer)+'</p><p class="muted">Source: '+esc(e.source)+' · Listing reviewed '+esc(e.reviewed_on)+'</p><a href="'+esc(e.source_url)+'" target="_blank" rel="noopener noreferrer">Original event listing ↗</a></article>').join('');
 const body='<div class="statusbox"><strong>Reviewed event listings</strong><p class="muted">Editorial pilot · '+items.length+' current listing'+(items.length===1?'':'s')+' · Last package built '+esc(now.toISOString())+'. Source links only; no live social-media connection.</p></div><div class="linkgrid"><a class="linkchip" href="watch.html">Live &amp; upcoming</a><a class="linkchip" href="cinema.html">Cinema</a><a class="linkchip" href="fashion.html">Fashion</a><a class="linkchip" href="announcements.html">Announcements</a></div><section class="section"><div class="section-head"><div><h2>Upcoming source-reviewed events</h2><p>Dates and details were taken from organizer-published listings. Confirm availability and changes at the original source. Listings expire at the end time or after seven days without editorial review, on the next successful site build.</p></div></div>'+(items.length?'<div class="grid">'+cards+'</div>':'<div class="nofeed"><strong>No current reviewed listings.</strong><p>Use the source links below to find more events or submit an event for review.</p></div>')+'</section>';
 return html.slice(0,i+OPEN.length)+body+html.slice(j);
}
