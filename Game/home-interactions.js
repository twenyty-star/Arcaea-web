addEventListener('game-ready', () => {
  const home = document.getElementById('home');
  const info = document.createElement('dialog');
  info.id = 'resource-info';
  info.innerHTML = '<h2></h2><p></p><button>好的</button>';
  document.body.append(info);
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
  const carousel = home.querySelector('.update-card');
  carousel.className = 'updates-carousel';
  carousel.innerHTML =
    '<button class="previous" aria-label="上一首"></button>' +
    '<button class="cover">' +
    '<img alt=""></button>' +
    '<button class="next" aria-label="下一首"></button>';
  const packCard = PACKS.find((pack) => pack.id === 'arknights');
  const ids = [
    packCard.id,
    'renegadeark',
    'radiant',
    'missyou',
    'speedoflight',
    'fadingsky',
    'alive',
    'hascome',
    'opspectheme',
    'somniomancer',
  ];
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
    index = (index + step + ids.length) % ids.length;
    const song = catalog.find((s) => s.id === ids[index]);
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
    const song = catalog.find((s) => s.id === ids[index]);
    openLibrary();
    filter = pack.value = song ? song.set : packCard.id;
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
  home.insertAdjacentHTML(
    'beforeend',
    '<button id="scenery-toggle" aria-label="更换主页背景" aria-expanded="false">⇄</button>' +
      '<section id="scenery-picker" aria-label="选择背景">' +
      '<div class="scenery-heading">Select Scenery · 选择背景 ' +
      '<button aria-label="关闭背景选择">×</button></div>' +
      '<div class="scenery-list"></div></section>'
  );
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
  try {
    startButton.classList.toggle(
      'visited',
      localStorage.getItem('arcaea-start-visited') === '1'
    );
  } catch {}
  startButton.addEventListener(
    'click',
    () => {
      startButton.classList.add('visited');
      try {
        localStorage.setItem('arcaea-start-visited', '1');
      } catch {}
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
addEventListener('game-ready', () => {
  const panel = document.createElement('dialog');
  panel.id = 'game-settings';
  panel.setAttribute('aria-label', '设置');
  panel.innerHTML =
    '<div class="settings-title">设置</div>' +
    '<nav></nav>' +
    '<section>' +
    '<div class="markers"></div>' +
    '<div class="options-grid"></div>' +
    '<div class="page-controls">' +
    '<button aria-label="上一页">◂</button>' +
    '<button aria-label="下一页">▸</button></div>' +
    '<button class="settings-done">完成</button></section>';
  document.body.append(panel);

  // 每一组对应设置页的一屏，选项键也用于拼接本地存储的名称。
  const pages = [
    [
      ['纯粹 【过早/过晚】', '开启后会在纯粹(Pure)时显示【过早/过晚】', 'timing'],
      ['音符流速', '控制音符的下落速度', 'speed'],
      ['技能显示', '在歌曲开始前显示搭档技能', 'skill'],
    ],
    [
      ['自动打歌', '自动击打谱面中的音符', 'autoplay'],
      [
        'Arc 蛇线和 Sky 天键',
        '关闭后仅保留地面键<br>S / L 长按蓝 / 粉蛇线<br>E / I 点击左 / 右天键',
        'arcSky',
      ],
    ],
    [
      ['音乐音量', '调节演奏音乐的音量', 'volume'],
      ['击打音量', '调节击中音符的声音，设为 0% 可关闭', 'hitVolume'],
      ['偏移校准', '调整判定时间（毫秒）', 'offset'],
    ],
  ];
  const read = (key, fallback) => localStorage.getItem('arcaea-option-' + key) ?? fallback;
  const save = (key, value) => localStorage.setItem('arcaea-option-' + key, value);
  audio.volume = Number(read('volume', 100)) / 100;
  let page = 0;
  const render = () => {
    const nav = panel.querySelector('nav');
    nav.innerHTML =
      page === 2
        ? '<button>◂　玩法</button><b>音频</b><span></span>'
        : '<span></span><b>玩法</b><button>音频　▸</button>';
    nav.querySelector('button').onclick = () => {
      page = page === 2 ? 0 : 2;
      render();
    };
    panel.querySelector('.markers').textContent = page === 2 ? '◆' : page ? '◇ ◆' : '◆ ◇';
    const grid = panel.querySelector('.options-grid');
    grid.replaceChildren();
    for (const [title, help, key] of pages[page]) {
      const item = document.createElement('article');
      if (key === 'arcSky') item.className = 'chart-option';
      item.innerHTML = '<strong>' + title + '</strong><div>' + help + '</div><label></label>';
      grid.append(item);
      const controls = item.querySelector('label');
      // 两种音量共用步长和上下限，分别保存在浏览器里。
      const isVolume = key === 'volume' || key === 'hitVolume';
      if (isVolume || key === 'speed' || key === 'offset') {
        const value = isVolume
          ? Math.round((key === 'volume' ? audio.volume : hitSounds.volume) * 100)
          : Number(read(key, key === 'speed' ? 5.5 : 0));
        controls.innerHTML =
          '<button aria-label="减少' +
          title +
          '"></button><output>' +
          value +
          (isVolume ? '%' : '') +
          '</output><button aria-label="增加' +
          title +
          '"></button>';
        controls.querySelectorAll('button').forEach(
          (btn, i) =>
            (btn.onclick = () => {
              if (isVolume) {
                const next = Math.min(100, Math.max(0, value + (i ? 5 : -5)));
                if (key === 'volume') audio.volume = next / 100;
                else hitSounds.volume = next / 100;
                save(key, next);
              } else {
                const speedSetting = key === 'speed';
                const limit = speedSetting ? 6 : 500;
                save(
                  key,
                  Math.min(
                    limit,
                    Math.max(
                      speedSetting ? 1 : -500,
                      value + (i ? 1 : -1) * (speedSetting ? 0.5 : 5)
                    )
                  )
                );
              }
              render();
            })
        );
      } else {
        const enabled =
          key === 'arcSky'
            ? arcSkyEnabled()
            : key === 'skill'
              ? skillEnabled()
              : read(key, 'false') === 'true';
        controls.innerHTML =
          '<button role="switch" aria-label="' +
          title +
          '" aria-checked="' +
          enabled +
          '">' +
          (enabled ? '开启' : '关闭') +
          '</button>';
        controls.firstChild.onclick = () => {
          save(key, !enabled);
          render();
        };
      }
    }
    panel.querySelectorAll('.page-controls button').forEach((b, i) => {
      b.disabled = page === 2 || page === i;
      b.onclick = () => {
        page = i;
        render();
      };
    });
  };
  document.getElementById('options2').onclick = () => {
    page = 0;
    render();
    panel.showModal();
  };
  panel.querySelector('.settings-done').onclick = () => panel.close();
});
