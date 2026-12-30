// Weekly metadata discovery only; never downloads or publishes candidate images.
// Review source page, license, rights, date, caption, visual quality and suitability.
import fs from 'node:fs/promises';
import {publicFetch,safePublicURL,boundedText} from './security.mjs';
const current=new Date().getUTCFullYear(),previous=current-1;
const groups={
 addis:[current+' in Addis Ababa',previous+' in Addis Ababa','Addis Ababa','Streets in Addis Ababa','Meskel','Timkat'],
 washington:[current+' in Washington, D.C.',current+' Smithsonian Folklife Festival','Washington, D.C. skylines','National Cherry Blossom Festival','Georgetown Waterfront Park'],
 london:[current+' in London',previous+' in London','Festivals in London','Skylines of London','Parks in London'],
 dubai:[current+' in Dubai',previous+' in Dubai','Dubai Creek','Global Village (Dubai)','Parks in Dubai'],
 toronto:[current+' in Toronto',previous+' in Toronto','Toronto Harbour','Festivals in Toronto','Toronto International Film Festival'],
 nairobi:[current+' in Nairobi',previous+' in Nairobi','Streets in Nairobi','Skylines of Nairobi','Nairobi National Park'],
 homepage:['Krar','Masenqo','Begena','Kebero','Musical instruments of Ethiopia','Musicians from Ethiopia']
};
const licenses=new Set(['CC BY 2.0','CC BY 3.0','CC BY 4.0','CC BY-SA 2.0','CC BY-SA 2.5','CC BY-SA 3.0','CC BY-SA 4.0','Public domain','CC0','Public Domain Mark']);
const fetcher=publicFetch(['commons.wikimedia.org'],{timeout:18000});
const isBlocked=v=>/\b(nudity|nude|pornograph\w*|sexual\w*|explicit|obscene|graphic violence|gore|copyright violation|deletion request|permission pending|no permission|no freedom of panorama)\b/i.test(v);
function plain(raw){return typeof raw==='string'?raw.replace(/<[^>]*>/g,' ').replace(/[\u0000-\u001f\u007f]/g,' ').replace(/\s+/g,' ').trim().slice(0,500):'';}
export function candidate(page,group,category){
 const i=page?.imageinfo?.[0],m=i?.extmetadata;
 if(!m||!boundedText(page.title,320)||!/^File:.+\.(?:jpg|jpeg)$/i.test(page.title)||i.width<640||i.height<360)return null;
 const val=k=>plain(m[k]?.value),license=val('LicenseShortName'),source=safePublicURL(i.descriptionurl,['commons.wikimedia.org']);
 const categories=(page.categories||[]).map(x=>plain(x.title)).join(' ');
 if(!source||!licenses.has(license)||!val('Artist')||val('Restrictions')||isBlocked([page.title,val('ImageDescription'),categories].join(' ')))return null;
 const captured=val('DateTimeOriginal');
 return {group,category,title:page.title,source,author:val('Attribution')||val('Artist'),license,license_url:safePublicURL(val('LicenseUrl').replace(/^http:/,'https:')),capture_date_reported:captured||null,status:'NEEDS VISUAL AND RIGHTS REVIEW'};
}
async function readCategory(group,category,approved){
 const url=new URL('https://commons.wikimedia.org/w/api.php');
 for(const [k,v] of Object.entries({action:'query',generator:'categorymembers',gcmtitle:'Category:'+category,gcmtype:'file',gcmlimit:'25',gcmsort:'timestamp',gcmdir:'desc',prop:'imageinfo|categories',iiprop:'url|extmetadata|size',cllimit:'20',format:'json'}))url.searchParams.set(k,v);
 try{const r=await fetcher(url,{signal:AbortSignal.timeout(20000)});if(!r.ok)throw Error('request failed');const d=await r.json();if(d.error)throw Error('API response error');
  return {ok:true,group,category,items:Object.values(d.query?.pages||{}).map(x=>candidate(x,group,category)).filter(x=>x&&!approved.has(x.source))};
 }catch{return {ok:false,group,category,items:[]};}
}
async function main(){
 const items=JSON.parse(await fs.readFile(new URL('./approved-city-photos.json',import.meta.url),'utf8'));
 const home=JSON.parse(await fs.readFile(new URL('./approved-home-photos.json',import.meta.url),'utf8'));
 const approved=new Set([...items,...home].map(x=>x.source));
 const jobs=Object.entries(groups).flatMap(([g,cats])=>cats.map(c=>[g,c]));
 const responses=[];
 for(let i=0;i<jobs.length;i+=4)responses.push(...await Promise.all(jobs.slice(i,i+4).map(([g,c])=>readCategory(g,c,approved))));
 const results={};
 for(const group of Object.keys(groups)){
  const seen=new Set();
  results[group]=responses.filter(x=>x.group===group).flatMap(x=>x.items).filter(x=>{if(seen.has(x.source))return false;seen.add(x.source);return true;}).sort((a,b)=>String(b.capture_date_reported||'').localeCompare(String(a.capture_date_reported||''))).slice(0,35);
 }
 const report={checked_at:new Date().toISOString(),status:'UNREVIEWED CANDIDATES ONLY. Do not publish automatically.',sources:responses.map(({ok,group,category})=>({ok,group,category})),candidates:results};
 await fs.mkdir('_atlas_photo_review',{recursive:true});await fs.writeFile('_atlas_photo_review/photo-candidates.json',JSON.stringify(report,null,2)+'\n');
 console.log(Object.entries(results).map(([g,x])=>g+': '+x.length).join('\n'));
 console.log(responses.filter(x=>x.ok).length+'/'+jobs.length+' category requests successful. No public website files changed.');
}
if(process.argv[1]&&process.argv[1].endsWith('discover-photos.mjs'))await main();
