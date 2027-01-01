// Only the documented GOV.UK Content API is called. Reviewed events are read locally. No secrets, third-party
// HTML, medical judgments, raw JSON, or user submissions are published.
import fs from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import crypto from 'node:crypto';
import {publicFetch} from './security.mjs';
import {renderHomeEvents,renderArchiveEvents} from './render-events.mjs';
import {renderExperiences} from './render-experiences.mjs';
import {discoverProviderEvents} from './discover-events.mjs';
import {stageReviewedMedia} from './render-media.mjs';
import {refreshNews,createNewsFetcher} from './render-news.mjs';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const endpoint='https://www.gov.uk/api/content/foreign-travel-advice/ethiopia';
const start=name=>'<!--ESA_GOV_'+name+'_START-->', end=name=>'<!--ESA_GOV_'+name+'_END-->';
const advicePath='/foreign-travel-advice/ethiopia';
function sourceTimestamp(payload,now){
 const t=payload?.public_updated_at;
 const notice=payload?.withdrawn_notice;
 const hasWithdrawalNotice=notice!=null && (typeof notice!=='object' || Array.isArray(notice) || Object.keys(notice).length>0);
 if(payload?.base_path!==advicePath || payload?.withdrawn===true || hasWithdrawalNotice || typeof t!=='string' || t.length>40 ||
   !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,9})?(?:Z|[+-]\d{2}:\d{2})$/.test(t))return null;
 const ms=Date.parse(t);
 return Number.isFinite(ms)&&ms>=Date.UTC(2000,0,1)&&ms<=now.getTime()+60000?new Date(ms).toISOString():null;
}
export function renderStatus(html,payload,now=new Date()){
 const checked=now.toISOString();
 let date='Not available',status='Source temporarily unavailable or could not be validated. Attempted '+checked+'. Consult the official source directly.';
 const stamp=sourceTimestamp(payload,now);
 if(stamp){
  date=stamp;
  status='Source metadata checked '+checked+'. This is not an assessment of safety.';
 }
 for(const [name,value] of [['STATUS',status],['DATE',date]]){
  const a=start(name),b=end(name),i=html.indexOf(a),j=html.indexOf(b);
  if(i<0||j<i||html.indexOf(a,i+a.length)>=0||html.indexOf(b,j+b.length)>=0)throw Error('Expected exactly one source metadata slot');
  html=html.slice(0,i+a.length)+value+html.slice(j);
 }
 return html;
}
const sha=raw=>crypto.createHash('sha256').update(raw).digest('hex');
export async function stage({source=path.join(root,'docs'),target=path.join(root,'_atlas_site'),manifest=path.join(root,'atlas-automation','manifest.json'),fetcher=publicFetch(['www.gov.uk']),now=new Date(),eventFile=path.join(root,'atlas-automation','approved-events.json'),mediaFile=path.join(root,'atlas-automation','approved-media.json'),embedFile=path.join(root,'atlas-automation','approved-embeds.json'),mediaDirectory=path.join(root,'atlas-automation','media'),newsFetcher=null,eventDetailsFile=path.join(root,'atlas-automation','approved-event-details.json'),discoveryOptions={}}={}){
 const m=JSON.parse(await fs.readFile(manifest,'utf8'));
 const allowed=Object.keys(m).sort();
 if(!allowed.length||allowed.length>500||allowed.some(n=>!(/^(?:[a-z0-9-]+\.html|styles\.css|client\.js|atlas-experience\.js|event-flyer-[a-z0-9-]+\.jpg|newsroom\.(?:css|js)|robots\.txt|krar-photo\.jpg|atlas-logo\.svg|atlas-search-index\.js|artist-photo-(?:mulatu\.jpg|emahoy\.png|aster\.jpg|mahmoud\.jpg)|city-photo-(?:addis|washington|london|dubai|toronto|nairobi)-(?:[1-9]|[12][0-9]|30)\.jpg|home-instrument-(?:[1-9]|1[0-9]|20)\.jpg|CNAME|\.nojekyll)$/.test(n))))throw Error('Invalid manifest');
 const sourceStat=await fs.lstat(source);
 if(!sourceStat.isDirectory()||sourceStat.isSymbolicLink())throw Error('Invalid public source directory');
 const names=(await fs.readdir(source)).sort();
 if(JSON.stringify(allowed)!==JSON.stringify(names))throw Error('Unexpected or missing public files; regenerate automation manifest when upgrading.');
 const output=new Map();
 for(const n of names){
  const f=path.join(source,n),st=await fs.lstat(f);
  if(!st.isFile()||st.isSymbolicLink()||st.size>10*1024*1024)throw Error('Unexpected file type or size');
  const raw=await fs.readFile(f);
  // GitHub web entry can leave a single newline in .nojekyll. Treat only
  // empty or newline-only markers as equivalent to the reviewed empty file.
  if(n==='.nojekyll'&&m[n]===sha(Buffer.alloc(0))&&[ '', '\n', '\r\n' ].includes(raw.toString('utf8'))){
   output.set(n,Buffer.alloc(0));continue;
  }
  if(sha(raw)!==m[n])throw Error('Public file changed from reviewed release: '+n);
  output.set(n,raw);
 }
 let payload=null;
 try{
  const resp=await fetcher(endpoint,{signal:AbortSignal.timeout(12000)});
  if(resp.ok)payload=await resp.json();
 }catch{ /* Fail closed with dated check failure and the source link. */ }
 output.set('alerts.html',Buffer.from(renderStatus(output.get('alerts.html').toString('utf8'),payload,now)));
 const eventStat=await fs.lstat(eventFile);
 if(!eventStat.isFile()||eventStat.isSymbolicLink()||eventStat.size>256*1024)throw Error('Invalid reviewed event file');
 const events=JSON.parse(await fs.readFile(eventFile,'utf8'));
 const detailStat=await fs.lstat(eventDetailsFile);
 if(!detailStat.isFile()||detailStat.isSymbolicLink()||detailStat.size>256*1024)throw Error('Invalid approved event detail file');
 const details=JSON.parse(await fs.readFile(eventDetailsFile,'utf8'));
 const discovery=await discoverProviderEvents({...discoveryOptions,now});
 renderExperiences(output,events,details,now,discovery);
 output.set('index.html',Buffer.from(renderHomeEvents(output.get('index.html').toString('utf8'),events,now)));
 output.set('archive.html',Buffer.from(renderArchiveEvents(output.get('archive.html').toString('utf8'),events,now)));
 await stageReviewedMedia({output,mediaFile,embedFile,mediaDirectory,now});
 output.set('news.html',Buffer.from(await refreshNews(output.get('news.html').toString('utf8'),newsFetcher,now)));
 // No staging output is published until all release files are checked.
 await fs.mkdir(target,{recursive:false,mode:0o755});
 for(const [name,raw] of output)await fs.writeFile(path.join(target,name),raw,{flag:'wx'});
 return Boolean(sourceTimestamp(payload,now));
}
// Package integrity and reviewed event validation remain fatal. A remote advisory
// failure has its own explicit unavailable state; never republish a stale date.
export async function runPublishing(options={},logger=console){
 try{
  const ok=await stage(options);
  if(ok)logger.log('GOV.UK metadata checked; staged approved files.');
  else logger.warn('::warning title=Official UK travel metadata unavailable::Source date withheld; direct official link retained. Approved website package staged.');
  return 0;
 }catch(e){
  logger.error('Build blocked: '+e.message);
  return 1;
 }
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 process.exitCode=await runPublishing({newsFetcher:createNewsFetcher(),discoveryOptions:{enabled:process.env.ATLAS_TICKETMASTER_DISCOVERY_ENABLED==='true',key:process.env.ATLAS_TICKETMASTER_API_KEY||''}});
}
