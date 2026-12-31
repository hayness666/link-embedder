import assert from 'node:assert/strict';
import test from 'node:test';
import {createHandler} from '../../src/handler.js';
import {readConfig} from '../../src/config.js';
import {simplePayload} from '../../src/simple-cards.js';

const id = '1234567890123456789';
const url = 'https://www.tiktok.com/@craftdemo/video/' + id;
const helper = 'https://tnktok.com/generate/video/' + id + '.mp4';
const cdn = 'https://v16m-default.tiktokcdn-us.com/abcdef/123abc/video/tos/useast/sample/?token=fake';
const valid = Buffer.from('000000186674797069736f6d0000000069736f6d6d703432','hex');
const config = readConfig({PROVIDER_SHARING_APPROVED:'yes',REPOST_AS_AUTHOR:'yes'});
for (const original of [url,'https://www.tiktok.com/t/ZExample/']) {
  for (const variant of ['ok','missing','oversize','wrong-id','invalid-bytes','unsafe-redirect','second-redirect']) {
    test('TikTok '+(original===url?'full ':'short ')+variant,async()=>{
      let card;
      const requests = [];
      const fetcher = async (u,options) => {
        if (u === 'https://tnktok.com/@craftdemo/video/'+id) {
          const video = variant==='missing' ? '' : '<meta property="og:video" content="'+(variant==='wrong-id'?helper.replace(id,'123'):helper)+'">';
          return new Response('<meta property="og:title" content="Craft Demo (@craftdemo)"><meta property="og:description" content="Paper stars"><meta property="og:video:type" content="video/mp4">'+video,{headers:{'content-type':'text/html'}});
        }
        requests.push(u);
        if (u===helper) {
          assert.equal(options.redirect,'manual');
          return new Response(null,{status:302,headers:{location:variant==='unsafe-redirect'?cdn.replace('v16m-default.tiktokcdn-us.com','example.invalid'):cdn}});
        }
        assert.equal(u,cdn);
        assert.equal(options.redirect,'error');
        if (variant==='second-redirect') return new Response(null,{status:302,headers:{location:helper}});
        return new Response(variant==='invalid-bytes'?Buffer.alloc(24):valid,{headers:{'content-type':'video/mp4','content-length':variant==='oversize'?'8388609':'24'}});
      };
      const handle = createHandler(config,{canSend:()=>true,repost:async(m,p)=>{card=p;},expandLinks:async()=>url,makeCardPayload:(c,m,e)=>simplePayload(c,m,e,fetcher)});
      await handle({id:'1',guildId:'2',channelId:'3',content:original,author:{bot:false},embeds:[],flags:{has:()=>false},channel:{}});
      if (variant==='ok') {
        assert.equal(card.files[0].name,'tiktok-video-0.mp4');
        assert.ok(JSON.stringify(card.components).includes('attachment://tiktok-video-0.mp4'));
        assert.ok(JSON.stringify(card.components).includes('Paper stars'));
      } else assert.equal(card,undefined);
      assert.deepEqual(requests,['missing','wrong-id'].includes(variant)?[]:variant==='unsafe-redirect'?[helper]:[helper,cdn]);
    });
  }
}

test('TikTok mobile redirect reaches the normal video-preview handler', async () => {
  const {expandShortLinks}=await import('../../src/short-links.js');
  const share='https://www.tiktok.com/t/ZExample/';
  const mobile='https://m.tiktok.com/v/'+id+'.html?_t=example';
  const canonical='https://www.tiktok.com/@/video/'+id;
  let posted;
  const requests=[];
  const fetcher=async (u,options)=>{
    requests.push(u);
    if(u===share)return new Response(null,{status:301,headers:{location:mobile}});
    if(u==='https://tnktok.com/@/video/'+id)return new Response('<meta property="og:title" content="Craft Demo (@craftdemo)"><meta property="og:description" content="Paper stars"><meta property="og:video:type" content="video/mp4"><meta property="og:video" content="'+helper+'">',{headers:{'content-type':'text/html'}});
    if(u===helper)return new Response(valid,{headers:{'content-type':'video/mp4','content-length':'24'}});
    assert.fail('Unexpected request '+u);
  };
  const handler=createHandler(config,{canSend:()=>true,expandLinks:(text,modes)=>expandShortLinks(text,modes,fetcher),makeCardPayload:(text,modes,embeds)=>{assert.equal(text,canonical);return simplePayload(text,modes,embeds,fetcher);},repost:async(m,p,display)=>{posted=p;assert.equal(display,share);}});
  await handler({id:'1',guildId:'2',channelId:'3',content:share,author:{bot:false},embeds:[],channel:{}});
  assert.equal(posted.files[0].name,'tiktok-video-0.mp4');
  assert.deepEqual(requests,[share,'https://tnktok.com/@/video/'+id,helper]);
});
