// Optional provider discovery; requires owner-authorized API access.
// No event images, description HTML, tickets, prices, private data or retained archive.
import {publicFetch,safePublicURL,boundedText} from './security.mjs';
const queries=['Ethiopian','Habesha','Ethio jazz','Eritrean'];
const hosts=['www.ticketmaster.com','www.ticketmaster.co.uk','www.ticketmaster.ca','www.ticketmaster.de','www.ticketmaster.fr','www.ticketmaster.nl','www.ticketmaster.dk','www.ticketmaster.se','www.ticketmaster.com.au','www.ticketmaster.ie','www.ticketmaster.no','www.ticketmaster.co.nz','www.ticketmaster.be','www.ticketmaster.es','www.ticketmaster.fi','www.ticketmaster.at','www.ticketmaster.ch'];
const meaningful=/\b(?:ethiopian?|habesha|ethio[ -]?jazz|eritrean?)\b/i;
const validTime=s=>typeof s==='string'&&/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ$/.test(s)&&Number.isFinite(Date.parse(s));
const validZone=z=>{try{return typeof z==='string'&&z.length<=64&&!!new Intl.DateTimeFormat('en',{timeZone:z})}catch{return false}};
export function normalizeProvider(rows,now){
 if(!Array.isArray(rows))return [];
 const result=[];
 for(const x of rows.slice(0,25)){
  const v=x?._embedded?.venues?.[0],date=x?.dates?.start?.dateTime,zone=x?.dates?.timezone,status=x?.dates?.status?.code,segment=x?.classifications?.[0]?.segment?.name;
  if(!boundedText(x?.id,100)||!/^[A-Za-z0-9_-]+$/.test(x.id)||!boundedText(x.name,200)||!meaningful.test(x.name+' '+(Array.isArray(x._embedded?.attractions)?x._embedded.attractions.slice(0,20).map(a=>typeof a?.name==='string'?a.name.slice(0,200):'').join(' '):''))||!['Music','Arts & Theatre','Film'].includes(segment)||!['onsale','offsale'].includes(status)||x.dates?.start?.dateTBD||x.dates?.start?.dateTBA||x.dates?.start?.timeTBA||!validTime(date)||!validZone(zone)||Date.parse(date)<=now.getTime()||Date.parse(date)>now.getTime()+180*86400000)continue;
  if(!boundedText(v?.name,200)||!boundedText(v?.city?.name,100)||!boundedText(v?.country?.name,100))continue;
  const url=safePublicURL(x.url,hosts);if(!url||!new URL(url).pathname.includes('/event/'))continue;
  const u=new URL(url);u.search='';u.hash='';
  result.push({id:x.id,title:x.name,venue:v.name,city:[v.city.name,boundedText(v.state?.stateCode,30)?v.state.stateCode:null,v.country.name].filter(Boolean).join(', '),start:date,timezone:zone,url:u.href,expires:new Date(Math.min(Date.parse(date),now.getTime()+8*3600000)).toISOString()});
 }
 return result;
}
export async function discoverProviderEvents({enabled=false,key='',fetcher=publicFetch(['app.ticketmaster.com'],{timeout:10000,userAgent:'EthioSoundAtlas/3.7 Event Discovery'}),now=new Date()}={}){
 if(!enabled||!key)return {status:'disabled',items:[]};
 // Secrets are never returned, rendered, logged or put into generated assets.
 if(!/^[A-Za-z0-9_-]{12,160}$/.test(key))return {status:'unavailable',items:[]};
 const store=new Map();
 let success=0;
 for(const keyword of queries){
  try{
   const url=new URL('https://app.ticketmaster.com/discovery/v2/events.json');
   for(const [k,v] of Object.entries({apikey:key,keyword,size:'20',sort:'date,asc',startDateTime:now.toISOString().replace(/\.\d+Z$/,'Z'),endDateTime:new Date(now.getTime()+180*86400000).toISOString().replace(/\.\d+Z$/,'Z'),source:'ticketmaster'}))url.searchParams.set(k,v);
   const res=await fetcher(url.href,{signal:AbortSignal.timeout(12000)});if(!res.ok)continue;
   const data=await res.json();if(!data||typeof data!=='object'||!data.page)continue;
   success++;
   for(const e of normalizeProvider(data._embedded?.events,now))store.set(e.id,e);
  }catch{}
 }
 if(!success)return {status:'unavailable',items:[]};
 const items=[...store.values()].sort((a,b)=>a.start.localeCompare(b.start)).slice(0,30);
 return {status:'ok',checkedAt:now.toISOString().slice(0,16).replace('T',' '),items};
}
