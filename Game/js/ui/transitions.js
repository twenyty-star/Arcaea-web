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
