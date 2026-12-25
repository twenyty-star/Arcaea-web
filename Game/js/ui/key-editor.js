// 键位页只负责显示和收集输入。实际判定与帮助文字都读取同一份 keyMap。
function setupKeyEditor(panel) {
  const editor = panel.querySelector('.key-editor');
  const slots = editor.querySelector('.key-slots');
  const keyboard = editor.querySelector('.key-board');
  const message = editor.querySelector('output');
  const names = ['地键1', '地键2', '地键3', '地键4', '蓝蛇', '粉蛇', '左天', '右天'];
  let selected = -1;

  // 只创建一次键盘，改键时更新文字和高亮，避免丢掉键盘焦点。
  for (const [lane, name] of names.entries()) {
    const slot = document.createElement('button');
    slot.innerHTML = '<b></b><small>' + name + '</small>';
    slot.onclick = () => {
      selected = lane === selected ? -1 : lane;
      refresh();
    };
    slots.append(slot);
  }
  for (const row of ['QWERTYUIOP', 'ASDFGHJKL', 'ZXCVBNM']) {
    const line = document.createElement('div');
    for (const letter of row) {
      const key = document.createElement('button');
      key.textContent = letter;
      key.onclick = () => bind(letter);
      line.append(key);
    }
    keyboard.append(line);
  }

  function refresh(feedback) {
    const letters = keyMap.letters;
    names.forEach((name, lane) => {
      const slot = slots.children[lane];
      slot.querySelector('b').textContent = letters[lane];
      slot.setAttribute('aria-label', name + ' ' + letters[lane]);
      slot.setAttribute('aria-pressed', String(lane === selected));
    });
    for (const key of keyboard.querySelectorAll('button')) {
      const letter = key.textContent;
      key.classList.toggle('used', letters.includes(letter));
      key.classList.toggle('target', letter === letters[selected]);
    }
    message.textContent = feedback || (selected < 0
      ? '先选上方轨道，再点击或按下字母键'
      : '正在设置' + names[selected] + ' · 已用键会互换 · Esc 取消');
  }

  function bind(letter) {
    if (selected < 0) return refresh('请先选择上方的轨道');
    const lane = selected;
    const other = keyMap.assign(lane, letter);
    selected = -1;
    const swapped = other >= 0 && other !== lane;
    refresh(names[lane] + ' → ' + letter + (swapped ? '　' + names[other] + ' → ' + keyMap.letters[other] : ''));
  }

  // 只在当前弹窗等待改键时接收字母，留出 Tab、回车和系统快捷键。
  panel.addEventListener('keydown', event => {
    if (editor.hidden || selected < 0 || event.ctrlKey || event.altKey || event.metaKey) return;
    if (event.code === 'Escape') {
      event.preventDefault();
      selected = -1;
      refresh();
    } else if (/^Key[A-Z]$/.test(event.code)) {
      event.preventDefault();
      if (!event.repeat) bind(event.code.slice(3));
    }
  });
  editor.querySelector('.key-reset').onclick = () => {
    keyMap.reset();
    selected = -1;
    refresh('已恢复默认键位');
  };

  // 离开键位页就结束这次选键，避免再次打开设置时误改。
  return visible => {
    editor.hidden = !visible;
    selected = -1;
    if (visible) refresh();
  };
}
