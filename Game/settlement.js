let autoPlay = false;

// 结算分数为四舍五入后的基础分加上 PURE 数量，最高分按歌曲和难度分别保存。
function currentScore() {
  return total ? Math.round((earned / total) * 10000000) + pure : 0;
}
// 评级名称和图片来自 APK 的 assets/img/grade。分数阈值由本地代码定义，图片中没有阈值数据。
const gradeFor = (score) =>
  score >= 9900000
    ? 'explus'
    : score >= 9800000
      ? 'ex'
      : score >= 9500000
        ? 'aa'
        : score >= 9200000
          ? 'a'
          : score >= 8900000
            ? 'b'
            : score >= 8600000
              ? 'c'
              : 'd';
let player = {
  fragments: 213,
  memory: 0,
  score: 0,
  potential: 0,
  bestRatings: {},
  recentRatings: [],
};
try {
  Object.assign(player, JSON.parse(localStorage.getItem('arcaea-player') || '{}'));
} catch {}

function updatePotential(score) {
  const difficulty =
    typeof chosen === 'undefined'
      ? null
      : chosen?.difficulties.find((d) => d.ratingClass === level);
  const accuracy = Math.max(0, Math.min(1, score / 10000000));
  const cents = Math.min(
    99,
    1 + Math.round(accuracy * accuracy * (35 + 4 * (difficulty?.rating || 2)))
  );
  player.potential = (Math.round(player.potential * 100) + cents) / 100;
  return (cents / 100).toFixed(2);
}

function syncPlayer() {
  const amounts = document.querySelectorAll('header .currency');
  if (amounts[0]) amounts[0].textContent = player.fragments;
  if (amounts[1]) amounts[1].textContent = player.memory;
  const badge = document.querySelector('#player-score');
  if (badge) badge.textContent = player.potential.toFixed(2);
}

function effect(name) {
  const a = new Audio(resourceURL('assets/audio/' + name + '.wav'));
  a.volume = 0.45;
  a.play().catch(() => {});
}

// 横幅、结算印章和分享文案共用一份结果，避免各处对通关条件理解不同。
const endings = {
  normal: { title: 'TRACK COMPLETE', art: 'c', sound: 'track_clear' },
  fail: { title: 'TRACK LOST', art: 'f', sound: 'track_fail' },
  full: { title: 'FULL RECALL', art: 'ff', sound: 'track_clear' },
  pure: { title: 'PURE MEMORY', art: 'p', sound: 'track_pure' },
};

function trackOutcome() {
  // 必须打完所有判定点，才能拿到全连或全 PURE。困难槽耗尽时提前失败。
  const complete = pure + far === total && total > 0 && lost === 0;
  const stamp = !recall.clear ? 'fail' : !complete ? 'normal' : far ? 'full' : 'pure';
  return { ...endings[stamp], stamp, clear: recall.clear };
}

// 保留最后一帧轨道，在其上展开横幅。减少动态效果时短暂展示静态结果。
async function showTrackEnding(outcome) {
  const banner = document.createElement('div');
  banner.className = 'track-ending ' + outcome.stamp;
  banner.setAttribute('role', 'status');
  const diamond = new Image();
  diamond.alt = '';
  diamond.src = resourceURL('assets/img/end_mid_' + outcome.art + '.png');
  const caption = document.createElement('strong');
  caption.textContent = outcome.title;
  const ribbon = document.createElement('div');
  ribbon.className = 'end-ribbon';
  banner.append(ribbon, diamond, caption);
  document.body.append(banner);
  try {
    effect(outcome.sound);
    await shutters.delay(shutters.reduced() ? 650 : 2750);
  } finally {
    banner.remove();
  }
}

// 先在轨道上展示判定，再合门切换结算画面。
async function transitionToResults() {
  const outcome = trackOutcome();
  await showTrackEnding(outcome);
  const gate = shutters.create('正在结算');
  gate.classList.add('result-gate');
  await shutters.transition(gate, () => {
    if (state !== 'finishing') return;
    state = 'result';
    $('retry').textContent = '重试';
    $('return').textContent = '返回';
    $('resume').hidden = true;
    $('overlay').hidden = false;
    showSettlement(outcome);
    if (!shutters.reduced()) return shutters.delay(180);
  });
}

function showSettlement(outcome) {
  const score = currentScore(),
    grade = gradeFor(score),
    clear = outcome.clear;
  const song = chosen,
    difficulty = song.difficulties.find((d) => d.ratingClass === level);
  const partner = performancePartner || selectedPartner();

  // 先保留本局之前的最高分，用它计算分差和 NEW BEST，再刷新选曲页显示。
  const key = 'rhythm_best_' + song.id + '_' + level;
  let best = 0;
  try {
    best = Number(localStorage.getItem(key)) || 0;
    localStorage.setItem(key, Math.max(best, score));
  } catch {}
  refreshSongBest();
  const reward = settleFragments(
    partner,
    {
      song,
      level,
      rating: difficulty?.rating || 0,
      score,
      clear,
      stamp: outcome.stamp,
      combo: maxCombo,
      pure,
      far,
      lost,
    },
    player
  );
  const gain = updatePotential(score);
  player.fragments += reward.total;
  if (score >= 9800000) player.memory++;
  try {
    localStorage.setItem('arcaea-player', JSON.stringify(player));
  } catch {}
  syncPlayer();
  document.body.classList.remove('playing', 'pause-menu');
  document.body.classList.add('settlement');
  $('pagetitle').textContent = '结果';
  $('avatar').dataset.gain = '+' + gain;
  document.querySelector('header .currency:not(.memory)').parentElement.dataset.gain =
    '+' + reward.total;

  const { art, name } = createResultArtwork(song, partner, difficulty, reward, clear);
  renderResultScore(art, name, score, best, grade, outcome);
}

// 结算数据已经写入。此处只组装立绘、奖励面板和难度图标。
function createResultArtwork(song, partner, difficulty, reward, clear) {
  const art = document.createElement('div');
  art.id = 'settlement-art';
  const rewardRows = reward.rows
    .map(([label, n]) => '<div>' + label + '<b>' + (n > 0 ? '+' : '') + n + '</b></div>')
    .join('');
  art.innerHTML = `
  <div class="result-banner"><h1></h1><p></p></div>
  <img class="result-partner" alt="">
  <div class="result-difficulty">
    <strong></strong><div><b></b><br>MAX RECALL　${maxCombo}</div>
  </div>
  <div class="result-jacket">
    <img alt="曲绘">
    <div class="result-meter"><i></i><span>${recall.label}</span></div>
  </div>
  <div id="result-reward" class="result-reward" aria-label="REWARD">
    <div class="reward-details">${rewardRows}</div>
    <b aria-label="FRAGMENTS">${reward.total}</b>
    <div class="reward-partner">搭档<span>${reward.multiplier}</span></div>
  </div>
  <button type="button" class="reward-toggle" aria-controls="result-reward"
          aria-expanded="true" aria-label="隐藏搭档奖励"></button>
  <button id="result-share">分享</button>`;
  const name = song.title_localized.en;
  art.querySelector('h1').textContent = name;
  art.querySelector('.result-banner p').textContent = song.artist;
  art.querySelector('.result-jacket img').src = song.cover;
  const portrait = art.querySelector('.result-partner');
  portrait.src = resourceURL('assets/char/1080/' + partner.id + '.png');
  portrait.alt = partner.name;
  if (partner.number === 0) portrait.classList.add('hikari');

  // 将搭档 ID 传递给 CSS，用于独立控制结算界面的立绘位置
  portrait.dataset.partner = partner.id;

  const panel = art.querySelector('.result-reward');
  const toggle = art.querySelector('.reward-toggle');
  toggle.title = partner.name + ' · ' + partner.skill + '（点击隐藏奖励）';
  toggle.onclick = () => {
    const hide = toggle.getAttribute('aria-expanded') === 'true';
    toggle.setAttribute('aria-expanded', String(!hide));
    toggle.setAttribute('aria-label', hide ? '显示搭档奖励' : '隐藏搭档奖励');
    toggle.title = hide
      ? '点击显示搭档奖励'
      : partner.name + ' · ' + partner.skill + '（点击隐藏奖励）';
    panel.setAttribute('aria-hidden', String(hide));
  };
  const diff = art.querySelector('.result-difficulty');
  diff.style.backgroundImage =
    'url("' +
    resourceURL(
      'assets/layouts/1080/results/max-recall-' +
        ['pst', 'prs', 'ftr', 'byd', 'etr', 'ins'][level] +
        '.png'
    ) +
    '")';
  diff.style.setProperty(
    '--diff',
    ['#298497', '#78902f', '#57204f', '#921639', '#744f8c', '#562344'][level]
  );
  diff.querySelector('strong').textContent =
    difficulty.rating + (difficulty.ratingPlus ? '+' : '');
  diff.querySelector('b').textContent = [
    'PAST',
    'PRESENT',
    'FUTURE',
    'BEYOND',
    'ETERNAL',
    'INSIGHT',
  ][level];
  const meter = art.querySelector('.result-meter');
  meter.querySelector('i').style.height = recall.value + '%';
  meter.dataset.mode = recall.mode;
  meter.classList.toggle('clear', clear);
  document.body.append(art);
  return { art, name };
}

// 分数、判定统计和分享文案使用同一局的成绩。
function renderResultScore(art, name, score, best, grade, outcome) {
  const { stamp, title: status, clear } = outcome;
  $('resulttag').innerHTML =
    `<img src="${resourceURL(`assets/img/clear_${stamp}.png`)}" alt="${status}">`;
  const format = (n) =>
    String(n)
      .padStart(8, '0')
      .replace(/(\d)(?=(\d{3})+$)/g, "$1'");
  $('resulttitle').textContent = format(score);
  $('overlay').classList.toggle('new-best', score > best);
  const change = score - best;
  const gradeImage = resourceURL(`assets/img/grade/${grade}.png`);
  const difference = (change < 0 ? '−' : '+') + format(Math.abs(change));
  $('stats').innerHTML = `
  <div class="result-best"><span>${format(best)}</span><small>${difference}</small></div>
  <img class="result-grade" src="${gradeImage}" alt="${grade.toUpperCase()}">
  <div class="result-counts">
    <span>PURE <b>${pure}</b></span><span>FAR <b>${far}</b></span><span>LOST <b>${lost}</b></span>
  </div>
  ${autoPlay ? '<small>AUTO PLAY</small>' : ''}`;
  const share = art.querySelector('#result-share');
  share.onclick = async () => {
    const summary = [
      name + ' · ' + $('difficulty').textContent,
      status + '  ' + format(score),
      'PURE ' + pure + '  FAR ' + far + '  LOST ' + lost,
      'MAX RECALL ' + maxCombo,
    ].join('\n');
    try {
      await navigator.clipboard.writeText(summary);
      share.textContent = '已复制';
      setTimeout(() => (share.textContent = '分享'), 1800);
    } catch {
      window.prompt('复制成绩', summary);
    }
  };
  const gradeArt = $('stats').querySelector('.result-grade');
  const sound = () => {
    if (state === 'result' && art.isConnected) playResultCue(clear ? 'result' : 'resultfail');
  };
  if (gradeArt.getAnimations().length)
    gradeArt.addEventListener('animationstart', sound, { once: true });
  else sound();
}
addEventListener('game-start', () => {
  $('avatar').insertAdjacentHTML(
    'beforeend',
    '<span id="player-score" aria-label="潜力值"></span>'
  );
  syncPlayer();
  document.addEventListener('click', (e) => {
    if (e.target.closest('[data-avatar]')) effect('item_click');
    else if (e.target.closest('.songrow,.pack-card,.levels button,#start,#retry')) return;
    else if (e.target.closest('button')) effect('item_click');
  });
});

const ambience = new Audio();
ambience.volume = 0.45;
let ambienceTrack = '';
let resultCue = null;
let resultTrack = '';

// 根据场景切换背景音乐。结算音效有自己的播放时机。
function syncAmbience() {
  if (state !== 'result') {
    resultTrack = '';
    if (resultCue) resultCue.pause();
    resultCue = null;
  }
  const track = document.querySelector('#opening-screen[open]')
    ? 'title_konzetsu'
    : state === 'result'
      ? resultTrack
      : state === 'menu' && !home.hidden
        ? 'mainmenu_core'
        : '';
  if (track !== ambienceTrack) {
    ambience.pause();
    ambienceTrack = track;
    ambience.loop = false;
    if (track) ambience.src = resourceURL('assets/audio/bgm/' + track + '_full.ogg');
  }
  if (track && ambience.paused)
    return ambience.play().then(
      () => true,
      (error) => (error.name === 'NotAllowedError' ? false : null)
    );
  return Promise.resolve(Boolean(track));
}

ambience.addEventListener('ended', () => {
  if (!ambienceTrack || !ambience.ended) return;
  ambience.src = resourceURL('assets/audio/bgm/' + ambienceTrack + '_loop.ogg');
  ambience.loop = true;
  ambience.play().catch(() => {});
});

function playResultCue(track) {
  const cue = new Audio(resourceURL('assets/audio/grade_appear.wav'));
  resultCue = cue;
  cue.volume = 0.45;
  const next = () => {
    if (resultCue !== cue || state !== 'result') return;
    resultCue = null;
    resultTrack = track + '_core';
    syncAmbience();
  };
  cue.addEventListener('ended', next, { once: true });
  cue.play().catch(next);
}

addEventListener('game-start', () => {
  const observer = new MutationObserver(syncAmbience);
  observer.observe(home, { attributes: true, attributeFilter: ['hidden'] });
  observer.observe(document.body, { attributes: true, attributeFilter: ['class'] });
  document.addEventListener('click', syncAmbience);
  document.addEventListener('keydown', syncAmbience);
  syncAmbience();
});
