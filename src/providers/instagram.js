import { extractLinks, parseSocialUrl } from '../previews.js';
import { helperUrl, transportUnavailable } from '../adapters.js';
import { footer } from '../platform-brands.js';
import { plain, cardHeading, imageCardComponents } from '../card-format.js';
const LIMIT = 262144;
export function parseInstagramCard(html, link) {
  const json = /<script\b[^>]*\bid=["']discord:component-embed["'][^>]*>([\s\S]*?)<\/script>/i.exec(html)?.[1];
  if (!json || json.length > LIMIT) return null;
  try {
    const root = JSON.parse(json).component;
    if (root?.type !== 17 || !Array.isArray(root.components)) return null;
    const children = root.components;
    const gallery = children.find(c => c.type === 12);
    if (!gallery?.items?.length || gallery.items.length > 10) return null;
    const parts = new URL(link.url).pathname.split('/');
    const code = parts[2];
    const items = gallery.items.map(item => {
      const raw = item?.media?.url;
      const u = new URL(raw);
      if (raw.length > 2048 || u.protocol !== 'https:' || u.hostname !== 'oginstagram.com'
        || u.port || u.username || u.password || u.hash
        || !(u.pathname.startsWith(`/offload/${code}/`) && /^[1-9][0-9]*$/.test(u.pathname.slice(`/offload/${code}/`.length)))) throw new Error('Invalid media');
      return { media: { url: raw } };
    });
    const header = children[0]?.type === 9 ? children[0].components?.[0]?.content : children[0]?.content;
    const author = typeof header === 'string' ? plain(header.split('\n\n')[0].replace(/\*\*/g, '').replace(/\n+/g, ' ')).slice(0, 300) : '';
    const authorParts = author.split(/ (?=@\u200b)/);
    const authorLine = authorParts.length > 1 ? `**${authorParts[0]}** ${authorParts.slice(1).join(' ')}` : `**${author}**`;
    const caption = children.slice(1, children.indexOf(gallery)).find(c => c.type === 10)?.content;
    return {type:17,accent_color:0xe1306c,components:imageCardComponents({
      heading:cardHeading(link),author:author?authorLine:'',items,caption,footer:footer('instagram')
    })};
  } catch { return null; }
}

// One bounded request to the explicitly approved helper; no cookies or redirect following.
// This only builds the initial message. No delayed checks or edits remove working previews.
export async function instagramPayload(content, modes, fetcher = fetch, outcome = {}) {
  const links = extractLinks(content);
  if (modes.instagram !== 'oginstagram' || links.length !== 1 || links[0].platform !== 'instagram') return null;
  const link = links[0];
  if (!['reel','photo or post'].includes(link.kind)) return null;
  const url = new URL(helperUrl(link, 'oginstagram'));
  url.searchParams.set('e', 'c');
  let response;
  try {
    response = await fetcher(url.href, { redirect: 'error', signal: AbortSignal.timeout(8000),
      headers: { 'User-Agent': 'Discordbot (Link Embedder public preview)', Accept: 'text/html' } });
    if (response.redirected || (response.url && response.url !== url.href)) return null;
    outcome.status = response.status;
    if (!response.ok || !response.headers.get('content-type')?.includes('text/html')) return null;
    const reader = response.body.getReader();
    const chunks = [];
    let size = 0;
    try {
      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        size += value.byteLength;
        if (size > LIMIT) return null;
        chunks.push(value);
      }
    } finally { await reader.cancel().catch(() => {}); }
    const card = parseInstagramCard(Buffer.concat(chunks).toString('utf8'), link);
    if (!card) return null;
    return { flags: 32768, components: [card], allowedMentions: { parse: [], repliedUser: false } };
  } catch (error) { if (!response) outcome.transportUnavailable = transportUnavailable(error); return null; }
  finally { if (response?.body && !response.body.locked) await response.body.cancel().catch(() => {}); }
}

// Discord already obtained this public thumbnail. Only reuse exact-post metadata
// and an image URL on a narrowly allowed Instagram/Meta CDN; never fetch private media.
export function instagramNativeImage(raw) {
  if (typeof raw !== 'string' || raw.length > 2048 || !/^https:\/\/[a-z0-9.-]+\//i.test(raw) || /[\\\u0000-\u0020]/.test(raw)) return false;
  try {
    const u = new URL(raw);
    return !u.username && !u.password && !u.port && !u.hash
      && /^scontent(?:-[a-z0-9-]+)?\.(?:cdninstagram\.com|xx\.fbcdn\.net)$/.test(u.hostname)
      && /\.(?:jpe?g|png|webp)$/i.test(u.pathname);
  } catch { return false; }
}

export function instagramNativeMetadata(link, embeds = []) {
  let textFallback = null;
  for (const embed of embeds) {
    if (parseSocialUrl(embed.url || '')?.url !== link.url) continue;
    const title = typeof embed.title === 'string' ? embed.title : '';
    const caption = typeof embed.description === 'string' ? embed.description : '';
    if (/log in|login required|sign up|private account|account is private|content (?:isn't|is not) available|unavailable|access denied/i.test(title + ' ' + caption)) continue;
    const media = [embed.image?.url, embed.thumbnail?.url].filter(instagramNativeImage).slice(0, 1);
    const metadata = { title, caption, name: embed.author?.name || '', media };
    if (media.length) return metadata;
    if (!textFallback && (title || caption)) textFallback = { ...metadata, mediaUnavailable: true };
  }
  return textFallback;
}

export function incompleteInstagramEmbeds(links, embeds) {
  return links.some(link => link.platform === 'instagram' && ['reel', 'photo or post'].includes(link.kind)
    && !instagramNativeMetadata(link, embeds)?.media.length);
}
