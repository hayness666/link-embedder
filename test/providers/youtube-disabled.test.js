import test from 'node:test';
import assert from 'node:assert/strict';
import {readConfig} from '../../src/config.js';
import {parseSocialUrl} from '../../src/previews.js';
import {createHandler} from '../../src/handler.js';
import {cleanYouTubeLinks,normalizeYouTubeUrl} from '../../src/urls.js';
import {simplePayload} from '../../src/simple-cards.js';
const short='https://youtu.be/aqz-KE-bpKQ?si=share&t=30&list=PLgarden&index=2&utm_source=chat';
const long='https://www.youtube.com/watch?v=aqz-KE-bpKQ&t=30&list=PLgarden&index=2';

test('expands YouTube share URLs without requests and keeps playback context',()=>{
 assert.equal(normalizeYouTubeUrl(short),long);
 assert.equal(normalizeYouTubeUrl(long),long);
 assert.equal(normalizeYouTubeUrl('https://youtu.be/aqz-KE-bpKQ?v=QWERTYUIOPA#t=20'), 'https://www.youtube.com/watch?v=aqz-KE-bpKQ#t=20');
 assert.equal(normalizeYouTubeUrl('https://m.youtube.com/shorts/aqz-KE-bpKQ?si=share'), 'https://m.youtube.com/shorts/aqz-KE-bpKQ');
 assert.equal(normalizeYouTubeUrl('https://youtube.com/playlist?list=PLgarden&si=share'), 'https://youtube.com/playlist?list=PLgarden');
 for(const url of ['https://youtu.be.evil.example/aqz-KE-bpKQ','https://youtu.be@youtube.com/aqz-KE-bpKQ','https://youtu.be:443/aqz-KE-bpKQ','https://youtu.be/invalid','https://youtube.com/redirect?q=https://example.com','https://youtube.com/@garden']){
  assert.equal(normalizeYouTubeUrl(url),null,url);
 }
});

test('keeps surrounding text and honors spoiler, code, and embed suppression',()=>{
 const hidden=['<'+short+'>','||'+short+'||','`'+short+'`','[garden]('+short+')'];
 assert.equal(cleanYouTubeLinks('Garden video ('+short+'). '+hidden.join(' ')), 'Garden video ('+long+'). '+hidden.join(' '));
 assert.equal(cleanYouTubeLinks('```\n'+short+'\n```'),'```\n'+short+'\n```');
});


test('regular videos and Shorts keep the original message and native preview',async()=>{
 const sources=[short,long,'https://youtube.com/shorts/aqz-KE-bpKQ?si=share'];
 const playlist='https://youtube.com/playlist?list=PLgarden&si=share';
 for (const options of [{},{REPOST_AS_AUTHOR:'yes'}]) {
  const config=readConfig(options);
  const calls=[];
  const unexpected=()=>{calls.push('unexpected');};
  const handler=createHandler(config,{canSend:()=>true,repost:unexpected,makeCardPayload:unexpected,expandLinks:unexpected});
  for (const raw of [...sources,...sources.map(url=>playlist+' '+url)]) {
   const message={id:'5',guildId:'1',channelId:'2',author:{bot:false},content:'Garden: '+raw,channel:{send:unexpected}};
   await handler(message);
   assert.equal(message.content,'Garden: '+raw);
   assert.equal(await simplePayload(message.content,config.modes,[],unexpected),null);
   assert.deepEqual(calls,[]);
  }
 }
});

test('handler posts YouTube cards for livestreams, playlists and Community photos',async()=>{
 const cases=[
  ['https://youtube.com/live/aqz-KE-bpKQ?si=share&t=30','https://youtube.com/live/aqz-KE-bpKQ?t=30','YouTube Live'],
  ['https://youtube.com/playlist?list=PLgarden&si=share','https://youtube.com/playlist?list=PLgarden','YouTube Playlist'],
  ['https://www.youtube.com/post/UgkxGardenPhotos?si=share&img_index=2','https://www.youtube.com/post/UgkxGardenPhotos?img_index=2','YouTube Community Post'],
  ['https://www.youtube.com/@Garden/community?lb=UgkxGardenPhotos&utm_source=share','https://www.youtube.com/@Garden/community?lb=UgkxGardenPhotos','YouTube Community Post']
 ];
 for(const [raw,clean,label] of cases){
  const config=readConfig({REPOST_AS_AUTHOR:'yes'});
  const calls=[];
  const handler=createHandler(config,{canSend:()=>true,repost:(...args)=>calls.push(args),
   makeCardPayload:(text,modes)=>simplePayload(text,modes,[],()=>{throw Error('offline');})});
  const message={id:'5',guildId:'1',channelId:'2',author:{bot:false},content:'Garden: '+raw,channel:{send:()=>assert.fail('No separate reply')}};
  await handler(message);
  assert.equal(calls.length,1,raw);
  assert.equal(calls[0][2],'Garden: '+clean);
  const c=calls[0][1].components[1].components[0].content;
  assert.ok(c.includes(label) && c.includes(clean));
 }
 assert.equal(parseSocialUrl('https://www.youtube.com/@Garden/posts?si=share'),null);
 assert.equal(parseSocialUrl('https://www.youtube.com/@Garden/posts?lb=one&lb=two&si=share'),null);
});

test('a public Community photo gallery accepts only matching first-party image metadata',async()=>{
 const source='https://www.youtube.com/post/UgkxGardenPhotos';
 const html=identity=>`<meta property="og:url" content="${identity}"><meta property="og:title" content="Garden photos"><meta property="og:image" content="https://yt3.googleusercontent.com/first"><meta property="og:image" content="https://yt3.ggpht.com/second"><meta property="og:image" content="https://example.com/wrong">`;
 const config=readConfig({});
 const render=identity=>simplePayload(source+'?si=share',config.modes,[],async url=>{
  assert.equal(url,source);
  return new Response(html(identity),{headers:{'content-type':'text/html'}});
 });
 const good=(await render(source)).components[1].components;
 assert.match(good[0].content,/Garden photos/);
 assert.equal(good.find(x=>x.type===12).items.length,2);
 const wrong=(await render('https://www.youtube.com/post/UgkxOther')).components[1].components;
 assert.equal(wrong.some(x=>x.type===12),false);
});
