// 曲库入口。catalog 中的对象作为选中标记使用，筛选和排序只处理新数组。
const catalog = window.CATALOG;
let chosen,
  filter = 'all',
  query = '';

// 主菜单、曲包和选曲共用一个文档，切换时保留已加载的资源。
const home = $('home');
const menuEl = $('menu');
const packView = $('pack-view');

function openLibrary() {
  packView.hidden = true;
  home.hidden = true;
  menuEl.hidden = false;
  $('pagetitle').textContent = '选择一首歌曲';
}

function openHome() {
  stopPreview();
  menu();
  menuEl.hidden = true;
  home.hidden = false;
  document.getElementById('pagetitle').textContent = 'Arcaea';
}
const songBest = document.createElement('output');
songBest.className = 'song-best';
songBest.setAttribute('aria-label', '当前难度最高分');
menuEl.querySelector('.levels').after(songBest);

// 最高分与最佳通关状态分别保留。例如再玩一次失败，不会抹掉之前的全连。
function bestResult(song, difficulty) {
  const score = gameSave.playedBest(song.id, difficulty);
  if (score === null) return null;
  const key = song.id + '_' + difficulty;
  // 老存档只记录是否通关，不把整首歌的全连标记套用到每个难度。
  const stamp = player.clearTypes?.[key] || (player.clears?.[key] ? 'normal' : 'fail');
  return { score, grade: gradeFor(score), stamp };
}

function formatBest(score) {
  return String(score).padStart(8, '0').replace(/(\d{2})(\d{3})(\d{3})$/, "$1'$2'$3");
}

// 图标用独立的背景层，避免继承曲绘的斜边裁剪与选中变暗效果。
function gradeIcon(grade) {
  const icon = document.createElement('i');
  icon.className = 'song-grade';
  icon.style.backgroundImage = "url('" + resourceURL('assets/img/grade/mini/' + grade + '.png') + "')";
  icon.setAttribute('role', 'img');
  icon.setAttribute('aria-label', grade === 'explus' ? 'EX+' : grade.toUpperCase());
  return icon;
}

const clearLabels = {
  fail: '未通关', easy: '简单通关', normal: '通关', hard: '困难通关',
  full: '全连', pure: '全 PURE',
};

function showRowResult(row, result) {
  row.querySelector('.song-record')?.remove();
  if (!result) return;
  const icons = document.createElement('div');
  icons.className = 'song-record';
  const stamp = document.createElement('i');
  stamp.className = 'song-stamp';
  stamp.setAttribute('role', 'img');
  stamp.setAttribute('aria-label', clearLabels[result.stamp]);
  const path = 'assets/img/clear_type/' + result.stamp + '.png';
  stamp.style.backgroundImage = "url('" + resourceURL(path) + "')";
  icons.append(gradeIcon(result.grade), stamp);
  row.title = formatBest(result.score) + ' · ' + clearLabels[result.stamp];
  row.append(icons);
}

function refreshSongBest(afterPlay = false) {
  const result = bestResult(chosen, level);
  songBest.textContent = formatBest(result?.score ?? 0);
  if (result) songBest.append(gradeIcon(result.grade));

  // 结算时列表还在后台，只更新刚打完的那一行，保留原来的滚动位置。
  if (afterPlay) {
    const active = $('songlist').querySelector('.songrow.active');
    if (active) showRowResult(active, result);
  }
}

function matchesSongFilter(song) {
  const inPack =
    filter === 'all' || (filter === 'playable' && song.playable) || song.set === filter;
  return inPack && (song.title_localized.en + ' ' + song.artist).toLowerCase().includes(query);
}

function ratingLabel(difficulty) {
  return difficulty.rating + (difficulty.ratingPlus ? '+' : '');
}

// 第一次点击切换选曲，已选中的可演奏曲目再次点击才触发下载。
function createSongRow(song) {
  const row = document.createElement('button');
  row.className = 'songrow' + (chosen === song ? ' active' : '');
  const coverImage = document.createElement('img');
  coverImage.loading = 'lazy';
  coverImage.decoding = 'async';
  coverImage.onerror = () => {
    coverImage.onerror = null;
    coverImage.src = song.cover;
  };
  if (!song.deleted) coverImage.src = song.cover.replace(/\.jpg$/, '_256.jpg');
  const title = document.createElement('span');
  title.textContent = song.title_localized.en;
  const difficulty = song.difficulties.find((d) => d.ratingClass === level);
  const badge = document.createElement('b');
  badge.className = 'rating-badge';
  badge.textContent = difficulty ? ratingLabel(difficulty) : '–';
  badge.style.backgroundImage =
    "url('" +
    resourceURL('assets/img/songselect/1080/song_cell_corner_' + level + '.png') +
    "')";
  row.append(coverImage, title, badge);
  // 没有该难度时保留空白，不能显示其他难度的成绩。
  if (difficulty) showRowResult(row, bestResult(song, level));
  if (chosen === song && song.playable) {
    const label = document.createElement('em');
    label.setAttribute('aria-label', 'START');
    const art = document.createElement('div');
    art.className = 'selected-art';
    coverImage.replaceWith(art);
    art.append(coverImage, label);
    row.onclick = () => document.getElementById('start').click();
  } else row.onclick = () => selectSong(song, true);
  return row;
}

function render() {
  refreshSongBest();
  const list = catalog.filter(matchesSongFilter);
  orderSongs(list);

  // 这里显示当前曲包或筛选范围，不把整座曲库的数量当作单包数量。
  const currentPack = PACKS.find(item => item.id === filter);
  const packName = currentPack?.name || (filter === 'playable' ? '可演奏歌曲' : '全部歌曲');
  const link = $('pack-link');
  link.querySelector('small').textContent = 'PACK　' + list.length + ' 曲　›';
  link.querySelector('strong').textContent = link.title = packName;

  // 切换难度时会重建所有评级角标，保留列表原有的滚动位置。
  const holder = document.getElementById('songlist');
  holder.dataset.difficulty = level;
  const scroll = holder.scrollTop;
  holder.replaceChildren();
  for (const song of list) holder.append(createSongRow(song));
  holder.scrollTop = scroll;
}

function animateSongChange(song) {
  if (
    !chosen ||
    chosen.id === song.id ||
    menuEl.hidden ||
    matchMedia('(prefers-reduced-motion: reduce)').matches
  )
    return;
  const panel = menuEl.querySelector('.song');
  menuEl.querySelector('.outgoing-song')?.remove();
  const outgoing = panel.cloneNode(true);
  outgoing.classList.add('outgoing-song');
  outgoing.setAttribute('aria-hidden', 'true');
  panel.after(outgoing);
  const timing = { duration: 300, easing: 'ease-out' };
  outgoing.animate(
    [
      { opacity: 1, translate: '0' },
      { opacity: 0, translate: '-2% 0' },
    ],
    timing
  ).onfinish = () => outgoing.remove();
  panel.getAnimations().forEach((animation) => animation.cancel());
  panel.animate(
    [
      { opacity: 0, translate: '3% 0' },
      { opacity: 1, translate: '0' },
    ],
    timing
  );
}

// 按谱面、歌曲、阵营的顺序选背景。选曲和演奏共用这一条规则。
function sceneURL(song, chart) {
  const name = chart?.bg || song.bg || (song.side ? 'base_conflict' : 'base_light');
  return resourceURL('assets/img/bg/1080/' + name + '.jpg');
}

// 同一场景里也叠加当前曲绘的柔和色彩。快速切歌时只允许最新的图片淡入。
const scenery = $('song-scenery');
function changeScene(song, chart) {
  const source = sceneURL(song, chart);
  if (scenery.getAttribute('src') !== source) {
    scenery.classList.remove('ready');
    scenery.src = source;
  }
  const tint = $('song-tint');
  if (tint.getAttribute('src') !== song.cover) {
    tint.classList.remove('ready');
    tint.src = song.cover;
  }
}
for (const image of [scenery, $('song-tint')]) {
  // 图片不存在时露出选曲页原有的默认背景，不让破图图标挡住界面。
  image.onload = () => image.classList.add('ready');
  image.onerror = () => image.classList.remove('ready');
}

const levelStrip = menuEl.querySelector('.levels');
const difficultyNames = ['PAST', 'PRESENT', 'FUTURE', 'BEYOND', 'ETERNAL'];

// 切歌和手动点难度都从这里同步分数、歌曲列表、背景和演奏标题。
function chooseDifficulty(song, chart) {
  level = chart.ratingClass;
  for (const button of levelStrip.children) {
    const active = Number(button.dataset.level) === level;
    button.classList.toggle('selected', active);
    button.setAttribute('aria-pressed', String(active));
    if (active) window.activeDifficulty = button.textContent;
  }
  changeScene(song, chart);
  render();
}

// 名称和等级直接写入按钮，菱形底色由 CSS 生成，离线打开也能完整显示。
function renderDifficulties(song) {
  levelStrip.replaceChildren();
  for (const chart of song.difficulties) {
    const button = document.createElement('button');
    button.dataset.level = chart.ratingClass;
    const rating = document.createElement('span');
    rating.textContent = ratingLabel(chart);
    const label = document.createElement('b');
    label.textContent = difficultyNames[chart.ratingClass];
    button.append(label, ' ', rating);
    // 曲库中有些难度只列出等级，没有本地谱面，仍沿用原来的禁用规则。
    button.disabled = song.playable && !song.charts.some(d => d.ratingClass === chart.ratingClass);
    button.onclick = () => chooseDifficulty(song, chart);
    levelStrip.append(button);
  }
  const current = song.difficulties.find(d => d.ratingClass === level);
  chooseDifficulty(song, current || song.difficulties[0]);
}

// 保留当前难度，缺少对应谱面时回退到首个可用难度。试听与演奏共用选曲状态。
async function selectSong(song, preview = false) {
  // 选曲时同步演奏顶栏，首次打开和从曲包切换走同一路径。
  $('playing-cover').src = song.cover;
  $('playing-artist').textContent = song.artist;
  animateSongChange(song);
  document.getElementById('start').hidden = !song.playable;
  stopPreview();
  audio.pause();
  if (audio.hasAttribute('src')) {
    audio.removeAttribute('src');
    audio.load();
  }
  if (preview) playPreview(song);
  chosen = song;
  window.activeSongId = song.id;
  level =
    (song.charts.some((chart) => chart.ratingClass === level)
      ? level
      : song.charts[0]?.ratingClass) ?? 0;
  window.activeCharts = {};
  window.activeDifficulty = '';
  document.querySelector('.song img').src = song.cover;
  jacket.src = song.cover;
  document.querySelector('.song h2').textContent = song.title_localized.en;
  document.querySelector('#hud h3').textContent = song.title_localized.en;
  document.querySelector('.song small').textContent = song.artist + ' · ' + song.bpm + ' BPM';
  renderDifficulties(song);
  if (!bg.src) bg.src = resourceURL('assets/img/1080/bg_select_light.jpg');
  const launch = document.getElementById('start');
  launch.textContent = song.playable ? '开始演奏　▷' : '仅供试听';
  launch.disabled = !song.playable;
}
// 下载完成后，等浏览器确认可以开始播放。文件损坏或解码超时就回到选曲。
function prepareAudio(url) {
  audio.preload = 'auto';
  if (audio.getAttribute('src') !== url || audio.error) audio.src = url;
  if (audio.readyState >= HTMLMediaElement.HAVE_FUTURE_DATA) return;
  return new Promise((resolve, reject) => {
    const timer = setTimeout(failed, 15000);
    function cleanup() {
      clearTimeout(timer);
      audio.removeEventListener('canplay', ready);
      audio.removeEventListener('error', failed);
    }
    function ready() {
      cleanup();
      resolve();
    }
    function failed() {
      cleanup();
      reject(Error('音乐无法播放'));
    }
    audio.addEventListener('canplay', ready);
    audio.addEventListener('error', failed);
  });
}

// 曲绘和署名留在门板上，网络较慢时继续显示这张卡片。
function songIntro() {
  const intro = shutters.create('准备演奏');
  intro.innerHTML = '<div class="intro-card"><aside></aside><img><strong></strong></div>';
  intro.querySelector('img').src = chosen.cover;
  intro.querySelector('strong').textContent = chosen.title_localized.en;
  const chart = chosen.difficulties.find((d) => d.ratingClass === level);
  playBackground.src = sceneURL(chosen, chart);
  for (const [label, name] of [
    ['Music', chosen.artist],
    ['Note Design', chart?.chartDesigner],
  ]) {
    if (!name) continue;
    const credit = document.createElement('div');
    const caption = document.createElement('small');
    caption.textContent = label;
    credit.append(caption, name);
    intro.querySelector('aside').append(credit);
  }
  return intro;
}

document.getElementById('start').onclick = async () => {
  if (!chosen.playable || document.querySelector('.song-intro,#resource-loader[open]')) return;
  stopPreview();
  hitSounds.prepare();
  const target = chosen, difficulty = level;
  async function loadSong() {
    const result = await downloadChart(target, difficulty);
    await prepareAudio(result.url);
    return result.text;
  }
  try {
    // 保留曲绘的最短展示时间，下载较慢时不再额外等待。
    await shutters.transition(songIntro(), ([text]) => {
      if (target !== chosen || difficulty !== level) return;
      window.activeCharts = { [level]: text };
      start();
    }, () => Promise.all([loadSong(), shutters.delay(shutters.reduced() ? 400 : 1650)]));
  } catch (error) {
    console.error(error);
    alert('曲目加载失败，请检查网络或音乐文件，再点击 START 重试。');
  }
};
setupSongFilter();
document.getElementById('search').oninput = (e) => {
  query = e.target.value.toLowerCase();
  render();
};
let pack = document.getElementById('pack');
for (const set of [...new Set(catalog.map((s) => s.set))]) {
  let o = document.createElement('option');
  o.value = set;
  o.textContent = set;
  pack.append(o);
}
pack.onchange = (e) => {
  filter = e.target.value;
  render();
};
document.querySelectorAll('[data-panel]:not([data-panel=World])').forEach(
  (b) =>
    (b.onclick = () => {
      openLibrary();
      filter = 'playable';
      pack.value = 'playable';
      render();
      document.querySelector('.eyebrow').textContent =
        b.dataset.panel + ' · 本地曲目 / 联网进度不可用';
    })
);

// 支持通过 ?song=曲目ID 直接打开选曲页面。
const linkedSong = new URLSearchParams(location.search).get('song');
selectSong(
  catalog.find((s) => s.id === linkedSong) ||
    catalog.find((s) => s.id === 'altair') ||
    catalog.find((s) => s.playable)
);
if (linkedSong) openLibrary();
