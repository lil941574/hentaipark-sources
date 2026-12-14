Park.register({
  key: 'xiaohuangniao',
  name: '小黄鸟',
  version: '0.0.1',
  minAppVersion: '0.1.0',
  type: 'video',
  category: 'shortvideo',
  color: '#FACC15',
  description: '小黄鸟公开 Twitter 短视频，支持热门、最新和关键词搜索。',
  homepage: 'https://xiaohuangniao.me',
  domains: ['xiaohuangniao.me'],
  imageNetwork: { mode: 'browser', origin: 'https://xiaohuangniao.me', domains: ['pbs.twimg.com'] },
  imageHeaders: { Referer: 'https://xiaohuangniao.me/' },
  network: { mode: 'auto', origin: 'https://xiaohuangniao.me', vpnHint: true },
  media: { mode: 'native', origin: 'https://xiaohuangniao.me', domains: ['video.twimg.com'] },
  defaultFeed: 'hot',
  feeds: [
    { key: 'hot', label: '推荐' },
    { key: 'new', label: '最新' },
  ],

  async feed(key, { page }) {
    if (page !== 1) return { items: [], hasNext: false };
    const type = key === 'new' ? 'list-tweets' : 'hot-tweets';
    const data = await xhnRequest.call(this, `${type}&limit=40`);
    return { items: xhnTweets(data).map(xhnWork).filter(Boolean), page: 1, hasNext: false };
  },

  async search({ keyword = '', page = 1 } = {}) {
    if (page !== 1) return { items: [], hasNext: false };
    const data = await xhnRequest.call(this, `search-tweets&query=${encodeURIComponent(keyword)}&limit=40`);
    return { items: xhnTweets(data).map(xhnWork).filter(Boolean), page: 1, hasNext: false };
  },

  async detail(id, preview) {
    if (!/^\d+$/.test(id)) throw Park.error('NOT_FOUND', '影片不存在');
    const data = await xhnRequest.call(this, `stats-tweet&tweet_id=${id}`);
    const tweet = xhnTweets(data).find(item => String(item.tweet_id || item.id) === id) || data.tweet || data;
    const work = xhnWork(tweet) || preview;
    if (!work) throw Park.error('NOT_FOUND', '影片不存在');
    return { ...work, chapters: null, singleChapterId: '_', description: tweet.tweet_text || work.title };
  },

  async videos(id) {
    const data = await xhnRequest.call(this, `stats-tweet&tweet_id=${id}`);
    const tweet = data.tweet || xhnTweets(data)[0] || data;
    const variants = tweet.video_variants || tweet.variants || [];
    const videos = variants.filter(variant => /^https:\/\//.test(variant.url || ''));
    if (!videos.length) throw Park.error('UNSUPPORTED', '未找到可解析的视频直链');
    return videos.map((variant, index) => ({
      label: variant.height ? `${variant.height}p` : `线路 ${index + 1}`,
      url: variant.url,
      format: variant.url.includes('.m3u8') ? 'hls' : undefined,
      headers: { Referer: 'https://xiaohuangniao.me/' },
    }));
  },

  async webVideo(id) {
    return {
      url: `https://x.com/i/status/${id}`,
      navigationDomains: ['x.com', 'twitter.com'],
      frameDomains: [],
    };
  },
});

async function xhnRequest(query) {
  return this.http.json(`https://xiaohuangniao.me/api/requestdb?type=${query}`, {
    headers: {
      Accept: 'application/json',
      Referer: 'https://xiaohuangniao.me/',
      Origin: 'https://xiaohuangniao.me',
    },
  });
}

function xhnTweets(data) {
  if (Array.isArray(data)) return data;
  if (Array.isArray(data.data)) return data.data;
  if (Array.isArray(data.tweets)) return data.tweets;
  if (data.tweet) return [data.tweet];
  return data.tweet_id ? [data] : [];
}

function xhnWork(tweet) {
  const id = tweet?.tweet_id || tweet?.id;
  if (!id) return null;
  return {
    id: String(id),
    title: tweet.tweet_text || tweet.title || `@${tweet.author_handle || 'Twitter'} 的视频`,
    cover: tweet.thumbnail_url || tweet.thumbnail || '',
    coverAspect: Number(tweet.aspect_ratio) > 0 ? Number(tweet.aspect_ratio) : 16 / 9,
    authors: tweet.author_name ? [tweet.author_name] : [],
    uploader: tweet.author_handle || '',
    uploaded: tweet.published_at || tweet.created_at || '',
    likes: Number(tweet.likes_count || 0),
    views: Number(tweet.views_count || 0),
    duration: tweet.duration || '',
    url: `https://x.com/i/status/${id}`,
    mediaKind: 'video',
    contentDomain: 'shortvideo',
  };
}
