(function () {
const CONFIG = {
  "manifest": {
    "key": "tokar",
    "name": "Tokar",
    "version": "0.0.1",
    "minAppVersion": "0.1.0",
    "type": "comic",
    "category": "gallery",
    "color": "#DC2626",
    "description": "Tokar 图集浏览与搜索。",
    "homepage": "https://tokar.fantasyfactory.xyz",
    "domains": [
      "tokar.fantasyfactory.xyz"
    ],
    "imageHeaders": {
      "Referer": "https://tokar.fantasyfactory.xyz/"
    },
    "network": {
      "mode": "auto",
      "origin": "https://tokar.fantasyfactory.xyz",
      "vpnHint": true
    },
    "defaultFeed": "latest",
    "feeds": [
      {
        "key": "latest",
        "label": "最新"
      }
    ]
  },
  "base": "https://tokar.fantasyfactory.xyz/",
  "latest": "/",
  "search": "/?s={q}&page={page}",
  "pageStyle": "path",
  "cardPath": "",
  "fullPage": 12
};
Park.register({
  ...CONFIG.manifest,
  async feed(key, { page }) {
    const html = await this.http.text(genericAlbumUrl(CONFIG.latest, page));
    return genericAlbumList(html, page);
  },
  async search({ keyword = '', page = 1 } = {}) {
    const path = CONFIG.search.replace('{q}', encodeURIComponent(keyword)).replace('{page}', String(page));
    const html = await this.http.text(genericAlbumUrl(path, page));
    return genericAlbumList(html, page);
  },
  async detail(id, preview) {
    const url = genericAlbumDetailUrl(id);
    const doc = Park.html.parse(await this.http.text(url));
    const images = genericAlbumImages(doc);
    const title = Park.html.text(doc.querySelector('h1,.entry-title,.album-title')) || preview?.title || doc.title;
    if (!title) throw Park.error('NOT_FOUND', '图集不存在');
    return {
      id, title, cover: preview?.cover || images[0] || '', pages: images.length,
      description: doc.querySelector('meta[name="description"]')?.getAttribute('content') || '',
      chapters: null, singleChapterId: '_', url,
      mediaKind: 'comic', contentDomain: CONFIG.manifest.category,
    };
  },
  async chapter(id) {
    const doc = Park.html.parse(await this.http.text(genericAlbumDetailUrl(id)));
    const pages = genericAlbumImages(doc).map(url => ({ url }));
    if (!pages.length) throw Park.error('PARSE', '未找到图集图片');
    return { pages };
  },
});

function genericAlbumUrl(path, page) {
  let value = path || '/';
  if (value.includes('{page}')) return new URL(value.replace('{page}', String(page)), CONFIG.base).href;
  if (page > 1) {
    if (CONFIG.pageStyle === 'query') value += (value.includes('?') ? '&' : '?') + 'page=' + page;
    else value = value.replace(/\/$/, '') + `/page/${page}/`;
  }
  return new URL(value, CONFIG.base).href;
}

function genericAlbumDetailUrl(id) {
  const url = new URL(String(id).replace(/^\/+/, ''), CONFIG.base);
  if (url.protocol !== 'https:' || url.hostname !== new URL(CONFIG.base).hostname) throw Park.error('NOT_FOUND', '图集不存在');
  return url.href;
}

function genericAlbumList(html, page) {
  const doc = Park.html.parse(html);
  if (/^\s*Connecting/i.test(doc.title || '')) {
    throw Park.error('UNSUPPORTED', '站点入口需要浏览器跳转，请稍后重试');
  }
  const items = [];
  const seen = new Set();
  for (const link of doc.querySelectorAll(CONFIG.cardPath ? `a[href*="${CONFIG.cardPath}"]` : 'article a[href],.album a[href],.post a[href],.card[href],a.card')) {
    let url;
    try { url = new URL(link.getAttribute('href'), CONFIG.base); } catch (_) { continue; }
    if (url.protocol !== 'https:' || url.hostname !== new URL(CONFIG.base).hostname) continue;
    const id = url.pathname.replace(/^\/+|\/+$/g, '');
    if (!id || seen.has(id) || /^(?:category|tag|tags|page|search|login|register|privacy|dmca|contact|about|terms|coser|model|models)(?:\/|$)/i.test(id)) continue;
    const container = link.closest('article,.album,.post,.card') || link;
    const image = container.querySelector('img') || link.querySelector('img');
    const title = image?.getAttribute('alt') || link.getAttribute('title') || Park.html.text(container.querySelector('h1,h2,h3,.title,.entry-title')) || Park.html.text(link);
    if (!title || title.length > 500) continue;
    seen.add(id);
    items.push({ id, title: title.replace(/\s+/g, ' ').trim(), cover: genericAlbumImage(image), mediaKind: 'comic', contentDomain: CONFIG.manifest.category });
  }
  return { items, page, hasNext: Boolean(doc.querySelector('a.next,.nextpostslink,a[rel="next"],.pagination .next')) || items.length >= CONFIG.fullPage };
}

function genericAlbumImage(image) {
  if (!image) return '';
  let value = image.getAttribute('data-src') || image.getAttribute('data-original') || image.getAttribute('src') || '';
  if ((!value || value.startsWith('data:')) && image.getAttribute('srcset')) value = image.getAttribute('srcset').split(',').pop().trim().split(' ')[0];
  try { return new URL(value, CONFIG.base).href; } catch (_) { return ''; }
}

function genericAlbumImages(doc) {
  const result = [];
  const seen = new Set();
  for (const image of doc.querySelectorAll('article img,.entry-content img,.post-content img,.album-content img,.gallery img,main img')) {
    const url = genericAlbumImage(image);
    if (!url || seen.has(url) || /\/(?:avatars?|logos?|icons?|emoji)\//i.test(url) || /(?:logo|avatar|icon)\.(?:png|svg|webp|jpg)/i.test(url)) continue;
    seen.add(url);
    result.push(url);
  }
  return result;
}
})();
