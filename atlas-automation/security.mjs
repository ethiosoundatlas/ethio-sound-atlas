// Small, dependency-free public HTTPS transport. No proxy, redirects, credentials
// in URLs, private IPv4 targets, compressed responses or unbounded responses.
import https from 'node:https';
import {Resolver} from 'node:dns/promises';
import net from 'node:net';
import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
export const MAX_JSON_BYTES=2*1024*1024;
export function safePublicURL(value,hosts=null){
 if(typeof value!=='string'&&!(value instanceof URL))return null;
 if(String(value).length>4096||/[\u0000-\u0020\u007f\\]/.test(String(value)))return null;
 try{
  const u=new URL(value);
  if(u.protocol!=='https:'||u.username||u.password||u.port||u.hostname.endsWith('.')||net.isIP(u.hostname)||!/^([a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z][a-z0-9-]{1,62}$/.test(u.hostname)||/\.(local|localhost|internal|lan|home|test|invalid|onion|arpa)$/.test(u.hostname))return null;
  if(hosts!==null&&(!Array.isArray(hosts)||!hosts.includes(u.hostname)))return null;
  return u.href;
 }catch{return null}
}
export function isPublicIPv4(ip){
 if(net.isIP(ip)!==4)return false;
 const [a,b,c]=ip.split('.').map(Number);
 // Reject private, loopback, link-local, multicast, shared, documentation,
 // reserved and special-purpose ranges (conservatively reject all 192.0/24).
 return !(a===0||a===10||a===127||a>=224||(a===100&&b>=64&&b<=127)||(a===169&&b===254)||(a===172&&b>=16&&b<=31)||(a===192&&(b===0||b===168||(b===88&&c===99)))||(a===198&&(b===18||b===19||(b===51&&c===100)))||(a===203&&b===0&&c===113));
}
export async function resolvePublic(host, resolver=new Resolver({timeout:3000,tries:2})){
 const addresses=await resolver.resolve4(host);
 if(!addresses.length||addresses.some(a=>!isPublicIPv4(a)))throw Error('Blocked non-public DNS address');
 return addresses[0];
}
export function validateReply(headers,limit=MAX_JSON_BYTES,format='json'){
 const type=String(headers['content-type']||'').split(';')[0].toLowerCase().trim();
 if(format==='xml'?!['application/rss+xml','application/atom+xml','application/xml','text/xml'].includes(type):type!=='application/json'&&!/^application\/[a-z0-9.+-]+\+json$/.test(type))throw Error('Unexpected response content type');
 if(headers['content-encoding']&&headers['content-encoding']!=='identity')throw Error('Compressed response rejected');
 if(headers['content-length']&&(!/^\d+$/.test(String(headers['content-length']))||Number(headers['content-length'])>limit))throw Error('Response too large');
}
export function publicFetch(hosts,{limit=MAX_JSON_BYTES,timeout=15000,format='json',userAgent='EthioSoundAtlas/3.1'}={}){
 if(!boundedText(userAgent,240))throw Error('Invalid User-Agent');
 return async (value,opts={})=>{
  const safe=safePublicURL(value,hosts);
  if(!safe)throw Error('Blocked external URL');
  const u=new URL(safe),address=await resolvePublic(u.hostname);
  // Resolve once, validate, then pin the connection to that IP while retaining
  // certificate verification for the original approved DNS hostname.
  return new Promise((resolve,reject)=>{
   const req=https.request(u,{method:'GET',agent:false,family:4,autoSelectFamily:false,lookup:(_hostname,options,callback)=>options?.all?callback(null,[{address,family:4}]):callback(null,address,4),headers:{Accept:format==='xml'?'application/rss+xml, application/xml, text/xml':'application/json','Accept-Encoding':'identity','User-Agent':userAgent},minVersion:'TLSv1.2',rejectUnauthorized:true,signal:opts.signal},res=>{
    const status=res.statusCode||0;
    if(status!==200){res.destroy();resolve({ok:false,status,json:async()=>{throw Error('Request failed')}});return}
    try{validateReply(res.headers,limit,format)}catch(e){res.destroy();reject(e);return}
    let bytes=0;const parts=[];
    res.on('data',chunk=>{bytes+=chunk.length;if(bytes>limit){req.destroy(Error('Response too large'));return}parts.push(chunk)});
    res.on('end',()=>{try{const raw=Buffer.concat(parts).toString('utf8');if(format==='xml'){resolve({ok:true,status,text:async()=>raw});return}const body=JSON.parse(raw);resolve({ok:true,status,json:async()=>body})}catch{reject(Error('Invalid JSON response'))}});
    res.on('error',()=>reject(Error('Response interrupted')));res.on('aborted',()=>reject(Error('Response interrupted')));
   });
   const timer=setTimeout(()=>req.destroy(Error('Request timed out')),timeout);
   req.on('error',()=>reject(Error('External request failed')));
   req.on('close',()=>clearTimeout(timer));req.end();
  });
 };
}
export async function readJSON(file,max=8*1024*1024){
 const fd=await fs.open(file,'r');
 try{
  const st=await fd.stat();if(!st.isFile()||st.size>max)throw Error('Invalid or oversized JSON input');
  const buf=Buffer.alloc(st.size+1);const {bytesRead}=await fd.read(buf,0,buf.length,0);
  if(bytesRead>max||bytesRead!==st.size)throw Error('Input changed or oversized');
  return JSON.parse(buf.subarray(0,bytesRead).toString('utf8'));
 }finally{await fd.close()}
}
export async function atomicJSON(file,obj,{privateFile=false}={}){
 const dir=path.dirname(file);
 if(privateFile){
  // Don't write through symlinked private directories. This protects against
  // accidental path escapes; it is not a defense against a malicious local OS user.
  const root=await fs.realpath(process.cwd()), rel=path.relative(process.cwd(),path.resolve(dir));
  if(rel.startsWith('..')||path.isAbsolute(rel))throw Error('Private output must stay within the working directory');
  let current=root;
  for(const part of rel.split(path.sep).filter(Boolean)){
   current=path.join(current,part);
   try{await fs.mkdir(current,{mode:0o700});}catch(e){if(e.code!=='EEXIST')throw e;}
   const st=await fs.lstat(current);if(!st.isDirectory()||st.isSymbolicLink())throw Error('Invalid private output directory');
  }
 }else await fs.mkdir(dir,{recursive:true,mode:0o755});
 const temp=path.join(dir,'.esa-'+crypto.randomUUID()+'.tmp');
 try{await fs.writeFile(temp,JSON.stringify(obj,null,2)+'\n',{flag:'wx',mode:privateFile?0o600:0o644});await fs.rename(temp,file);}
 finally{await fs.rm(temp,{force:true});}
}
export function boundedText(v,max=300){
 return typeof v==='string'&&v.trim().length>0&&v.length<=max&&!/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/.test(v);
}
