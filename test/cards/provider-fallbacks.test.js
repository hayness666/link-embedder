import test from 'node:test';
import assert from 'node:assert/strict';
import {matchedNativeFallback, publicSourceFallbackMetadata, simplePayload} from '../../src/simple-cards.js';
import {parseSocialUrl} from '../../src/previews.js';
import {createHandler} from '../../src/handler.js';
import {readConfig} from '../../src/config.js';

const config = readConfig({PROVIDER_SHARING_APPROVED:'yes',REPOST_AS_AUTHOR:'yes'});
const fixtures = [
  ['twitter','https://twitter.com/paperstudio/status/123','https://pbs.twimg.com/media/paper.jpg','https://api.fxtwitter.com/2/status/123'],
  ['bluesky','https://bsky.app/profile/paper.test/post/abc123','https://cdn.bsky.app/img/feed_thumbnail/plain/did:plc:craft/bafypaper@jpeg','https://api.fxbsky.app/2/status/paper.test/abc123'],
  ['reddit','https://www.reddit.com/r/crafts/comments/abc/paper','https://i.redd.it/paper.jpg','https://vxreddit.com/r/crafts/comments/abc/paper'],
  ['instagram','https://www.instagram.com/p/CraftDemo','https://scontent-den2-1.cdninstagram.com/paper.jpg','https://oginstagram.com/p/CraftDemo?e=c'],
  ['tiktok','https://www.tiktok.com/@paperstudio/photo/123',null,'https://tnktok.com/@paperstudio/photo/123']
];
const og = (url,image,title='Paper studio') => new Response([
  '<meta property="og:url" content="'+url+'">',
  '<meta property="og:title" content="'+title+'">',
  '<meta property="og:description" content="Folded paper stars">',
  ...(image?['<meta property="og:image" content="'+image+'">']:[])
].join(''),{headers:{'content-type':'text/html'}});

for(const [platform,url,image,helper] of fixtures){
 test(platform+' falls back to the existing exact native preview on 403 without new network requests',async()=>{
   const calls=[];
   const p=await simplePayload(url,config.modes,[{url,title:'Paper studio',description:'Folded paper stars',...(image?{thumbnail:{url:image}}:{})}],async u=>{calls.push(u);return new Response(null,{status:403});});
   assert.deepEqual(calls,[helper]);
   assert.match(JSON.stringify(p),/Folded paper stars/);
   if(image) assert.ok(JSON.stringify(p).includes(image));
 });
 test(platform+' uses an exact public source on an approved helper service error',async()=>{
   const calls=[];
   const p=await simplePayload(url,config.modes,[],async(u,o)=>{
     calls.push(u);assert.equal(o.redirect,'error');assert.ok(o.signal);
     return u===helper?new Response(null,{status:503}):og(url,image);
   });
   assert.deepEqual(calls,[helper,url]);
   assert.match(JSON.stringify(p),/Folded paper stars/);
   if(image) assert.ok(JSON.stringify(p).includes(image));
 });
 test(platform+' never contacts a new source for access denials or rate limits',async()=>{
   for(const status of [401,403,404,429]){
     const calls=[];
     const p=await simplePayload(url,config.modes,[],async(u)=>{calls.push(u);return new Response(null,{status});});
     assert.deepEqual(calls,[helper]);assert.match(JSON.stringify(p),/Media preview unavailable/);
   }
 });
}

test('public fallback rejects nonmatching post identities and login shells and never returns native video',()=>{
 const [,url,image]=fixtures[0],link=parseSocialUrl(url);
 for(const raw of [
   '<meta property="og:url" content="https://twitter.com/paperstudio/status/124"><meta property="og:title" content="Wrong resource">',
   '<meta property="og:url" content="'+url+'"><meta property="og:title" content="Log in to continue">',
   '<meta property="og:url" content="'+url+'"><meta property="og:title" content="Private account">'
 ]) assert.equal(publicSourceFallbackMetadata(raw,link),null);
 const valid='<meta property="og:url" content="'+url+'"><meta property="og:title" content="Crafts"><meta property="og:image" content="'+image+'"><meta property="og:video" content="https://video.twimg.com/clip.mp4">';
 assert.deepEqual(publicSourceFallbackMetadata(valid,link).media,[image]);
 for(const raw of ['https://pbs.twimg.com.evil.test/media/paper.jpg','https://video.twimg.com/paper.mp4','https://pbs.twimg.com/profile_images/paper.jpg','https://user:secret@pbs.twimg.com/media/paper.jpg']){
   const result=matchedNativeFallback(link,[{url,title:'Crafts',image:{url:raw}}]);
   assert.deepEqual(result.media,[]);
 }
 assert.equal(matchedNativeFallback(link,[{url:url.replace('123','124'),title:'Crafts',image:{url:image}}]),null);
});
test('a denied or invalid structured helper response cannot initiate another fetch',async()=>{
 const [,url,image,helper]=fixtures[0];
 for(const body of [{code:200,status:{author:{protected:true},text:'Private'}},{code:404}]){
   const calls=[];
   const p=await simplePayload(url,config.modes,[{url,title:'Cached craft preview',image:{url:image}}],async u=>{calls.push(u);return new Response(JSON.stringify(body),{headers:{'content-type':'application/json'}});});
   assert.deepEqual(calls,[helper]);assert.doesNotMatch(JSON.stringify(p),/Cached craft preview|Private/);
 }
});
test('native image fallback keeps an eligible Facebook photo when the helper is unavailable',async()=>{
 const url='https://www.facebook.com/photo.php?fbid=123';
 let payload,fetches=0;
 const handler=createHandler(config,{canSend:()=>true,facebookPublicSources:[url],facebookPublicKinds:[],facebookPublicFetcher:async()=>{fetches++;return new Response(null,{status:403});},nativeFacebook:async()=>assert.fail('No additional fallback request'),repost:async(m,p)=>{payload=p;return true;}});
 await handler({id:'1',guildId:'2',channelId:'3',content:url,author:{bot:false},embeds:[{url,title:'Crafts',description:'Folded stars',image:{url:'https://scontent-den2-1.xx.fbcdn.net/paper.jpg'}}],channel:{}});
 assert.equal(fetches,1);assert.match(JSON.stringify(payload),/Folded stars/);
});
test('restricted thread metadata continues to require explicit public and sensitivity validation',async()=>{
 const url='https://www.threads.com/@paperstudio/post/ABC123';
 let calls=0;
 const p=await simplePayload(url,config.modes,[{url,title:'Cached craft preview',description:'Potentially sensitive'}],async()=>{calls++;return new Response(null,{status:503});});
 assert.equal(calls,1);assert.match(JSON.stringify(p),/Media preview unavailable/);assert.doesNotMatch(JSON.stringify(p),/Cached craft preview/);
});

test('a usable matching native image stops the chain before any source request',async()=>{
 const [,url,image,helper]=fixtures[0];
 const calls=[];
 const p=await simplePayload(url,config.modes,[{url,title:'Paper craft',thumbnail:{url:image}}],async u=>{calls.push(u);return new Response(null,{status:503});});
 assert.deepEqual(calls,[helper]);assert.ok(JSON.stringify(p).includes(image));
});
test('a source denial stops the chain without fetching media or another provider',async()=>{
 const [,url,,helper]=fixtures[0];
 const calls=[];
 const p=await simplePayload(url,config.modes,[],async u=>{calls.push(u);return new Response(null,{status:u===helper?503:403});});
 assert.deepEqual(calls,[helper,url]);assert.match(JSON.stringify(p),/Media preview unavailable/);
});
