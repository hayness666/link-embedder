import test from 'node:test';
import assert from 'node:assert/strict';
import {simplePayload,backupMetadata} from '../../src/simple-cards.js';
import {backupRequests,providerOutage,transportUnavailable,backupProviders} from '../../src/adapters.js';
import {readConfig} from '../../src/config.js';
import {parseSocialUrl} from '../../src/previews.js';
import {readFile} from 'node:fs/promises';
const config=readConfig({PROVIDER_SHARING_APPROVED:'yes',BACKUP_PROVIDER_SHARING_APPROVED:'yes'});
const html=(tags)=>new Response(Object.entries(tags).map(([k,v])=>'<meta property="'+k+'" content="'+v+'">').join(''),{headers:{'content-type':'text/html'}});
const json=data=>new Response(JSON.stringify(data),{headers:{'content-type':'application/json'}});
const outage=()=>new Response(null,{status:503});
const render=(url,fetcher,flag=true,embeds=[])=>simplePayload(url,config.modes,embeds,fetcher,()=>{},flag);
const instagram='https://www.instagram.com/p/CraftDemo';
const twitter='https://twitter.com/paperstudio/status/123';
const reddit='https://www.reddit.com/r/crafts/comments/abc/paper';
const bluesky='https://bsky.app/profile/paper.test/post/abc123';
const tiktok='https://www.tiktok.com/@paperstudio/video/123';
test('separate operator approval is off by default; registry uses fixed endpoints and no tracking',()=>{
 assert.equal(readConfig({PROVIDER_SHARING_APPROVED:'yes'}).backupProvidersApproved,false);
 assert.equal(config.backupProvidersApproved,true);
 for(const url of [instagram,twitter,reddit,bluesky,tiktok]) {
  const link=parseSocialUrl(url+'?utm_source=private&tracking=ignored');
  for(const {host,url:target} of backupRequests(link)) {
   const u=new URL(target);assert.equal(u.hostname,host);assert.equal(u.protocol,'https:');assert.doesNotMatch(target,/utm_source|tracking=ignored/);
  }
 }
 assert.deepEqual(backupRequests(parseSocialUrl(instagram+'?img_index=2')),[]);
 assert.deepEqual(backupRequests(parseSocialUrl('https://www.instagram.com/stories/paperstudio/123')),[]);
});
test('Instagram fails over to independent host, stops after verified exact media',async()=>{
 const calls=[];const image='https://vxinstagram.com/offload/CraftDemo/0';
 const p=await render(instagram,async u=>{calls.push(u);return calls.length===1?outage():html({'og:url':instagram,'og:image':image});});
 assert.deepEqual(calls,['https://oginstagram.com/p/CraftDemo?e=c','https://vxinstagram.com/p/CraftDemo']);
 assert.ok(JSON.stringify(p).includes(image));
});
test('second Instagram backup after first is offline; no request on 403 or mismatched identity',async()=>{
 const calls=[];const image='https://fxig.seria.moe/offload/CraftDemo/0';
 const p=await render(instagram,async u=>{calls.push(u);return calls.length<3?outage():html({'og:url':instagram,'og:image':image});});
 assert.deepEqual(calls,['https://oginstagram.com/p/CraftDemo?e=c','https://vxinstagram.com/p/CraftDemo','https://fxig.seria.moe/p/CraftDemo']);assert.ok(JSON.stringify(p).includes(image));
 for(const response of [()=>new Response(null,{status:403}),()=>html({'og:url':instagram+'Wrong','og:image':image})]){
  const requests=[];await render(instagram,async u=>{requests.push(u);return requests.length===1?outage():response();});assert.equal(requests.length,2);
 }
});
test('Twitter backup verifies exact ID, valid public fields and still image; second backup only when first unavailable',async()=>{
 const calls=[];const picture='https://pbs.twimg.com/media/paper.jpg';
 const p=await render(twitter,async u=>{calls.push(u);return calls.length===1?outage():json({tweetURL:twitter,tweetID:'123',possibly_sensitive:false,user_name:'Paper Studio',text:'Folded stars',mediaURLs:[picture]});});
 assert.equal(calls[1],'https://api.vxtwitter.com/paperstudio/status/123');assert.ok(JSON.stringify(p).includes(picture));
 const retries=[];await render(twitter,async u=>{retries.push(u);return retries.length<3?outage():json({url:twitter,provider_name:'Twitter',author_name:'Paper Studio'});});
 assert.equal(new URL(retries[2]).hostname,'publish.x.com');
 for(const fields of [{possibly_sensitive:true,tweetID:'123'},{possibly_sensitive:false,tweetID:'124'}]) {
  const calls=[];await render(twitter,async u=>{calls.push(u);return calls.length===1?outage():json({tweetURL:twitter,text:'Paper',...fields});});assert.equal(calls.length,2);
 }
});
test('Reddit and Bluesky backups return exact validated metadata and image URLs',async()=>{
 for(const [url,host,img,tags] of [
  [reddit,'rxddit.com','https://i.redd.it/paper.jpg',{'og:title':'u/paperstudio on r/crafts','twitter:creator':'Folded stars'}],
  [bluesky,'bskye.app','https://cdn.bsky.app/img/feed_thumbnail/plain/did:plc:craft/bafypaper@jpeg',{'twitter:title':'Paper Studio'}]
 ]) {
  const calls=[];const p=await render(url,async u=>{calls.push(u);return calls.length===1?outage():html({'og:url':url,'og:image':img,'og:description':'Folded paper',...tags});});
  assert.equal(new URL(calls[1]).hostname,host);assert.ok(JSON.stringify(p).includes(img));assert.match(JSON.stringify(p),/Folded paper/);
 }
});
test('TikTok video fallback attempts the exact backup video attachment, not arbitrary URLs',async()=>{
 const calls=[];const source='https://tiktxk.com/meta/123/video';
 // Synthetic MP4 signature only, never a real media download.
 const bytes=Buffer.alloc(16);bytes.writeUInt32BE(16);bytes.write('ftyp',4,'ascii');bytes.write('isom',8,'ascii');
 const p=await render(tiktok,async u=>{calls.push(u);if(calls.length===1)return outage();if(calls.length===2)return html({'og:url':tiktok,'og:video':source,'og:video:type':'video/mp4'});assert.equal(u,source);return new Response(bytes,{headers:{'content-type':'video/mp4'}});});
 assert.equal(calls[1],'https://www.tiktxk.com/@paperstudio/video/123');assert.equal(p.files[0].name,'tiktok-video-0.mp4');
 const bad=[];await render(tiktok,async u=>{bad.push(u);return bad.length===1?outage():html({'og:url':tiktok,'og:video':'https://tiktxk.com/meta/999/video','og:video:type':'video/mp4'});});assert.equal(bad.length,2);
});
test('all service outages still preserve link; primary access denials never send to backup recipients',async()=>{
 for(const status of [401,403,404,429]) {
  const calls=[];await render(twitter,async u=>{calls.push(u);return new Response(null,{status});});assert.equal(calls.length,1);
 }
 const calls=[];const p=await render(twitter,async u=>{calls.push(u);return outage();});assert.equal(calls.length,4);assert.equal(calls.at(-1),twitter);assert.match(JSON.stringify(p),/Media preview unavailable/);
 const optedOut=[];await render(twitter,async u=>{optedOut.push(u);return outage();},false);assert.deepEqual(optedOut,['https://api.fxtwitter.com/2/status/123',twitter]);
});
test('only recognized transport outages fail over; redirect or permission errors stop',async()=>{
 assert.equal(transportUnavailable({cause:{code:'ENOTFOUND'}}),true);assert.equal(providerOutage({transportUnavailable:true}),true);
 assert.equal(transportUnavailable(new TypeError('redirect failed')),false);assert.equal(transportUnavailable({cause:{code:'CERT_HAS_EXPIRED'}}),false);
 const calls=[];await render(twitter,async u=>{calls.push(u);if(calls.length===1)throw Object.assign(new TypeError('fetch failed'),{cause:{code:'ECONNREFUSED'}});return new Response(null,{status:403});});assert.equal(calls.length,2);
 const denied=[];await render(twitter,async u=>{denied.push(u);throw new TypeError('redirect failed');});assert.equal(denied.length,1);
});
test('backup sources are named and linked in website Help and disclosed in Privacy',async()=>{
 const help=await readFile(new URL('../../src/website/pages/help.html',import.meta.url),'utf8');
 const privacy=await readFile(new URL('../../src/website/pages/privacy.html',import.meta.url),'utf8');
 for(const host of new Set(Object.values(backupProviders).flat())) {
  if(host==='www.tiktok.com') assert.match(help,/TikTok oEmbed/);
  else assert.ok(help.includes('https://'+host+'/'),host);
  assert.ok(privacy.includes(host),host);
 }
 assert.match(help,/No independent provider currently verified/);
});
test('TikTok photo backup is bound to the exact post and verified still-image route',async()=>{
 const photo=tiktok.replace('/video/','/photo/'),image='https://tiktxk.com/meta/123/image/0';
 const calls=[];const p=await render(photo,async u=>{calls.push(u);return calls.length===1?outage():html({'og:url':tiktok,'og:type':'image.other','og:image':image});});
 assert.equal(calls[1],'https://www.tiktxk.com/@paperstudio/video/123');assert.ok(JSON.stringify(p).includes(image));
});
test('unapproved backup media URLs cannot enter via the primary provider metadata parser',async()=>{
 const source='https://tiktxk.com/meta/123/video';let calls=0;
 const p=await render(tiktok,async()=>{calls++;return html({'og:url':tiktok,'og:title':'Paper Studio','og:video':source,'og:video:type':'video/mp4'});},false);
 assert.equal(calls,1);assert.equal(p.files?.length||0,0);
});
