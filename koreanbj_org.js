Park.register({
  key: 'koreanbj_org',
  name: 'KoreanBJ',
  version: '0.0.1',
  minAppVersion: '0.1.0',
  type: 'video',
  category: 'recording',
  color: '#7C3AED',
  description: 'KoreanBJ.org 主播录播，使用 WordPress 公开接口浏览和搜索。',
  homepage: 'https://koreanbj.org',
  domains: ['koreanbj.org'],
  imageHeaders: { Referer: 'https://koreanbj.org/' },
  network: { mode: 'auto', origin: 'https://koreanbj.org', vpnHint: true },
  media: { mode: 'native', origin: 'https://koreanbj.org', domains: ['playerrecord.cfd', 'marshlecdn.com'] },
  linkPatterns: ['koreanbj\\.org/(?:video/)?([a-zA-Z0-9_-]+)'],
  defaultFeed: 'latest',
  feeds: [{ key: 'latest', label: '最新' }],

  async feed(key, { page }) {
    const data = await this.http.json(`https://koreanbj.org/wp-json/wp/v2/posts?per_page=20&page=${page}&_embed=1`);
    return koreanbjOrgPage(data, page);
  },

  async search({ keyword = '', page = 1 } = {}) {
    const data = await this.http.json(`https://koreanbj.org/wp-json/wp/v2/posts?per_page=20&page=${page}&_embed=1&search=${encodeURIComponent(keyword)}`);
    return koreanbjOrgPage(data, page);
  },

  async detail(id) {
    if (!/^\d+$/.test(id)) throw Park.error('NOT_FOUND', '影片不存在');
    const data = await this.http.json(`https://koreanbj.org/wp-json/wp/v2/posts/${id}?_embed=1`);
    return koreanbjOrgDetail(data);
  },

  async videos(id) {
    const post = await this.http.json(`https://koreanbj.org/wp-json/wp/v2/posts/${id}?_embed=1`);
    const pageUrl = post.link || koreanbjOrgWork(post).url;
    const html = (await this.http.text(pageUrl)).replace(/\\\//g, '/').replace(/\\u0026/g, '&');
    const matches = html.match(/https?:\/\/[^\s"'<>\\]+?\.(?:m3u8|mp4)(?:\?[^\s"'<>\\]*)?/gi) || [];
    const urls = [...new Set(matches.map(url => url.replace(/&amp;/g, '&')))];
    if (!urls.length) throw Park.error('UNSUPPORTED', '未找到可解析的视频直链');
    return urls.map(url => ({ label: '原画', url, format: url.includes('.m3u8') ? 'hls' : undefined, headers: { Referer: pageUrl } }));
  },

  async webVideo(id) {
    const post = await this.http.json(`https://koreanbj.org/wp-json/wp/v2/posts/${id}?_embed=1`);
    return {
      url: post.link,
      navigationDomains: ['koreanbj.org'],
      frameDomains: ['playerrecord.cfd', 'streamorigin.cc', 'embedorigin.cc', 'voe.sx'],
    };
  },
});

function koreanbjOrgPage(data, page) {
  return {
    items: (data || []).map(koreanbjOrgWork).filter(Boolean),
    page,
    hasNext: (data || []).length >= 20,
  };
}

function koreanbjOrgWork(post) {
  if (!post || !post.id) return null;
  const embedded = post._embedded || {};
  const media = (embedded['wp:featuredmedia'] || [])[0] || {};
  const author = (embedded.author || [])[0] || {};
  return {
    id: String(post.id),
    title: Park.html.strip(post.title?.rendered || post.slug || String(post.id)),
    cover: media.source_url || '',
    authors: author.name ? [author.name] : [],
    uploaded: post.date || '',
    url: post.link || '',
    mediaKind: 'video',
    contentDomain: 'recording',
  };
}

function koreanbjOrgDetail(post) {
  const work = koreanbjOrgWork(post);
  return {
    ...work,
    description: Park.html.strip(post.excerpt?.rendered || ''),
    chapters: null,
    singleChapterId: '_',
  };
}
