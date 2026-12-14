Park.register({
  key: 'twitthub',
  name: 'TwitHub',
  version: '0.0.1',
  minAppVersion: '0.1.0',
  type: 'video',
  category: 'shortvideo',
  color: '#0EA5E9',
  description: 'TwitHub 公开 Twitter 短视频，支持分页、搜索和短时播放线路。',
  homepage: 'https://www.twitthub.com',
  domains: ['twitthub.com'],
  imageNetwork: {
    mode: 'browser', origin: 'https://www.twitthub.com',
    domains: ['media.twitthub.com', 'xfxkakxliqyajlyjhaub.supabase.co'],
  },
  imageHeaders: { Referer: 'https://www.twitthub.com/' },
  network: { mode: 'auto', origin: 'https://www.twitthub.com', vpnHint: true },
  media: { mode: 'native', origin: 'https://www.twitthub.com', domains: ['media.twitthub.com'] },
  linkPatterns: ['(?:www\.)?twitthub\.com/v/(\\d+)'],
  defaultFeed: 'latest',
  feeds: [{ key: 'latest', label: '最新' }],

  async feed(key, { page }) {
    const html = await this.http.text(`https://www.twitthub.com/?page=${page}`);
    return twitthubList(html, page);
  },

  async search({ keyword = '', page = 1 } = {}) {
    const html = await this.http.text(`https://www.twitthub.com/?q=${encodeURIComponent(keyword)}&page=${page}`);
    return twitthubList(html, page);
  },

  async detail(id, preview) {
    if (!/^\d+$/.test(id)) throw Park.error('NOT_FOUND', '影片不存在');
    const url = `https://www.twitthub.com/v/${id}`;
    const doc = Park.html.parse(await this.http.text(url));
    return {
      id,
      title: Park.html.text(doc.querySelector('h1')) || doc.querySelector('meta[property="og:title"]')?.getAttribute('content') || preview?.title || `TwitHub #${id}`,
      cover: doc.querySelector('meta[property="og:image"]')?.getAttribute('content') || preview?.cover || '',
      description: doc.querySelector('meta[property="og:description"]')?.getAttribute('content') || '',
      chapters: null,
      singleChapterId: '_',
      url,
      mediaKind: 'video',
      contentDomain: 'shortvideo',
    };
  },

  async videos(id) {
    const data = await this.http.json('https://media.twitthub.com/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json', Referer: `https://www.twitthub.com/v/${id}` },
      body: JSON.stringify({ tweetId: id, variantId: '1', purpose: 'playback' }),
    });
    let url;
    try { url = new URL(data.url); } catch (_) { throw Park.error('PARSE', '播放线路返回无效'); }
    if (url.origin !== 'https://media.twitthub.com' || !url.pathname.startsWith('/video/')) {
      throw Park.error('PARSE', '播放线路返回无效');
    }
    return [{ label: '原画', url: url.href, headers: { Referer: `https://www.twitthub.com/v/${id}` } }];
  },

  async webVideo(id) {
    return {
      url: `https://www.twitthub.com/v/${id}`,
      navigationDomains: ['twitthub.com'],
      frameDomains: ['media.twitthub.com'],
    };
  },
});

function twitthubList(html, page) {
  const doc = Park.html.parse(html);
  const items = [];
  const seen = new Set();
  for (const link of doc.querySelectorAll('a[href^="/v/"],a[href*="twitthub.com/v/"]')) {
    const match = link.getAttribute('href').match(/\/v\/(\d+)/);
    if (!match || seen.has(match[1])) continue;
    const image = link.querySelector('img');
    const title = image?.getAttribute('alt') || Park.html.text(link.querySelector('h2,h3,.title')) || link.getAttribute('title');
    if (!title) continue;
    seen.add(match[1]);
    items.push({
      id: match[1], title,
      cover: image?.getAttribute('data-src') || image?.getAttribute('src') || '',
      duration: Park.html.text(link.querySelector('.duration,.time')),
      mediaKind: 'video', contentDomain: 'shortvideo',
    });
  }
  return { items, page, hasNext: Boolean(doc.querySelector('a[rel="next"],a[href*="?page="]')) || items.length >= 20 };
}
