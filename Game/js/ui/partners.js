// 头像与预览面板的结构在 index.html，这里只处理搭档切换和搜索。
addEventListener('game-ready', () => {
  const dialog = document.getElementById('avatar-picker');
  const nameBar = dialog.querySelector('.partner-name');
  new ResizeObserver(() =>
    dialog.style.setProperty('--name-bottom', nameBar.offsetTop + nameBar.offsetHeight + 'px')
  ).observe(nameBar);

  // 保存完整编号，让普通和觉醒形态能使用各自的位置。
  const hiddenAvatars = new Set(gameSettings.hiddenAvatars);
  let selected = gameSave.avatar();
  if (!MENU_ASSETS.avatars.includes(selected) || hiddenAvatars.has(selected)) {
    selected = MENU_ASSETS.avatars[0];
  }

  // 数字部分索引人物资料，完整 ID 区分服装与觉醒立绘。
  function applyPartner(id) {
    selected = id;
    const info = PARTNERS[parseInt(id)];
    dialog.querySelector('.partner-name strong').textContent = info.name;
    dialog.querySelector('.partner-name small').textContent = '画师　' + info.artist;
    dialog.querySelector('.partner-skill span').textContent =
      (id.endsWith('u') && info.awaken) || info.skill;
    dialog.querySelector('.partner-skill small').textContent = ['残片', '步数', '超限']
      .map((label, i) => label + '　' + info.stats[i])
      .join('　　 ');

    updatePortraits(id);
    dialog
      .querySelectorAll('[data-avatar]')
      .forEach((button) => button.classList.toggle('selected', button.dataset.avatar === id));
  }

  // 主页和弹窗共用同一张立绘，只有主页应用 partner-zero 的位置修正。
  function updatePortraits(id) {
    const portrait = document.querySelector('#home .partner');
    const preview = document.querySelector('#partner-preview');
    const src = resourceURL('assets/char/1080/' + id + '.png');
    portrait.src = src;
    portrait.classList.toggle('partner-zero', id === '0');
    // 将当前搭档 ID 传递给 CSS，用于单独调整主菜单立绘位置
    portrait.dataset.partner = id;
    // 将搭档 ID 传递给选择搭档界面的预览立绘
    preview.dataset.partner = id;
    
    preview.src = src;
    document.querySelector('#avatar img').src = resourceURL('assets/char/' + id + '_icon.png');
    for (const img of [portrait, preview]) {
      img.animate(
        [
          { opacity: 0.25, transform: 'translateX(18px)' },
          { opacity: 1, transform: 'translateX(0)' },
        ],
        { duration: 450, easing: 'cubic-bezier(.2,.7,.2,1)' }
      );
    }
  }

  for (const id of MENU_ASSETS.avatars
    .slice()
    .sort((a, b) => parseInt(a) - parseInt(b) || a.length - b.length)
    .filter((id) => !hiddenAvatars.has(id))) {
    const b = document.createElement('button');
    b.dataset.avatar = id;
    b.setAttribute('aria-label', PARTNERS[parseInt(id)].name);
    b.innerHTML =
      '<img draggable="false" loading="lazy" src="' +
      resourceURL('assets/char/' + id + '_icon.png') +
      '">';
    b.onclick = () => {
      applyPartner(id);
      gameSave.setAvatar(id);
    };
    dialog.querySelector('.avatar-grid').append(b);
  }
  applyPartner(selected);
  const grid = dialog.querySelector('.avatar-grid');

  // 每五个可见头像排成上二下三的交错布局。隐藏项不占格。
  function arrange() {
    let n = 0;
    const query = dialog.querySelector('input').value.trim().toLowerCase();
    for (const b of grid.children) {
      b.hidden = !b.getAttribute('aria-label').toLowerCase().includes(query);
      if (b.hidden) continue;
      const slot = n % 5;
      b.style.gridColumn = (slot < 2 ? 2 + 2 * slot : 1 + 2 * (slot - 2)) + ' / span 2';
      b.style.gridRow = 1 + 2 * Math.floor(n / 5) + (slot >= 2 ? 1 : 0);
      n++;
    }
  }
  arrange();
  dialog.querySelector('input').oninput = () => {
    arrange();
    grid.scrollTop = 0;
  };
  grid.addEventListener(
    'wheel',
    (e) => {
      e.preventDefault();
      grid.scrollBy({ top: e.deltaY, behavior: 'smooth' });
    },
    { passive: false }
  );

  // 鼠标移动超过阈值才开始拖动，松手时拦截随后的点击，避免误选。
  let drag = null,
    suppressClick = false;
  grid.addEventListener('pointerdown', (e) => {
    if (e.pointerType !== 'mouse' || e.button !== 0) return;
    suppressClick = false;
    drag = { id: e.pointerId, y: e.clientY, top: grid.scrollTop };
  });
  grid.addEventListener('pointermove', (e) => {
    if (!drag || drag.id !== e.pointerId || !e.buttons) return;
    const delta = e.clientY - drag.y;
    if (!suppressClick && Math.abs(delta) < 5) return;
    suppressClick = true;
    grid.setPointerCapture(e.pointerId);
    grid.scrollTop = drag.top - delta;
  });
  grid.addEventListener('pointerup', () => {
    drag = null;
  });
  grid.addEventListener('pointercancel', () => {
    drag = null;
    suppressClick = false;
  });
  grid.addEventListener(
    'click',
    (e) => {
      if (suppressClick) {
        e.stopImmediatePropagation();
        suppressClick = false;
      }
    },
    true
  );

  // 方向键沿用原有步长，搜索后只在可见头像之间移动。
  const steps = { ArrowDown: 2, ArrowUp: -2, ArrowLeft: -1, ArrowRight: 1 };
  dialog.addEventListener('keydown', (e) => {
    if (e.target.tagName === 'INPUT' || !Object.hasOwn(steps, e.key)) return;
    e.preventDefault();
    const items = [...grid.children].filter((button) => !button.hidden);
    const current = items.findIndex((button) => button.dataset.avatar === selected);
    const index = Math.max(0, Math.min(items.length - 1, current + steps[e.key]));
    const next = items[index];
    next.click();
    next.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  });
  document.getElementById('avatar').onclick = () => dialog.showModal();
  document.getElementById('close-avatar').onclick = () => dialog.close();
  dialog.onclick = (e) => {
    if (e.target === dialog) dialog.close();
  };
});
