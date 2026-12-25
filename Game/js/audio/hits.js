// 网页版把两种短音效各解码一次。每次击打只启动新的播放头，双押可以同时响。
const hitSounds = (() => {
  let context, output;
  const clips = new Map();
  const names = ['tap', 'arc'];
  const path = (name) => resourceURL('assets/audio/' + name + '.wav');
  // 首次使用配置中的默认音量，老玩家继续使用之前的设置。
  const saved = gameSave.option('hitVolume');
  let volume = Math.min(100, Math.max(0, saved)) / 100;

  // 双击 HTML 打开时，浏览器可能禁止读取本地文件。轮流使用预加载的播放器。
  function usePlayers(name) {
    const pool = Array.from({ length: 4 }, () => new Audio(path(name)));
    let next = 0;
    clips.set(name, () => {
      const player = pool[next];
      next = (next + 1) % pool.length;
      player.volume = volume;
      player.currentTime = 0;
      player.play().catch(() => {});
    });
  }

  async function decode(name) {
    try {
      const response = await fetch(path(name));
      if (!response.ok) throw Error(name);
      const buffer = await context.decodeAudioData(await response.arrayBuffer());
      clips.set(name, () => {
        const source = context.createBufferSource();
        source.buffer = buffer;
        source.connect(output);
        source.start();
      });
    } catch {
      // 个别浏览器无法解码时，仍可尝试普通播放器，不阻塞演奏。
      usePlayers(name);
    }
  }

  return {
    get volume() { return volume; },
    set volume(value) {
      volume = value;
      if (output) output.gain.value = value;
    },
    prepare() {
      // 必须在玩家点击开始或继续时唤醒声音，避免手机拦截自动播放。
      if (!context && !clips.size) {
        try {
          if (location.protocol === 'file:' || !window.AudioContext) return names.forEach(usePlayers);
          context = new AudioContext({ latencyHint: 'interactive' });
          output = context.createGain();
          output.gain.value = volume;
          output.connect(context.destination);
          names.forEach(decode);
        } catch {
          names.forEach(usePlayers);
        }
      }
      if (context?.state === 'suspended') context.resume().catch(() => {});
    },
    play(type) {
      if (volume > 0) clips.get(type === 'arc' || type === 'sky' ? 'arc' : 'tap')?.();
    },
  };
})();
