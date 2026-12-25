// 网页和离线生成工具共用这份清单，防止两边少读或多读配置。
const gameConfig = (() => {
  'use strict';
  const files = [
    'songs', 'packs', 'partners', 'menu-assets',
    'partner-layouts', 'updates', 'game-settings', 'rewards',
  ];

  // 每个界面沿用原来的定位方向。只接收这些属性，避免配置误改动画或层级。
  const scenes = {
    home: ['#home .partner', ['right', 'bottom', 'margin-right', 'margin-bottom']],
    selection: ['#avatar-picker #partner-preview', ['left', 'top']],
    result: ['#settlement-art .result-partner', ['left', 'top']],
  };

  // 先生成全部规则，再一次性应用。切换搭档只需更换 data-partner，不用每帧算坐标。
  function layoutCSS({ defaults, partners }) {
    function rule(selector, allowed, values) {
      const lines = [];
      for (const [key, value] of Object.entries(values)) {
        // 允许百分比、像素、视口单位和 calc() 运算，拒绝额外的 CSS 语句。
        if (!allowed.includes(key) || typeof value !== 'string' ||
            !/^[\d.%()+*/ a-z,-]+$/i.test(value) ||
            (typeof CSS !== 'undefined' && !CSS.supports(key, value))) {
          throw Error('partner-layouts.json 中的位置无效 ' + selector + ' ' + key);
        }
        lines.push(key + ': ' + value + ';');
      }
      return selector + ' { ' + lines.join(' ') + ' }';
    }

    const rules = [];
    for (const [scene, [selector, allowed]] of Object.entries(scenes)) {
      // 结算通用规则不能带父元素 ID，否则会盖住下面光的宽屏修正。
      const base = scene === 'result' ? '.result-partner' : selector;
      rules.push(rule(base, allowed, defaults[scene]));
    }
    // 宽屏结算时，光的通用位置仍会被具体形态的专属规则覆盖。
    const wide = rule('.result-partner.hikari', ['left'], defaults.wideHikari);
    rules.push('@media (min-aspect-ratio: 19/10) { ' + wide + ' }');
    for (const [id, layout] of Object.entries(partners)) {
      // 保留 23、23u 等完整编号，不能把觉醒和普通形态合并。
      if (!/^\d+[a-z]*$/.test(id)) throw Error('搭档形态编号无效 ' + id);
      for (const [scene, [selector, allowed]] of Object.entries(scenes)) {
        if (!layout[scene]) continue;
        rules.push(rule(selector + '[data-partner="' + id + '"]', allowed, layout[scene]));
      }
    }
    return rules.join('\n');
  }

  // 供网页和本地生成工具共同检查。错误的轮播 ID 会明确指出，避免点击后才报错。
  function validate(data) {
    const { songs, packs, partners, updates } = data;
    if (!songs.length || !packs.length || !updates.length) throw Error('曲库、曲包和轮播不能为空');
    // 资源目录还包含未开放的头像和 unknown 占位图，只检查玩家可选的形态。
    const { hiddenAvatars: hidden, options, player } = data['game-settings'];
    // 在进入游戏前检查关键数值，避免无效配置参与计分或写入旧档。
    for (const key of ['speed', 'volume', 'hitVolume', 'offset']) {
      if (!Number.isFinite(options[key])) throw Error('game-settings.json 缺少有效数值 ' + key);
    }
    for (const key of ['skill', 'arcSky', 'autoplay', 'timing']) {
      if (typeof options[key] !== 'boolean') throw Error('game-settings.json 开关无效 ' + key);
    }
    if (options.volume < 0 || options.volume > 100 || options.hitVolume < 0 || options.hitVolume > 100 ||
        options.speed < 1 || options.speed > 6 || Math.abs(options.offset) > 500) {
      throw Error('game-settings.json 中的音量、流速或偏移超出设置范围');
    }
    for (const key of ['fragments', 'memory', 'potential']) {
      if (!Number.isFinite(player[key])) throw Error('game-settings.json 初始玩家数据无效 ' + key);
    }
    for (const key of ['clear', 'highScore', 'highScoreBonus', 'firstClear', 'fragmentBase']) {
      if (!Number.isFinite(data.rewards[key])) throw Error('rewards.json 奖励参数无效 ' + key);
    }
    if (data.rewards.fragmentBase <= 0) throw Error('rewards.json 中的残片倍率基数必须大于零');
    if (!data['menu-assets'].avatars.every(id => hidden.includes(id) || partners[parseInt(id, 10)])) {
      throw Error('menu-assets.json 中有缺少资料的搭档');
    }
    for (const { type, id } of updates) {
      const valid = type === 'song' ? songs.some(s => s.id === id)
        : type === 'pack' && packs.some(p => p.id === id && p.art) && songs.some(s => s.set === id);
      if (!valid) throw Error('updates.json 中的推荐项无效 ' + id);
    }
    return layoutCSS(data['partner-layouts']);
  }

  // 同时请求各份 JSON。刷新页面时让浏览器向服务器确认文件是否已更新。
  async function load() {
    const entries = await Promise.all(files.map(async name => {
      const path = 'data/' + name + '.json';
      try {
        const response = await fetch(path, { cache: 'no-cache' });
        if (!response.ok) throw Error('HTTP ' + response.status);
        return [name, await response.json()];
      } catch (error) {
        throw Error(path + ' 读取失败，' + error.message);
      }
    }));
    return Object.fromEntries(entries);
  }

  // 旧脚本仍使用原来的数据名称，所有模块共享同一组歌曲对象。
  function install(data) {
    const style = document.createElement('style');
    style.id = 'partner-layouts';
    style.textContent = validate(data);
    document.head.append(style);
    window.CATALOG = data.songs;
    window.PACKS = data.packs;
    window.PARTNERS = data.partners;
    window.MENU_ASSETS = data['menu-assets'];
    window.gameSettings = data['game-settings'];
    window.homeUpdates = data.updates;
    window.rewardSettings = data.rewards;
  }

  return { files, load, validate, install };
})();

// 只有离线生成工具需要导出模块。浏览器仍按普通脚本顺序加载。
if (typeof module !== 'undefined') module.exports = gameConfig;
