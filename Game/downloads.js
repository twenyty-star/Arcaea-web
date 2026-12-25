(() => {
  'use strict';
  const panel = document.getElementById('resource-loader');
  const part = (name) => panel.querySelector('.dl-' + name);
  const retry = document.getElementById('dl-retry');
  const local = location.protocol === 'file:';
  const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
  const media = new Map(),
    urls = new Map();
  const types = {
    png: 'image/png',
    jpg: 'image/jpeg',
    jpeg: 'image/jpeg',
    svg: 'image/svg+xml',
    ogg: 'audio/ogg',
    wav: 'audio/wav',
    ttf: 'font/ttf',
    otf: 'font/otf',
  };
  for (let i = 0; i < 48; i++) {
    const star = document.createElement('i');
    star.style.cssText =
      'left:' +
      Math.random() * 100 +
      '%;top:' +
      Math.random() * 100 +
      '%;--lag:-' +
      Math.random() * 6 +
      's;--size:' +
      (2 + Math.random() * 11) +
      'px';
    part('stars').append(star);
  }
  // 资源包按字节区间索引。首次使用时才为单个文件创建 Blob URL，后续直接复用。
  window.resourceURL = (path) => {
    if (!media.has(path)) return path;
    if (!urls.has(path)) {
      const [blob, offset, size] = media.get(path);
      const type = types[path.split('.').pop()] || 'application/octet-stream';
      urls.set(path, URL.createObjectURL(blob.slice(offset, offset + size, type)));
    }
    return urls.get(path);
  };

  // 一条记录可能对应多个内容相同的路径，偏移量只按文件大小累加一次。
  function register(group, blob) {
    let offset = 0;
    for (const [size, ...paths] of group.items) {
      for (const path of paths) media.set(path, [blob, offset, size]);
      offset += size;
    }
  }

  // HTTP 下也能用 IndexedDB。若无法写入，仍允许本次会话使用已下载的数据。
  let db,
    volatile = false;
  async function database() {
    if (local) return;
    try {
      db = await new Promise((resolve, reject) => {
        const req = indexedDB.open('rhythm-downloads', 1);
        req.onupgradeneeded = () => req.result.createObjectStore('files');
        req.onsuccess = () => resolve(req.result);
        req.onblocked = () => reject(Error('Browser storage unavailable'));
        req.onerror = () => reject(req.error);
      });
      db.onversionchange = () => {
        db.close();
        db = null;
        volatile = true;
      };
    } catch {
      volatile = true;
    }
  }

  function record(key, blob) {
    return new Promise((resolve, reject) => {
      if (!db) return resolve();
      const tx = db.transaction('files', blob ? 'readwrite' : 'readonly');
      const store = tx.objectStore('files');
      const request = blob ? store.put(blob, key) : store.get(key);
      tx.oncomplete = () => resolve(request.result);
      tx.onabort = () => reject(tx.error);
    });
  }

  async function getSaved(task) {
    try {
      const blob = await record(task.key);
      if (blob && blob.size === task.size) return blob;
    } catch {
      volatile = true;
    }
  }

  async function save(task, blob) {
    if (volatile) return blob;
    try {
      await record(task.key, blob);
      // 优先读回已落盘的 Blob，减少对下载过程中内存数据的引用。
      return (await getSaved(task)) || blob;
    } catch {
      volatile = true;
      return blob;
    }
  }

  // 按字节汇总进度。每个任务只记录最大已收字节，重试时不会重复计数。
  function progress(total) {
    const amounts = new Map();
    let value = 0,
      frame;
    function paint(done = false) {
      const rate = done ? 100 : Math.min(99.9, Math.floor((1000 * value) / total) / 10);
      panel.style.setProperty('--ratio', rate + '%');
      part('rail').setAttribute('aria-valuenow', rate);
      part('percent').textContent = rate.toFixed(done ? 0 : 1) + '%';
      const digits = total < 10000000 ? 2 : 1;
      part('size').textContent =
        (value / 1e6).toFixed(digits) + ' / ' + (total / 1e6).toFixed(digits) + ' MB';
      frame = 0;
    }
    paint();
    return {
      update(task, n) {
        const next = Math.max(amounts.get(task) || 0, Math.min(task.size, n));
        value += next - (amounts.get(task) || 0);
        amounts.set(task, next);
        if (!frame) frame = requestAnimationFrame(() => paint());
      },
      finish() {
        cancelAnimationFrame(frame);
        value = total;
        paint(true);
      },
      stop() {
        cancelAnimationFrame(frame);
      },
    };
  }

  // 超时按两次收到数据之间的间隔计算，慢速下载只要持续收到数据就会继续。
  async function fetchBlob(path, size, signal, report) {
    const control = new AbortController();
    const abort = () => control.abort();
    if (signal.aborted) throw new DOMException('Cancelled', 'AbortError');
    signal.addEventListener('abort', abort, { once: true });
    let timer;
    const reset = () => {
      clearTimeout(timer);
      timer = setTimeout(abort, 35000);
    };
    try {
      reset();
      const response = await fetch(path, { signal: control.signal, cache: 'no-store' });
      if (!response.ok)
        throw Object.assign(Error(path + ' HTTP ' + response.status), {
          status: response.status,
        });
      let blob;
      if (response.body) {
        const reader = response.body.getReader(),
          chunks = [];
        let n = 0;
        for (;;) {
          const { value, done } = await reader.read();
          if (done) break;
          reset();
          n += value.byteLength;
          chunks.push(value);
          report(n);
        }
        blob = new Blob(chunks);
      } else blob = await response.blob();
      if (blob.size !== size)
        throw Error('文件不完整 ' + path + ' (' + blob.size + '/' + size + ')');
      return blob;
    } finally {
      clearTimeout(timer);
      signal.removeEventListener('abort', abort);
    }
  }
  let looseFiles = false;
  async function receive(task, signal, report) {
    if (!task.items) return fetchBlob(task.path, task.size, signal, report);
    if (!looseFiles) {
      try {
        return await fetchBlob('game-packs/' + task.hash + '.bin', task.size, signal, report);
      } catch (err) {
        if (err.status !== 404) throw err;
        looseFiles = true;
      }
    }
    // 普通静态服务器可能只有散文件。包返回 404 才改用原文件，仍按清单顺序拼接。
    const chunks = [];
    let n = 0;
    for (const [size, path] of task.items) {
      chunks.push(await fetchBlob(path, size, signal, (v) => report(n + v)));
      n += size;
    }
    return new Blob(chunks);
  }

  // 读缓存 → 下载并校验 → 保存。取消和 404 直接交给队列处理，其余错误最多重试两次。
  async function loadTask(task, signal, indicator) {
    const saved = await getSaved(task);
    if (saved) return saved;
    // 只有启动资源需要在屏幕上报告下载进度。
    const report = (bytes) => indicator?.update(task, bytes);
    const attempts = 3;
    for (let attempt = 1; attempt <= attempts; attempt++) {
      let blob;
      try {
        blob = await receive(task, signal, report);
      } catch (err) {
        if (signal.aborted || attempt === attempts || err.status === 404) throw err;
        await pause(700 * attempt);
        continue;
      }
      if (signal.aborted) return;
      return save(task, blob);
    }
  }

  // 启动资源较多，限制同时下载的数量，并允许保留已完成的部分后重试。
  async function transfer(tasks) {
    const indicator = progress(tasks.reduce((n, t) => n + t.size, 0));
    let controller = new AbortController(),
      signal = controller.signal;
    let loaded = 0;
    const status = () => {
      part('note').textContent = volatile
        ? '浏览器存储空间不足或不可用，本次未完整缓存'
        : '资源包　' + loaded + ' / ' + tasks.length + '　·　自动保存进度';
    };
    status();
    let error;

    // 多个任务共享同一个队列。任一任务失败会中止本轮，手动重试只取未完成的任务。
    async function worker(queue) {
      while (queue.length && !signal.aborted) {
        const task = queue.shift();
        try {
          const blob = await loadTask(task, signal, indicator);
          if (signal.aborted) return;
          task.ready(blob);
          task.complete = true;
          indicator.update(task, task.size);
          loaded++;
          status();
        } catch (err) {
          if (!signal.aborted) {
            error = err;
            controller.abort();
          }
          return;
        }
      }
    }
    try {
      while (loaded < tasks.length) {
        const queue = tasks.filter((t) => !t.complete);
        await Promise.all(
          Array.from({ length: Math.min(4, queue.length) }, () => worker(queue))
        );
        if (!error) break;
        console.error('Resource download:', error);
        part('heading').textContent = '下载中断';
        part('note').textContent = '请检查网络后重试，已完成的部分会保留';
        retry.hidden = false;
        await new Promise((resolve) => {
          retry.onclick = resolve;
        });
        retry.hidden = true;
        error = null;
        controller = new AbortController();
        signal = controller.signal;
        part('heading').textContent = '正在下载必要资源';
        status();
      }
      indicator.finish();
      await pause(220);
    } finally {
      indicator.stop();
    }
  }

  let playingURL, playingPath;

  // 完整音频按歌曲复用，谱面按难度独立缓存。本地双击打开时使用内嵌谱面。
  window.downloadChart = async (song, level) => {
    const prefix = 'assets/songs/' + song.dir + '/';
    const track = prefix + 'base.ogg',
      chart = prefix + level + '.aff';
    if (local)
      return { url: track, text: window.offlineCharts[song.dir + '/' + level + '.aff'] };
    // 整首音乐和所选难度的谱面并行读取。复用启动时的缓存、大小校验和重试逻辑。
    const controller = new AbortController();
    const read = (path) => {
      const [size, hash] = gameManifest.songs[path];
      return loadTask({ path, size, key: 'song-' + hash }, controller.signal);
    };
    let music, text;
    try {
      // 同一首歌切换难度时，保留当前音乐地址，只需取新谱面。
      [music, text] = await Promise.all([
        playingPath === track ? null : read(track),
        read(chart).then((blob) => blob.text()),
      ]);
    } catch (error) {
      controller.abort();
      throw error;
    }
    if (!text.includes('timing(')) throw Error('谱面格式错误');
    if (playingPath !== track) {
      if (playingURL) URL.revokeObjectURL(playingURL);
      playingURL = URL.createObjectURL(music.slice(0, music.size, 'audio/ogg'));
      playingPath = track;
    }
    return { url: playingURL, text };
  };

  // 先把样式中的图片和字体路径替换为已下载的地址，再启用样式，避免重复请求。
  function enableStyles() {
    const adapt = (rules) => {
      for (const rule of rules) {
        if (rule.cssRules) adapt(rule.cssRules);
        if (!rule.style) continue;
        for (const name of [
          'background-image',
          'src',
          'content',
          'mask-image',
          '--art',
          '--badge',
        ]) {
          const value = rule.style.getPropertyValue(name);
          if (!value.includes('url(')) continue;
          const next = value.replace(/url\(["']?([^"')]+)["']?\)/g, (all, path) =>
            media.has(path) ? 'url("' + resourceURL(path) + '")' : all
          );
          if (next !== value)
            rule.style.setProperty(name, next, rule.style.getPropertyPriority(name));
        }
      }
    };
    for (const link of document.querySelectorAll('[data-game-style]')) {
      if (!local && link.sheet) adapt(link.sheet.cssRules);
      link.media = 'all';
    }
  }

  // 脚本可并行获取，必须按插入顺序执行。后续文件依赖前面声明的全局函数和变量。
  function script(file) {
    return new Promise((resolve, reject) => {
      const el = document.createElement('script');
      el.src = file + '.js?v=recall2';
      el.async = false;
      el.onload = resolve;
      el.onerror = () => reject(Error('脚本无法加载 ' + file));
      document.head.append(el);
    });
  }

  async function boot() {
    if (!local) {
      await database();
      const tasks = gameManifest.groups.map((group) => ({
        ...group,
        key: group.hash,
        ready: (blob) => register(group, blob),
      }));
      await transfer(tasks);
    }
    part('note').textContent = '正在准备游戏';
    enableStyles();
    const code = [
      'catalog',
      'rewards',
      'settlement',
      'game',
      'menu-assets',
      'partner-data',
      'menu',
      'packs',
      'song-filter',
    ];
    if (local) code.push('offline-charts');
    code.push('library', 'home-interactions', 'polish', 'opening');
    await Promise.all(code.map(script));

    // game-ready 组装页面，等下载弹窗关闭后再用 game-start 触发开场与音频。
    window.dispatchEvent(new Event('game-ready'));
    panel.close();
    document.documentElement.classList.remove('booting');
    window.dispatchEvent(new Event('game-start'));
  }
  addEventListener(
    'load',
    () =>
      boot().catch((err) => {
        console.error(err);
        part('heading').textContent = '资源准备失败';
        part('note').textContent = '请刷新后重试';
        retry.hidden = false;
        retry.onclick = () => location.reload();
      }),
    { once: true }
  );
})();
