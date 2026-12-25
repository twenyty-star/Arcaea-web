(() => {
  const screen = document.createElement('dialog');
  const art = 'assets/startup/';
  const cast = Math.random() < 0.5 ? 'h' : 't';
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  screen.id = 'opening-screen';
  screen.classList.add('waiting-for-audio');
  screen.setAttribute('aria-label', 'Arcaea 开场动画');
  const verseLines = [
    'Divine grace',
    'Falls upon you in a dead world',
    'Without light or conflict',
  ];
  const verse = verseLines
    .map((line, index) => '<img src="' + art + 'm' + (index + 1) + '.png" alt="' + line + '">')
    .join('');
  const castName = cast === 'h' ? '光' : '对立';
  const markup = `
    <img class="sky" src="${art}1080/bg_konzetsu.jpg" alt="">
    <div class="prologue">
      <img class="wreath" src="${art}start_wreath.png" alt="">
      <img class="emblem" src="${art}start_icon.png" alt="">
      <div class="verse">${verse}</div>
    </div>
    <div class="title-scene">
      <img class="glass" src="${art}main_glass.png" alt="">
      <img class="cast cast-${cast}" src="${art}1080/char_${cast}.png" alt="${castName}">
      <div class="wordmark">
        <img src="${art}1080/title.png" alt="ARCAEA">
        <img class="glow" src="${art}1080/title.png" alt="">
      </div>
      <div class="version">
        <img src="${art}logo_nextone.png" alt="NexTone">
        <span>番号<br>ID000012157</span>
        <span>© lowiro- v7.3.1c</span>
      </div>
      <img class="studio" src="${art}lowiro_white.png" alt="lowiro">
    </div>
    <button type="button" aria-label="播放开场动画"></button>`;
  screen.innerHTML = markup.replace(
    /src="(assets\/[^" ]+)"/g,
    (_, path) => 'src="' + resourceURL(path) + '"'
  );
  const button = screen.querySelector('button');
  const sky = screen.querySelector('.sky');
  let phase = 'waiting';
  let fallback;
  document.body.append(screen);
  screen.showModal();
  screen.oncancel = (event) => event.preventDefault();

  function showTitle(skipped) {
    if (phase !== 'intro') return;
    clearTimeout(fallback);
    phase = 'title';
    screen.classList.add('title-ready');
    if (!skipped && !reduced) screen.classList.add('reveal');
    screen.setAttribute('aria-label', 'ARCAEA');
    button.setAttribute('aria-label', '进入主菜单');
    // 只有真正进入标题页才前移音乐位置，避免重复点击时再次跳转。
    if (ambienceTrack === 'title_konzetsu' && !ambience.loop && ambience.currentTime < 17)
      ambience.currentTime = 17;
    syncAmbience();
  }

  // 合门后移除标题，等待主页贴图就绪再开门。减少动态效果时直接显示主页。
  async function enterMenu() {
    phase = 'leaving';
    button.disabled = true;
    function closeTitle() {
      screen.close();
      screen.remove();
      syncAmbience();
    }
    if (shutters.reduced()) return closeTitle();
    const gate = shutters.create('进入主菜单');
    try {
      await shutters.transition(gate, () => {
        closeTitle();
        return Promise.all([shutters.delay(180), shutters.waitForHome()]);
      });
    } finally {
      if (screen.open) closeTitle();
    }
  }

  // 在开场弹窗内处理键盘操作，避免触发全局演奏快捷键。
  screen.onkeydown = (event) => {
    if (event.key !== 'Enter' && event.key !== ' ') return;
    event.preventDefault();
    event.stopPropagation();
    if (!event.repeat) button.click();
  };
  screen.onclick = () => {
    if (phase === 'waiting') requestMusic(true);
    else if (phase === 'intro') showTitle(true);
    else if (phase === 'title') enterMenu();
  };
  sky.addEventListener('animationend', () => showTitle(false), { once: true });

  // 优先跟随音乐启动序幕。音频异常或等待超时也允许玩家继续。
  function beginIntro() {
    if (phase !== 'waiting') return;
    phase = 'intro';
    clearTimeout(fallback);
    screen.classList.remove('waiting-for-audio', 'needs-gesture');
    button.textContent = '';
    button.setAttribute('aria-label', '跳过开场动画');
    if (reduced) fallback = setTimeout(() => showTitle(false), 17000);
    // 首帧较慢时，按音频时间校正落后的 CSS 动画。
    const animations = screen
      .getAnimations({ subtree: true })
      .filter(
        (anim) => anim.animationName?.startsWith('opening-') || anim.animationName === 'sky-pan'
      );
    function alignIntro() {
      if (phase !== 'intro' || ambience.paused || !animations.length) return;
      const cue = ambience.currentTime * 1000;
      if (cue >= 17000) return showTitle(false);
      for (const anim of animations) {
        if (anim.playState === 'running' && Math.abs(anim.currentTime - cue) > 60)
          anim.currentTime = cue;
      }
      requestAnimationFrame(alignIntro);
    }
    requestAnimationFrame(alignIntro);
  }

  function promptForMusic() {
    if (phase !== 'waiting') return;
    screen.classList.add('needs-gesture');
    button.textContent = '点击开始游戏';
    button.setAttribute('aria-label', button.textContent);
  }

  // 浏览器拒绝自动播放时保留点击入口，让玩家手动触发音频。
  function requestMusic(fromGesture) {
    clearTimeout(fallback);
    // 加载慢时保留等待时间，超时后直接进入序幕。
    fallback = setTimeout(beginIntro, 8000);
    syncAmbience().then((started) => {
      if (started || phase !== 'waiting') return;
      clearTimeout(fallback);
      if (started === null || ambience.error || fromGesture) beginIntro();
      else promptForMusic();
    });
  }
  ambience.addEventListener('playing', beginIntro, { once: true });
  requestMusic(false);
})();
