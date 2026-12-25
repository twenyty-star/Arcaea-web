// 演奏主流程：读取 AFF → 倒计时 → 按音频时间判定和绘制 → 结算。
// 脚本共享顶层状态。library.js 选择谱面，settlement.js 读取最终成绩。
const holdArt = new Image(),
  holdActiveArt = new Image(),
  tapArt = new Image();
holdArt.src = resourceURL('assets/img/note_hold.png');
holdActiveArt.src = resourceURL('assets/img/note_hold_hi.png');
tapArt.src = resourceURL('assets/img/note.png');
const $ = (id) => document.getElementById(id),
  canvas = $('stage'),
  comboLabel = $('combo'),
  ctx = canvas.getContext('2d');
let W, H;

// 画布缓存使用物理像素，绘图坐标和触摸坐标都保留为 CSS 像素。
function resize() {
  W = canvas.width = innerWidth * devicePixelRatio;
  H = canvas.height = innerHeight * devicePixelRatio;
  ctx.setTransform(devicePixelRatio, 0, 0, devicePixelRatio, 0, 0);
  W = innerWidth;
  H = innerHeight;
}
onresize = resize;
resize();
const playBackground = new Image();
playBackground.onerror = () => {
  playBackground.onerror = null;
  playBackground.src = resourceURL('assets/img/bg/1080/base_light.jpg');
};
const bg = new Image(),
  jacket = new Image();

// 演奏状态由选曲、倒计时、输入处理和结算共享。
let level = 0,
  state = 'menu',
  notes = [],
  audio = new Audio(),
  time = 0,
  combo = 0,
  maxCombo = 0,
  pure = 0,
  far = 0,
  lost = 0,
  earned = 0,
  total = 1,
  recall,
  judgeUntil = 0,
  keys = new Set(),
  speed = 3,
  calibration = 0,
  chartOffset = -499,
  clock = 0;
audio.preload = 'none';

// 网页版把两种短音效各解码一次。每次击打只启动新的播放头，双押可以同时响。
const hitSounds = (() => {
  let context, output;
  const clips = new Map();
  const names = ['tap', 'arc'];
  const path = (name) => resourceURL('assets/audio/' + name + '.wav');
  const saved = Number(localStorage.getItem('arcaea-option-hitVolume') ?? 45);
  let volume = Number.isFinite(saved) ? Math.min(100, Math.max(0, saved)) / 100 : 0.45;

  // 双击 HTML 打开时，浏览器可能禁止读取本地文件。轮流使用预加载的播放器。
  function usePlayers(name) {
    const pool = Array.from({ length: 4 }, () => new Audio(path(name)));
    let next = 0;
    clips.set(name, () => {
      const player = pool[next];
      next = (next + 1) % pool.length;
      player.volume = volume;
      player.currentTime = 0;
      player.play().catch(() => {});
    });
  }

  async function decode(name) {
    try {
      const response = await fetch(path(name));
      if (!response.ok) throw Error(name);
      const buffer = await context.decodeAudioData(await response.arrayBuffer());
      clips.set(name, () => {
        const source = context.createBufferSource();
        source.buffer = buffer;
        source.connect(output);
        source.start();
      });
    } catch {
      // 个别浏览器无法解码时，仍可尝试普通播放器，不阻塞演奏。
      usePlayers(name);
    }
  }

  return {
    get volume() { return volume; },
    set volume(value) {
      volume = value;
      if (output) output.gain.value = value;
    },
    prepare() {
      // 必须在玩家点击开始或继续时唤醒声音，避免手机拦截自动播放。
      if (!context && !clips.size) {
        try {
          if (location.protocol === 'file:' || !window.AudioContext) return names.forEach(usePlayers);
          context = new AudioContext({ latencyHint: 'interactive' });
          output = context.createGain();
          output.gain.value = volume;
          output.connect(context.destination);
          names.forEach(decode);
        } catch {
          names.forEach(usePlayers);
        }
      }
      if (context?.state === 'suspended') context.resume().catch(() => {});
    },
    play(type) {
      if (volume > 0) clips.get(type === 'arc' || type === 'sky' ? 'arc' : 'tap')?.();
    },
  };
})();
document.querySelectorAll('[data-level]').forEach(
  (b) =>
    (b.onclick = () => {
      level = +b.dataset.level;
      document.querySelector('.selected').classList.remove('selected');
      b.classList.add('selected');
    })
);

// 标题、开局、结算和逐层返回复用同一对门板，避免转场时重新解码。
const shutters = (() => {
  const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
  const decode = (img) =>
    img.decode().then(
      () => true,
      () => false
    );
  let panels, homeReady;

  function prepare() {
    if (!panels) {
      panels = ['right', 'left'].map((side) => {
        const image = new Image();
        image.className = 'door ' + side;
        image.alt = '';
        image.src = resourceURL('assets/img/shutter_' + side[0] + '.png');
        return image;
      });
      panels.forEach(decode);
    }
    return panels;
  }
  if (!reduced()) prepare();

  function warmHome(partner, path) {
    const scenery = new Image();
    scenery.src = path;
    homeReady = Promise.all([decode(partner), decode(scenery)]);
  }

  function create(label) {
    const gate = document.createElement('dialog');
    gate.className = 'song-intro';
    gate.setAttribute('aria-label', label);
    gate.oncancel = (e) => e.preventDefault();
    return gate;
  }

  async function show(gate) {
    // 先拦住输入。等两侧贴图就绪再移除 preparing，防止动画在空白画面上提前播完。
    gate.classList.add('preparing');
    document.body.append(gate);
    gate.showModal();
    if (reduced()) {
      gate.style.backgroundColor = '#dedbe2';
    } else {
      const images = prepare();
      const ready = await Promise.race([
        Promise.all(images.map(decode)).then((status) => status.every(Boolean)),
        delay(4500).then(() => false),
      ]);
      // 贴图缺失或超时就用纯色门板，保证仍能退出弹窗。
      gate.prepend(
        ...(ready
          ? images
          : images.map((image) => {
              const panel = document.createElement('div');
              panel.className = image.className + ' fallback-panel';
              return panel;
            }))
      );
    }
    gate.classList.remove('preparing');
  }

  async function waitForPanels(gate) {
    const animations = [...gate.querySelectorAll('.door')].flatMap((panel) =>
      panel.getAnimations()
    );
    await Promise.race([Promise.allSettled(animations.map((a) => a.finished)), delay(1200)]);
  }

  async function open(gate) {
    gate.style.backgroundColor = 'transparent';
    gate.classList.add('opening');
    await waitForPanels(gate);
  }

  function remove(gate) {
    if (gate.open) gate.close();
    gate.remove();
  }

  // 先显示门板并锁住点击。关门和准备资源同时进行，两者都完成后才切换画面。
  async function transition(gate, switchScene, prepareScene) {
    if (document.querySelector('.song-intro[open]')) return;
    try {
      await show(gate);
      const [, data] = await Promise.all([waitForPanels(gate), prepareScene?.()]);
      gate.style.backgroundColor = '#dedbe2';
      await switchScene(data);
      // 让新画面在门后绘制一帧，防止开门时露出上一页。
      if (!reduced()) await new Promise(requestAnimationFrame);
      await open(gate);
    } finally {
      // 即使资源损坏，也一定解除弹窗对输入的拦截。
      remove(gate);
    }
  }
  return {
    reduced,
    delay,
    create,
    transition,
    warmHome,
    waitForHome: () => Promise.race([homeReady, delay(1000)]),
  };
})();

// 谱面开关只影响天空音符和弧线。地面 Tap 与 Hold 始终解析。
function arcSkyEnabled() {
  return localStorage.getItem('arcaea-option-arcSky') !== 'false';
}

// 按当前时间在弧线两端之间插值。横纵轴使用各自的缓动曲线。
function arcPosition(n, t) {
  const f = n.end === n.t ? 0 : Math.max(0, Math.min(1, (t - n.t) / (n.end - n.t)));
  function ease(kind) {
    switch (kind) {
      case 'si':
        return Math.sin((f * Math.PI) / 2);
      case 'so':
        return 1 - Math.cos((f * Math.PI) / 2);
      case 'b':
        return f * f * (3 - 2 * f);
      default:
        return f;
    }
  }
  const x = ease(n.curve.slice(0, 2)),
    y = ease(n.curve === 'b' ? 'b' : n.curve.slice(2));
  return { x: n.x + (n.x2 - n.x) * x, y: n.y + (n.y2 - n.y) * y };
}

// 弧线本体、引导线与附着的天键分开保存。天键的位置取自它在弧线上的时间点。
function appendArc(out, fields, suffix) {
  // AFF 的第九个字段为音效名，跳过它再读取引导线标记。
  const [start, end, x, x2, curve, y, y2, color, , trace] = fields.split(',');
  const arc = {
    t: +start,
    end: +end,
    x: +x,
    x2: +x2,
    curve,
    y: +y,
    y2: +y2,
    lane: +color === 0 ? 4 : 5,
    type: 'arc',
  };
  if (trace === 'false') out.push(arc);
  else out.traces.push(arc);
  for (const tap of suffix.matchAll(/arctap\((\d+)\)/g)) {
    const t = +tap[1],
      { x, y } = arcPosition(arc, t);
    out.push({ t, end: t, x, y, type: 'sky', lane: x <= 0.5 ? 6 : 7 });
  }
}

// AFF 轨道从 1 起算，内部地面轨道从 0 起算。noinput 分组不参与演奏。
function parse(text) {
  const full = arcSkyEnabled(),
    out = [];
  chartOffset = +(text.match(/AudioOffset:([-\d]+)/) || [0, 0])[1];
  out.traces = [];
  let noInput = false;
  for (const raw of text.split('\n')) {
    const line = raw.trim();
    if (line.startsWith('timinggroup(')) {
      noInput = line.includes('noinput');
      continue;
    }
    if (line.startsWith('}')) {
      noInput = false;
      continue;
    }
    if (noInput) continue;
    let m;
    if ((m = line.match(/^\((\d+),(\d+)\)/))) {
      out.push({ t: +m[1], end: +m[1], lane: +m[2] - 1, type: 'tap' });
    } else if ((m = line.match(/^hold\((\d+),(\d+),(\d+)\)/))) {
      out.push({ t: +m[1], end: +m[2], lane: +m[3] - 1, type: 'hold' });
    } else if (full && (m = line.match(/^arc\(([^)]+)\)(.*)/))) {
      appendArc(out, m[1], m[2]);
    }
  }
  out.sort((a, b) => a.t - b.t);
  out.arcChains = buildArcChains(out);
  return out;
}

// 绘制和音效共用连续音弧分组，计分仍按原始音符逐段处理。
function buildArcChains(out) {
  const chains = [];
  const tails = new Map();
  // 同时起始的片段按结束时间排序，让零时长连接段先接入。
  const arcs = out.filter((n) => n.type === 'arc').sort((a, b) => a.t - b.t || a.end - b.end);
  for (const n of arcs) {
    const key = [n.lane, n.t, n.x, n.y].join('/');
    let chain = tails.get(key);
    n.continuation = Boolean(chain);
    if (!chain) {
      chain = { t: n.t, lane: n.lane, segments: [] };
      chains.push(chain);
    }
    tails.delete(key);
    chain.segments.push(n);
    chain.end = n.end;
    tails.set([n.lane, n.end, n.x2, n.y2].join('/'), chain);
  }
  return chains;
}

// 时间均为毫秒。手动按键沿用严格小于 151 的边界，漏判检查使用大于 150。
const HOLD_TICK_MS = 187.5;
const PURE_WINDOW_MS = 80;
const MISS_WINDOW_MS = 150;
const PRESS_LIMIT_MS = 151;
let hasSky = false;

// 每个音符先计一次头判定，持续部分的总分和逐帧补判共用相同间隔。
function resetJudgment() {
  combo = maxCombo = pure = far = lost = earned = 0;
  comboLabel.textContent = '';
  total = notes.reduce(
    (s, n) => s + 1 + (n.end > n.t ? Math.floor((n.end - n.t) / HOLD_TICK_MS) : 0),
    0
  );
  // 重试时也从搭档的初始状态开始，清除上局留下的颜色和数字。
  recall = createRecall(performancePartner, total);
  renderRecall();
  for (const n of notes) {
    n.done = false;
    n.started = false;
    n.next = n.t + HOLD_TICK_MS;
  }
}

// 开局和重试都经过这里。先固定搭档与本局选项，再创建新的判定状态。
function start() {
  performancePartner = selectedPartner();
  document.body.classList.remove('settlement', 'pause-menu');
  document.querySelector('#settlement-art')?.remove();
  autoPlay = localStorage.getItem('arcaea-option-autoplay') === 'true';
  audio.pause();
  notes = parse(window.activeCharts[level]);
  if (!notes.length) throw Error('当前谱面没有可演奏的音符');
  hasSky = notes.traces.length > 0 || notes.some((n) => n.type === 'sky' || n.type === 'arc');
  resetJudgment();
  speed = Number(localStorage.getItem('arcaea-option-speed') ?? 5.5);
  calibration = Number(localStorage.getItem('arcaea-option-offset') ?? 0);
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

// 只在判定或重置时更新回忆槽，不必每帧重新写入样式。
function renderRecall() {
  const bar = $('gauge');
  const meter = bar.parentElement;
  meter.dataset.mode = recall.mode;
  meter.classList.toggle('clear', recall.clear);
  meter.hidden = performancePartner?.skill === '视觉 - 隐藏回忆率';
  // 色条高度和数字位置共用同一份进度，保持对齐。
  meter.style.setProperty('--recall-fill', recall.value + '%');
  $('rate').textContent = recall.label;
}

function judgment(kind, n, t = n.t) {
  if (recall.failed) return;
  const pos = n.type === 'arc' ? arcPosition(n, t) : n;
  if (n.type === 'arc') {
    // 卡顿后可能一次结算多个判定点，全部计分，但同一轨道只保留最近的特效。
    for (let i = flashes.length - 1; i >= 0; i--) {
      const previous = flashes[i];
      if (
        previous.type === 'arc' &&
        previous.lane === n.lane &&
        performance.now() - previous.at < 65
      )
        flashes.splice(i, 1);
    }
  }
  flashes.push({ kind, lane: n.lane, type: n.type, x: pos.x, y: pos.y, at: performance.now() });
  if (kind === 'LOST') {
    lost++;
    combo = 0;
  } else {
    combo++;
    maxCombo = Math.max(combo, maxCombo);
    earned += kind === 'PURE' ? 1 : 0.5;
    if (kind === 'PURE') pure++;
    else far++;
  }
  recall.apply(kind);
  renderRecall();
  $('judge').textContent = '';
  judgeUntil = performance.now() + 480;
}

function beginNote(n, d) {
  // 只在击中音符头时发声，长按补判和连续蛇线的接缝不重复敲击。
  // 自动演奏从后台恢复时只补分，避免瞬间播放一大串过期的声音。
  if (!n.continuation && (!autoPlay || time - n.t <= MISS_WINDOW_MS)) hitSounds.play(n.type);
  judgment(d <= PURE_WINDOW_MS ? 'PURE' : 'FAR', n);
  if (d <= PURE_WINDOW_MS && d > 0 && localStorage.getItem('arcaea-option-timing') === 'true')
    $('judge').textContent += ' · ' + (time < n.t ? '过早' : '过晚');
  if (n.end > n.t) n.started = true;
  else n.done = true;
}

// 只命中同一轨道上时间最近且尚未开始的音符。距离相同时保留先遇到的音符。
function press(lane) {
  keys.add(lane);
  if (state !== 'play' || recall.failed) return;
  let best = null,
    d = PRESS_LIMIT_MS;
  for (const n of notes) {
    if (n.done || n.started || n.lane !== lane) continue;
    const dt = Math.abs(n.t - time);
    if (dt < d) {
      best = n;
      d = dt;
    }
  }
  if (best) beginNote(best, d);
}

// 连续判定使用 while，帧率下降时一帧可能需要补算多个长按判定点。
function judgeFrame() {
  for (const n of notes) {
    if (recall.failed) break;
    if (n.done) continue;
    if (!n.started && time >= n.t && (autoPlay || (n.type === 'arc' && keys.has(n.lane))))
      beginNote(n, 0);
    if (!n.done && !n.started && time > n.t + MISS_WINDOW_MS) {
      judgment('LOST', n);
      n.done = true;
    }
    if (n.started) {
      while (!recall.failed && n.next <= Math.min(time, n.end)) {
        judgment(autoPlay || keys.has(n.lane) ? 'PURE' : 'LOST', n, n.next);
        n.next += HOLD_TICK_MS;
      }
      if (time >= n.end) {
        n.done = true;
        if (n.type === 'arc') n.caughtEnd = autoPlay || keys.has(n.lane);
      }
    }
  }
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
// 开局转场由 library.js 处理，逐层返回由 polish.js 处理。重试可直接复用本局资源。
$('retry').onclick = start;
$('resume').onclick = resume;

// 键盘和触屏共享轨道编号：0–3 为地面，4–5 为弧线，6–7 为天键。
const binds = { KeyD: 0, KeyF: 1, KeyJ: 2, KeyK: 3, KeyS: 4, KeyL: 5, KeyE: 6, KeyI: 7 };
onkeydown = (e) => {
  if (
    ['INPUT', 'SELECT', 'TEXTAREA', 'BUTTON'].includes(e.target.tagName) ||
    document.querySelector('dialog[open]')
  )
    return;
  if (e.repeat) return;
  if (e.code in binds) {
    e.preventDefault();
    press(binds[e.code]);
  }
  if (e.code === 'Enter' && state === 'menu' && !$('menu').hidden && !$('start').disabled)
    $('start').click();
  if (e.code === 'Space') {
    e.preventDefault();
    state === 'paused' ? resume() : pause();
  }
  if (e.code === 'Escape') pause();
};
onkeyup = (e) => keys.delete(binds[e.code]);
onblur = () => {
  keys.clear();
  pause();
};
const pointers = new Map();
canvas.onpointerdown = (e) => {
  canvas.setPointerCapture(e.pointerId);
  let lane = Math.max(0, Math.min(3, Math.floor((e.clientX - W / 2) / (trackSpan() / 4) + 2)));
  let distance = 1;
  for (const n of notes) {
    if (n.done || n.lane < 4 || n.t - time > MISS_WINDOW_MS || time - n.end > MISS_WINDOW_MS)
      continue;
    const pos = n.type === 'arc' ? arcPosition(n, time) : n;
    const [x, y] = point(0, 0, pos.y, pos.x);
    const d = Math.hypot((x - e.clientX) / (0.1 * W), (y - e.clientY) / (0.09 * H));
    if (d < distance) {
      distance = d;
      lane = n.lane;
    }
  }
  pointers.set(e.pointerId, lane);
  press(lane);
};
canvas.onpointerup = (e) => {
  const lane = pointers.get(e.pointerId);
  pointers.delete(e.pointerId);
  if (![...pointers.values()].includes(lane)) keys.delete(lane);
};
canvas.onpointercancel = canvas.onpointerup;

function drawSceneBackground() {
  ctx.clearRect(0, 0, W, H);
  const sceneBg = state === 'menu' ? bg : playBackground;
  if (sceneBg.naturalWidth) {
    const scale = Math.max(W / sceneBg.width, H / sceneBg.height);
    ctx.drawImage(
      sceneBg,
      (W - scale * sceneBg.width) / 2,
      (H - scale * sceneBg.height) / 2,
      scale * sceneBg.width,
      scale * sceneBg.height
    );
  }
  ctx.fillStyle = state === 'menu' ? 'rgba(20,14,36,.69)' : 'rgba(255,255,255,.08)';
  ctx.fillRect(0, 0, W, H);
  if (state === 'menu') {
    let g = ctx.createLinearGradient(0, 0, W, 0);
    g.addColorStop(0, '#171323ee');
    g.addColorStop(1, '#17132311');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
    // 加载失败时 complete 也会为真。缺少曲绘只跳过这张图，不能影响演奏画布。
    if (!jacket.complete || !jacket.naturalWidth) return;

    ctx.save();
    try {
      ctx.translate(W * 0.73, H * 0.48);
      ctx.rotate(-0.18);
      ctx.globalAlpha = 0.5;
      ctx.drawImage(jacket, -H * 0.23, -H * 0.23, H * 0.46, H * 0.46);
    } finally {
      // 菜单与演奏共用同一个画布，即使绘制中断也必须还原坐标和透明度。
      ctx.restore();
    }
  }
}

// 演奏时间跟随音频播放位置。倒计时结束的那一帧也要立即执行判定。
function frame(now) {
  requestAnimationFrame(frame);
  drawSceneBackground();
  if (state === 'menu') return;
  if (state === 'countdown') advanceCountIn(now);
  if (state === 'play') {
    time = audio.currentTime * 1000 - chartOffset + calibration;
    judgeFrame();
    if (recall.failed || audio.ended) finish();
  }
  drawPerformance(now);
  updatePlayHud(now);
}

// 实时分数只展示基础得分，结算时另加 PURE 奖励。
function updatePlayHud(now) {
  // 在本帧所有判定结束后显示当前连击，长按和音弧的补判也会计入。
  // 断连、暂停或离开演奏时隐藏数字，结算仍使用独立的 maxCombo。
  const comboText = state === 'play' && combo > 0 ? String(combo) : '';
  if (comboLabel.textContent !== comboText) comboLabel.textContent = comboText;

  if (state === 'countdown') {
    $('judge').textContent = showSkill ? '' : Math.ceil(-time / 1000);
  } else if (now > judgeUntil) $('judge').textContent = '';
  $('score').textContent = String(Math.round((earned / total) * 10000000)).padStart(8, '0');
  $('accuracy').textContent =
    ((pure + far ? earned / (pure + far + lost) : 1) * 100).toFixed(2) + '%';
  $('progress').style.width =
    (audio.duration ? (100 * audio.currentTime) / audio.duration : 0) + '%';
}
requestAnimationFrame(frame);
window.rhythm = {
  parse,
  press,
  getState: () => ({ state, time, combo, pure, far, lost, notes, earned }),
};

function sprite(name) {
  const img = new Image();
  img.src = resourceURL('assets/img/' + name + '.png');
  return img;
}
const floorArt = sprite('track'),
  lineArt = sprite('track_critical_line'),
  touchArt = sprite('touch_effect');
const verdictArt = {
  PURE: sprite('hit_pure'),
  FAR: sprite('hit_far'),
  LOST: sprite('hit_lost'),
};
const flashes = [],
  floorCache = document.createElement('canvas');

const tapFlashArt = sprite('note_light');

function drawTapFlash(x, y, t, kind) {
  const size = Math.min(H * 0.49, W * 0.28);
  const frame = Math.min(15, Math.floor(t * 16));
  if (tapFlashArt.naturalWidth) {
    ctx.drawImage(
      tapFlashArt,
      (frame % 4) * 256,
      Math.floor(frame / 4) * 256,
      256,
      256,
      x - size / 2,
      y - size / 2,
      size,
      size
    );
  }
  const label = verdictArt[kind],
    width = size * 0.32;
  if (label.naturalWidth)
    ctx.drawImage(label, x - width / 2, y - size * 0.27 - width / 2, width, width);
}

function drawFlashes(now) {
  while (flashes.length && now - flashes[0].at > 400) flashes.shift();
  for (const { kind, lane, at, type, x: px, y: py } of flashes) {
    const t = (now - at) / 400,
      [x, y] = point(lane, 0, py, px),
      size = H * (0.12 + 0.06 * t);
    ctx.save();
    ctx.globalAlpha = 1 - t * t;
    if (type === 'arc') {
      // 每个判定点都计分，光效跟随当前接触位置，避免沿旧位置拖尾。
      ctx.globalAlpha = Math.max(0, 1 - Math.max(0, t)) ** 1.5;
      const label = verdictArt[kind],
        w = trackSpan() * 0.103;
      if (label.naturalWidth)
        ctx.drawImage(label, x - w / 2, y - H * (0.158 + 0.043 * t) - w / 2, w, w);
      ctx.restore();
      continue;
    }
    if ((type === 'tap' || type === 'sky') && kind !== 'LOST') {
      drawTapFlash(x, y, Math.max(0, t), kind);
      ctx.restore();
      continue;
    }
    if (kind !== 'LOST') {
      const glow = ctx.createRadialGradient(x, y, 0, x, y, size / 2);
      glow.addColorStop(0, 'white');
      glow.addColorStop(0.12, '#fbddff');
      glow.addColorStop(0.35, '#cf76e8aa');
      glow.addColorStop(1, '#c876de00');
      ctx.fillStyle = glow;
      ctx.fillRect(x - size / 2, y - size / 2, size, size);
      const frame = Math.min(11, Math.floor(t * 12));
      if (touchArt.naturalWidth)
        ctx.drawImage(
          touchArt,
          (frame % 4) * 128,
          Math.floor(frame / 4) * 128,
          128,
          128,
          x - size / 2,
          y - size / 2,
          size,
          size
        );
    }
    if (verdictArt[kind].naturalWidth)
      ctx.drawImage(
        verdictArt[kind],
        x - W * 0.042,
        y - H * (0.24 + 0.025 * t),
        W * 0.084,
        W * 0.08
      );
    ctx.restore();
  }
}

// 按帧累计倒计时。暂停时技能横幅和播歌前的静默间隔也一起冻结。
const skillDelayMs = 600,
  skillDurationMs = 1960,
  skillRestMs = 1500;
let countInMs = 0,
  noteLeadMs = 0;

function beginCountIn(partner) {
  prepareSkill(partner);
  noteLeadMs = showSkill ? Math.min(2000, horizon()) : 2000;
  countInMs = noteLeadMs + (showSkill ? skillDelayMs + skillDurationMs + skillRestMs : 0);
  time = -countInMs;
}

function advanceCountIn(now) {
  countInMs = Math.max(0, countInMs - Math.max(0, now - clock));
  clock = now;
  // 技能展示期间提前套用歌曲偏移，避免第一批音符在音乐开始时跳动。
  time = -countInMs + (showSkill ? calibration - chartOffset : 0);
  if (countInMs === 0) {
    state = 'play';
    audio.play().catch(() => pause());
  }
}
const skillArt = {
  normal: sprite('skill_trigger_bg'),
  easy: sprite('skill_trigger_bg_easy'),
  hard: sprite('skill_trigger_bg_hard'),
  title: sprite('skill_trigger_text'),
  portrait: new Image(),
};
const skillLayer = document.createElement('canvas');
skillLayer.style.cssText =
  'position:absolute;inset:0;width:100%;height:100%;z-index:4;pointer-events:none';
skillLayer.hidden = true;
$('hud').append(skillLayer);
let showSkill = false,
  skillBackdrop;

function skillEnabled() {
  return localStorage.getItem('arcaea-option-skill') !== 'false';
}

function prepareSkill(partner) {
  skillLayer.hidden = true;
  showSkill = skillEnabled() && !!partner.skill;
  if (showSkill) {
    const full = partner.id === '0' || partner.id === '55';
    skillArt.portrait.src = resourceURL(
      'assets/char/' + (full ? '1080/' + partner.id : partner.id + '_mp') + '.png'
    );
    skillBackdrop = skillArt[recall.mode];
  }
  return showSkill;
}

function drawSkill() {
  const elapsed = noteLeadMs + skillRestMs + skillDurationMs - countInMs;
  const visible = showSkill && elapsed >= 0 && elapsed < skillDurationMs;
  if (!visible) {
    skillLayer.hidden = true;
    return;
  }
  if (skillLayer.width !== canvas.width || skillLayer.height !== canvas.height) {
    skillLayer.width = canvas.width;
    skillLayer.height = canvas.height;
  }
  skillLayer.hidden = false;
  const c = skillLayer.getContext('2d'),
    u = Math.min(H, W / 1.55);
  const progress = elapsed / skillDurationMs,
    alpha = Math.min(1, progress * 6, (1 - progress) * 6);
  const motion = matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 1;
  const reveal = 1 - motion * (1 - alpha) ** 3;
  c.save();
  c.setTransform(devicePixelRatio, 0, 0, devicePixelRatio, 0, 0);
  c.clearRect(0, 0, W, H);
  c.translate(W / 2, H * 0.398);
  c.globalAlpha = alpha;
  c.beginPath();
  c.rect(-W / 2, -0.31 * u * reveal, W, 0.69 * u * reveal);
  c.clip();
  const width = Math.max(W, 2.152 * u);
  if (skillBackdrop.naturalWidth)
    c.drawImage(skillBackdrop, -width / 2, -0.237 * u, width, 0.576 * u);
  c.save();
  c.beginPath();
  c.rect(-W / 2, -0.136 * u, W, 0.271 * u);
  c.clip();
  const art = skillArt.portrait;
  if (art.naturalWidth) {
    // 光和 Fatalis 的立绘头部高度不同，裁剪时需要分别处理。
    const [scale, anchorX, anchorY] =
      performancePartner.id === '0'
        ? [2.46, 0.392, 0.189]
        : performancePartner.id === '55'
          ? [2.34, 0.474, 0.318]
          : [1.465, 0.5, 0.449];
    const size = u * scale,
      drift = motion * ((progress - 0.5) * 0.21 + (1 - reveal) * 0.12);
    c.drawImage(
      art,
      -size * anchorX + u * drift * 0.19,
      -size * anchorY + u * drift,
      size,
      (size * art.height) / art.width
    );
  }
  c.restore();
  if (skillArt.title.naturalWidth)
    c.drawImage(skillArt.title, -0.117 * u, 0.107 * u, 0.234 * u, 0.038 * u);
  const lines = performancePartner.skill.split('\n');
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.fillStyle = 'white';
  c.shadowColor = '#0b1027';
  c.shadowBlur = 4;
  c.shadowOffsetY = 1;
  c.font =
    '600 ' + u * (lines.length > 1 ? 0.022 : 0.024) + 'px Result,"Microsoft YaHei",sans-serif';
  lines.forEach((line, i) => {
    const y = u * (0.19 + 0.032 * (i - (lines.length - 1) / 2)),
      max = u * 0.48;
    c.strokeStyle = '#15142d';
    c.lineWidth = 0.003 * u;
    c.strokeText(line, 0, y, max);
    c.fillText(line, 0, y, max);
  });
  c.restore();
}

// 地面、天空和阴影共用同一个消失点。
const trackSpan = () => Math.min(0.835 * W, 1.49 * H);
const horizon = () => 10700 / speed;
const depthAt = (dt) => 1 / Math.max(0.32, 1 + (dt * speed) / 1600);

// 将轨道编号、距判定时间和高度映射到屏幕，触摸选轨也使用这套投影。
function point(lane, dt, y = 0, x = null) {
  const z = depthAt(dt),
    sky = x !== null;
  const dx = sky ? (x - 0.5) * 0.6 : (lane - 1.5) / 4;
  return [
    W / 2 + dx * trackSpan() * z,
    H * (-0.044 + z * (0.896 - (sky ? 0.075 + 0.376 * y : 0))),
  ];
}

function drawTrack() {
  if (
    floorArt.naturalWidth &&
    (floorCache.width !== W || floorCache.height !== H || !floorCache.ready)
  ) {
    floorCache.width = W;
    floorCache.height = H;
    const c = floorCache.getContext('2d'),
      span = trackSpan(),
      top = 0.0725 * H;
    for (let y = Math.floor(top); y < H; y++) {
      const z = (y / H + 0.044) / 0.896,
        width = (span * z) / 0.93;
      const v = Math.min(
        255,
        Math.max(0, Math.floor(255 * Math.sqrt(Math.max(0, z - 0.13) / 1.035)))
      );
      c.drawImage(floorArt, 0, v, 1024, 1, (W - width) / 2, y, width, 1);
    }
    for (let i = 1; i < 4; i++) {
      const dx = (i / 4 - 0.5) * span;
      c.fillStyle = '#514760ca';
      c.beginPath();
      c.moveTo(W / 2 + dx * 0.13, top);
      c.lineTo(W / 2 + dx * 1.165 - H * 0.0036, H);
      c.lineTo(W / 2 + dx * 1.165 + H * 0.0036, H);
      c.fill();
    }
    floorCache.ready = true;
  }
  ctx.drawImage(floorCache, 0, 0);
  const w = trackSpan();
  if (lineArt.naturalWidth) ctx.drawImage(lineArt, (W - w) / 2, H * 0.826, w, H * 0.05);
}

function drawHold(n) {
  const near = Math.max(0, n.t - time),
    far = Math.min(horizon(), n.end - time);
  if (far <= near) return;
  const art = n.started && (autoPlay || keys.has(n.lane)) ? holdActiveArt : holdArt;
  if (!art.naturalWidth) return;
  const top = point(n.lane, far)[1],
    bottom = point(n.lane, near)[1];
  const span = trackSpan(),
    dy = bottom - top;
  for (let y = top; y < bottom; y += 2) {
    const lane = (span * (y / H + 0.044)) / 0.896 / 4;
    ctx.drawImage(
      art,
      0,
      ((y - top) * art.height) / dy,
      art.width,
      Math.max(1, (2 * art.height) / dy),
      W / 2 + (n.lane - 1.95) * lane,
      y,
      lane * 0.9,
      2.3
    );
  }
}
const skyLine = sprite('1080/air_input'),
  skyLabel = sprite('1080/skylabel'),
  skyArt = sprite('note_dark');
const arcCap = sprite('1080/arc_cap'),
  arcBody = sprite('arc_body'),
  arcBright = sprite('arc_body_hi');
const arcParticle = new Image();
const arcLight = document.createElement('canvas');
arcLight.width = 0;
arcParticle.onload = () => {
  arcLight.width = arcParticle.naturalWidth;
  arcLight.height = arcParticle.naturalHeight;
  const c = arcLight.getContext('2d');
  c.drawImage(arcParticle, 0, 0);
  c.globalCompositeOperation = 'source-in';
  c.fillStyle = '#b34fd6';
  c.fillRect(0, 0, arcLight.width, arcLight.height);
};
arcParticle.src = resourceURL('assets/particle/particle_arc.png');

function drawSkyLine() {
  const y = 0.401 * H;
  if (skyLine.naturalWidth) ctx.drawImage(skyLine, 0, y - 0.015 * H, W, 0.03 * H);
  if (skyLabel.naturalWidth) {
    ctx.save();
    ctx.translate(W - 0.154 * H, y - 0.032 * H);
    ctx.transform(1, 0, -0.24, 1, 0, 0);
    ctx.drawImage(skyLabel, 0, 0, 0.126 * H, 0.035 * H);
    ctx.restore();
  }
}

function drawNote(n) {
  const dt = n.t - time,
    sky = n.type === 'sky',
    z = depthAt(dt);
  const [x, y] = point(n.lane, dt, n.y, sky ? n.x : null);
  const w = trackSpan() * z * (sky ? 0.23 : 0.222),
    h = w * (sky ? 0.19 : Math.min(0.36, 0.348 * z));
  const art = sky ? skyArt : tapArt;
  if (!art.naturalWidth) return;
  if (sky) {
    ctx.drawImage(art, x - w / 2, y - h / 2, w, h);
    return;
  }
  // 地面短键的远端向轨道中心收窄，保持透视一致。
  const steps = Math.max(1, Math.ceil(h / 2));
  for (let i = 0; i < steps; i++) {
    const k = 1 + ((i / steps - 0.5) * h) / (y + 0.044 * H);
    ctx.drawImage(
      art,
      0,
      (i * art.height) / steps,
      art.width,
      art.height / steps,
      W / 2 + (x - W / 2 - w / 2) * k,
      y - h / 2 + (i * h) / steps,
      w * k,
      h / steps + 0.4
    );
  }
}

const ribbons = new Map(),
  arcLayer = document.createElement('canvas');

function arcTexture(art, blue) {
  if (!art.naturalWidth) return null;
  const key = art.src + blue;
  if (!ribbons.has(key)) {
    const c = document.createElement('canvas');
    c.width = art.width;
    c.height = art.height;
    const paint = c.getContext('2d');
    paint.drawImage(art, 0, 0);
    paint.globalCompositeOperation = 'multiply';
    paint.fillStyle = blue ? '#00c4d8' : '#ff97df';
    paint.fillRect(0, 0, c.width, c.height);
    ribbons.set(key, c);
  }
  return ribbons.get(key);
}

// 弧线使用直立的三角形截面，急转时也保持朝向。
// 相邻截面共用采样点的顶点与两侧边缘，保证表面连续。
function arcVertex(pos, dt) {
  const z = depthAt(dt),
    [x, y] = point(0, dt, pos.y, pos.x);
  return { x, y, z, r: trackSpan() * 0.057 * z, floor: H * (-0.044 + 0.896 * z) };
}

// 裁剪到可见时间范围后采样。相邻弧段共享端点，避免连接处出现缝隙。
function projectSegments(segments, cut) {
  const points = [],
    limit = time + horizon();
  for (let j = segments.length - 1; j >= 0; j--) {
    const n = segments[j],
      near = Math.max(cut, n.t),
      far = Math.min(limit, n.end);
    if (far < near) continue;
    if (far === near) {
      if (n.t === n.end)
        points.push(arcVertex({ x: n.x2, y: n.y2 }, near - time), arcVertex(n, near - time));
      continue;
    }
    // 按深度采样来限制相邻截面的宽度差。
    // 快速弯折的远端弧线还需按谱面时间细分，才能保留缓动曲线。
    const z0 = depthAt(far - time),
      z1 = depthAt(near - time);
    const steps = Math.max(1, Math.ceil(Math.log(z1 / z0) / 0.095));
    const times = [];
    for (let i = 1; i < steps; i++)
      times.push(time + ((1 / (z0 * (z1 / z0) ** (i / steps)) - 1) * 1600) / speed);
    if (n.curve !== 's' && (n.x !== n.x2 || n.y !== n.y2)) {
      const count = Math.ceil((24 * (far - near)) / (n.end - n.t));
      for (let i = 1; i < count; i++) times.push(near + ((far - near) * i) / count);
    }
    if (!points.length) points.push(arcVertex(arcPosition(n, far), far - time));
    times.sort((a, b) => b - a);
    times.push(near);
    for (const t of times) points.push(arcVertex(arcPosition(n, t), t - time));
  }
  return points;
}

function drawShadow(points, trace) {
  if (points.length < 2) return;
  const radius = trackSpan() * (trace ? 0.004 : 0.053);
  ctx.fillStyle = trace ? '#352d4822' : '#120b171c';
  ctx.beginPath();
  for (const p of points) ctx.lineTo(p.x - radius * p.z, p.floor);
  for (let i = points.length - 1; i >= 0; i--) {
    const p = points[i];
    ctx.lineTo(p.x + radius * p.z, p.floor);
  }
  ctx.closePath();
  ctx.fill();
}

function arcView(chain) {
  const current = chain.segments.find((n) => n.t <= time && time < n.end);
  const active = current?.started && (autoPlay || keys.has(chain.lane));
  // 接住的弧线裁到手指位置，漏接的弧线继续穿过判定面。
  if (active) chain.lastContact = time;
  const finished = chain.segments[chain.segments.length - 1].caughtEnd;
  const cut = finished
    ? chain.end
    : Math.max(time - 1088 / speed, chain.lastContact ?? chain.t);
  const points = projectSegments(chain.segments, cut);
  const contact = current ? arcVertex(arcPosition(current, time), 0) : null;
  return { chain, points, contact, active };
}

function paintArcFace(c, a, b, side, texture) {
  // 将纹理映射到斜面，让中间的条纹对齐远近两端截面的中点。
  const ax = a.x + (side * a.r) / 2,
    ay = a.y - a.r / 2;
  const dx = b.x + (side * b.r) / 2 - ax,
    dy = b.y - b.r / 2 - ay;
  const length = Math.hypot(dx, dy);
  if (length < 0.001 || Math.abs(side * dy - dx) < 0.0001) return;
  // 在不透明图层沿行进方向稍作延伸，消除抗锯齿产生的接缝。
  const pad = Math.min(0.45, 1.3 / Math.abs(side * dy - dx));
  const r0 = (a.r - (b.r - a.r) * pad) / 2,
    r1 = (b.r + (b.r - a.r) * pad) / 2;
  const w = Math.max(r0, r1);
  c.save();
  c.transform(side, 1, dx, dy, ax, ay);
  c.beginPath();
  c.moveTo(-r0, -pad);
  c.lineTo(r0, -pad);
  c.lineTo(r1, 1 + pad);
  c.lineTo(-r1, 1 + pad);
  c.closePath();
  c.clip();
  const v = (z) => texture.height * (0.25 + (0.5 * z) / (z + 1));
  c.drawImage(
    texture,
    3,
    v(a.z),
    texture.width - 6,
    Math.max(1, v(b.z) - v(a.z)),
    -w,
    -pad,
    2 * w,
    1 + 2 * pad
  );
  c.restore();
}

function drawRibbon({ chain, points, active }) {
  if (points.length < 2) return;
  const blue = chain.lane === 4,
    texture = arcTexture(active ? arcBright : arcBody, blue);
  if (!texture) return;
  const c = arcLayer.getContext('2d');
  let left = W,
    top = H,
    right = 0,
    bottom = 0;
  for (const p of points) {
    left = Math.min(left, p.x - p.r);
    right = Math.max(right, p.x + p.r);
    top = Math.min(top, p.y - p.r);
    bottom = Math.max(bottom, p.y);
  }
  const x = Math.max(0, Math.floor(left) - 3),
    y = Math.max(0, Math.floor(top) - 3);
  const w = Math.min(W, Math.ceil(right) + 3) - x,
    h = Math.min(H, Math.ceil(bottom) + 3) - y;
  if (w <= 0 || h <= 0) return;
  c.clearRect(x, y, w, h);
  // 先连续铺底，避免斜面接近侧视时出现细缝。
  c.fillStyle = blue ? '#0098b8' : '#b361ac';
  for (const side of [-1, 1]) {
    c.beginPath();
    for (const p of points) c.lineTo(p.x, p.y - p.r);
    for (let i = points.length - 1; i >= 0; i--) {
      const p = points[i];
      c.lineTo(p.x + side * p.r, p.y);
    }
    c.closePath();
    c.fill();
  }
  // 急转处的背面可能折到正面后方。先绘制被遮挡的部分，避免可见面出现缺口。
  for (const back of [true, false]) {
    for (let i = 1; i < points.length; i++) {
      const a = points[i - 1],
        b = points[i];
      const dx = b.x - a.x,
        dy = b.y - b.r - (a.y - a.r);
      if (dy + dx < 0 === back) paintArcFace(c, a, b, -1, texture);
      if (dy - dx < 0 === back) paintArcFace(c, a, b, 1, texture);
    }
  }
  ctx.save();
  ctx.globalAlpha = active ? 0.79 : 0.56;
  ctx.drawImage(arcLayer, x, y, w, h, x, y, w, h);
  ctx.restore();
}

function drawGuide({ chain, points }) {
  if (chain.t <= time || !points.length) return;
  const p = points[points.length - 1],
    w = p.r * 0.43;
  const rgb = chain.lane === 4 ? '0,158,207' : '220,62,162';
  const gradient = ctx.createLinearGradient(p.x - w, 0, p.x + w, 0);
  for (const [stop, alpha] of [
    [0, 0],
    [0.43, 0.27],
    [0.5, 0.86],
    [0.57, 0.27],
    [1, 0],
  ])
    gradient.addColorStop(stop, 'rgba(' + rgb + ',' + alpha + ')');
  ctx.fillStyle = gradient;
  ctx.fillRect(p.x - w, p.y, 2 * w, p.floor - p.y);
}

function drawArcContact({ chain, contact, active }) {
  const age = time - chain.end;
  if (!contact && (age < 0 || age > 165)) return;
  const last = chain.segments[chain.segments.length - 1];
  const { x, y } = contact || arcVertex({ x: last.x2, y: last.y2 }, 0);
  const fade = contact ? 0 : age / 165;
  const size = trackSpan() * 0.064 * (1 + fade * 0.92);
  ctx.save();
  if (active && arcLight.width) {
    // 柔化棱柱近端边缘，同时保留端面的点状纹理。
    const halo = size * 3.8;
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = 0.43;
    ctx.drawImage(arcLight, x - halo / 2, y - halo / 2, halo, halo);
    ctx.globalCompositeOperation = 'source-over';
  }
  if (arcCap.naturalWidth) {
    ctx.globalAlpha = (active ? 0.86 : 0.64) * (1 - fade);
    ctx.drawImage(arcCap, x - size / 2, y - size / 2, size, size);
  }
  const glow = active ? 1 : last.caughtEnd ? Math.max(0, 1 - age / 115) : 0;
  if (glow && arcLight.width) {
    // 四角星粒子跟随当前判定位置，用叠加混合营造发光效果。
    ctx.globalCompositeOperation = 'lighter';
    const beat = (time - chain.t) / 490;
    for (let i = 0; i < 5; i++) {
      const life = (beat + i / 5) % 1;
      const width = trackSpan() * (0.355 - 0.31 * life);
      ctx.globalAlpha = 0.28 * glow * (1 - life * 0.48) * Math.min(1, life * 14);
      ctx.drawImage(arcLight, x - width / 2, y - width / 2, width, width);
    }
  }
  ctx.restore();
}

// 绘制顺序影响遮挡关系，调整轨道或光效时注意前后层次。
function drawPerformance(now) {
  drawTrack();
  if (showSkill && countInMs > noteLeadMs) {
    drawSkill();
    return;
  }
  if (!skillLayer.hidden) skillLayer.hidden = true;
  const visible = (n) => n.t - time <= horizon() && n.end - time >= -1088 / speed;
  const arcs = [],
    traces = [];
  if (hasSky) {
    for (const n of notes.traces)
      if (visible(n)) traces.push(projectSegments([n], time - 1088 / speed));
    for (const chain of notes.arcChains) {
      if (visible(chain) || (time >= chain.end && time - chain.end < 165))
        arcs.push(arcView(chain));
    }
    for (const arc of arcs) drawShadow(arc.points, false);
    for (const p of traces) drawShadow(p, true);
  }
  for (let i = notes.length - 1; i >= 0; i--) {
    const n = notes[i];
    if (n.done || n.lane >= 4 || !visible(n)) continue;
    if (n.type === 'hold') drawHold(n);
    else drawNote(n);
  }
  for (const points of traces) {
    ctx.strokeStyle = '#544c64a6';
    ctx.lineWidth = Math.max(1, H * 0.003);
    ctx.beginPath();
    for (const p of points) ctx.lineTo(p.x, p.y);
    ctx.stroke();
  }
  if (arcs.length) {
    if (arcLayer.width !== W || arcLayer.height !== H) {
      arcLayer.width = W;
      arcLayer.height = H;
    }
    for (let i = arcs.length - 1; i >= 0; i--) {
      drawGuide(arcs[i]);
      drawRibbon(arcs[i]);
    }
  }
  if (hasSky) {
    for (const n of notes) if (n.type === 'sky' && !n.done && visible(n)) drawNote(n);
    drawSkyLine();
    for (const arc of arcs) drawArcContact(arc);
  }
  drawFlashes(now);
}
