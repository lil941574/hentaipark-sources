Park.register({
  key: 'e621',
  name: 'E621',
  version: '0.0.1',
  minAppVersion: '0.1.0',
  type: 'comic',
  category: 'illustration',
  color: '#2F6FBE',
  description: 'E621 图片标签搜索源，仅展示静态图片作品。',
  homepage: 'https://e621.net',
  domains: ['e621.net'],
  imageNetwork: { mode: 'browser', origin: 'https://e621.net', domains: ['static1.e621.net'] },
  imageHeaders: { 'User-Agent': 'HentaiPark/0.1 (source adapter)', Referer: 'https://e621.net/' },
  network: { mode: 'auto', origin: 'https://e621.net', vpnHint: true },
  linkPatterns: ['e621\\.net/posts/(\\d+)'],

  async search({ keyword = '', page = 1 } = {}) {
    const data = await this.http.json(`https://e621.net/posts.json?tags=${encodeURIComponent(keyword)}&page=${page}&limit=20`, {
      headers: { 'User-Agent': 'HentaiPark/0.1 (source adapter)', Accept: 'application/json' },
    });
    const posts = data.posts || [];
    return {
      items: posts.map(e621Work).filter(Boolean),
      page,
      hasNext: posts.length >= 20,
    };
  },

  async detail(id) {
    if (!/^\d+$/.test(id)) throw Park.error('NOT_FOUND', '作品不存在');
    const data = await this.http.json(`https://e621.net/posts/${id}.json`, {
      headers: { 'User-Agent': 'HentaiPark/0.1 (source adapter)', Accept: 'application/json' },
    });
    const work = e621Work(data.post);
    if (!work) throw Park.error('UNSUPPORTED', '此作品不是支持的静态图片');
    return { ...work, chapters: null, singleChapterId: '_', description: data.post.description || '' };
  },

  async chapter(id) {
    const data = await this.http.json(`https://e621.net/posts/${id}.json`, {
      headers: { 'User-Agent': 'HentaiPark/0.1 (source adapter)', Accept: 'application/json' },
    });
    const url = data.post?.file?.url;
    if (!url || !e621Image(data.post)) throw Park.error('UNSUPPORTED', '此作品不是支持的静态图片');
    return { pages: [{ url }] };
  },
});

function e621Image(post) {
  return ['jpg', 'jpeg', 'png', 'webp', 'gif'].includes(String(post?.file?.ext || '').toLowerCase());
}

function e621Work(post) {
  if (!post?.id || !e621Image(post)) return null;
  const artists = post.tags?.artist || [];
  return {
    id: String(post.id),
    title: artists.length ? `${artists.join(', ')} · #${post.id}` : `E621 #${post.id}`,
    cover: post.preview?.url || post.sample?.url || post.file?.url || '',
    coverAspect: post.file?.width > 0 && post.file?.height > 0 ? post.file.width / post.file.height : undefined,
    authors: artists,
    uploaded: post.created_at || '',
    likes: Number(post.score?.total || 0),
    tags: [...(post.tags?.character || []), ...(post.tags?.copyright || []), ...(post.tags?.general || [])],
    url: `https://e621.net/posts/${post.id}`,
    mediaKind: 'comic',
    contentDomain: 'illustration',
  };
}
