// Stage only locally supplied, human-approved files. No remote media is fetched.
// A review record is not automatic proof of ownership: the editor must verify it.
import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
const MAX_FILE=20*1024*1024,MAX_TOTAL=100*1024*1024,MAX_CAP=256*1024;
const fields=['id','status','title','creator','category','kind','description','accessibility_text','published_on','reviewed_on','rights_basis','approval_ref','filename','sha256','has_speech','captions','recording_page'].sort().join(',');
const categories=new Set(['Music','Dance','Celebrations','Travel','Stories','Interviews','Heritage']);
const types={mp3:['audio','audio/mpeg'],m4a:['audio','audio/mp4'],wav:['audio','audio/wav'],ogg:['audio','audio/ogg'],mp4:['video','video/mp4'],webm:['video','video/webm']};
const clean=(s,n)=>typeof s==='string'&&s.trim()===s&&s.length>0&&s.length<=n&&!/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/u.test(s);
const date=s=>typeof s==='string'&&/^\d{4}-\d\d-\d\d$/.test(s)&&Number.isFinite(Date.parse(s+'T00:00:00Z'))&&new Date(s+'T00:00:00Z').toISOString().slice(0,10)===s;
const digest=s=>typeof s==='string'&&/^[a-f0-9]{64}$/.test(s);
const hash=b=>crypto.createHash('sha256').update(b).digest('hex');
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const assetName=e=>'atlas-media-'+e.filename;
const capName=e=>'atlas-media-'+e.captions.filename;
const slot=(html,name,body)=>{
 const a='<!--ESA_MEDIA_'+name+'_START-->',b='<!--ESA_MEDIA_'+name+'_END-->',i=html.indexOf(a),j=html.indexOf(b);
 if(i<0||j<i||html.indexOf(a,i+a.length)>=0||html.indexOf(b,j+b.length)>=0)throw Error('Expected one media slot: '+name);
 return html.slice(0,i+a.length)+body+html.slice(j);
};
function signature(raw,ext){
 if(raw.length<12)return false;
 const ascii=(a,b)=>raw.subarray(a,b).toString('ascii');
 return ext==='mp3'?(ascii(0,3)==='ID3'||(raw[0]===255&&(raw[1]&224)===224)):
  ext==='wav'?ascii(0,4)==='RIFF'&&ascii(8,12)==='WAVE':
  ext==='ogg'?ascii(0,4)==='OggS':
  ext==='mp4'||ext==='m4a'?ascii(4,8)==='ftyp':
  ext==='webm'?raw.subarray(0,4).equals(Buffer.from([0x1a,0x45,0xdf,0xa3])):false;
}
function validCaptions(c,id){
 return c&&Object.keys(c).sort().join(',')==='filename,language,sha256'&&c.filename===id+'.vtt'&&digest(c.sha256)&&typeof c.language==='string'&&/^[a-z]{2,3}(?:-[A-Z]{2})?$/.test(c.language);
}
function validate(data,now){
 if(!Number.isFinite(now.getTime())||!data||Object.keys(data).sort().join(',')!=='items,schema_version'||data.schema_version!==1||!Array.isArray(data.items)||data.items.length>60)throw Error('Invalid reviewed media schema');
 const ids=new Set(),hashes=new Set(),approved=[];
 for(const e of data.items){
  const ext=typeof e?.filename==='string'?e.filename.split('.').at(-1):'';
  if(!e||Object.keys(e).sort().join(',')!==fields||!clean(e.id,64)||!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(e.id)||
   !['approved','withdrawn'].includes(e.status)||!clean(e.title,180)||!clean(e.creator,120)||!categories.has(e.category)||
   !types[ext]||types[ext][0]!==e.kind||e.filename!==e.id+'.'+ext||!digest(e.sha256)||
   !clean(e.description,650)||!clean(e.accessibility_text,3000)||typeof e.has_speech!=='boolean'||
   !['creator-owned-upload','rights-holder-supplied-upload'].includes(e.rights_basis)||!clean(e.approval_ref,80)||!/^ESA-MEDIA-[A-Z0-9-]+$/.test(e.approval_ref)||
   !date(e.published_on)||!date(e.reviewed_on)||e.published_on>e.reviewed_on||Date.parse(e.reviewed_on+'T00:00:00Z')>now||
   (e.recording_page!==null&&(typeof e.recording_page!=='string'||!/^recording-[a-z0-9-]+\.html$/.test(e.recording_page)))||(e.captions!==null&&(e.kind!=='video'||!validCaptions(e.captions,e.id)))||(e.kind==='video'&&e.has_speech&&e.captions===null))throw Error('Invalid reviewed media record');
  if(ids.has(e.id)||hashes.has(e.sha256))throw Error('Duplicate reviewed media record');
  ids.add(e.id);hashes.add(e.sha256);
  if(e.status==='approved')approved.push({...e,ext,mime:types[ext][1],transport:'local'});
 }
 return approved.sort((a,b)=>b.published_on.localeCompare(a.published_on)||a.title.localeCompare(b.title,'en'));
}
const embedFields=['id','status','title','creator','category','description','accessibility_text','published_on','reviewed_on','rights_basis','approval_ref','provider','video_id','content_scope'].sort().join(',');
const embedCategories=new Set(['Travel','Stories','Interviews','Heritage','Celebrations']);
function validateEmbeds(data,now){
 if(!data||Object.keys(data).sort().join(',')!=='items,schema_version'||data.schema_version!==1||!Array.isArray(data.items)||data.items.length>60)throw Error('Invalid approved embed schema');
 const ids=new Set(),videos=new Set(),out=[];
 for(const e of data.items){
  if(!e||Object.keys(e).sort().join(',')!==embedFields||!clean(e.id,64)||!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(e.id)||
   !['approved','withdrawn'].includes(e.status)||!clean(e.title,180)||!clean(e.creator,120)||!embedCategories.has(e.category)||
   !clean(e.description,650)||!clean(e.accessibility_text,3000)||!date(e.published_on)||!date(e.reviewed_on)||e.published_on>e.reviewed_on||Date.parse(e.reviewed_on+'T00:00:00Z')>now||
   !['creator-authorized-embed','rights-holder-authorized-embed'].includes(e.rights_basis)||!clean(e.approval_ref,80)||!/^ESA-EMBED-[A-Z0-9-]+$/.test(e.approval_ref)||
   e.provider!=='youtube'||typeof e.video_id!=='string'||!/^[A-Za-z0-9_-]{11}$/.test(e.video_id)||e.content_scope!=='non-musical-video')throw Error('Invalid reviewed embed record');
  if(ids.has(e.id)||videos.has(e.video_id))throw Error('Duplicate reviewed embed');
  ids.add(e.id);videos.add(e.video_id);
  if(e.status==='approved')out.push({...e,kind:'video',transport:'embed',recording_page:null});
 }
 return out;
}
async function readAsset(folder,file,expected,limit){
 const p=path.join(folder,file),st=await fs.lstat(p);
 if(!st.isFile()||st.isSymbolicLink()||st.size<1||st.size>limit)throw Error('Invalid approved media file: '+file);
 const raw=await fs.readFile(p);
 if(hash(raw)!==expected)throw Error('Approved media hash mismatch: '+file);
 return raw;
}
async function buildAssets(items,folder){
 const expected=items.flatMap(e=>[e.filename,...(e.captions?[e.captions.filename]:[])]).sort();
 let actual=[];
 try{
  const st=await fs.lstat(folder);if(!st.isDirectory()||st.isSymbolicLink())throw Error('Invalid media folder');
  actual=(await fs.readdir(folder)).sort();
 }catch(e){if(e.code!=='ENOENT'||expected.length)throw e;}
 if(JSON.stringify(expected)!==JSON.stringify(actual))throw Error('Unexpected or missing approved media files');
 let total=0;const assets=new Map();
 for(const e of items){
  const raw=await readAsset(folder,e.filename,e.sha256,MAX_FILE);total+=raw.length;
  if(total>MAX_TOTAL||!signature(raw,e.ext))throw Error('Invalid approved media format or size limit');
  assets.set(assetName(e),raw);
  if(e.captions){
   const cap=await readAsset(folder,e.captions.filename,e.captions.sha256,MAX_CAP);
   const text=new TextDecoder('utf-8',{fatal:true}).decode(cap);
   if(!/^WEBVTT(?:[ \t]|\r?\n)/.test(text)||/[\u0000\u202a-\u202e\u2066-\u2069]/u.test(text))throw Error('Invalid WebVTT captions');
   assets.set(capName(e),cap);total+=cap.length;if(total>MAX_TOTAL)throw Error('Approved media size limit');
  }
 }
 return assets;
}
const stamp=e=>'<time datetime="'+esc(e.published_on)+'">'+esc(new Intl.DateTimeFormat('en-US',{dateStyle:'medium',timeZone:'UTC'}).format(new Date(e.published_on+'T00:00:00Z')))+'</time>';
const mediaType=e=>e.kind==='audio'?'Audio':'Video';
function card(e){
 const control=e.transport==='embed'?'<div class="media-embed-placeholder"><p>Authorized source video · Play without leaving Atlas</p><button type="button" class="btn" data-playback-id="'+esc(e.id)+'" disabled>Watch on Atlas</button> <a class="btn secondary small" href="https://www.youtube.com/watch?v='+esc(e.video_id)+'" target="_blank" rel="noopener noreferrer">Original source ↗</a></div>':e.kind==='audio'?'<audio controls preload="none" aria-label="'+esc(e.title)+'"><source src="'+assetName(e)+'" type="'+e.mime+'">Your browser does not support audio playback.</audio>':
 '<video controls playsinline preload="none" aria-label="'+esc(e.title)+'"><source src="'+assetName(e)+'" type="'+e.mime+'">'+(e.captions?'<track kind="captions" src="'+capName(e)+'" srclang="'+esc(e.captions.language)+'" label="Captions" default>':'')+'Your browser does not support video playback.</video>';
 return '<article class="card atlas-media-card" id="media-'+esc(e.id)+'" data-item data-media-type="'+esc(e.kind)+'" data-category="'+esc(e.category)+'" data-search="'+esc([e.title,e.creator,e.category,e.description].join(' '))+'"><div class="media-card-meta"><span class="pill">'+mediaType(e)+'</span><span class="pill">'+esc(e.category)+'</span>'+stamp(e)+'</div><h3>'+esc(e.title)+'</h3><p class="media-credit">'+esc(e.creator)+'</p>'+control+'<p>'+esc(e.description)+'</p><details><summary>Accessibility &amp; credits</summary><p>'+esc(e.accessibility_text)+'</p><p>Published with reviewed permission for this media on Atlas.</p></details></article>';
}
function library(items){
 const cats=[...new Set(items.map(e=>e.category))].sort();
 return '<div data-filter-root data-media-library><div class="searchpanel"><label class="field"><span>Find media</span><input data-search-input type="search" maxlength="200" placeholder="Title, creator or topic"></label><label class="field"><span>Format</span><select data-filter="mediaType"><option value="">All formats</option><option value="audio">Audio</option><option value="video">Video</option></select></label><label class="field"><span>Category</span><select data-filter="category"><option value="">All categories</option>'+cats.map(c=>'<option>'+esc(c)+'</option>').join('')+'</select></label></div><div class="controls"><button type="button" class="btn secondary small" data-reset>Clear filters</button><span class="results" data-count aria-live="polite">'+items.length+' entries</span></div><div class="grid atlas-media-grid">'+items.map(card).join('')+'</div><p class="notice" data-empty hidden>No media match these filters.</p></div>';
}
const empty='<div class="media-empty"><div><h3>Contribute to the Atlas collection</h3><p>Share a recording, performance or cultural story you have permission to publish. Our first reviewed media contributions will appear here.</p><a class="btn gold" href="media-submit.html">Contribute media</a></div></div>';
export async function stageReviewedMedia({output,mediaFile,embedFile,mediaDirectory,now}){
 const stat=await fs.lstat(mediaFile);
 if(!stat.isFile()||stat.isSymbolicLink()||stat.size>256*1024)throw Error('Invalid media registry file');
 const local=validate(JSON.parse(await fs.readFile(mediaFile,'utf8')),now);
 const embedStat=await fs.lstat(embedFile);
 if(!embedStat.isFile()||embedStat.isSymbolicLink()||embedStat.size>256*1024)throw Error('Invalid approved embed registry file');
 const embeds=validateEmbeds(JSON.parse(await fs.readFile(embedFile,'utf8')),now);
 const items=[...local,...embeds].sort((a,b)=>b.published_on.localeCompare(a.published_on)||a.title.localeCompare(b.title,'en'));
 if(new Set(items.map(e=>e.id)).size!==items.length)throw Error('Duplicate media ID across playback registries');
 const assets=await buildAssets(local,mediaDirectory);
 for(const [name,bytes] of assets){if(output.has(name))throw Error('Media asset collision');output.set(name,bytes);}
 const replace=(file,name,body)=>{
  if(!output.has(file))throw Error('Missing media page');
  output.set(file,Buffer.from(slot(output.get(file).toString('utf8'),name,body)));
 };
 replace('media.html','LIBRARY',items.length?library(items):empty);
 const recordingPages=[...output.keys()].filter(n=>/^recording-[a-z0-9-]+\.html$/.test(n));
 for(const e of items)if(e.recording_page!==null&&!recordingPages.includes(e.recording_page))throw Error('Unknown media recording association');
 for(const file of recordingPages){
  const associated=items.filter(e=>e.recording_page===file);
  replace(file,'RECORDING',associated.length?'<section class="section recording-playback" id="listen-watch" data-recording-media><h2>Listen &amp; watch</h2><p>Choose an available format to play without leaving this page.</p><div class="actions">'+associated.map(e=>'<button class="btn" type="button" data-playback-id="'+esc(e.id)+'" disabled>'+ (e.kind==='audio'?'Listen · '+esc(e.title):'Watch · '+esc(e.title))+'</button>').join('')+'</div><div class="grid atlas-media-grid">'+associated.map(card).join('')+'</div></section>':'<section class="recording-playback media-empty" id="listen-watch"><div><h2>Listen &amp; watch</h2><p>In-page audio and video are not available for this recording yet. Explore the original listening and research sources below.</p><a class="btn secondary small" href="media.html?q='+encodeURIComponent((output.get(file).toString('utf8').match(/<title>([^<]+) \| Ethio Sound Atlas<\/title>/)||[])[1]||'')+'#discover-videos">Find related video listings</a></div></section>');
 }
 for(const file of [...output.keys()].filter(n=>/^artist-[a-z0-9-]+\.html$/.test(n))){
  const page=output.get(file).toString('utf8');
  if(!page.includes('<!--ESA_MEDIA_ARTIST_START-->'))continue;
  const recordings=new Set([...page.matchAll(/href="(recording-[a-z0-9-]+\.html)(?:#[a-z-]+)?"/g)].map(m=>m[1]));
  const approved=items.filter(e=>recordings.has(e.recording_page));
  const msg=approved.length?'Choose an available Listen or Watch option below, or open a credited source.':'No reviewed in-page media is available for this artist yet. Listen at the credited sources below, or find related public video listings.';
  replace(file,'ARTIST','<p class="notice artist-playback-status">'+esc(msg)+'</p>');
 }
 const recent=items.slice(0,3).map(e=>'<a class="media-preview-item" href="media.html#media-'+esc(e.id)+'"><span class="pill">'+mediaType(e)+'</span><strong>'+esc(e.title)+'</strong><small>'+esc(e.creator)+'</small></a>').join('');
 replace('index.html','HOME',recent?'<div class="media-preview-list">'+recent+'</div>':'<div class="media-preview-list"><a class="media-preview-item" href="media.html#latest-uploads"><strong>Recent music uploads</strong><small>Explore current channel listings</small></a><a class="media-preview-item" href="media.html#media-library"><strong>Audio &amp; video library</strong><small>Reviewed creator contributions</small></a><a class="media-preview-item" href="media-submit.html"><strong>Share your media</strong><small>Performances, celebrations and stories</small></a></div>');
 const archive=items.map(e=>'<li><a href="media.html#media-'+esc(e.id)+'">'+esc(e.title)+'</a> · '+esc(e.creator)+' · '+stamp(e)+'</li>').join('');
 replace('archive.html','ARCHIVE',archive?'<ul class="media-archive-list">'+archive+'</ul>':'<p>Reviewed media contributions will remain accessible here as the collection grows. Explore the <a href="media.html">media library</a>.</p>');
 const searchCards=items.map(e=>'<article class="card record" data-item data-category="Media" data-search="'+esc([e.title,e.creator,e.category,e.description].join(' '))+'"><span class="pill">Media · '+mediaType(e)+'</span><h3><a href="media.html#media-'+esc(e.id)+'">'+esc(e.title)+'</a></h3><p>'+esc(e.creator)+' · '+esc(e.category)+'</p><button class="btn small" type="button" data-playback-id="'+esc(e.id)+'" disabled>'+(e.kind==='audio'?'Listen':'Watch')+'</button><a class="btn secondary small" href="media.html#media-'+esc(e.id)+'">Details</a></article>').join('');
 replace('search.html','SEARCH',searchCards);
 const current=output.get('atlas-search-index.js').toString('utf8'),mark='Object.freeze(',start=current.indexOf(mark)+mark.length,end=current.lastIndexOf(']);');
 if(start<mark.length||end<start)throw Error('Missing reviewed quick search index');
 const existing=JSON.parse(current.slice(start,end+1));
 const entries=items.map(e=>({title:e.title,path:'media.html#media-'+e.id,kind:e.kind==='video'?'Watch':e.category==='Music'?'Music':'Culture',description:e.creator+' · '+e.category,terms:e.description+' '+e.category+' '+e.creator,until:''}));
 const serialized=JSON.stringify([...entries,...existing]).replace(/</g,'\\u003c');
 const playback=items.map(e=>({
  id:e.id,title:e.title,creator:e.creator,kind:e.kind,transport:e.transport,
  path:'media.html#media-'+e.id,recording:e.recording_page,
  ...(e.transport==='local'?{src:assetName(e),mime:e.mime,captions:e.captions?{src:capName(e),language:e.captions.language}:null}:{video_id:e.video_id})
 }));
 const safePlay=JSON.stringify(playback).replace(/</g,'\\u003c');
 output.set('atlas-search-index.js',Buffer.from(current.slice(0,start)+serialized+current.slice(end+1)+'\nconst ATLAS_PLAYBACK_INDEX=Object.freeze('+safePlay+');\n'));
 return items.length;
}
