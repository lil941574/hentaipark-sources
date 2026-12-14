Park.register({
  key: 'bilifun',
  name: 'Bili影院',
  version: '0.0.1',
  minAppVersion: '0.1.0',
  type: 'video',
  category: 'adult',
  color: '#E879F9',
  description: 'Bili-Fun 视频，支持分页、搜索、HLS 播放和原站播放。',
  homepage: 'https://www.bili-fun.com',
  domains: ['bili-fun.com'],
  imageNetwork: { mode: 'browser', origin: 'https://www.bili-fun.com', domains: ['img.uyjthen.com'] },
  imageHeaders: { Referer: 'https://www.bili-fun.com/' },
  network: { mode: 'auto', origin: 'https://www.bili-fun.com', vpnHint: true },
  media: { mode: 'native', origin: 'https://www.bili-fun.com', domains: ['hwzcfz.com'] },
  linkPatterns: ['(?:www\.)?bili-fun\.com/video/(\\d+)'],
  defaultFeed: 'latest',
  feeds: [{ key: 'latest', label: '最新' }],

  async feed(key, { page }) {
    const url = page > 1 ? `https://www.bili-fun.com/page/${page}` : 'https://www.bili-fun.com/';
    return bilifunList(await this.http.text(url), page);
  },

  async search({ keyword = '', page = 1 } = {}) {
    const url = `https://www.bili-fun.com/search?q=${encodeURIComponent(keyword)}&page=${page}`;
    return bilifunList(await this.http.text(url), page);
  },

  async detail(id, preview) {
    if (!/^\d+$/.test(id)) throw Park.error('NOT_FOUND', '影片不存在');
    const url = `https://www.bili-fun.com/video/${id}`;
    const html = await this.http.text(url);
    const doc = Park.html.parse(html);
    return {
      id,
      title: Park.html.text(doc.querySelector('h1')) || preview?.title || doc.title,
      cover: preview?.cover || doc.querySelector('meta[property="og:image"]')?.getAttribute('content') || '',
      description: doc.querySelector('meta[name="description"]')?.getAttribute('content') || '',
      uploaded: doc.querySelector('time')?.getAttribute('datetime') || '',
      chapters: null,
      singleChapterId: '_',
      url,
      mediaKind: 'video',
      contentDomain: 'adult',
    };
  },

  async videos(id) {
    const url = `https://www.bili-fun.com/video/${id}`;
    const html = (await this.http.text(url)).replace(/\\\//g, '/').replace(/\\u0026/g, '&');
    const urls = bilifunMedia(html);
    if (!urls.length) throw Park.error('UNSUPPORTED', '未找到可解析的视频直链');
    return urls.map(media => ({
      label: '原画', url: media, format: media.includes('.m3u8') ? 'hls' : undefined,
      headers: { Referer: url },
    }));
  },

  async webVideo(id) {
    return {
      url: `https://www.bili-fun.com/video/${id}`,
      navigationDomains: ['bili-fun.com'],
      frameDomains: [],
    };
  },
});

function bilifunList(html, page) {
  const doc = Park.html.parse(html);
  const seen = new Set();
  const items = [];
  for (const link of doc.querySelectorAll('a[href^="/video/"],a[href*="bili-fun.com/video/"]')) {
    const match = link.getAttribute('href').match(/\/video\/(\d+)/);
    if (!match || seen.has(match[1])) continue;
    const image = link.querySelector('img');
    const title = image?.getAttribute('alt') || Park.html.text(link.querySelector('h2,h3,.title')) || link.getAttribute('title') || '';
    if (!title) continue;
    seen.add(match[1]);
    let cover = image?.getAttribute('data-src') || image?.getAttribute('src') || '';
    if (cover.includes('/cdn-cgi/image/') && image?.getAttribute('srcset')) cover = image.getAttribute('srcset').split(',')[0].trim().split(' ')[0];
    items.push({ id: match[1], title, cover, mediaKind: 'video', contentDomain: 'adult' });
  }
  return { items, page, hasNext: Boolean(doc.querySelector('a[rel="next"],a[href^="/page/"]')) || items.length >= 20 };
}

function bilifunMedia(html) {
  const urls = new Set();
  const matches = html.match(/https?:\/\/[^\s"'<>\\]+?\.(?:m3u8|mp4)(?:\?[^\s"'<>\\]*)?/gi) || [];
  for (const url of matches) {
    if (/\.(?:css|js)(?:\?|$)/.test(url)) continue;
    urls.add(url.replace(/&amp;/g, '&'));
  }
  return [...urls];
}
