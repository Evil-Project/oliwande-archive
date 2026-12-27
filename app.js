'use strict';

const $ = selector => document.querySelector(selector);
const postGrid = $('#posts');
const sentinel = $('#sentinel');
const loadMore = $('#load-more');
const batchSize = 16;
const viewer = $('#viewer');
const search = $('input[type=search]');
const sort = $('select');
const filters = document.querySelectorAll('[data-filter]');
const clearFilters = $('#clear-filters');
const riskToggle = $('#risk-toggle');
const selected = new Set();
let chinese = document.documentElement.lang === 'zh-CN';
let month, compact;
const t = (en, zh) => chinese ? zh : en;

// Keep the English markup as the fallback and translate only labeled properties.
const staticLabels = [];
for (const [attribute, property] of [
  ['data-zh', 'textContent'], ['data-zh-aria', 'ariaLabel'],
  ['data-zh-placeholder', 'placeholder'], ['data-zh-alt', 'alt']
]) {
  for (const node of document.querySelectorAll('[' + attribute + ']')) {
    const en = node[property];
    const zh = node.getAttribute(attribute);
    staticLabels.push(() => { node[property] = t(en, zh); });
  }
}

const riskNotes = {
  discord_1537146581646573578: '含暗示性内容：Evil Neuro 和 Neuro-sama 躺在床上，嘴对嘴分享一根糖棒。',
  x_2087410332415434767: '高风险：Evil Neuro 和 Neuro-sama 呈跨坐姿势，裙摆掀起，露出臀部下缘。',
  x_1981812582689198540: '含暗示性内容：Evil Neuro 抬起一条腿，裙摆掀起，露出大腿和臀部下缘。',
  discord_1399663300999905360: '含暗示性内容：Evil Neuro 和 Neuro-sama 在床上，身穿带蕾丝花边的半透明吊带睡裙。',
  x_1904913143127568658: '含暗示性内容：Evil Neuro 穿着敞开的宽大白衬衫，画面中看不到裙子或裤子。',
  x_1904860736792256524: '高风险：Evil Neuro 身穿黑色蕾丝内衣（文胸、细带内裤、吊袜带和长筒袜）。',
  x_1860743242394079649: '含暗示性内容：Evil Neuro 身穿紧身高开衩红裙，双腿裸露。',
  discord_sb_1291915238618173527: '含暗示性内容：Evil Neuro 身穿布料较少的比基尼上衣，可见日晒痕迹。',
  discord_1234821755760148492: '高风险：Neuro-sama 在海滩上穿着蓝色细带比基尼。'
};

const icons = {
  image: '<rect x="3" y="3" width="18" height="18" rx="3"/><circle cx="8.5" cy="8.5" r="1.5"/><path d="m21 15-5-5L5.5 20.5"/>',
  stack: '<path d="m12 3 10 5-10 5L2 8zM2 12l10 5 10-5M2 16l10 5 10-5"/>',
  check: '<circle cx="12" cy="12" r="9.5"/><path d="m8 12 3 3 5-6"/>',
  related: '<circle cx="12" cy="12" r="9" stroke-dasharray="2.2 3"/><path d="M9.5 9a2.6 2.6 0 1 1 4 2.2Q12 12 12 13.5M12 17h.01"/>',
  x: '<path fill="currentColor" stroke="none" fill-rule="evenodd" d="M2 2h6.2l5 6.7L19 2h2.5l-7.1 8.2L22.7 22h-6.2l-5.6-7.7L4.2 22H1.7l8-9.2zM5.3 3.7l12 16.6h2.1L7.3 3.7z"/>',
  discord: '<path stroke="none" fill="currentColor" fill-rule="evenodd" d="M5 4.9q2-1 4-1.3l.7 1.5q2.3-.3 4.6 0l.7-1.5q2 .3 4 1.3Q23 10 23 17q-2.4 2-6 3l-1.3-2 1.8-1-.5-.4q-5 2.4-10 0l-.5.4 1.8 1L7 20q-3.6-1-6-3 0-7 4-12.1M10 12.4a2 2.3 0 1 0-4 0 2 2.3 0 1 0 4 0m8 0a2 2.3 0 1 0-4 0 2 2.3 0 1 0 4 0"/>',
  search: '<circle cx="10.5" cy="10.5" r="7.5"/><path d="m16 16 5 5"/>',
  down: '<path d="m6 9 6 6 6-6"/>',
  left: '<path d="m15 5-7 7 7 7"/>',
  right: '<path d="m9 5 7 7-7 7"/>',
  close: '<path d="m5 5 14 14M5 19 19 5"/>',
  expand: '<path d="M14 4h6v6M20 4l-7 7M10 20H4v-6M4 20l7-7"/>',
  pen: '<path d="m15 5 4 4M4 16l-1 5 5-1L21 7q1-1 0-2l-2-2q-1-1-2 0z"/>',
  heart: '<path d="M12 21 3.8 13C-2 7 5 0 10 4.8L12 7l2-2.2C19 0 26 7 20.2 13z"/>',
  repeat: '<path d="m2 9 4-4 4 4M6 5v11q0 2 2 2h5m9-3-4 4-4-4m4 4V8q0-2-2-2h-5"/>',
  chart: '<path d="M4 20v-6m5 6V4m6 16V8m5 12v-9" stroke-width="2.6"/>',
  external: '<path d="M14 3h7v7M21 3 11 13M10 5H5a2 2 0 0 0-2 2v12q0 2 2 2h12q2 0 2-2v-5"/>',
  download: '<path d="M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5"/>'
};

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text != null) node.textContent = text;
  return node;
}

function icon(name) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('aria-hidden', 'true');
  svg.classList.add('icon', name);
  svg.innerHTML = icons[name]; // Only static icon markup from the map above.
  return svg;
}

document.querySelectorAll('[data-icon]').forEach(i => i.replaceWith(icon(i.dataset.icon)));

function mediaURL(path) {
  return './' + path.split('/').map(encodeURIComponent).join('/');
}

function external(url, text) {
  const link = el('a', '', text);
  if (/^(?:https?:\/\/|\.\/)/i.test(url)) {
    link.href = url;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
  }
  return link;
}

function caption(text) {
  const p = el('p', 'caption');
  const tokens = /https?:\/\/[^\s<>"“”]+|@[a-z0-9_]+|#[\p{L}\p{N}_]+/giu;
  let end = 0;
  for (const match of text.matchAll(tokens)) {
    const token = match[0].replace(/[.,!?;:，。！）)\]]+$/u, '');
    p.append(text.slice(end, match.index));
    p.append(/^http/i.test(token) ? external(token, token) : el('span', 'mention', token));
    end = match.index + token.length;
  }
  p.append(text.slice(end));
  return p;
}

function authorAvatar(post) {
  function initials() {
    const name = post.author.normalize('NFKC').trim();
    const words = name.match(/[\p{L}\p{N}]+/gu);
    const letters = words?.slice(0, 2).map(word => Array.from(word)[0]).join('') || Array.from(name)[0];
    const fallback = el('span', 'avatar', letters?.toUpperCase());
    fallback.setAttribute('aria-hidden', 'true');
    return fallback;
  }

  if (!post.author_avatar) return initials();
  const image = el('img', 'avatar');
  image.loading = 'lazy';
  image.decoding = 'async';
  image.alt = post.author;
  image.addEventListener('error', () => image.replaceWith(initials()), {once:true});
  image.src = mediaURL(post.author_avatar);
  return image;
}

function isConfirmed(post) {
  return post.is_confirmed === true || post.category === 'confirmed';
}

function addQuality(container, post) {
  if (post.media.length && post.quality_label && post.quality_label !== 'Text only') {
    container.append(el('span', 'quality', post.quality_label));
  }
}

function postInfo(post, preview = false) {
  const fragment = document.createDocumentFragment();
  const head = el('div', 'author');
  const identity = el('div', 'identity');
  identity.append(el('strong', '', post.author), el('div', 'handle', post.author_handle));
  const source = el('span', 'source');
  source.ariaLabel = source.title = post.source === 'x' ? 'X' : 'Discord';
  source.append(icon(post.source));
  const confirmed = isConfirmed(post);
  const tag = el('span', confirmed ? 'tag verified' : 'tag', confirmed ? t('Confirmed', '已确认') : t('Possibly Related', '可能相关'));
  head.append(authorAvatar(post), identity, source);
  if (preview) {
    const expand = el('button', 'expand');
    expand.ariaLabel = expand.title = t('View full post', '查看完整帖子');
    expand.append(icon('expand'));
    expand.onclick = () => showMedia(post, 0);
    head.append(expand);
  }
  const [date, time] = post.date_pt.split(' ');
  const stamp = el('time', '', month.format(new Date(date)) + ' · ' + time + ' PT');
  stamp.dateTime = post.date_iso;
  stamp.title = t(post.date_pt, stamp.textContent);
  const meta = el('div', 'post-meta');
  meta.append(stamp, tag);
  if (post.risky === true) {
    const badge = el('span', 'tag risk-badge', t('Sensitive / Risky', '敏感 / 有风险'));
    if (post.risk_note) badge.title = t(post.risk_note, riskNotes[post.id] || post.risk_note);
    meta.append(badge);
  }
  if (!preview) addQuality(meta, post);
  fragment.append(head, meta);
  if (post.artist?.trim()) {
    const artist = el('div', 'artist');
    artist.append(icon('pen'), el('span', '', post.artist));
    artist.title = t('Artist: ', '画师：') + post.artist;
    fragment.append(artist);
  }
  const copy = el('div', 'post-copy');
  if (post.title?.trim()) copy.append(el('h3', '', post.title));
  if (post.text) copy.append(caption(post.text));
  fragment.append(copy);
  return fragment;
}

function fileSize(bytes) {
  const unit = Math.min(3, Math.floor(Math.log(Math.max(1, bytes)) / Math.log(1024)));
  return Number((bytes / 1024 ** unit).toFixed(unit ? 1 : 0)) + ' ' + ['B', 'KB', 'MB', 'GB'][unit];
}

function download(media, chip = false) {
  const a = el('a', chip ? 'chip' : 'download-link');
  a.href = mediaURL(media.path);
  a.download = media.original_filename;
  a.append(icon('download'), chip ? el('span', '', media.original_filename) : t('Download', '下载'));
  if (chip) a.append(el('small', '', fileSize(media.bytes)));
  return a;
}

const videos = window.IntersectionObserver && new IntersectionObserver(entries => {
  for (const entry of entries) {
    if (!entry.isIntersecting) entry.target.pause();
  }
});

function unavailable(video) {
  return video ? t('Video unavailable', '视频无法显示') : t('Image unavailable', '图片无法显示');
}

function visual(media, full) {
  const video = media.type === 'video';
  const node = el(video ? 'video' : 'img');
  node.addEventListener('error', () => {
    const fallback = el('span', 'missing');
    fallback.append(icon('image'), unavailable(video));
    node.replaceWith(fallback);
    if (video) videos?.unobserve(node);
  }, {once:true});
  if (video) {
    node.controls = node.playsInline = true;
    node.preload = full ? 'metadata' : 'none';
    node.ariaLabel = media.original_filename;
    node.src = mediaURL(media.path);
    if (!full) {
      if (media.thumb) node.poster = mediaURL(media.thumb);
      videos?.observe(node);
    }
  } else {
    node.alt = media.original_filename;
    node.loading = full ? 'eager' : 'lazy';
    node.decoding = 'async';
    node.src = mediaURL(full ? media.path : media.thumb || media.path);
  }
  return node;
}

function gallery(post) {
  const container = el('div', 'gallery');
  const grid = el('div', 'grid');
  const archives = post.media.filter(m => m.type === 'archive');
  const total = post.media.length - archives.length;
  grid.dataset.size = Math.min(4, total);
  if (total) container.append(grid);
  if (archives.length) {
    const files = el('details', 'archives');
    const summary = el('summary');
    summary.append(icon('download'), t(archives.length === 1 ? '1 archive' : archives.length + ' archives', archives.length + ' 个压缩包'));
    files.append(summary, ...archives.map(media => download(media, true)));
    container.append(files);
  }
  post.media.forEach((media, index) => {
    if (media.type !== 'archive' && grid.childElementCount < 4) {
      if (media.type === 'video' && (total <= 4 || grid.childElementCount < 3)) {
        grid.append(visual(media, false));
        return;
      }
      const button = el('button', 'tile');
      button.ariaLabel = t('View ', '查看 ') + media.original_filename;
      if (media.type !== 'video') button.append(visual(media, false));
      if (total > 4 && grid.childElementCount === 3) {
        button.append(el('span', 'more', '+' + (total - 3)));
        button.ariaLabel = t(`View ${total - 3} more files`, `查看另外 ${total - 3} 个文件`);
      }
      button.onclick = () => showMedia(post, index);
      grid.append(button);
    }
  });
  addQuality(container, post);
  return container;
}

function footer(post) {
  const bar = el('footer');
  const m = post.metrics;
  for (const [name, label, count] of [
    ['image', t('Media', '媒体'), post.media.length], ['heart', t('Likes', '点赞'), m?.like_count],
    ['repeat', t('Reposts', '转发'), m?.retweet_count ?? m?.repost_count], ['chart', t('Views', '浏览'), m?.impression_count]
  ]) {
    if (count == null) continue;
    const metric = el('span', 'metric');
    metric.title = metric.ariaLabel = label + t(': ', '：') + count;
    metric.append(icon(name), compact.format(count));
    bar.append(metric);
  }
  const link = external(post.original_url, t('View Original', '查看原帖'));
  link.title = link.textContent;
  link.append(icon('external'));
  bar.append(link);
  return bar;
}

function card(post) {
  const article = el('article', post.source === 'discord' ? 'discord-post' : '');
  article.classList.toggle('text-only', !post.media.length);
  article.append(postInfo(post, true));
  if (post.media.length) article.append(gallery(post));
  article.append(footer(post));
  return article;
}

function renderDetails(post) {
  const details = $('#details');
  details.classList.toggle('discord-post', post.source === 'discord');
  details.replaceChildren(postInfo(post));
  if (!post.media.length) details.append(footer(post));
}

let currentPost, currentIndex;
function showMedia(post, index) {
  currentPost = post;
  if (!viewer.open) {
    postGrid.querySelectorAll('video').forEach(v => v.pause());
    const textOnly = post.media.length === 0;
    viewer.classList.toggle('text-only', textOnly);
    renderDetails(post);
    $('#back').hidden = $('#forward').hidden = post.media.length < 2;
    viewer.showModal();
    viewer.querySelector('aside').scrollTop = 0;
  }
  if (!post.media.length) return;
  currentIndex = (index + post.media.length) % post.media.length;
  const media = post.media[currentIndex];
  $('#preview').replaceChildren(media.type === 'archive' ? download(media, true) : visual(media, true));
  $('#ordinal').textContent = (currentIndex + 1) + ' / ' + post.media.length;
  renderFile(media);
}

function renderFile(media) {
  const actions = el('div', 'actions');
  const open = external(mediaURL(media.path), t('Open Original', '打开原文件'));
  open.append(icon('external'));
  actions.append(download(media), open);
  $('#file').replaceChildren(el('strong', '', media.original_filename), el('small', '', fileSize(media.bytes)), actions);
}

$('#close').onclick = () => viewer.close();
$('#back').onclick = () => showMedia(currentPost, currentIndex - 1);
$('#forward').onclick = () => showMedia(currentPost, currentIndex + 1);
viewer.onclick = e => { if (e.target === viewer) viewer.close(); };
viewer.onclose = () => $('#preview').replaceChildren();

let counts;
let loadFailed = false;
let posts = [];
let results = [];

const newest = (a, b) => b.timestamp - a.timestamp;
const comparators = {
  new: newest,
  old: (a, b) => a.timestamp - b.timestamp,
  quality: (a, b) => (b.quality_score ?? 0) - (a.quality_score ?? 0) ||
    (b.total_bytes ?? 0) - (a.total_bytes ?? 0) || newest(a, b),
  confirmed: (a, b) => Number(isConfirmed(b)) - Number(isConfirmed(a)) || newest(a, b)
};

viewer.addEventListener('keydown', e => {
  if (currentPost.media.length < 2 || e.altKey || e.ctrlKey || e.metaKey || e.target.matches('video')) return;
  const dir = {ArrowLeft:-1, ArrowRight:1}[e.key];
  if (!dir) return;
  e.preventDefault();
  showMedia(currentPost, currentIndex + dir);
});

const pages = window.IntersectionObserver && new IntersectionObserver(entries => {
  if (entries.some(entry => entry.isIntersecting)) appendBatch();
}, {rootMargin: '0px 0px 400px'});

let initialScrollY = 0;
function observePages() {
  if (window.scrollY <= initialScrollY) return;
  window.removeEventListener('scroll', observePages);
  pages.observe(sentinel);
}

function updateProgress() {
  const shown = postGrid.childElementCount;
  $('#progress').textContent = t(`Showing ${shown} of ${results.length} posts`, `显示 ${shown} / ${results.length} 个帖子`);
}

function appendBatch() {
  const start = postGrid.childElementCount;
  const cards = results.slice(start, start + batchSize).map(card);
  postGrid.append(...cards);

  const shown = postGrid.childElementCount;
  $('#pagination').hidden = !shown;
  updateProgress();
  loadMore.hidden = shown === results.length;
  if (loadMore.hidden) {
    pages?.disconnect();
    window.removeEventListener('scroll', observePages);
  }
}

loadMore.onclick = appendBatch;

function updateStatus() {
  const status = $('#status');
  if (loadFailed) {
    status.hidden = false;
    status.textContent = t('Could not load the archive. Check that ./data/archive.json is served over HTTP and refresh.',
      '无法加载存档。请确认可通过 HTTP 访问 ./data/archive.json，然后刷新页面。');
  } else if (!counts) {
    status.textContent = t('Loading archive…', '正在加载存档…');
  } else {
    $('#count').textContent = results.length;
    $('#count').ariaLabel = t(results.length + ' matching posts', results.length + ' 个匹配的帖子');
    status.hidden = !!results.length;
    status.textContent = t('No matching posts. Try another search or filter.', '没有匹配的帖子，请尝试其他搜索或筛选条件。');
  }
}

function render() {
  pages?.disconnect();
  pages?.takeRecords();
  window.removeEventListener('scroll', observePages);
  if (window.scrollY > 0) {
    const bannerHeight = $('.banner').offsetHeight;
    if (window.scrollY > bannerHeight) window.scrollTo(0, bannerHeight);
  }
  const query = search.value.trim().toLowerCase();
  const active = {};
  for (const button of filters) {
    const {filter, group} = button.dataset;
    const pressed = filter === 'all' ? !selected.size : selected.has(filter);
    button.setAttribute('aria-pressed', pressed);
    if (group && pressed) (active[group] ??= []).push(filter);
  }
  clearFilters.hidden = !selected.size && !query;
  const showRisky = riskToggle.getAttribute('aria-checked') === 'true';
  $('#risk-hidden').hidden = showRisky || !counts;
  results = posts.filter(post => {
    if (!showRisky && post.risky === true) return false;
    if (active.status && !active.status.includes(isConfirmed(post) ? 'confirmed' : 'possibly_related')) return false;
    if (active.source && !active.source.includes(post.source)) return false;
    if (active.media && !post.media.length) return false;
    return !query || [post.author, post.author_handle, post.artist, post.title, post.text,
      ...post.media.map(m => m.original_filename)].some(s => s?.toLowerCase().includes(query));
  });
  results.sort(comparators[sort.value]);
  updateStatus();
  videos?.disconnect();
  postGrid.replaceChildren();
  appendBatch();
  // A reset may scroll the page back to the toolbar. Only arm on downward scroll.
  initialScrollY = window.scrollY;
  if (pages && !loadMore.hidden) window.addEventListener('scroll', observePages);
}

for (const button of filters) {
  button.onclick = () => {
    const {filter} = button.dataset;
    if (filter === 'all') selected.clear();
    else if (selected.has(filter)) selected.delete(filter);
    else selected.add(filter);
    render();
  };
}
clearFilters.onclick = () => {
  selected.clear();
  search.value = '';
  render();
};
search.oninput = sort.onchange = render;
riskToggle.onclick = () => {
  const showRisky = riskToggle.getAttribute('aria-checked') !== 'true';
  riskToggle.setAttribute('aria-checked', showRisky);
  updateRiskState();
  render();
};
if (window.IntersectionObserver) {
  new IntersectionObserver(([entry]) => {
    $('header').classList.toggle('pinned', !entry.isIntersecting);
  }, {rootMargin: '-2px 0px 0px'}).observe($('.banner'));
}

async function load() {
  try {
    const response = await fetch('./data/archive.json');
    if (!response.ok) throw new Error('HTTP ' + response.status);
    const archive = await response.json();
    counts = archive.meta.counts;
    // Some exported timestamps have both microseconds and an extra ".000" suffix.
    posts = archive.posts.map(post => {
      const date_iso = post.date_iso.replace(/(\.\d{3})\d*(?:\.000)?Z$/, '$1Z');
      return {...post, media: post.media || [], date_iso, timestamp: Date.parse(date_iso)};
    });
    renderStats();
    riskToggle.disabled = false;
    render();
  } catch (error) {
    console.error('Archive loading failed', error);
    loadFailed = true;
    updateStatus();
  }
}

function updateRiskState() {
  const shown = riskToggle.getAttribute('aria-checked') === 'true';
  $('#risk-state').textContent = shown ? t('Shown', '已显示') : t('Hidden', '已隐藏');
}

function renderStats() {
  const {total_posts, unique_media_files, confirmed_posts} = counts;
  const stats = $('#stats');
  stats.replaceChildren();
  for (const [name, count, label] of [
    ['image', total_posts, t('Posts', '帖子')],
    ['stack', unique_media_files, t('Media Files', '媒体文件')],
    ['check', confirmed_posts, t('Confirmed', '已确认')]
  ]) {
    const stat = el('span');
    stat.append(icon(name), el('strong', '', count), label);
    stats.append(stat);
  }
  $('#summary').textContent = t(`${total_posts} posts · ${unique_media_files} media files`,
    `${total_posts} 个帖子 · ${unique_media_files} 个媒体文件`);
  const riskyCount = posts.filter(post => post.risky === true).length;
  $('#risk-count').textContent = '(' + riskyCount + ')';
  $('#risk-hidden').textContent = t(`${riskyCount} potentially risky posts hidden`, `已隐藏 ${riskyCount} 个可能有风险的帖子`);
}

function applyLanguage() {
  document.documentElement.lang = t('en', 'zh-CN');
  const locale = t('en-US', 'zh-CN');
  month = new Intl.DateTimeFormat(locale, {month:'short', day:'numeric', year:'numeric', timeZone:'UTC'});
  compact = new Intl.NumberFormat(locale, {notation:'compact', maximumFractionDigits:1});
  staticLabels.forEach(update => update());
  updateRiskState();
  updateStatus();
  if (!counts) return;

  // Keep the loaded batches and scroll position instead of resetting the filters.
  renderStats();
  videos?.disconnect();
  postGrid.replaceChildren(...results.slice(0, postGrid.childElementCount).map(card));
  updateProgress();
  if (viewer.open) {
    renderDetails(currentPost);
    const media = currentPost.media[currentIndex];
    if (media) {
      renderFile(media);
      const missing = $('#preview .missing');
      if (missing) missing.replaceChildren(icon('image'), unavailable(media.type === 'video'));
    }
  }
}

for (const button of document.querySelectorAll('.language-toggle')) {
  button.onclick = () => {
    chinese = !chinese;
    applyLanguage();
    try { localStorage.setItem('oliwande-lang', document.documentElement.lang); } catch {}
  };
}

applyLanguage();
load();
