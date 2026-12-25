// 主菜单的资源说明、推荐轮播和背景选择。
addEventListener('game-ready', () => {
  const home = document.getElementById('home');
  const info = document.getElementById('resource-info');
  info.querySelector('button').onclick = () => info.close();
  info.onclick = (e) => {
    if (e.target === info) info.close();
  };
  const currencies = document.querySelectorAll('header .currency');
  currencies.forEach((b, i) => {
    const label = b.previousElementSibling;
    const show = () => {
      info.querySelector('h2').textContent = i ? '记忆源点' : '残片';
      info.querySelector('p').innerHTML = i
        ? '记忆源点可用于解锁故事包<br>你需要登录来使用它们'
        : '残片可用于解锁新曲目<br>游戏中可以获得残片';
      info.showModal();
    };
    const wrap = document.createElement('button');
    wrap.className = 'resource-button';
    wrap.setAttribute('aria-label', i ? '记忆源点说明' : '残片说明');
    label.before(wrap);
    wrap.append(label, b);
    wrap.onclick = show;
  });
  const carousel = home.querySelector('.updates-carousel');
  // 启动时按配置解析一次，轮播和点击时使用同一首歌或曲包。
  const cards = homeUpdates.map(({ type, id }) => ({
    song: type === 'song' ? catalog.find(item => item.id === id) : null,
    packCard: type === 'pack' ? PACKS.find(item => item.id === id) : null,
  }));
  const cover = carousel.querySelector('.cover');
  let index = 0;
  let rotationTimer;

  // 轮播只保留一个计时器。切换标签页时重新计算是否需要轮播。
  function scheduleRotation() {
    clearTimeout(rotationTimer);
    if (home.hidden || document.hidden || document.querySelector('dialog[open]')) return;
    rotationTimer = setTimeout(() => showUpdate(1), 5000);
  }
  new MutationObserver(scheduleRotation).observe(home, {
    attributes: true,
    attributeFilter: ['hidden'],
  });
  new MutationObserver(scheduleRotation).observe(document.body, {
    subtree: true,
    attributes: true,
    attributeFilter: ['open'],
  });
  document.addEventListener('visibilitychange', scheduleRotation);

  // 先解码下一张曲绘再切换，避免快速翻页时短暂显示空白。
  function showUpdate(step) {
    index = (index + step + cards.length) % cards.length;
    const { song, packCard } = cards[index];
    const incoming = new Image();
    incoming.alt = '';
    incoming.src = song ? song.cover : resourceURL(packCard.art);
    incoming.className = song ? 'song-art' : 'pack-art';
    const selected = index;
    const previous = cover.lastElementChild;
    if (!step) cover.replaceChildren(incoming);
    else
      incoming
        .decode()
        .then(() => {
          if (index !== selected || cover.lastElementChild !== previous) return;
          cover.replaceChildren(previous, incoming);
          if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
            previous.remove();
            return;
          }
          previous.getAnimations().forEach((animation) => animation.cancel());
          const timing = { duration: 320, easing: 'cubic-bezier(.22,.65,.28,1)' };
          previous.animate([{ translate: '0' }, { translate: -step * 140 + '%' }], {
            ...timing,
            fill: 'forwards',
          });
          const slide = incoming.animate(
            [{ translate: step * 140 + '%' }, { translate: '0' }],
            timing
          );
          slide.onfinish = () => previous.remove();
        })
        .catch(() => {});
    cover.setAttribute(
      'aria-label',
      '选择 ' + (song ? song.title_localized.en : packCard.name)
    );
    scheduleRotation();
  }
  carousel.querySelector('.previous').onclick = () => showUpdate(-1);
  carousel.querySelector('.next').onclick = () => showUpdate(1);
  cover.onclick = () => {
    const { song, packCard } = cards[index];
    openLibrary();
    filter = pack.value = song ? song.set : packCard.id;
    // 通过首页推荐进入时，也让返回按钮定位到对应曲包。
    gameSave.setLastPack(filter);
    query = document.getElementById('search').value = '';
    selectSong(song || catalog.find((item) => item.set === packCard.id), true);
    const list = document.getElementById('songlist');
    const active = list.querySelector('.active');
    if (active)
      list.scrollTop +=
        active.getBoundingClientRect().top -
        list.getBoundingClientRect().top -
        (list.clientHeight - active.offsetHeight) / 2;
  };
  showUpdate(0);
  const picker = document.getElementById('scenery-picker'),
    toggle = document.getElementById('scenery-toggle');
  const expand = (value) => {
    picker.classList.toggle('open', value);
    toggle.setAttribute('aria-expanded', String(value));
    picker.inert = !value;
  };
  expand(false);
  toggle.onclick = () => expand(!picker.classList.contains('open'));
  picker.querySelector('button').onclick = () => expand(false);
  const backgrounds = [
    ['default', '初始风景'],
    ['world/5', '破碎的世界'],
    ['bg_select_light', '光之世界'],
    ['bg_lephon', '回首的天际'],
    ['bg_dark_lephon', '迷域的界外'],
    ['bg_konzetsu', '遗忘的构念'],
    ['arknights', '明日方舟'],
    ...[1, 2, 3, 4, 6, 7, 8, 9, 10].map((n) => ['world/' + n, '世界 · ' + n]),
  ];
  const sceneryPath = (id) =>
    resourceURL(
      id === 'default'
        ? 'assets/img/scenery/scenery_bg_default.png'
        : id === 'arknights'
          ? 'assets/img/scenery/scenery_arknights_bg.jpg'
          : id.startsWith('world/')
            ? 'assets/img/world/1080/' + id.slice(6) + '.jpg'
            : 'assets/img/1080/' + id + '.jpg'
    );
  const backdrop = document.createElement('div');
  backdrop.className = 'menu-scenery';
  home.prepend(backdrop);
  const apply = (id) => {
    backdrop.style.backgroundImage = "url('" + sceneryPath(id) + "')";
    picker
      .querySelectorAll('[data-background]')
      .forEach((b) => b.classList.toggle('selected', b.dataset.background === id));
  };
  for (const [id, name] of backgrounds) {
    const b = document.createElement('button');
    b.dataset.background = id;
    b.innerHTML = '<img loading="lazy" src="' + sceneryPath(id) + '"><span>' + name + '</span>';
    b.onclick = () => {
      apply(id);
      expand(false);
    };
    picker.querySelector('.scenery-list').append(b);
  }
  toggle.textContent = '个性化设置';
  apply('default');

  // 提前解码首页立绘和背景，让开门时能直接看到主页。
  shutters.warmHome(home.querySelector('.partner'), sceneryPath('default'));
  const startButton = home.querySelector('#openlibrary');
  // 老玩家保留已进入过选曲界面的标记。
  startButton.classList.toggle('visited', gameSave.visited());
  startButton.addEventListener(
    'click',
    () => {
      startButton.classList.add('visited');
      gameSave.markVisited();
    },
    { once: true, capture: true }
  );
  const strip = picker.querySelector('.scenery-list');
  let drag,
    suppressClick = false;

  // 背景列表同时支持点击和拖动，release 负责撤销边缘回弹位移。
  strip.addEventListener('dragstart', (e) => e.preventDefault());
  strip.addEventListener('pointerdown', (e) => {
    if (e.button !== 0 || !e.isPrimary) return;
    drag = { id: e.pointerId, x: e.clientX, left: strip.scrollLeft, moved: false };
    suppressClick = false;
  });
  strip.addEventListener('pointermove', (e) => {
    if (!drag || drag.id !== e.pointerId || !e.buttons) return;
    const dx = e.clientX - drag.x;
    if (!drag.moved && Math.abs(dx) < 5) return;
    drag.moved = true;
    strip.setPointerCapture(e.pointerId);
    strip.classList.add('dragging');
    const desired = drag.left - dx;
    strip.scrollLeft = desired;
    strip.style.setProperty(
      '--pull',
      Math.max(-60, Math.min(60, (strip.scrollLeft - desired) * 0.3)) + 'px'
    );
  });
  function release(e) {
    if (!drag || drag.id !== e.pointerId) return;
    suppressClick = drag.moved;
    drag = null;
    strip.classList.remove('dragging');
    strip.style.removeProperty('--pull');
  }
  window.addEventListener('pointerup', release);
  window.addEventListener('pointercancel', release);
  strip.addEventListener(
    'click',
    (e) => {
      if (suppressClick && e.detail) {
        e.stopImmediatePropagation();
        suppressClick = false;
      }
    },
    true
  );
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') expand(false);
  });
});
