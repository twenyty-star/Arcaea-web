// 开局和重试都经过这里。先固定搭档与本局选项，再创建新的判定状态。
function start() {
  performancePartner = selectedPartner();
  document.body.classList.remove('settlement', 'pause-menu');
  document.querySelector('#settlement-art')?.remove();
  autoPlay = gameSave.option('autoplay');
  audio.pause();
  notes = parse(window.activeCharts[level]);
  if (!notes.length) throw Error('当前谱面没有可演奏的音符');
  hasSky = notes.traces.length > 0 || notes.some((n) => n.type === 'sky' || n.type === 'arc');
  resetJudgment();
  // 开局沿用玩家之前设置的流速和音频偏移。
  speed = gameSave.option('speed');
  calibration = gameSave.option('offset');
  flashes.length = 0;
  audio.currentTime = 0;
  beginCountIn(performancePartner);
  $('judge').textContent = '';
  clock = performance.now();
  state = 'countdown';
  document.body.classList.add('playing');
  $('menu').hidden = true;
  $('hud').hidden = false;
  $('overlay').hidden = true;
  $('difficulty').textContent =
    window.activeDifficulty || ['PAST 2', 'PRESENT 4', 'FUTURE 7+'][level];
  keys.clear();
  pointers.clear();
  document.activeElement?.blur();
}

// 暂停可能发生在倒计时期间。恢复时根据剩余时间决定是否启动音频。
function pause() {
  if (state === 'play' || state === 'countdown') {
    state = 'paused';
    document.body.classList.add('pause-menu');
    audio.pause();
    $('overlay').hidden = false;
    $('resulttag').textContent = 'PAUSED';
    $('resulttitle').textContent = '稍作停留';
    $('stats').textContent = '跟随自己的节奏';
    document.getElementById('resume').textContent = '返回';
    document.getElementById('retry').textContent = '重试';
    document.getElementById('return').textContent = '退出';
    $('resume').hidden = false;
  }
}

function resume() {
  if (state !== 'paused') return;
  hitSounds.prepare();
  document.body.classList.remove('pause-menu');
  $('overlay').hidden = true;
  state = countInMs > 0 ? 'countdown' : 'play';
  clock = performance.now();
  if (state === 'play') audio.play().catch(() => pause());
}

function menu() {
  if (state === 'result') $('pagetitle').textContent = '选择一首歌曲';
  document.body.classList.remove('settlement', 'pause-menu');
  document.querySelector('#settlement-art')?.remove();
  document.body.classList.remove('playing');
  state = 'menu';
  audio.pause();
  $('menu').hidden = false;
  $('hud').hidden = true;
  $('overlay').hidden = true;
}

async function finish() {
  if (state !== 'play') return;
  state = 'finishing';
  audio.pause();
  await transitionToResults();
}
// 开局转场由 library.js 处理，逐层返回由 navigation.js 处理。重试可直接复用本局资源。
$('retry').onclick = start;
$('resume').onclick = resume;
