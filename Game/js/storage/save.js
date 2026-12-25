// 所有玩家存档都通过这里读写。保留旧版键名，升级后可以直接继续游戏。
// 音频和图片属于下载缓存，仍由 downloads.js 单独管理。
const gameSave = (() => {
  'use strict';
  // 浏览器禁用存储或空间不足时，本次打开的页面仍能继续游玩。
  const temporary = new Map();
  function read(key) {
    if (temporary.has(key)) return temporary.get(key);
    try {
      return localStorage.getItem(key);
    } catch {
      return null;
    }
  }

  function write(key, value) {
    const text = String(value);
    try {
      localStorage.setItem(key, text);
      temporary.delete(key);
    } catch {
      temporary.set(key, text);
      console.warn('浏览器无法保存，本次修改只在当前页面有效', key);
    }
  }

  function loadPlayer() {
    // 复制初始数据，避免结算时改变默认值。旧档里的通关记录和技能计数也一并保留。
    const initial = JSON.parse(JSON.stringify(gameSettings.player));
    try {
      const saved = JSON.parse(read('arcaea-player'));
      if (saved && typeof saved === 'object' && !Array.isArray(saved)) {
        return { ...initial, ...saved };
      }
    } catch {
      console.warn('本地玩家存档格式有误，暂时使用初始数据');
    }
    return initial;
  }

  // 不同谱面难度分别记录最高分。结算显示的分差要用更新前的分数。
  const bestKey = (song, level) => 'rhythm_best_' + song + '_' + level;
  // 没打过返回 null。实际打出 0 分时仍要显示评级和未通关标记。
  function playedBest(song, level) {
    const value = read(bestKey(song, level));
    if (value === null || !/^\d+$/.test(value)) return null;
    return Number(value);
  }
  function best(song, level) {
    return playedBest(song, level) ?? 0;
  }
  function recordBest(song, level, score) {
    const previous = best(song, level);
    write(bestKey(song, level), Math.max(previous, score));
    return previous;
  }

  // 旧版把开关和数值都保存成字符串。读取时根据默认值还原类型。
  function option(key) {
    const fallback = gameSettings.options[key];
    const value = read('arcaea-option-' + key);
    if (value === null) return fallback;
    if (typeof fallback === 'boolean') return fallback ? value !== 'false' : value === 'true';
    const number = Number(value);
    return Number.isFinite(number) ? number : fallback;
  }

  return {
    loadPlayer,
    // 按稳定的曲包编号保存，下一次打开浏览器仍能找回这张卡。
    lastPack: () => read('arcaea-last-pack'),
    setLastPack: id => write('arcaea-last-pack', id),
    // 八个字母依次对应八条轨道，不影响已有的玩家和成绩存档。
    readKeys: () => read('arcaea-keybindings'),
    saveKeys: letters => write('arcaea-keybindings', letters),
    savePlayer: player => write('arcaea-player', JSON.stringify(player)),
    best,
    playedBest,
    recordBest,
    option,
    setOption: (key, value) => write('arcaea-option-' + key, value),
    avatar: () => read('arcaea-avatar') || gameSettings.avatar,
    setAvatar: id => write('arcaea-avatar', id),
    visited: () => read('arcaea-start-visited') === '1',
    markVisited: () => write('arcaea-start-visited', '1'),
  };
})();
