// This module is pure: it never expands short links or contacts any host.
export const amazonMarkets = new Set([
  'amazon.com', 'amazon.ca', 'amazon.com.mx', 'amazon.com.br',
  'amazon.co.uk', 'amazon.de', 'amazon.fr', 'amazon.it', 'amazon.es',
  'amazon.nl', 'amazon.se', 'amazon.pl', 'amazon.com.be', 'amazon.ie',
  'amazon.co.jp', 'amazon.in', 'amazon.com.au', 'amazon.sg',
  'amazon.ae', 'amazon.sa', 'amazon.com.tr', 'amazon.eg', 'amazon.co.za'
]);
const socialHosts = new Set([
  'pinterest.com', 'www.pinterest.com', 'story.snapchat.com', 'snapchat.com', 'www.snapchat.com',
  'threads.com', 'www.threads.com', 'threads.net', 'www.threads.net',
  'instagram.com', 'www.instagram.com', 'tiktok.com', 'www.tiktok.com', 'm.tiktok.com',
  'facebook.com', 'www.facebook.com', 'm.facebook.com', 'fb.watch', 'fb.me',
  'twitter.com', 'www.twitter.com', 'x.com', 'www.x.com', 'bsky.app',
  'reddit.com', 'www.reddit.com', 'old.reddit.com',
  'upscrolled.com', 'share.upscrolled.com'
]);
export function isAmazonHost(host) {
  return amazonMarkets.has(host.replace(/^www\./, ''));
}
export function cleanPublicUrl(raw) {
  if (typeof raw !== 'string' || raw.length > 2048 || /[\\\u0000-\u0020]/.test(raw)) return null;
  // Check the raw authority too: URL() normalizes encoded hosts and default ports.
  const authority = /^https:\/\/([^/?#]+)/i.exec(raw)?.[1];
  if (!authority || !/^[a-z0-9.-]+$/i.test(authority)) return null;
  let u;
  try { u = new URL(raw); } catch { return null; }
  if (u.protocol !== 'https:' || u.username || u.password || u.port
    || (!socialHosts.has(u.hostname) && !isAmazonHost(u.hostname))) return null;
  u.hash = '';
  stripTrackingParameters(u);
  return u.href.length <= 2048 ? u : null;
}

export function parseAmazonProduct(u) {
  if (!isAmazonHost(u.hostname)) return null;
  const match = /^\/(?:[^/]+\/)?dp\/([A-Za-z0-9]{10})(?:\/ref=[^/]*)?\/?$/.exec(u.pathname)
    ?? /^\/gp\/(?:product|aw\/d)\/([A-Za-z0-9]{10})(?:\/ref=[^/]*)?\/?$/.exec(u.pathname);
  if (!match) return null;
  const asin = match[1].toUpperCase();
  return { platform: 'amazon', kind: 'product', asin,
    url: `https://${u.hostname}/dp/${asin}` };
}

export function cleanThreadsLinks(content) {
  return content.replace(/https:\/\/(?:www\.)?threads\.(?:com|net)\/[^\s<>]+/gi, raw => {
    const suffix = /[.,!;:)\]}]+$/.exec(raw)?.[0] || '';
    const u = cleanPublicUrl(suffix ? raw.slice(0,-suffix.length) : raw);
    if (!u || !/^\/(?:@[A-Za-z0-9_.]{1,30}\/post|t)\/[A-Za-z0-9_-]{1,64}\/?$/.test(u.pathname)) return raw;
    return u.href + suffix;
  });
}

export function stripTrackingParameters(u) {
  for (const key of [...u.searchParams.keys()]) {
    if (/^(utm_.+|ref|ref_|referrer|referral|tag|ascsubtag|linkcode|camp|creative|creativeasin|affiliate|affiliate_id|aff_id|fbclid|gclid|dclid|msclkid|igsh|igshid|si|feature|pp|mibextid|__tn__|__cft__.*|_r|_t|is_from_webapp|sender_device|share_app_id|share_link_id|share_item_id|share_iid|share_id|tt_from|tt_medium|tt_content|tt_campaign)$/i.test(key)) {
      u.searchParams.delete(key);
    }
  }
  return u;
}


const youtubeHosts = new Set(['youtube.com', 'www.youtube.com', 'm.youtube.com']);
const youtubeVideoId = /^[A-Za-z0-9_-]{11}$/;
export function normalizeYouTubeUrl(raw) {
  if (typeof raw !== 'string' || raw.length > 2048 || /[\\\u0000-\u0020]/.test(raw)) return null;
  const host = /^https:\/\/([a-z0-9.-]+)(?=[/?#]|$)/i.exec(raw)?.[1]?.toLowerCase();
  if (host !== 'youtu.be' && !youtubeHosts.has(host)) return null;
  let url;
  try { url = new URL(raw); } catch { return null; }
  let result = url;
  const path = url.pathname.replace(/\/$/, '');
  if (host === 'youtu.be') {
    const id = path.slice(1);
    if (!youtubeVideoId.test(id)) return null;
    result = new URL('https://www.youtube.com/watch');
    result.searchParams.set('v', id);
    for (const [key, value] of url.searchParams) if (key !== 'v') result.searchParams.append(key, value);
    result.hash = url.hash;
  } else if (path === '/watch') {
    if (url.searchParams.getAll('v').length !== 1 || !youtubeVideoId.test(url.searchParams.get('v'))) return null;
  } else if (path === '/playlist') {
    if (url.searchParams.getAll('list').length !== 1 || !/^[A-Za-z0-9_-]{1,150}$/.test(url.searchParams.get('list'))) return null;
  } else if (/^\/(?:@[^/]+|(?:channel|c|user)\/[A-Za-z0-9_.-]+)\/(?:community|posts)$/.test(path)) {
    if (url.searchParams.getAll('lb').length !== 1 || !/^[A-Za-z0-9_-]{1,150}$/.test(url.searchParams.get('lb'))) return null;
  } else if (!/^\/(?:(?:shorts|live)\/[A-Za-z0-9_-]{11}|post\/[A-Za-z0-9_-]{1,150})$/.test(path)) return null;
  const before = result.search;
  stripTrackingParameters(result);
  return host === 'youtu.be' || result.search !== before ? result.href : raw;
}

export function parseYouTubeUrl(raw) {
  const normalized = normalizeYouTubeUrl(raw);
  if (!normalized) return null;
  const url = new URL(normalized);
  const path = url.pathname.replace(/\/$/, '');
  const [route, segment] = path.slice(1).split('/');
  const kind = ({watch:'video',shorts:'short',live:'live',playlist:'playlist',post:'post'})[route] || 'post';
  const id = route === 'watch' ? url.searchParams.get('v') : route === 'playlist' ? url.searchParams.get('list')
    : ['shorts','live','post'].includes(route) ? segment : url.searchParams.get('lb');
  return {platform:'youtube',kind,id,url:url.href};
}

export function cleanYouTubeLinks(content) {
  return content.replace(/```[\s\S]*?(?:```|$)|`[^`]*(?:`|$)|\|\|[\s\S]*?(?:\|\||$)|<[^>]*>|\[(?:\\.|[^\]\\\n])*\]\([^\n]*?\)|https:\/\/[^\s<>]+/gi, token => {
    if (!/^https:\/\//i.test(token)) return token;
    const raw = token.replace(/[.,!?;:)\]}]+$/, '');
    const normalized = normalizeYouTubeUrl(raw);
    return normalized ? normalized + token.slice(raw.length) : token;
  });
}
