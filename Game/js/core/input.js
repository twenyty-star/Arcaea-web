// 轨道顺序与判定函数一致，前四个是地键，再是蓝蛇、粉蛇、左天键和右天键。
const keyMap = (() => {
  const defaults = 'DFJKSLEI';
  const saved = gameSave.readKeys();
  // 损坏或重复的键位会使部分轨道无法操作，此时直接使用默认键位。
  let letters = /^[A-Z]{8}$/.test(saved) && new Set(saved).size === 8 ? saved : defaults;

  function showKeys() {
    document.querySelectorAll('.keys span').forEach((key, lane) => {
      key.textContent = letters[lane];
    });
  }

  function save(next) {
    letters = next;
    gameSave.saveKeys(letters);
    showKeys();
  }

  // 新按键已被使用时互换两个轨道，避免玩家丢失另一个按键。
  function assign(lane, letter) {
    const next = [...letters];
    const other = letters.indexOf(letter);
    if (other >= 0) next[other] = letters[lane];
    next[lane] = letter;
    save(next.join(''));
    return other;
  }

  showKeys();
  return {
    get letters() { return letters; },
    // 用物理键的位置识别字母，大小写和输入法状态不会改变轨道。
    lane: code => /^Key[A-Z]$/.test(code) ? letters.indexOf(code.slice(3)) : -1,
    assign,
    reset: () => save(defaults),
  };
})();
onkeydown = (e) => {
  if (
    ['INPUT', 'SELECT', 'TEXTAREA', 'BUTTON'].includes(e.target.tagName) ||
    document.querySelector('dialog[open]')
  )
    return;
  if (e.repeat) return;
  const lane = keyMap.lane(e.code);
  if (lane >= 0 && !e.ctrlKey && !e.metaKey && !e.altKey) {
    e.preventDefault();
    press(lane);
  }
  if (e.code === 'Enter' && state === 'menu' && !$('menu').hidden && !$('start').disabled)
    $('start').click();
  if (e.code === 'Space') {
    e.preventDefault();
    state === 'paused' ? resume() : pause();
  }
  if (e.code === 'Escape') pause();
};
onkeyup = (e) => {
  const lane = keyMap.lane(e.code);
  if (lane >= 0) keys.delete(lane);
};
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
