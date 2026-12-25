// 开关和音量由存档模块提供，弹窗结构在 index.html。
addEventListener('game-ready', () => {
  const panel = document.getElementById('game-settings');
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
        // 每次打开时读取最新键位，避免改键后还提示默认字母。
        () => '关闭后仅保留地面键<br>' +
          keyMap.letters[4] + ' / ' + keyMap.letters[5] + ' 长按蓝 / 粉蛇线<br>' +
          keyMap.letters[6] + ' / ' + keyMap.letters[7] + ' 点击左 / 右天键',
        'arcSky',
      ],
    ],
    [
      ['音乐音量', '调节演奏音乐的音量', 'volume'],
      ['击打音量', '调节击中音符的声音，设为 0% 可关闭', 'hitVolume'],
      ['偏移校准', '调整判定时间（毫秒）', 'offset'],
    ],
  ];
  // 设置页和演奏页使用同一套默认值和读写方法。
  const save = gameSave.setOption;
  audio.volume = gameSave.option('volume') / 100;
  // 玩法沿用原来的两页，音频和键位分别占一页。标签只绑定一次。
  const showEditor = setupKeyEditor(panel);
  const tabs = panel.querySelectorAll('nav button');
  const grid = panel.querySelector('.options-grid');
  const markers = panel.querySelector('.markers');
  const controls = panel.querySelector('.page-controls');
  let page = 0;
  tabs.forEach((tab, i) => {
    tab.onclick = () => {
      page = [0, 2, 3][i];
      render();
    };
  });

  const render = () => {
    const editing = page === 3;
    tabs.forEach((tab, i) => {
      tab.setAttribute('aria-pressed', String(i === (page < 2 ? 0 : page - 1)));
    });
    showEditor(editing);
    grid.hidden = markers.hidden = controls.hidden = editing;
    if (editing) return;
    markers.textContent = page === 2 ? '◆' : page ? '◇ ◆' : '◆ ◇';
    grid.replaceChildren();
    for (const [title, help, key] of pages[page]) {
      const item = document.createElement('article');
      if (key === 'arcSky') item.className = 'chart-option';
      const description = typeof help === 'function' ? help() : help;
      item.innerHTML = '<strong>' + title + '</strong><div>' + description + '</div><label></label>';
      grid.append(item);
      const controls = item.querySelector('label');
      // 两种音量共用步长和上下限，分别保存在浏览器里。
      const isVolume = key === 'volume' || key === 'hitVolume';
      if (isVolume || key === 'speed' || key === 'offset') {
        const value = isVolume
          ? Math.round((key === 'volume' ? audio.volume : hitSounds.volume) * 100)
          : gameSave.option(key);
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
        const enabled = gameSave.option(key);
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
