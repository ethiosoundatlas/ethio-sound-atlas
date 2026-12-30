// Weekly metadata discovery only; never downloads or publishes candidate images.
// Respect Wikimedia API etiquette: identify our service, serial requests, maxlag,
// bounded weekly budget and stop on rate/permission denial or server overload.
import fs from 'node:fs/promises';
import {publicFetch,safePublicURL,boundedText} from './security.mjs';
import {fileURLToPath} from 'node:url';
import path from 'node:path';
import {setTimeout as sleep} from 'node:timers/promises';
export const galleryGroups=year=>({
 addis:['Addis Ababa','Streets in Addis Ababa',year+' in Addis Ababa',(year-1)+' in Addis Ababa','Meskel','Timkat'],
 homepage:['Krar','Masenqo','Begena','Kebero','Musical instruments of Ethiopia','Musicians from Ethiopia'],
 washington:['Washington, D.C. skylines','National Cherry Blossom Festival','Georgetown Waterfront Park',year+' in Washington, D.C.',(year-1)+' Smithsonian Folklife Festival'],
 london:['Festivals in London','Skylines of London','Parks in London',year+' in London',(year-1)+' in London'],
 dubai:['Dubai Creek','Global Village (Dubai)','Parks in Dubai',year+' in Dubai',(year-1)+' in Dubai'],
 toronto:['Toronto Harbour','Festivals in Toronto','Toronto International Film Festival',year+' in Toronto',(year-1)+' in Toronto'],
 nairobi:['Streets in Nairobi','Skylines of Nairobi','Nairobi National Park',year+' in Nairobi',(year-1)+' in Nairobi']
});
export function planDiscovery(now=new Date()){
 const groups=galleryGroups(now.getUTCFullYear()),week=Math.floor(now.getTime()/604800000);
 const names=Object.keys(groups),rotation=week%names.length,ordered=[...names.slice(rotation),...names.slice(0,rotation)];
 const primary=ordered.map((group,i)=>({group,category:groups[group][(week+names.indexOf(group))%groups[group].length]}));
 return [...primary,...primary.slice(0,3).map(j=>({group:j.group,category:groups[j.group][(groups[j.group].indexOf(j.category)+1)%groups[j.group].length]}))];
}
const licenses=new Set(['CC BY 2.0','CC BY 3.0','CC BY 4.0','CC BY-SA 2.0','CC BY-SA 2.5','CC BY-SA 3.0','CC BY-SA 4.0','Public domain','CC0','Public Domain Mark']);
const fetcher=publicFetch(['commons.wikimedia.org'],{timeout:18000,userAgent:'EthioSoundAtlas/3.6.1 (photo metadata review; contact@ethiosoundatlas.com)'});
const isBlocked=v=>/\b(nudity|nude|pornograph\w*|sexual\w*|explicit|obscene|graphic violence|gore|copyright violation|deletion request|permission pending|no permission|no freedom of panorama)\b/i.test(v);
function plain(raw){return typeof raw==='string'?raw.replace(/<[^>]*>/g,' ').replace(/[\u0000-\u001f\u007f]/g,' ').replace(/\s+/g,' ').trim().slice(0,500):'';}
const centers={addis:[9.03,38.74],washington:[38.90,-77.04],london:[51.51,-0.13],dubai:[25.20,55.27],toronto:[43.65,-79.38],nairobi:[-1.29,36.82]};
function distanceKm(a,b){
 const rad=v=>v*Math.PI/180,dl=rad(b[0]-a[0]),dn=rad(b[1]-a[1]);
 const h=Math.sin(dl/2)**2+Math.cos(rad(a[0]))*Math.cos(rad(b[0]))*Math.sin(dn/2)**2;
 return 6371*2*Math.asin(Math.sqrt(Math.min(1,h)));
}
function reportedLocation(page,m){
 const c=Array.isArray(page.coordinates)?page.coordinates.find(x=>!x.globe||x.globe==='earth'):null;
 const lat=c?.lat??m.GPSLatitude?.value,lon=c?.lon??m.GPSLongitude?.value;
 if(lat==null||lon==null||lat===''||lon==='')return null;
 const a=Number(lat),b=Number(lon);
 return Number.isFinite(a)&&Number.isFinite(b)&&Math.abs(a)<=90&&Math.abs(b)<=180?[a,b]:null;
}
export function candidate(page,group,category){
 const i=page?.imageinfo?.[0],m=i?.extmetadata;
 if(!m||!boundedText(page.title,320)||!/^File:.+\.(?:jpg|jpeg)$/i.test(page.title)||i.width<640||i.height<360)return null;
 const val=k=>plain(m[k]?.value),license=val('LicenseShortName'),source=safePublicURL(i.descriptionurl,['commons.wikimedia.org']);
 const categories=(Array.isArray(page.categories)?page.categories:[]).map(x=>plain(x.title)).join(' ');
 if(!source||!licenses.has(license)||!val('Artist')||val('Restrictions')||isBlocked([page.title,val('ImageDescription'),categories].join(' ')))return null;
 const loc=reportedLocation(page,m),center=centers[group];
 if(center&&loc&&distanceKm(center,loc)>80)return null;
 // National ceremonies may occur anywhere in Ethiopia. Only shortlist a city
 // candidate if the source reports a nearby location or explicitly names Addis.
 if(group==='addis'&&['Meskel','Timkat'].includes(category)&&!loc&&!/addis[ _-]?(?:ababa|abeba)|አዲስ አበባ/i.test(page.title+' '+val('ImageDescription')+' '+categories))return null;
 const captured=val('DateTimeOriginal');
 return {group,category,title:page.title,source,author:val('Attribution')||val('Artist'),license,license_url:safePublicURL(val('LicenseUrl').replace(/^http:/,'https:')),capture_date_reported:captured||null,location_reported:loc?{latitude:Number(loc[0].toFixed(3)),longitude:Number(loc[1].toFixed(3))}:null,status:'NEEDS VISUAL AND RIGHTS REVIEW'};
}
function sourceKey(u){try{return decodeURIComponent(new URL(u).pathname).replace(/ /g,'_').normalize('NFC');}catch{return String(u);}}
const yearOf=s=>Number(String(s||'').match(/(?<!\d)(?:19|20)\d{2}(?!\d)/)?.[0])||0;
async function readCategory(job,approved,fetch){
 const {group,category}=job,url=new URL('https://commons.wikimedia.org/w/api.php');
 for(const [k,v] of Object.entries({action:'query',maxlag:'5',generator:'categorymembers',gcmtitle:'Category:'+category,gcmtype:'file',gcmlimit:'15',gcmsort:'timestamp',gcmdir:'desc',prop:'imageinfo|categories|coordinates',iiprop:'url|extmetadata|size',iiextmetadatafilter:'Artist|Attribution|LicenseShortName|LicenseUrl|Restrictions|ImageDescription|DateTimeOriginal|GPSLatitude|GPSLongitude',cllimit:'20',format:'json'}))url.searchParams.set(k,v);
 const fail=(reason,stop=false)=>({ok:false,group,category,reason,stop,items:[]});
 try{
  const r=await fetch(url,{signal:AbortSignal.timeout(20000)});
  if(!r.ok){const status=Number.isInteger(r.status)?r.status:0;return fail(status?'HTTP '+status:'request failed',[403,429,503].includes(status));}
  const d=await r.json();
  if(d.error){const code=typeof d.error.code==='string'&&/^[a-zA-Z0-9_-]{1,60}$/.test(d.error.code)?d.error.code:'unknown';return fail('API '+code,['maxlag','ratelimited','blocked','readonly'].includes(code));}
  return {ok:true,group,category,reason:null,stop:false,items:Object.values(d.query?.pages||{}).map(x=>candidate(x,group,category)).filter(x=>x&&!approved.has(sourceKey(x.source)))};
 }catch(e){
  const known=['Request timed out','External request failed','Response too large','Unexpected response content type','Compressed response rejected','Invalid JSON response','Blocked non-public DNS address','Response interrupted'];
  return fail(known.includes(e?.message)?e.message:'network or validation failure');
 }
}
export async function discover({now=new Date(),approvedSources=[],fetch=fetcher,delay=sleep}={}){
 const approved=new Set(approvedSources.map(sourceKey)),jobs=planDiscovery(now),responses=[];
 let stopped=false;
 for(let i=0;i<jobs.length;i++){
  const job=jobs[i];
  if(stopped){responses.push({...job,ok:false,reason:'deferred after upstream denial or overload',stop:false,items:[]});continue;}
  if(i>0)await delay(1500);
  const response=await readCategory(job,approved,fetch);responses.push(response);if(response.stop)stopped=true;
 }
 const results={},coverage={};
 for(const group of Object.keys(galleryGroups(now.getUTCFullYear()))){
  const seen=new Set(),series=new Map(),own=responses.filter(x=>x.group===group);
  const sorted=own.flatMap(x=>x.items).sort((a,b)=>yearOf(b.capture_date_reported)-yearOf(a.capture_date_reported)||String(b.capture_date_reported||'').localeCompare(String(a.capture_date_reported||'')));
  results[group]=sorted.filter(x=>{
   const key=sourceKey(x.source);
   // Prevent numbered photos from the same event overwhelming a gallery.
   const seriesKey=x.title.toLowerCase().replace(/\s+\d{1,3}(?:\s*\(cropped\))?\.(?:jpg|jpeg)$/i,'.jpg');
   if(seen.has(key)||(series.get(seriesKey)||0)>=2)return false;
   seen.add(key);series.set(seriesKey,(series.get(seriesKey)||0)+1);return true;
  }).slice(0,20);
  coverage[group]={successful:own.filter(x=>x.ok).length,planned:own.length,candidates:results[group].length};
 }
 const successful=responses.filter(x=>x.ok).length;
 return {checked_at:now.toISOString(),status:'UNREVIEWED CANDIDATES ONLY. Do not publish automatically.',discovery_status:successful===jobs.length?'complete':successful===0?'unavailable':'partial',requests:{successful,planned:jobs.length},coverage,sources:responses.map(({ok,group,category,reason})=>({ok,group,category,reason})),candidates:results};
}
async function main(){
 const items=JSON.parse(await fs.readFile(new URL('./approved-city-photos.json',import.meta.url),'utf8'));
 const home=JSON.parse(await fs.readFile(new URL('./approved-home-photos.json',import.meta.url),'utf8'));
 const report=await discover({approvedSources:[...items,...home].map(x=>x.source)});
 await fs.mkdir('_atlas_photo_review',{recursive:true});await fs.writeFile('_atlas_photo_review/photo-candidates.json',JSON.stringify(report,null,2)+'\n');
 const rows=Object.entries(report.coverage).map(([g,x])=>[g,x.successful+'/'+x.planned,x.candidates]);
 const lines=['## Atlas photo discovery (review only)','',report.requests.successful+'/'+report.requests.planned+' source requests succeeded ('+report.discovery_status+'). No public website files changed.','','| Gallery | Sources successful | Candidates |','|---|---:|---:|',...rows.map(row=>'| '+row.join(' | ')+' |'),'','All candidates still require human visual, rights, and location review.'];
 console.log(lines.join('\n'));
 if(report.discovery_status!=='complete')console.warn('::warning title=Atlas photo discovery incomplete::Some source requests failed or were deferred; inspect photo-candidates.json for reasons.');
 if(process.env.GITHUB_STEP_SUMMARY)await fs.appendFile(process.env.GITHUB_STEP_SUMMARY,lines.join('\n')+'\n');
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url))await main();
