// 根据玩家选择的条件排序和分组，保留原始歌曲列表。
﻿let sortKey = '难度',
  descending = false,
  groupKey = '曲包';

function songSortValue(song) {
  switch (sortKey) {
    case '标题':
      return song.title_localized.en;
    case '作曲家':
      return song.artist;
    case '日期':
      return song.date;
    default:
      return song.difficulties.find((d) => d.ratingClass === level)?.rating ?? 99;
  }
}

function compareSongGroups(a, b) {
  if (groupKey === '游戏版本')
    return (a.version || '').localeCompare(b.version || '', undefined, { numeric: true });
  if (groupKey === '曲包') return (a.set || '').localeCompare(b.set || '');
  return 0;
}

// 升降序只作用于组内。版本号按数字比较，避免把 10 排在 2 前面。
function orderSongs(list) {
  list.sort((a, b) => {
    const group = compareSongGroups(a, b);
    if (group) return group;
    const x = songSortValue(a);
    const y = songSortValue(b);
    const order = typeof x === 'number' ? x - y : String(x).localeCompare(String(y));
    return descending ? -order : order;
  });
}

function setupSongFilter() {
  const trigger = document.createElement('button'),
    panel = document.createElement('dialog');
  trigger.id = 'filter-trigger';
  trigger.setAttribute('aria-label', '搜索、分类与排序');
  menuEl.append(trigger);
  panel.id = 'filter-panel';
  panel.innerHTML =
    '<input id="search" aria-label="搜索曲名或作曲家" placeholder="搜索">' +
    '<div class="filter-head">排序方式　　　　　分类方式</div>' +
    '<section>' +
    '<div></div>' +
    '<div></div></section>' +
    '<footer>' +
    '<button class="direction" aria-label="切换排序方向"></button>' +
    '<button class="reset">重置</button>' +
    '<button class="done">完成</button></footer>';
  document.body.append(panel);
  const groups = panel.querySelectorAll('section div');
  function sync() {
    trigger.innerHTML = '<span>' + sortKey + '</span><span>' + groupKey + '</span>';
    panel
      .querySelectorAll('section button')
      .forEach((b) =>
        b.setAttribute('aria-pressed', b.textContent === sortKey || b.textContent === groupKey)
      );
    panel.querySelector('.direction').style.backgroundImage =
      "url('" +
      resourceURL(
        'assets/layouts/songselect/songfilter-sort-by-' +
          (descending ? 'descend' : 'ascend') +
          '.png'
      ) +
      "')";
  }
  for (const [i, items] of [
    ['标题', '难度', '日期', '作曲家'],
    ['曲包', '游戏版本', '可演奏歌曲'],
  ].entries()) {
    for (const label of items) {
      const b = document.createElement('button');
      b.textContent = label;
      groups[i].append(b);
      b.onclick = () => {
        if (i === 0) sortKey = label;
        else {
          groupKey = label;
          filter = label === '可演奏歌曲' ? 'playable' : 'all';
          pack.value = filter;
        }
        sync();
        render();
      };
    }
  }
  trigger.onclick = () => {
    if (filter === 'playable') groupKey = '可演奏歌曲';
    else if (groupKey === '可演奏歌曲') groupKey = '曲包';
    sync();
    panel.showModal();
  };
  panel.querySelector('.done').onclick = () => panel.close();
  panel.onclick = (e) => {
    if (
      e.target === panel &&
      (e.clientX < panel.offsetLeft || e.clientX > panel.offsetLeft + panel.offsetWidth)
    )
      panel.close();
  };
  panel.querySelector('.direction').onclick = () => {
    descending = !descending;
    sync();
    render();
  };
  panel.querySelector('.reset').onclick = () => {
    sortKey = '难度';
    descending = false;
    groupKey = '曲包';
    filter = pack.value = 'all';
    query = panel.querySelector('input').value = '';
    sync();
    render();
  };
  sync();
}
