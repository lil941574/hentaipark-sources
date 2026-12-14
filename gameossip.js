'use strict';

const SITE = 'https://gameossip.com';

function comicId(value) {
  const id = String(value || '').trim();
  if (!/^[A-Za-z0-9-]{1,160}$/.test(id)) throw Park.error('INVALID_ID', '漫画 ID 无效');
  return id;
}

function readerId(value) {
  const id = String(value || '').trim();
  if (!/^[A-Za-z0-9-]{1,80}$/.test(id)) throw Park.error('INVALID_ID', '章节 ID 无效');
  return id;
}

function publicImage(value) {
  if (!value) return '';
  try {
    const url = new URL(String(value), SITE);
    return Park.url.parse(url.href, SITE, [url.hostname])?.href || '';
  } catch (_) {
    return '';
  }
}

function apiList(payload) {
  const data = payload.data || payload;
  if (!Array.isArray(data.comics)) throw Park.error('PARSE', '漫画列表响应格式异常');
  const items = data.comics.map(row => {
    const slug = comicId(row.slug);
    const title = String(row.title || '').trim();
    if (!title) throw Park.error('PARSE', '漫画标题缺失');
    return {
      id: slug,
      title,
      cover: publicImage(row.cover_url),
      url: `${SITE}/comic/${encodeURIComponent(slug)}`,
      authors: row.author ? [String(row.author)] : [],
      chapters: Number(row.latest_chapter_number) || 0,
      mediaKind: 'comic',
      contentDomain: 'doujin',
    };
  });
  return { items, hasNext: data.hasMore === true };
}

function queryString(params) {
  return Object.entries(params)
    .filter(([, value]) => value !== undefined && value !== null)
    .map(([key, value]) => `${encodeURIComponent(key)}=${encodeURIComponent(String(value))}`)
    .join('&');
}

Park.register({
  key: 'gameossip',
  name: 'Gameossip',
  version: '0.0.2',
  minAppVersion: '0.1.0',
  type: 'comic',
  category: 'doujin',
  homepage: SITE,
  description: 'ComiXHub 漫画浏览、搜索、章节与分页图片阅读。',
  domains: ['gameossip.com'],
  imageHeaders: { Referer: `${SITE}/` },
  network: {
    mode: 'auto',
    vpnHint: true,
    headers: { 'User-Agent': 'Mozilla/5.0 (Linux; Android 15) AppleWebKit/537.36 Chrome/131.0.0.0 Mobile Safari/537.36' },
  },
  defaultFeed: 'latest',
  linkPatterns: ['gameossip\\.com/comic/([A-Za-z0-9-]+)'],
  feeds: [{ key: 'latest', label: '最新', cursor: 'page' }],

  async feed(_entry, { page = 1 }) {
    const payload = await this.http.json(`${SITE}/api/comics?${queryString({ sort: 'latest', page, limit: 24 })}`);
    return apiList(payload);
  },

  async search({ keyword = '', page = 1 } = {}) {
    const q = String(keyword || '').trim();
    if (!q) throw Park.error('QUERY', '请输入搜索关键词');
    if (q.length > 200) throw Park.error('QUERY', '搜索关键词过长');
    const payload = await this.http.json(`${SITE}/api/comics?${queryString({ sort: 'latest', q, page, limit: 24 })}`);
    return apiList(payload);
  },

  async detail(id) {
    const slug = comicId(id);
    const html = await this.http.text(`${SITE}/comic/${encodeURIComponent(slug)}`);
    const doc = Park.html.parse(html);
    const title = Park.html.text(doc.querySelector('h1'));
    if (!title) throw Park.error('NOT_FOUND', '未找到漫画');
    const cover = publicImage(doc.querySelector('meta[property="og:image"]')?.getAttribute('content')
      || doc.querySelector('img')?.getAttribute('src'));
    const chapters = [];
    const byId = new Map();
    for (const anchor of doc.querySelectorAll('a[href^="/reader/"]')) {
      const match = /^\/reader\/([A-Za-z0-9-]+)\/?$/.exec(new URL(anchor.getAttribute('href'), SITE).pathname);
      if (!match) continue;
      const id = match[1];
      const label = Park.html.text(anchor);
      const useful = label && !/^(开始阅读|最新章节|立即阅读)$/.test(label);
      if (!byId.has(id)) {
        const chapter = { id, title: useful ? label : `第 ${byId.size + 1} 话` };
        byId.set(id, chapter);
        chapters.push(chapter);
      } else if (useful) {
        byId.get(id).title = label;
      }
    }
    if (!chapters.length) throw Park.error('PARSE', '未找到漫画章节');
    return {
      id: slug,
      title,
      cover,
      url: `${SITE}/comic/${encodeURIComponent(slug)}`,
      description: doc.querySelector('meta[name="description"]')?.getAttribute('content') || '',
      chapters: chapters.length === 1 ? null : chapters,
      singleChapterId: chapters.length === 1 ? chapters[0].id : null,
      mediaKind: 'comic',
      contentDomain: 'doujin',
    };
  },

  async chapter(id, episode) {
    comicId(id);
    const chapterId = readerId(episode);
    const payload = await this.http.json(`${SITE}/api/chapters/${encodeURIComponent(chapterId)}`);
    let data = payload.data || payload;
    const pages = new Map();
    const collect = rows => {
      for (const row of rows || []) {
        const number = Number(row.page_number);
        const url = publicImage(row.image_url);
        if (Number.isInteger(number) && number > 0 && url) pages.set(number, { url });
      }
    };
    collect(data.pages);
    let info = data.pageInfo || {};
    const cursors = new Set();
    for (let guard = 0; info.hasMore && guard < 1000; guard += 1) {
      const cursor = String(info.nextCursor || '');
      if (!cursor || cursors.has(cursor)) throw Park.error('PARSE', '章节分页游标异常');
      cursors.add(cursor);
      const next = await this.http.json(`${SITE}/api/chapters/${encodeURIComponent(chapterId)}/pages?${queryString({ cursor })}`);
      data = next.data || next;
      collect(data.pages);
      info = data.pageInfo || {};
      if (pages.size > 10000) throw Park.error('PARSE', '章节页数超过支持上限');
    }
    const result = [...pages.entries()]
      .sort((a, b) => a[0] - b[0])
      .map(([, value]) => value);
    if (!result.length) throw Park.error('PARSE', '章节没有可显示的图片');
    const total = Number(info.totalPages) || result.length;
    if (result.length < total) throw Park.error('PARSE', '章节图片尚未完整加载');
    return { pages: result };
  },
});
