Park.register({
  key: 'coserslove',
  name: 'Cosers爱',
  version: '0.0.1',
  minAppVersion: '0.1.0',
  type: 'comic',
  category: 'gallery',
  color: '#EC4899',
  description: 'Cosers爱 Cosplay 写真图集，支持分页浏览和搜索。',
  homepage: 'https://coserslove.com',
  domains: ['coserslove.com'],
  imageNetwork: { mode: 'browser', origin: 'https://coserslove.com', domains: ['img.coserslove.com'] },
  imageHeaders: { Referer: 'https://coserslove.com/' },
  network: { mode: 'auto', origin: 'https://coserslove.com', vpnHint: true },
  linkPatterns: ['coserslove\\.com/album/([a-zA-Z0-9-]+)'],
  defaultFeed: 'latest',
  feeds: [{ key: 'latest', label: '最新' }],

  async feed(key, { page }) {
    const url = page > 1 ? `https://coserslove.com/page/${page}` : 'https://coserslove.com/';
    return cosersloveList(await this.http.text(url), page);
  },

  async search({ keyword = '', page = 1 } = {}) {
    const url = `https://coserslove.com/search?q=${encodeURIComponent(keyword)}&page=${page}`;
    return cosersloveList(await this.http.text(url), page);
  },

  async detail(id, preview) {
    if (!/^[a-zA-Z0-9-]+$/.test(id)) throw Park.error('NOT_FOUND', '图集不存在');
    const url = `https://coserslove.com/album/${id}`;
    const doc = Park.html.parse(await this.http.text(url));
    const title = Park.html.text(doc.querySelector('h1')) || preview?.title || id;
    const images = cosersloveImages(doc);
    return {
      id,
      title,
      cover: preview?.cover || images[0] || '',
      pages: images.length,
      description: Park.html.text(doc.querySelector('meta[name="description"]')?.getAttribute('content')),
      chapters: null,
      singleChapterId: '_',
      url,
      mediaKind: 'comic',
      contentDomain: 'gallery',
    };
  },

  async chapter(id) {
    const doc = Park.html.parse(await this.http.text(`https://coserslove.com/album/${id}`));
    const pages = cosersloveImages(doc).map(url => ({ url }));
    if (!pages.length) throw Park.error('PARSE', '未找到图集图片');
    return { pages };
  },
});

function cosersloveList(html, page) {
  const doc = Park.html.parse(html);
  const seen = new Set();
  const items = [];
  for (const link of doc.querySelectorAll('a[href*="/album/"]')) {
    const match = link.getAttribute('href').match(/\/album\/([a-zA-Z0-9-]+)/);
    if (!match || seen.has(match[1])) continue;
    const image = link.querySelector('img');
    const title = image?.getAttribute('alt') || Park.html.text(link.querySelector('h2,h3,.title')) || link.getAttribute('title') || '';
    if (!title) continue;
    seen.add(match[1]);
    items.push({
      id: match[1], title,
      cover: cosersloveAbsolute(image?.getAttribute('data-src') || image?.getAttribute('src') || ''),
      mediaKind: 'comic', contentDomain: 'gallery',
    });
  }
  const next = doc.querySelector('a[rel="next"],.pagination .next,a.next');
  return { items, page, hasNext: Boolean(next) || items.length >= 20 };
}

function cosersloveImages(doc) {
  const urls = [];
  const seen = new Set();
  for (const image of doc.querySelectorAll('main img,article img,.album-content img,.gallery img,.entry-content img')) {
    const src = image.getAttribute('data-src') || image.getAttribute('data-original') || image.getAttribute('src') || '';
    const url = cosersloveAbsolute(src);
    if (!url || seen.has(url) || /\/(?:avatars?|logos?|icons?)\//.test(url) || url.endsWith('/md.avif')) continue;
    seen.add(url);
    urls.push(url);
  }
  return urls;
}

function cosersloveAbsolute(value) {
  if (!value || value.startsWith('data:')) return '';
  try { return new URL(value, 'https://coserslove.com').href; } catch (_) { return ''; }
}
