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
  if (d <= PURE_WINDOW_MS && d > 0 && gameSave.option('timing'))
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
