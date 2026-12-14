Park.register({
  key: 'cosxive',
  name: 'CosXive',
  version: '0.0.1',
  minAppVersion: '0.1.0',
  type: 'video',
  category: 'shortvideo',
  color: '#7C3AED',
  description: 'CosXive 公开 Cosplay 短视频排行、趋势与新着。',
  homepage: 'https://cosxive.net',
  domains: ['cosxive.net'],
  network: { mode: 'auto', origin: 'https://cosxive.net', vpnHint: true },
  imageNetwork: { mode: 'browser', origin: 'https://cosxive.net', domains: ['pbs.twimg.com'] },
  imageHeaders: { Referer: 'https://cosxive.net/' },
  media: { mode: 'native', origin: 'https://cosxive.net', domains: ['video.twimg.com'] },
  linkPatterns: ['cosxive\\.net/(?:[^/]+/)?(?:post|status)/([a-zA-Z0-9_:-]{1,80})'],
  defaultFeed: 'ranking',
  feeds: [
    { key: 'ranking', label: '排行榜' },
    { key: 'trend', label: '热门' },
    { key: 'new', label: '最新' },
  ],

  async feed(key, { page }) {
    if (page !== 1) return { items: [], hasNext: false };
    const views = {
      ranking: '/api/adult/snapshots/post/ranking?period=24h&media=video&sort=cosxive&initial=1',
      trend: '/api/adult/snapshots/post/trend?media=video&initial=1',
      new: '/api/adult/snapshots/post/new?media=video&initial=1',
    };
    const path = views[key] || views.ranking;
    const data = await this.http.json(`https://cosxive.net${path}`, {
      headers: { Accept: 'application/json' },
    });
    const items = (data.items || []).map(item => cosxiveWork(item)).filter(Boolean);
    return { items, page: 1, hasNext: false };
  },

  async detail(id) {
    if (!/^[a-zA-Z0-9_:-]{1,80}$/.test(id)) throw Park.error('NOT_FOUND', '作品不存在');
    const item = await cosxiveFind.call(this, id);
    if (!item) throw Park.error('NOT_FOUND', '作品不存在');
    return cosxiveDetail(cosxiveWork(item), item.media || []);
  },

  async videos(id, episodeId) {
    const item = await cosxiveFind.call(this, id);
    const media = (item?.media || []).filter(entry =>
      entry.mediaType === 'video' && /^https:\/\//.test(entry.sourceUrl || '') &&
      (!episodeId || episodeId === '_' || entry.id === episodeId));
    if (!media.length) throw Park.error('NOT_FOUND', '未找到可播放的视频');
    return media.map(entry => ({
      label: '原画',
      url: entry.sourceUrl,
      format: entry.sourceUrl.includes('.m3u8') ? 'hls' : undefined,
      headers: { Referer: 'https://cosxive.net/' },
    }));
  },
});

function cosxiveWork(item) {
  if (!item || !/^[a-zA-Z0-9_:-]{1,80}$/.test(String(item.id || ''))) return null;
  const videos = (item.media || []).filter(entry => entry.mediaType === 'video' && entry.sourceUrl);
  if (!videos.length) return null;
  const first = videos[0];
  const author = item.cosplayerDisplayName || item.cosplayerUsername || '';
  const date = item.providerPublishedAt || item.discoveredAt || '';
  return {
    id: String(item.id),
    title: `@${item.cosplayerUsername || author} · ${date}`.trim(),
    cover: first.thumbnailUrl || item.cosplayerAvatarUrl || '',
    coverAspect: first.width > 0 && first.height > 0 ? first.width / first.height : 16 / 9,
    authors: author ? [author] : [],
    uploader: item.cosplayerUsername || '',
    uploaded: date,
    likes: Number(item.likeCount || 0),
    url: item.canonicalUrl || '',
    mediaKind: 'video',
    contentDomain: 'shortvideo',
  };
}

function cosxiveDetail(work, media) {
  const videos = (media || []).filter(entry => entry.mediaType === 'video' && entry.sourceUrl);
  return {
    ...work,
    description: work.url || '',
    chapters: videos.length > 1 ? videos.map((entry, index) => ({ id: String(entry.id), title: `视频 ${index + 1}` })) : null,
    singleChapterId: videos.length === 1 ? String(videos[0].id) : undefined,
  };
}

async function cosxiveFind(id) {
  const paths = [
    '/api/adult/snapshots/post/trend?media=video&initial=1',
    '/api/adult/snapshots/post/ranking?period=24h&media=video&sort=cosxive&initial=1',
    '/api/adult/snapshots/post/new?media=video&initial=1',
  ];
  for (const path of paths) {
    const data = await this.http.json(`https://cosxive.net${path}`, { headers: { Accept: 'application/json' } });
    const item = (data.items || []).find(entry => String(entry.id) === String(id));
    if (item) return item;
  }
  return null;
}
