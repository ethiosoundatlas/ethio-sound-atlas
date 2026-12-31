// Only fixed publisher RSS feeds. Metadata and eligible open-licensed short excerpts; no article bodies, media, HTML or redirects.
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {publicFetch,safePublicURL,boundedText} from './security.mjs';
export const feeds=[
 {name:'Music In Africa • Ethiopia',url:'https://musicinafrica.net/tag/ethiopia/feed/',hosts:['musicinafrica.net'],category:'Music & albums',region:'Ethiopia & diaspora'},
 {name:'The Reporter • Art',url:'https://www.thereporterethiopia.com/art/feed/',hosts:['www.thereporterethiopia.com'],category:'Culture & festivals',region:'Ethiopia & diaspora'},
 {name:'Music In Africa',url:'https://musicinafrica.net/feed/',hosts:['musicinafrica.net'],category:'Music & albums',region:'Africa'},
 {name:'Music Business Worldwide',url:'https://www.musicbusinessworldwide.com/feed/',hosts:['www.musicbusinessworldwide.com'],category:'Industry',region:'Global'},
 {name:'BroadwayWorld',url:'https://www.broadwayworld.com/feed_all.php',hosts:['www.broadwayworld.com'],category:'Theatre & Broadway',region:'Global'},
 {name:'Deadline Film',url:'https://deadline.com/v/film/feed/',hosts:['deadline.com'],category:'Film & cinema',region:'Global'},
 {name:'The Guardian • Classical & opera',url:'https://www.theguardian.com/music/classical-music-and-opera/rss',hosts:['www.theguardian.com'],category:'Classical & orchestras',region:'Global'},
 {name:'ArtsJournal',url:'https://www.artsjournal.com/feed',hosts:['www.artsjournal.com','artsjournal.com'],category:'Culture & festivals',region:'Global'}
];
const parsePath=fileURLToPath(new URL('./parse-news.py',import.meta.url));
const esc=v=>String(v).replace(/[&<>"']/g,x=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[x]));
export function parseRSS(raw){
 if(typeof raw!=='string'||Buffer.byteLength(raw)>2*1024*1024)throw Error('Invalid feed size');
 const r=spawnSync('python3',[parsePath],{input:raw,encoding:'utf8',timeout:4000,maxBuffer:1024*1024});
 if(r.status!==0)throw Error('Invalid or unavailable RSS parser');
 return JSON.parse(r.stdout);
}
export const createNewsFetcher=()=>publicFetch([...new Set(feeds.map(f=>new URL(f.url).hostname))],{format:'xml',timeout:12000});
// Defense in depth: validate excerpt data again after XML parsing. Allow only
// licenses compatible with the future growth of Atlas. Publishers with
// stricter terms remain headline-only even if an ambiguous feed field appears.
const excerptSources=new Set(['Music In Africa • Ethiopia','Music In Africa']);
const excerptLicenses=new Map([
 ...['2.0','2.5','3.0','4.0'].flatMap(v=>[[`https://creativecommons.org/licenses/by/${v}/`,'CC BY '+v],[`https://creativecommons.org/licenses/by-sa/${v}/`,'CC BY-SA '+v]]),
 ['https://creativecommons.org/publicdomain/zero/1.0/','CC0']
]);
function safeExcerpt(value,feed,title){
 if(!excerptSources.has(feed.name)||!value||typeof value!=='object'||!excerptLicenses.has(value.license))return null;
 if(!boundedText(value.text,240)||value.text.length<45||/[<>]/.test(value.text)||!/[.!?]["”’)]?$/.test(value.text)||/(?:\.\.\.|…)$/u.test(value.text))return null;
 const count=value.text.trim().split(/\s+/u).length;
 if(count<8||count>35||/\b(?:subscribe|newsletter|advertisement|read more|click here|the post .* appeared first on)\b|https?:\/\//i.test(value.text))return null;
 const author=value.author;
 if(typeof author!=='string'||(author&&!boundedText(author,100))||/[<>@]/.test(author)||/https?:\/\//i.test(author))return null;
 if(value.license.includes('/licenses/')&&!author)return null;
 const normal=x=>x.toLocaleLowerCase().replace(/[^\p{L}\p{N}]+/gu,'');
 if(normal(value.text)===normal(title))return null;
 return {text:value.text,author,license:value.license};
}
export function normalizeItems(items,feed,now){
 if(!Array.isArray(items))return [];
 const out=[];
 for(const row of items.slice(0,60)){
  if(!boundedText(row?.title,240))continue;
  const url=safePublicURL(row.link,feed.hosts);
  if(!url||new URL(url).pathname==='/'||new URL(url).hash)continue;
  const date=Date.parse(row.date),age=now.getTime()-date;
  if(!Number.isFinite(date)||age<-60000||age>60*86400000)continue;
  const words=row.title+' '+(Array.isArray(row.categories)?row.categories.join(' '):'');
  let category=feed.category,region=feed.region;
  if(feed.name==='BroadwayWorld'){
   const p=new URL(url).pathname;
   if(p.startsWith('/bwwtv/'))continue;
   if(p.startsWith('/bwwmusic/'))category='Music & albums';
   else if(p.startsWith('/bwwclassical/'))category='Classical & orchestras';
  }
  if(/\b(?:Ethiopia[n]?|Addis Ababa|Habesha|Ethio[- ]?jazz|Eritrea[n]?|Mulatu Astatke)\b/i.test(words)) region='Ethiopia & diaspora';
  if(/\b(?:orchestra(?:l|s)?|symphon(?:y|ic)|philharmonic|chamber music|classical music|concerto|opera)\b/i.test(words))category='Classical & orchestras';
  else if(feed.name==='ArtsJournal'){
   if(/\b(?:film|cinema|movie|documentary)\b/i.test(words))category='Film & cinema';
   else if(/\b(?:theatre|theater|Broadway|West End|musical)\b/i.test(words))category='Theatre & Broadway';
   else if(/\b(?:album|music|song|concert|jazz)\b/i.test(words))category='Music & albums';
  }
  const excerpt=safeExcerpt(row.excerpt,feed,row.title);
  out.push({title:row.title,url,date:new Date(date).toISOString().slice(0,10),name:feed.name,category,region,...(excerpt?{excerpt}: {})});
 }
 return out;
}
// Editorial desk order is stable even if a publisher is temporarily unavailable.
export const desks=[
 ['Music & albums','https://musicinafrica.net/','Music In Africa'],
 ['Film & cinema','https://www.bfi.org.uk/articles/type/news','BFI'],
 ['Theatre & Broadway','https://www.broadwayworld.com/','BroadwayWorld'],
 ['Classical & orchestras','https://www.theguardian.com/music/classical-music-and-opera','The Guardian'],
 ['Culture & festivals','https://www.thereporterethiopia.com/art/','The Reporter'],
 ['Industry','https://www.musicbusinessworldwide.com/','Music Business Worldwide']
];
const displayDate=date=>new Intl.DateTimeFormat('en-GB',{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'}).format(new Date(date+'T00:00:00Z'));
const marks={'Music In Africa • Ethiopia':'MIA','The Reporter • Art':'TR','Music In Africa':'MIA','Music Business Worldwide':'MBW','BroadwayWorld':'BW','Deadline Film':'DL','The Guardian • Classical & opera':'G','ArtsJournal':'AJ'};
const byline=x=>'<p class="newsroom-byline"><span class="newsroom-publisher-mark" aria-hidden="true">'+esc(marks[x.name]||'NEWS')+'</span><span><time datetime="'+esc(x.date)+'">'+esc(displayDate(x.date))+'</time> · '+esc(x.name)+'</span></p>';
// Only genuine short publisher excerpts are rendered, with clear authorship,
// license and direct link to the original article via the headline.
const summary=x=>{
 const e=x.excerpt;
 if(!e||!excerptLicenses.has(e.license))return '';
 return '<div class="newsroom-summary-block"><p class="newsroom-summary">'+esc(e.text)+'</p><p class="newsroom-summary-credit">Publisher excerpt'+(e.author?' · '+esc(e.author):'')+' · <a href="'+esc(e.license)+'" target="_blank" rel="noopener noreferrer">'+esc(excerptLicenses.get(e.license))+'</a></p></div>';
};
const headline=x=>'<a href="'+esc(x.url)+'" target="_blank" rel="noopener noreferrer">'+esc(x.title)+' <span class="newsroom-external" aria-hidden="true">↗</span></a>';
const newest=(a,b)=>b.date.localeCompare(a.date);
export const newsRegions=[['Ethiopia & diaspora','Ethiopia & Diaspora'],['Africa','Across Africa'],['Global','The Global Arts Desk']];
export function chooseFront(items){
 // Recency-based spotlight, not a claim of independent editorial endorsement.
 const lead=items.filter(x=>x.region==='Ethiopia & diaspora').sort(newest)[0]||[...items].sort(newest)[0];
 if(!lead)return [];
 const picked=[lead],pool=items.filter(x=>x!==lead).sort(newest);
 for(const region of ['Africa','Global','Ethiopia & diaspora']){
   const pick=pool.find(x=>x.region===region&&!picked.includes(x)&&x.name!==lead.name);
   if(pick)picked.push(pick);
   if(picked.length===4)break;
 }
 for(const x of pool){if(picked.length===4)break;if(!picked.includes(x))picked.push(x);}
 return picked;
}
const topicLabel=x=>'<span class="newsroom-category-label" data-category-tone="'+esc(x.category)+'">'+esc(x.category)+'</span>';
const pill=(name,label,kind)=>'<button type="button" class="newsroom-topic" data-news-'+kind+'="'+esc(name)+'" aria-pressed="'+(!name)+'">'+esc(label)+'</button>';
const tally=n=>n+' headline'+(n===1?'':'s');
export function renderNewsroom(items,results,fetcher,now,checked){
 if(!fetcher)return '<p class="newsroom-unavailable">Automatic refresh has not run. Explore the <a href="#news-publishers">publisher directory</a>.</p>';
 const checkedAt=now.toISOString().slice(0,16).replace('T',' ');
 const status='<details class="newsroom-feed-details"><summary><strong>'+checked+' of '+feeds.length+' feeds checked successfully</strong> · Updated '+esc(checkedAt)+' UTC</summary><p>Publication dates are supplied by publishers. A successful feed check does not guarantee recent headlines. Directory-only publishers are not checked by this job. '+esc(String(items.filter(x=>x.excerpt).length))+' of '+esc(String(items.length))+' headlines have eligible publisher excerpts. Where reuse rights or a suitable short excerpt are missing, only the headline is displayed.</p><ul>'+results.map(x=>'<li>'+esc(x.feed.name)+': '+(x.ok?'checked':'temporarily unavailable')+'</li>').join('')+'</ul></details>';
 if(!items.length)return status+'<p class="newsroom-unavailable">No recent validated headlines available. Explore the <a href="#news-publishers">publisher directory</a> for current reporting.</p>';
 const front=chooseFront(items),primary=front[0],featured=new Set(front);
 const regionButtons=[['','All regions'],...newsRegions.map(([name,label])=>[name,name==='Africa'?'Africa':name==='Global'?'Global':label])].map(([name,label])=>pill(name,label,'area')).join('');
 const buttons=[['','All topics'],...desks.map(x=>[x[0],x[0]==='Industry'?'Creative economy':x[0]])].map(([name,label])=>pill(name,label,'topic')).join('');
 const filters='<div class="newsroom-filter-panel" id="newsroom-filters" hidden><div class="newsroom-filter-row"><span class="newsroom-filter-label" id="newsroom-region-label">Region</span><div class="newsroom-region-nav" role="group" aria-labelledby="newsroom-region-label">'+regionButtons+'</div></div><div class="newsroom-filter-row"><span class="newsroom-filter-label" id="newsroom-topic-label">Topic</span><div class="newsroom-topic-nav" role="group" aria-labelledby="newsroom-topic-label">'+buttons+'</div></div><div class="newsroom-controls"><label>Search headlines<input type="search" id="newsroom-search" placeholder="Artist, film, festival, publisher..." autocomplete="off" maxlength="120"></label><button id="newsroom-clear" type="button" class="newsroom-clear" hidden>Clear filters</button></div></div><p class="newsroom-count" id="newsroom-count" aria-live="polite">'+items.length+' headlines across all regions</p>';
 const age=now.getTime()-Date.parse(primary.date+'T00:00:00Z'),weekly=age>=0&&age<7*86400000;
 const frontHTML='<div class="newsroom-front" id="newsroom-front"><article class="newsroom-lead"><div><p class="newsroom-front-label">'+(weekly?'This week in focus':'In focus')+'</p><p class="newsroom-spotlight-meta"><span>'+esc(primary.region)+'</span>'+topicLabel(primary)+'</p><h3>'+headline(primary)+'</h3>'+summary(primary)+byline(primary)+'</div><a class="newsroom-read" href="'+esc(primary.url)+'" target="_blank" rel="noopener noreferrer">Read at publisher ↗</a></article>'+(front.length>1?'<section class="newsroom-briefing" aria-labelledby="newsroom-brief-title"><h3 id="newsroom-brief-title">Also in the news</h3>'+front.slice(1).map(x=>'<article class="newsroom-brief"><p class="newsroom-spotlight-meta"><span>'+esc(x.region)+'</span>'+topicLabel(x)+'</p><h4>'+headline(x)+'</h4>'+summary(x)+byline(x)+'</article>').join('')+'</section>':'')+'</div>';
 const card=(x,withTopic=true)=>'<article class="newsroom-story" data-news-entry data-news-category="'+esc(x.category)+'" data-news-region="'+esc(x.region)+'" data-news-featured="'+featured.has(x)+'"'+(featured.has(x)?' hidden':'')+'>'+(withTopic?'<p class="newsroom-story-topic">'+topicLabel(x)+'</p>':'')+(withTopic?'<h3>':'<h4>')+headline(x)+(withTopic?'</h3>':'</h4>')+summary(x)+byline(x)+'</article>';
 const above='<p class="newsroom-empty-topic" data-news-front-topic><a href="#newsroom-front">See featured headlines above ↑</a></p>';
 const regions=newsRegions.map(([name,label],index)=>{
  const entries=items.filter(x=>x.region===name),remaining=entries.filter(x=>!featured.has(x));
  const deskHTML=desks.map(([desk,url,publisher])=>{
   const own=entries.filter(x=>x.category===desk),visible=own.some(x=>!featured.has(x));
   if(!own.length)return '';
   const listId='newsroom-desk-'+desks.findIndex(d=>d[0]===desk),nonFeatured=own.filter(x=>!featured.has(x)).length;
   return '<section class="newsroom-edition" data-news-section="'+esc(desk)+'"'+(!visible?' hidden':'')+'><div class="newsroom-edition-head"><h3>'+esc(desk==='Industry'?'Creative economy':desk)+'</h3><span class="newsroom-edition-count" data-news-count>'+tally(nonFeatured)+'</span></div><div class="newsroom-edition-stories" id="'+listId+'">'+own.map(x=>card(x,false)).join('')+'</div><button type="button" class="newsroom-more" data-news-more aria-controls="'+listId+'" aria-expanded="false" hidden>View more</button></section>';
  }).join('');
  const regionBody=name==='Global'?'<div class="newsroom-editions">'+deskHTML+'</div>':'<div class="newsroom-regional-stories">'+entries.map(x=>card(x)).join('')+'</div>';
  return '<section class="newsroom-region-block" data-news-region-section="'+esc(name)+'" aria-labelledby="newsroom-region-'+index+'"><div class="newsroom-region-head"><h2 id="newsroom-region-'+index+'">'+esc(label)+'</h2><span class="newsroom-edition-count" data-news-region-count>'+tally(entries.length)+'</span></div>'+regionBody+(!entries.length?'<p class="newsroom-empty-topic" data-news-empty-region>No recent validated headlines for this region. <a href="#news-publishers">Explore publishers ↗</a></p>':'')+(entries.length&&!remaining.length?above.replace('data-news-front-topic','data-news-front-region'):'')+'</section>';
 }).join('');
 return filters+status+'<div id="newsroom-results">'+frontHTML+regions+'<p class="newsroom-empty" id="newsroom-no-matches" hidden>No headlines match these filters. Try another category, region or search, or <a href="#news-publishers">explore publishers</a>.</p></div>';
}
export async function refreshNews(html,fetcher,now=new Date()){
 const results=fetcher?await Promise.all(feeds.map(async feed=>{
  try{
   const r=await fetcher(feed.url,{signal:AbortSignal.timeout(14000)});
   if(!r.ok)throw Error('Publisher unavailable');
   const data=parseRSS(await r.text());
   return {feed,ok:true,items:normalizeItems(data,feed,now).slice(0,8)};
  }catch{return {feed,ok:false,items:[]}}
 })):feeds.map(feed=>({feed,ok:false,items:[]}));
 const seen=new Set(),items=[];
 for(const item of results.flatMap(x=>x.items).sort((a,b)=>(a.region==='Ethiopia & diaspora'?0:a.region==='Africa'?1:2)-(b.region==='Ethiopia & diaspora'?0:b.region==='Africa'?1:2)||b.date.localeCompare(a.date))){
  const key=new URL(item.url);key.search='';const id=key.href;
  if(seen.has(id))continue;seen.add(id);items.push(item);
 }
 const checked=results.filter(x=>x.ok).length;
 const content=renderNewsroom(items,results,fetcher,now,checked);
 const start='<!--ESA_NEWS_START-->',end='<!--ESA_NEWS_END-->';
 if(html.split(start).length!==2||html.split(end).length!==2||html.indexOf(start)>html.indexOf(end))throw Error('Invalid news slot');
 return html.slice(0,html.indexOf(start)+start.length)+content+html.slice(html.indexOf(end));
}
