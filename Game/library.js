// 曲库入口。catalog 中的对象作为选中标记使用，筛选和排序只处理新数组。
const catalog = window.CATALOG;
let chosen,
  filter = 'all',
  query = '';
const home = document.createElement('section');
home.id = 'home';
home.innerHTML =
  '<div class="home-links">' +
  '<button id="openlibrary">开始游戏</button>' +
  '<button data-panel="故事模式">故事模式</button>' +
  '<button data-panel="段位挑战">段位挑战</button>' +
  '<button data-panel="World">◇ World ◇</button>' +
  '<button id="homeoptions">设定</button></div>' +
  '<img class="partner" alt="">';
document.body.append(home);
const topbar = document.querySelector('header');
topbar.innerHTML =
  '<span id="pagetitle">Arcaea</span>' +
  '<span>本地玩家 ◇ ' +
  '<button id="options">设定</button>　残片　213　 ◈　记忆源点　0 ' +
  '<button id="pause">暂停 II</button></span>';
const menuEl = document.getElementById('menu');
menuEl.hidden = true;
menuEl.insertAdjacentHTML(
  'beforeend',
  '<div id="collection">' +
    '<select id="pack" hidden>' +
    '<option value="all">全部</option>' +
    '<option value="playable">可演奏歌曲</option></select>' +
    '<div id="songlist"></div></div>'
);
menuEl.querySelector('h1').textContent = '选择一首歌曲';
menuEl.querySelector('p').remove();
menuEl.querySelector('.eyebrow').textContent = 'ARCAEA / SONG SELECT';

function options() {
  document.getElementById('options2')?.click();
}
document.getElementById('pause').onclick = () => (state === 'paused' ? resume() : pause());
document.getElementById('options').onclick = options;
document.getElementById('homeoptions').onclick = options;

function openLibrary() {
  home.hidden = true;
  menuEl.hidden = false;
  document.getElementById('pagetitle').textContent = '选择一首歌曲';
}
document.getElementById('openlibrary').onclick = openLibrary;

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

function refreshSongBest() {
  let score = 0;
  try {
    score = Number(localStorage.getItem('rhythm_best_' + chosen.id + '_' + level)) || 0;
  } catch {}
  songBest.textContent = String(score)
    .padStart(8, '0')
    .replace(/(\d{2})(\d{3})(\d{3})$/, "$1'$2'$3");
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

// 曲目资料可能列出未随游戏提供的难度，按实际谱面决定可用状态。
function renderDifficulties(song) {
  document.querySelector('.levels').replaceChildren();
  for (const difficulty of song.difficulties) {
    const button = document.createElement('button');
    button.textContent =
      ['PAST', 'PRESENT', 'FUTURE', 'BEYOND', 'ETERNAL'][difficulty.ratingClass] +
      ' ' +
      ratingLabel(difficulty);
    button.dataset.rating = ratingLabel(difficulty);
    const texture =
      'assets/layouts/1080/songselect/difficulty_selector_' + difficulty.ratingClass;
    button.style.setProperty('--tile', "url('" + resourceURL(texture + '.png') + "')");
    button.style.setProperty(
      '--tile-selected',
      "url('" + resourceURL(texture + '_selected.png') + "')"
    );
    button.disabled =
      song.playable &&
      !song.charts.some((chart) => chart.ratingClass === difficulty.ratingClass);
    button.classList.toggle('selected', difficulty.ratingClass === level);
    button.onclick = () => {
      level = difficulty.ratingClass;
      window.activeDifficulty = button.textContent;
      document
        .querySelectorAll('.levels button')
        .forEach((x) => x.classList.toggle('selected', x === button));
      render();
    };
    document.querySelector('.levels').append(button);
    if (difficulty.ratingClass === level) window.activeDifficulty = button.textContent;
  }
}

// 保留当前难度，缺少对应谱面时回退到首个可用难度。试听与演奏共用选曲状态。
async function selectSong(song, preview = false) {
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
  render();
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
  const backdrop = chart?.bg || chosen.bg || (chosen.side ? 'base_conflict' : 'base_light');
  playBackground.src = resourceURL('assets/img/bg/1080/' + backdrop + '.jpg');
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
document.querySelectorAll('[data-panel]').forEach(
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
