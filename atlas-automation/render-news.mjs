// Only fixed publisher RSS feeds. No media, article descriptions, HTML or redirects.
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
  out.push({title:row.title,url,date:new Date(date).toISOString().slice(0,10),name:feed.name,category,region});
 }
 return out;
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
 const status=fetcher?checked+' of '+feeds.length+' feeds checked successfully · '+now.toISOString().slice(0,16).replace('T',' ')+' UTC. '+(items.length?'Publication dates are supplied by publishers.':'No recent validated headlines available. Use the source directory below.'):'Automatic refresh has not run; use the source directory below.';
 const cards=items.map(x=>'<article class="card news-feed-card" data-news-category="'+esc(x.category)+'" data-news-region="'+esc(x.region)+'"><div class="news-meta"><span class="pill">'+esc(x.category)+'</span><span>'+esc(x.region)+'</span></div><p class="sub"><time datetime="'+x.date+'">'+x.date+'</time> · '+esc(x.name)+'</p><h3>'+esc(x.title)+'</h3><a href="'+esc(x.url)+'" target="_blank" rel="noopener noreferrer">Read at publisher ↗</a></article>').join('');
 const content='<p class="notice" role="status">'+esc(status)+'</p>'+(items.length?'<div class="news-filter" id="news-filter" hidden><label>Category<select id="news-category"><option value="">All categories</option>'+[...new Set(items.map(x=>x.category))].sort().map(x=>'<option>'+esc(x)+'</option>').join('')+'</select></label><label>Region<select id="news-region"><option value="">All regions</option>'+[...new Set(items.map(x=>x.region))].sort().map(x=>'<option>'+esc(x)+'</option>').join('')+'</select></label></div><p id="news-filter-status" class="muted" aria-live="polite"></p><div class="grid news-grid" id="news-grid">'+cards+'</div>':'');
 const start='<!--ESA_NEWS_START-->',end='<!--ESA_NEWS_END-->';
 if(html.split(start).length!==2||html.split(end).length!==2||html.indexOf(start)>html.indexOf(end))throw Error('Invalid news slot');
 return html.slice(0,html.indexOf(start)+start.length)+content+html.slice(html.indexOf(end));
}
