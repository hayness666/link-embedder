import test from 'node:test';
import assert from 'node:assert/strict';
import { parseInstagramCard, instagramPayload } from '../../src/providers/instagram.js';
import { shortCaption, cardHeading } from '../../src/card-format.js';
import { buildRepostPayload } from '../../src/repost.js';
const link = { url: 'https://www.instagram.com/reel/ABC', platform: 'instagram' };
const document = (media = 'https://oginstagram.com/offload/ABC/1?v=2') => `<script id="discord:component-embed" type="application/json">${JSON.stringify({component:{type:17,components:[
  {type:9,components:[{type:10,content:'**Name**\n[@person](https://www.instagram.com/person/)\n\n❤️ **42** 💬 **5**'}],accessory:{type:11}},
  {type:10,content:'Caption [#hello](https://www.instagram.com/tags/hello/) @everyone'},
  {type:12,items:[{media:{url:media}}]},
  {type:9,components:[{type:10,content:'OGInstagram date'}],accessory:{type:2}}
]}})}</script>`;
test('custom Instagram card puts plain caption after media and removes provider decoration', () => {
  const card = parseInstagramCard(document(), link);
  assert.deepEqual(card.components.filter(c=>c.type!==14).map(c=>c.type), [10,12,10,10]);
  assert.equal(card.components.filter(c=>c.type!==14)[3].content, '<:instagramlogo:1558170063251574895>\u00a0\u00a0**Instagram** via [Link Embedder](<https://discord.com/users/1557858203897823304>)');
  assert.equal(card.components.filter(c=>c.type!==14)[0].content.split('\n')[1], '**Name** @\u200bperson');
  const json = JSON.stringify(card);
  assert.doesNotMatch(json, /❤️|💬|date/);
  assert.match(card.components.filter(c=>c.type!==14)[2].content, /#hello/);
  assert.doesNotMatch(card.components.filter(c=>c.type!==14)[2].content, /@everyone/);
});
test('rejects media outside same-post HTTPS helper offload URLs', () => {
  for (const url of ['http://oginstagram.com/offload/ABC/1', 'https://evil.test/a',
    'https://oginstagram.com/offload/OTHER/1','https://oginstagram.com/offload/ABC/avatar',
    'https://x@oginstagram.com/offload/ABC/1','https://oginstagram.com:444/offload/ABC/1']) {
    assert.equal(parseInstagramCard(document(url), link), null);
  }
  assert.equal(parseInstagramCard('<html>Error</html>', link), null);
});
test('request requires approval, is bounded, rejects HTTP errors, and does not follow redirects', async () => {
  let calls = 0;
  const fetcher = async (url, options) => {
    calls++;
    assert.equal(url, 'https://oginstagram.com/reel/ABC?e=c');
    assert.equal(options.redirect, 'error');
    assert.ok(options.signal);
    return new Response(document(), {headers:{'content-type':'text/html'}});
  };
  assert.equal(await instagramPayload(link.url,{instagram:'card'},fetcher), null);
  assert.equal(calls,0);
  const payload = await instagramPayload(link.url,{instagram:'oginstagram'},fetcher);
  assert.equal(payload.flags,32768);
  assert.equal(payload.embeds,undefined);
  for (const response of [new Response('error',{status:503}),new Response('x'.repeat(262145),{headers:{'content-type':'text/html'}})]) {
    assert.equal(await instagramPayload(link.url,{instagram:'oginstagram'},async()=>response),null);
  }
});
test('component repost retains source once, disables mentions and supplies webhook component option', async () => {
  const preview = await instagramPayload(link.url,{instagram:'oginstagram'},async()=>new Response(document(),{headers:{'content-type':'text/html'}}));
  const content = 'Hello '+link.url;
  const result = buildRepostPayload({content,author:{username:'Person'}}, preview);
  assert.equal(result.content,undefined);
  assert.equal(result.embeds,undefined);
  assert.equal(result.components[0].content,content);
  assert.equal(result.withComponents,true);
  assert.deepEqual(result.allowedMentions,{parse:[],repliedUser:false});
});

test('caption preserves 300 characters then appends ellipsis', () => {
  assert.equal(shortCaption('a'.repeat(300)), 'a'.repeat(300));
  assert.equal(shortCaption('a'.repeat(301)), 'a'.repeat(300)+'…');
  assert.equal(shortCaption('hello [#tag](https://instagram.com/tags/tag/)'), 'hello #tag');
});

test('normalizes stylized hashtag characters', () => {
  assert.equal(shortCaption('#sɪɴɢᴇʀsᴏɴɢᴡʀɪᴛᴇʀ #ｍｕｓｉｃ'), '#singersongwriter #music');
});

test('headings use trusted original URLs and distinguish reels from posts',()=>{
 assert.equal(cardHeading({platform:'instagram',url:'https://www.instagram.com/reel/ABC'}),'**[Instagram Reel](<https://www.instagram.com/reel/ABC>)**');
 assert.match(cardHeading({platform:'instagram',url:'https://www.instagram.com/p/ABC'}),/Instagram Post/);
 assert.match(cardHeading({platform:'twitter',url:'https://twitter.com/test/status/123'}),/Twitter Post/);
 assert.equal(cardHeading({platform:'twitter',url:'https://evil.test/'}),'');
 assert.ok(!cardHeading({platform:'threads',url:'https://www.threads.com/@example/post/abc123'},'[bad](https://evil.test)').includes('https://evil.test'));
});

test('Instagram 403 falls back to matching Discord-provided thumbnail without contacting a new provider', async () => {
  const {simplePayload} = await import('../../src/simple-cards.js');
  const image = 'https://scontent-den1-1.cdninstagram.com/v/t51/flowers.jpg?token=example';
  const embed = {url:link.url, title:'Paper flowers', description:'A garden craft', thumbnail:{url:image}};
  const calls = [], logs = [];
  const payload = await simplePayload(link.url, {instagram:'oginstagram'}, [embed], async (u,o)=>{
    calls.push(u);assert.equal(o.redirect,'error');return new Response(null,{status:403});
  }, event=>logs.push(event));
  assert.deepEqual(calls,['https://oginstagram.com/reel/ABC?e=c']);
  assert.deepEqual(logs,['instagram_helper_unavailable']);
  assert.equal(payload.components[1].components.find(c=>c.type===12).items[0].media.url,image);
  assert.match(JSON.stringify(payload),/A garden craft/);
  assert.doesNotMatch(JSON.stringify(payload),/Media preview unavailable/);
});

test('Instagram rejects mismatched or restricted native thumbnails and emits an honest fallback', async () => {
  const {simplePayload} = await import('../../src/simple-cards.js');
  const image = 'https://scontent-den1-1.cdninstagram.com/v/t51/flowers.jpg';
  for (const embed of [
    {url:'https://www.instagram.com/reel/OTHER',thumbnail:{url:image}},
    {url:link.url,title:'Log in to view',thumbnail:{url:image}},
    {url:link.url,thumbnail:{url:'https://scontent-den1-1.cdninstagram.com.evil.test/flowers.jpg'}},
    {url:link.url,thumbnail:{url:'https://user@scontent-den1-1.cdninstagram.com/flowers.jpg'}},
    {url:link.url,thumbnail:{url:'https://scontent-den1-1.cdninstagram.com:443/flowers.jpg'}},
    {url:link.url,thumbnail:{url:'https://scontent-den1-1.cdninstagram.com/flowers.mp4'}},
    {url:link.url,description:'A garden craft'}
  ]) {
    const payload = await simplePayload(link.url,{instagram:'oginstagram'},[embed],async()=>new Response(null,{status:403}));
    assert.match(JSON.stringify(payload),/Media preview unavailable/);
    assert.ok(!payload.components[1].components.some(c=>c.type===12));
  }
});

test('Instagram helper wins over native fallback when it works', async () => {
  const {simplePayload}=await import('../../src/simple-cards.js');
  const embed={url:link.url,thumbnail:{url:'https://scontent-den1-1.cdninstagram.com/flowers.jpg'}};
  const payload=await simplePayload(link.url,{instagram:'oginstagram'},[embed],async()=>new Response(document(),{headers:{'content-type':'text/html'}}));
  assert.equal(payload.components[1].components.find(c=>c.type===12).items[0].media.url,'https://oginstagram.com/offload/ABC/1?v=2');
});

test('handler uses delayed matching Instagram thumbnail when helper is denied, preserves source and respects permissions',async()=>{
  const {createHandler}=await import('../../src/handler.js');
  const {readConfig}=await import('../../src/config.js');
  const {simplePayload}=await import('../../src/simple-cards.js');
  const cfg=readConfig({PROVIDER_SHARING_APPROVED:'yes',REPOST_AS_AUTHOR:'yes'});
  const image='https://scontent-den1-1.cdninstagram.com/flowers.jpg';
  const embed={url:link.url,thumbnail:{url:image}};
  let replied=0, fetched=0, rendered=0;
  const message={id:'1',guildId:'2',channelId:'3',content:link.url,embeds:[],channel:{messages:{fetch:async()=>{fetched++;return {content:link.url,embeds:[embed]};}},send:async()=>assert.fail('No separate reply')}};
  const handler=createHandler(cfg,{canSend:()=>true,makeCardPayload:(c,m,e)=>{rendered++;return simplePayload(c,m,e,async()=>new Response(null,{status:403}));},repost:async(m,p,display)=>{replied++;assert.equal(display,link.url);assert.equal(p.components[1].components.find(c=>c.type===12).items[0].media.url,image);return true;}});
  await handler(message);assert.deepEqual([replied,fetched,rendered],[1,1,1]);
  const logs=[];
  await createHandler(cfg,{canSend:()=>false,log:code=>logs.push(code),makeCardPayload:()=>assert.fail('No render without permission')})(message);
  assert.deepEqual(logs,['social_preview_not_sendable']);
});
