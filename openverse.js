Park.register({
  key: 'openverse',
  name: 'Openverse壁纸',
  version: '0.0.1',
  minAppVersion: '0.1.0',
  type: 'comic',
  category: 'gallery',
  color: '#3B82F6',
  description: 'Openverse 开放授权图片搜索预览源，保留作者和原始出处。',
  homepage: 'https://openverse.org',
  domains: ['openverse.org'],
  imageHeaders: { Referer: 'https://openverse.org/' },
  network: { mode: 'auto', origin: 'https://api.openverse.org' },
  previewContent: true,

  async search({ keyword = '', page = 1 } = {}) {
    const data = await this.http.json(`https://api.openverse.org/v1/images/?q=${encodeURIComponent(keyword)}&page=${page}&page_size=20`);
    return {
      items: (data.results || []).map(openverseWork).filter(Boolean),
      page,
      totalPages: Math.ceil(Number(data.result_count || 0) / 20),
      total: Number(data.result_count || 0),
      hasNext: page < Math.ceil(Number(data.result_count || 0) / 20),
    };
  },

  async detail(id) {
    if (!/^[a-zA-Z0-9-]+$/.test(id)) throw Park.error('NOT_FOUND', '图片不存在');
    const data = await this.http.json(`https://api.openverse.org/v1/images/${encodeURIComponent(id)}/`);
    return openverseDetail(openverseWork(data));
  },

  async chapter(id) {
    const data = await this.http.json(`https://api.openverse.org/v1/images/${encodeURIComponent(id)}/`);
    const url = data.thumbnail || `https://api.openverse.org/v1/images/${encodeURIComponent(id)}/thumb/`;
    return { pages: [{ url }] };
  },
});

function openverseWork(data) {
  if (!data?.id) return null;
  return {
    id: String(data.id),
    title: data.title || data.foreign_landing_url || String(data.id),
    cover: data.thumbnail || `https://api.openverse.org/v1/images/${encodeURIComponent(data.id)}/thumb/`,
    coverAspect: Number(data.width) > 0 && Number(data.height) > 0 ? Number(data.width) / Number(data.height) : undefined,
    authors: data.creator ? [data.creator] : [],
    uploader: data.creator || '',
    category: data.license ? `${data.license} ${data.license_version || ''}`.trim() : '',
    url: data.foreign_landing_url || '',
    mediaKind: 'comic',
    contentDomain: 'gallery',
  };
}

function openverseDetail(work) {
  return {
    ...work,
    description: work.url || '',
    chapters: null,
    singleChapterId: '_',
  };
}
