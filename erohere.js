Park.register({
  key: 'erohere',
  name: 'Erohere',
  version: '0.0.1',
  minAppVersion: '0.1.0',
  type: 'comic',
  category: 'gallery',
  color: '#6B5CE7',
  description: 'Erohere 公开图集，支持随机推荐、最新列表和搜索。',
  homepage: 'https://my.erohere.art',
  domains: ['my.erohere.art', 'erohere.art'],
  imageHeaders: { Referer: 'https://my.erohere.art/' },
  network: { mode: 'auto', origin: 'https://my.erohere.art', vpnHint: true },
  linkPatterns: ['(?:my\.)?erohere\.art/album/([a-zA-Z0-9_-]+)'],
  defaultFeed: 'random',
  feeds: [
    { key: 'random', label: '推荐' },
    { key: 'albums', label: '最新' },
  ],

  async feed(key, { page }) {
    const endpoint = key === 'albums' ? 'albums' : 'random';
    const data = await this.http.json(`https://my.erohere.art/api/v1/${endpoint}?page=${page}&limit=20&min_images=0`);
    return eroherePage(data, page);
  },

  async search({ keyword = '', page = 1 } = {}) {
    const data = await this.http.json(`https://my.erohere.art/api/v1/search?q=${encodeURIComponent(keyword)}&page=${page}&limit=20&min_images=0`);
    return eroherePage(data, page);
  },

  async detail(id, preview) {
    if (!/^[a-zA-Z0-9_-]+$/.test(id)) throw Park.error('NOT_FOUND', '图集不存在');
    const data = await this.http.json(`https://my.erohere.art/api/v1/album/${encodeURIComponent(id)}?page=1&limit=100&min_images=0`);
    const album = data.album || {};
    const pagination = data.pagination || {};
    const pages = Math.max(1, Number(pagination.total_pages || 1));
    const first = (data.data || [])[0];
    return {
      id,
      title: album.name || preview?.title || id,
      cover: erohereUrl(preview?.cover || first?.url || ''),
      pages: Number(album.total_images || pagination.total || 0),
      chapters: pages > 1 ? Array.from({ length: pages }, (_, index) => ({ id: String(index + 1), title: `第 ${index + 1} 部分` })) : null,
      singleChapterId: pages === 1 ? '1' : undefined,
      url: `https://my.erohere.art/album/${encodeURIComponent(id)}/`,
      mediaKind: 'comic',
      contentDomain: 'gallery',
    };
  },

  async chapter(id, chapterId) {
    const page = Math.max(1, Number(chapterId || 1));
    const data = await this.http.json(`https://my.erohere.art/api/v1/album/${encodeURIComponent(id)}?page=${page}&limit=100&min_images=0`);
    return {
      pages: (data.data || []).map(image => ({ url: erohereUrl(image.url) })).filter(page => page.url),
    };
  },
});

function eroherePage(data, page) {
  const pagination = data.pagination || {};
  return {
    items: (data.data || []).map(album => ({
      id: album.slug,
      title: album.name || album.folder || album.slug,
      cover: erohereUrl(album.cover || ''),
      pages: Number(album.total_images || 0),
      url: album.url || '',
      mediaKind: 'comic',
      contentDomain: 'gallery',
    })).filter(album => album.id),
    page,
    totalPages: Number(pagination.total_pages || page),
    total: Number(pagination.total || 0),
    hasNext: page < Number(pagination.total_pages || page),
  };
}

function erohereUrl(value) {
  if (!value) return '';
  try { return new URL(value, 'https://my.erohere.art').href; } catch (_) { return ''; }
}
