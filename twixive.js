Park.register({
  key: 'twixive',
  name: 'Twixive',
  version: '0.0.1',
  minAppVersion: '0.1.0',
  type: 'video',
  category: 'shortvideo',
  color: '#F59E0B',
  description: 'Twixive 公开 Twitter 短视频排行、趋势与新着。',
  homepage: 'https://twixive.net',
  domains: ['twixive.net'],
  imageNetwork: { mode: 'browser', origin: 'https://twixive.net', domains: ['pbs.twimg.com', 'assets.twixive.net'] },
  imageHeaders: { Referer: 'https://twixive.net/' },
  network: { mode: 'auto', origin: 'https://twixive.net', vpnHint: true },
  media: { mode: 'native', origin: 'https://twixive.net', domains: ['video.twimg.com'] },
  defaultFeed: 'day',
  feeds: [
    { key: 'day', label: '排行榜' },
    { key: 'trend', label: '热门' },
    { key: 'new', label: '最新' },
  ],

  async feed(key, { page }) {
    const kind = ['day', 'trend', 'new'].includes(key) ? key : 'day';
    const data = await twixiveRequest.call(this, kind, page);
    const videos = twixiveVideos(data);
    return { items: videos.map(twixiveWork).filter(Boolean), page, hasNext: videos.length >= 20 };
  },

  async detail(id, preview) {
    if (!/^[a-zA-Z0-9_-]+$/.test(id)) throw Park.error('NOT_FOUND', '影片不存在');
    const video = await twixiveFind.call(this, id);
    if (!video && !preview) throw Park.error('NOT_FOUND', '影片不存在');
    const work = video ? twixiveWork(video) : preview;
    return {
      ...work,
      description: video?.text || '',
      authors: video?.authorName ? [video.authorName] : work.authors || [],
      chapters: null,
      singleChapterId: '_',
    };
  },

  async videos(id) {
    const video = await twixiveFind.call(this, id);
    if (!video?.url) throw Park.error('NOT_FOUND', '未找到可播放的视频');
    return [{ label: '原画', url: video.url, headers: { Referer: 'https://twixive.net/' } }];
  },
});

async function twixiveRequest(kind, page) {
  const offset = Math.max(0, (Number(page || 1) - 1) * 20);
  const days = kind === 'day' ? '&days=1' : '';
  const data = await this.http.json(`https://api.twixive.net/api/rankings/video?kind=${kind}&limit=20&offset=${offset}${days}`, {
    headers: { Accept: 'application/json', Referer: 'https://twixive.net/' },
  });
  if (data?.error) throw Park.error('HTTP', '原站接口拒绝了请求');
  if (!Array.isArray(data) && !['videos', 'items', 'results', 'data'].some(key => Array.isArray(data?.[key]))) {
    throw Park.error('PARSE', '排行接口返回了无法识别的数据');
  }
  return data;
}

function twixiveVideos(data) {
  const list = Array.isArray(data) ? data : data.videos || data.items || data.results || data.data || [];
  return list.map(entry => entry?.video || entry);
}

function twixiveWork(video) {
  if (!video?.id || !video?.url) return null;
  const account = video.author || {};
  const author = video.authorName || account.name || video.authorHandle || account.username || '';
  const handle = video.authorHandle || account.username || '';
  return {
    id: String(video.id),
    title: video.text || (author ? `@${handle || author}` : `Twixive #${video.id}`),
    cover: video.thumbnail || video.thumbnailUrl || '',
    coverAspect: Number(video.width) > 0 && Number(video.height) > 0 ? Number(video.width) / Number(video.height) : 16 / 9,
    authors: author ? [author] : [],
    uploader: handle,
    uploaded: video.createdAt || video.publishedAt || '',
    mediaKind: 'video',
    contentDomain: 'shortvideo',
  };
}

async function twixiveFind(id) {
  for (const kind of ['trend', 'day', 'new']) {
    for (let page = 1; page <= 5; page++) {
      const data = await twixiveRequest.call(this, kind, page);
      const videos = twixiveVideos(data);
      const match = videos.find(video => String(video.id) === String(id));
      if (match) return match;
      if (videos.length < 20) break;
    }
  }
  return null;
}
