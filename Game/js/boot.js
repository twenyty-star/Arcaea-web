// 按依赖顺序启动页面。脚本并行下载，但按清单顺序执行，兼容双击 HTML。
(() => {
  'use strict';
  const { local, database, prepare, showError } = gameResources;

  // 用普通脚本保留跨文件共享的函数和变量，避免本地打开时触发模块跨域限制。
  function script(file) {
    return new Promise((resolve, reject) => {
      const el = document.createElement('script');
      el.src = 'js/' + file + '.js?v=records4';
      el.async = false;
      el.onload = resolve;
      el.onerror = () => reject(Error('脚本无法加载 ' + file));
      document.head.append(el);
    });
  }

  async function boot() {
    // 双击 HTML 时用离线副本，网站直接读取 JSON，不必重打资源包。
    if (local) {
      await script('generated/offline-config');
      gameConfig.install(window.offlineConfig);
      delete window.offlineConfig;
    } else {
      const [config] = await Promise.all([gameConfig.load(), database()]);
      gameConfig.install(config);
    }
    await prepare();

    // 存档和基础状态先就绪，界面及绘图模块随后加载，最后启动演奏时钟。
    const code = [
      'storage/save',
      'core/rewards',
      'core/state',
      'audio/hits',
      'audio/preview',
      'audio/ambience',
      'ui/transitions',
      'core/chart-parser',
      'core/judgment',
      'core/session',
      'core/input',
      'render/effects',
      'core/countdown',
      'render/track',
      'render/arcs',
      'render/scene',
      'ui/settlement',
      'ui/partners',
      'ui/song-filter',
      'ui/library',
      'ui/navigation',
      'ui/home',
      'ui/key-editor',
      'ui/settings',
      'ui/opening',
      'core/loop',
    ];
    if (local) code.unshift('generated/offline-charts');
    await Promise.all(code.map(script));

    // 先让界面读取存档，再关闭下载层并开始播放开场动画。
    window.dispatchEvent(new Event('game-ready'));
    document.getElementById('resource-loader').close();
    document.documentElement.classList.remove('booting');
    window.dispatchEvent(new Event('game-start'));
  }

  addEventListener('load', () => boot().catch(showError), { once: true });
})();
