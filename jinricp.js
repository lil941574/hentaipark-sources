Park.register({
  key: 'jinricp',
  name: 'JinriCP',
  version: '0.0.1',
  minAppVersion: '0.1.0',
  type: 'video',
  category: 'recording',
  color: '#F43F5E',
  description: 'JinriCP 录播目录，按文件夹选集读取 m3u8。',
  homepage: 'https://5721004.xyz',
  domains: ['5721004.xyz'],
  network: { mode: 'auto', origin: 'https://5721004.xyz', vpnHint: true },
  media: { mode: 'native', origin: 'https://5721004.xyz', domains: ['5721004.xyz'] },
  linkPatterns: ['5721004\\.xyz/(.+\\.m3u8)'],
  defaultFeed: 'latest',
  feeds: [{ key: 'latest', label: '最新' }],

  async feed(key, { page }) {
    if (page !== 1) return { items: [], hasNext: false };
    const doc = Park.html.parse(await this.http.text('https://5721004.xyz/bu/'));
    const items = directoryEntries(doc, 'bu/').map(entry => directoryWork(entry, 'recording'));
    return { items, page: 1, hasNext: false };
  },

  async search({ keyword = '', page = 1 } = {}) {
    if (page !== 1) return { items: [], hasNext: false };
    const result = await this.feed('latest', { page: 1 });
    const lower = keyword.toLowerCase();
    return { ...result, items: result.items.filter(item => item.title.toLowerCase().includes(lower)) };
  },

  async detail(id, preview) {
    directoryValidateId(id);
    if (id.endsWith('.m3u8')) {
      return {
        id, title: preview?.title || directoryName(id), chapters: null, singleChapterId: id,
        url: `https://5721004.xyz/${id}`, mediaKind: 'video', contentDomain: 'recording',
      };
    }
    const media = await directoryCollect.call(this, id.replace(/\/$/, '') + '/');
    if (!media.length) throw Park.error('NOT_FOUND', '目录中没有视频');
    return {
      id,
      title: preview?.title || directoryName(id),
      chapters: media.length > 1 ? media.map(path => ({ id: path, title: directoryName(path) })) : null,
      singleChapterId: media.length === 1 ? media[0] : undefined,
      url: `https://5721004.xyz/${id}`,
      mediaKind: 'video',
      contentDomain: 'recording',
    };
  },

  async videos(id, episodeId) {
    directoryValidateId(id);
    const path = episodeId && episodeId !== '_' ? episodeId : id;
    directoryValidateId(path);
    if (!path.endsWith('.m3u8')) throw Park.error('NOT_FOUND', '未选择视频');
    return [{ label: '原画', url: `https://5721004.xyz/${path}`, format: 'hls', headers: { Referer: 'https://5721004.xyz/' } }];
  },
});

async function directoryCollect(path) {
  const doc = Park.html.parse(await this.http.text(`https://5721004.xyz/${path}`));
  const entries = directoryEntries(doc, path);
  const files = entries.filter(entry => !entry.directory && entry.id.endsWith('.m3u8')).map(entry => entry.id);
  for (const entry of entries.filter(entry => entry.directory)) {
    files.push(...await directoryCollect.call(this, entry.id));
  }
  return files;
}

function directoryEntries(doc, parent) {
  const result = [];
  const seen = new Set();
  const base = new URL(parent, 'https://5721004.xyz/');
  for (const link of doc.querySelectorAll('a[href]')) {
    const href = link.getAttribute('href');
    if (!href || href.startsWith('?') || href.startsWith('#') || href.startsWith('..')) continue;
    let target;
    try { target = new URL(href, base); } catch (_) { continue; }
    if (target.origin !== base.origin || target.username || target.password || target.search || target.hash) continue;
    const id = target.pathname.replace(/^\/+/, '');
    if (!id.startsWith(parent) || seen.has(id)) continue;
    if (!id.endsWith('/') && !id.toLowerCase().endsWith('.m3u8')) continue;
    try { directoryValidateId(id); } catch (_) { continue; }
    seen.add(id);
    result.push({ id, directory: id.endsWith('/'), title: directoryName(id) });
  }
  return result.sort((a, b) => b.id.localeCompare(a.id));
}

function directoryWork(entry, contentDomain) {
  return {
    id: entry.id,
    title: entry.title,
    category: entry.directory ? '目录' : 'HLS',
    url: `https://5721004.xyz/${entry.id}`,
    mediaKind: 'video',
    contentDomain,
  };
}

function directoryName(path) {
  const parts = String(path).replace(/\/$/, '').split('/');
  try { return decodeURIComponent(parts[parts.length - 1] || path); } catch (_) { return parts[parts.length - 1] || path; }
}

function directoryValidateId(id) {
  if (!id || id.includes('..') || id.includes('\\') || id.startsWith('/') || /[^\x20-\x7e]/.test(id)) {
    throw Park.error('NOT_FOUND', '目录不存在');
  }
}
