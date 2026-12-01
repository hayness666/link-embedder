import test from 'node:test';
import assert from 'node:assert/strict';
import {readConfig} from '../../src/config.js';
import {parseSocialUrl} from '../../src/previews.js';
import {cleanCardLinks} from '../../src/repost.js';
import {shortFamily,expandShortLinks} from '../../src/short-links.js';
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


test('YouTube cards use first-party metadata and retain playback context in the title link',async()=>{
 const config=readConfig({YOUTUBE_MODE:'native'});
 assert.equal(config.modes.youtube,'card');
 assert.equal(shortFamily(short),null);
 assert.equal(await expandShortLinks(short,config.modes,()=>assert.fail('No redirect request')),short);
 assert.equal(cleanCardLinks(short),long);
 assert.equal(parseSocialUrl(short).url,long);
 const payload=await simplePayload(short,config.modes,[],async(url,options)=>{
  const u=new URL(url);
  assert.equal(u.origin+u.pathname,'https://www.youtube.com/oembed');
  assert.equal(u.searchParams.get('url'),'https://www.youtube.com/watch?v=aqz-KE-bpKQ');
  assert.equal(options.redirect,'error');
  return Response.json({provider_name:'YouTube',type:'video',title:'Space garden',author_name:'Garden',thumbnail_url:'https://i.ytimg.com/vi/aqz-KE-bpKQ/hqdefault.jpg'});
 });
 assert.equal(payload.flags,32768);
 const card=payload.components[1];
 assert.match(card.components[0].content,/Space garden/);
 assert.ok(card.components[0].content.includes(long));
 assert.equal(card.components.find(x=>x.type===12).items.length,1);
});

test('handler posts YouTube cards for videos, Shorts, playlists and Community photos',async()=>{
 const cases=[
  [short,long,'YouTube Video'],
  ['https://youtube.com/shorts/aqz-KE-bpKQ?si=share','https://youtube.com/shorts/aqz-KE-bpKQ','YouTube Short'],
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
