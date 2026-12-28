import test from 'node:test';
import assert from 'node:assert/strict';
import { parseSocialUrl } from '../../src/previews.js';
import { simpleCard, simplePayload } from '../../src/simple-cards.js';
import { cleanCardLinks } from '../../src/repost.js';
import { createHandler } from '../../src/handler.js';
import { readConfig } from '../../src/config.js';
import { withCardControls } from '../../src/card-controls.js';

const url = 'https://www.reddit.com/r/Space_Telescope/';
const description = 'Photos and discussion of space telescopes.';
const off = async () => { throw Error('Offline fixture'); };

test('subreddit links preserve the community and recognized sort, but remove tracking', () => {
  assert.deepEqual(parseSocialUrl(url + '?utm_source=share'), {platform:'reddit',kind:'subreddit',url});
  assert.equal(parseSocialUrl(url.slice(0,-1)).url, url);
  assert.equal(parseSocialUrl(url + 'top/?t=all&utm_medium=web').url, url + 'top/?t=all');
  assert.equal(cleanCardLinks(url + 'top/?t=all&utm_medium=web'), url + 'top/?t=all');
  for (const bad of ['https://reddit.com.evil.test/r/Space_Telescope/', 'https://reddit.com/r/Space_Telescope/admin', 'https://reddit.com/r/Space_Telescope/comments/abc/title/comment']) assert.equal(parseSocialUrl(bad), null);
});

test('duplicate community handle appears once in the real controlled card, without a backslash', async () => {
  for (const title of ['r/Space_Telescope', 'r/space_telescope', 'r/Space\\_Telescope', 'Space_Telescope', 'r/Space_Telescope: r/Space_Telescope', 'r/Space_Telescope - Reddit', '']) {
    const payload = await simplePayload(url, {reddit:'vxreddit'}, [{url,title,description,author:{name:'r/Space_Telescope'}}], off);
    const card = withCardControls([payload.components[1]])[0];
    assert.equal(card.components[0].components[0].content, '**[r/Space_Telescope](<'+url+'>)**');
    assert.deepEqual(card.components[1], {type:10,content:description});
    assert.equal(card.components.filter(c=>c.type===14).length,1);
    assert.equal(card.components.at(-2).divider,true);
    assert.match(card.components.at(-1).content,/Reddit.*Link Embedder/);
  }
});

test('a real distinct community name retains the handle as separate attribution', async () => {
  const payload = await simplePayload(url, {reddit:'card'}, [{url,title:'Space Telescope Photography',description}], off);
  assert.equal(payload.components[1].components[0].content, '**[Space Telescope Photography](<'+url+'>)**\n**r/Space\\_Telescope**');
  assert.deepEqual(payload.components[1].components[1], {type:10,content:description});
});

test('subreddit description uses the same component spacing as a TikTok caption', () => {
  const reddit = withCardControls([simpleCard(parseSocialUrl(url), {title:'r/Space_Telescope',caption:description})])[0];
  const tiktok = withCardControls([simpleCard(parseSocialUrl('https://www.tiktok.com/@example/video/1234567890123456789'), {name:'Example',username:'example',caption:description})])[0];
  assert.deepEqual(reddit.components.map(c=>c.type),tiktok.components.map(c=>c.type));
  assert.deepEqual(reddit.components[1],tiktok.components[1]);
  assert.deepEqual(reddit.components.at(-2),tiktok.components.at(-2));
});

test('missing or mismatched metadata shows only the known linked community handle', async () => {
  const payload = await simplePayload(url, {reddit:'card'}, [{url:'https://www.reddit.com/r/gardening/',title:'Wrong community',description}], off);
  const card = payload.components[1];
  assert.equal(card.components[0].content, '**[r/Space_Telescope](<'+url+'>)**');
  assert.doesNotMatch(JSON.stringify(card), /Wrong community|Photos and discussion|Media preview unavailable/);
});

test('ordinary Reddit posts retain title, subreddit and author', () => {
  const post = parseSocialUrl(url + 'comments/abc123/telescope_photo');
  const card = simpleCard(post, {title:'Telescope photo',username:'astronomyfan',caption:'Photo description'});
  assert.equal(card.components[0].content, '**[Telescope photo](<'+post.url+'>)**\n**r/Space\\_Telescope** u/astronomyfan');
});

test('community fallback fetch keeps exact public identity and clickable description links', async () => {
  const body = '<meta property="og:url" content="'+url+'"><meta property="og:title" content="Space Telescope Photography"><meta property="og:description" content="Learn more at https://example.org/stars">';
  const requested = [];
  const payload = await simplePayload(url, {reddit:'vxreddit'}, [], async (target,options) => {
    requested.push(target); assert.equal(options.redirect,'error');
    return new Response(body,{headers:{'Content-Type':'text/html'}});
  });
  assert.deepEqual(requested,[url]);
  assert.equal(payload.components[1].components[0].content,'**[Space Telescope Photography](<'+url+'>)**\n**r/Space\\_Telescope**');
  assert.ok(payload.components[1].components.some(c=>c.content==='Learn more at <https://example.org/stars>'));
});

test('bot message entry point uses a delayed matching community preview and reposts once', async () => {
  const config = readConfig({PROVIDER_SHARING_APPROVED:'yes',REPOST_AS_AUTHOR:'yes'});
  const calls = [];
  const message = {id:'123456789012345678',guildId:'234567890123456789',channelId:'345678901234567890',author:{bot:false},content:url,embeds:[],channel:{isThread:()=>false,messages:{fetch:async()=>({...message,embeds:[{url,title:'r/Space_Telescope',description}]})}}};
  const handle = createHandler(config,{canSend:()=>true,makeCardPayload:(content,modes,embeds)=>simplePayload(content,modes,embeds,off),expandLinks:async text=>text,repost:async (source,payload)=>calls.push({source,payload})});
  await handle(message);
  assert.equal(calls.length,1);
  assert.equal(calls[0].payload.components[1].components[0].content,'**[r/Space_Telescope](<'+url+'>)**');
  assert.ok(calls[0].payload.components[1].components.some(c=>c.content===description));
});
