// 只在这里绑定页面导航，避免不同脚本重复覆盖同一个按钮。
$('pause').onclick = () => (state === 'paused' ? resume() : pause());
$('homeoptions').onclick = () => $('options2').click();
home.querySelector('.globe-entry').onclick = () => openPacks();

// 横向曲包栏只创建一次，返回时刷新进度和上次进入的标记。
const packCards = packView.querySelector('.pack-cards');
const packEntries = new Map();

// 先按歌曲自己的 set 分组，曲包切换时不用再遍历整座曲库。
const packSongs = new Map();
for (const song of catalog) {
  if (!packSongs.has(song.set)) packSongs.set(song.set, []);
  packSongs.get(song.set).push(song);
}

// 只在真正进入曲包时写入记录。拖动、悬停和临时筛选都不会改变上次选择。
function enterPack(id, songs) {
  gameSave.setLastPack(id);
  filter = pack.value = id;
  query = $('search').value = '';
  if (id === 'all') {
    render();
  } else {
    // 优先选中包内可以直接演奏的歌曲，只有试听时显示第一首。
    selectSong(songs.find(song => song.playable) || songs[0], true);
  }
  openLibrary();
}

// 小卡用于完整曲库与单曲收藏。大卡保留原画的上下切角，数据单独叠在上面。
function addPackCard(info, songs, host = packCards) {
  const compact = host === packCards;
  const button = document.createElement('button');
  button.className = compact ? 'pack-shortcut' : 'pack-card';
  button.dataset.pack = info.id;
  button.setAttribute('aria-label', info.name);
  if (info.id === 'all') button.id = 'all-songs';
  const frame = document.createElement('span');
  frame.className = 'pack-face';
  const outer = document.createElement('span');
  outer.className = 'pack-frame';
  outer.append(frame);
  const art = new Image();
  art.alt = '';
  art.loading = 'lazy';
  art.decoding = 'async';
  frame.append(art);

  // 部分封面已经印有标题。若加载失败，显示配置里的名称，仍可点击进入。
  const name = document.createElement('strong');
  name.textContent = info.name;
  name.hidden = !!info.printedTitle;
  if (info.name.length > 16) name.style.fontSize = '0.77em';
  art.onerror = () => {
    art.hidden = true;
    name.hidden = false;
  };
  art.src = resourceURL(info.art || songs[0].cover);
  frame.append(name);
  if (info.id === 'base') {
    const subtitle = document.createElement('small');
    subtitle.textContent = 'Free to Play Songs';
    frame.append(subtitle);
  }
  if (info.cutout) frame.classList.add('cutout');

  const stats = document.createElement('span');
  stats.className = 'pack-stats';
  stats.innerHTML = '<span><b>0</b>FR/PM</span><span><b>0</b>CLR</span><span><b></b>ALL</span>';
  const [full, clear, total] = stats.querySelectorAll('b');
  total.textContent = songs.length;
  // 小卡留出整幅封面，统计可通过悬停查看。
  if (!compact) frame.append(stats);
  button.append(outer);
  button.onclick = () => enterPack(info.id, songs);
  host.append(button);
  packEntries.set(info.id, { button, songs, full, clear });
}

// 分类牌本身始终保留，只收放它右边的一组卡片。所有卡片复用原来的点击和存档逻辑。
function addPackGroup(label, members) {
  const divider = document.createElement('button');
  divider.className = 'pack-group';
  divider.textContent = label;
  const arrow = document.createElement('i');
  arrow.setAttribute('aria-hidden', 'true');
  arrow.textContent = '▷';
  divider.append(arrow);

  const tray = document.createElement('div');
  tray.className = 'pack-members';
  tray.id = 'pack-members-' + members[0].id;
  tray.style.setProperty('--count', members.length);
  divider.setAttribute('aria-controls', tray.id);
  divider.setAttribute('aria-expanded', 'true');
  divider.setAttribute('aria-label', label);
  divider.onclick = () => setGroupOpen(tray, tray.inert);
  packCards.append(divider, tray);
  for (const member of members) {
    addPackCard(member, packSongs.get(member.id), tray);
  }
}

function setGroupOpen(tray, expanded) {
  // 动画还没结束时也能再次点击。收起的卡片不响应键盘或触摸。
  tray.inert = !expanded;
  tray.previousElementSibling.setAttribute('aria-expanded', String(expanded));
}

// 曲库入口用已有的曲绘，避免额外下载一张新背景。
const libraryArt = catalog.find(song => song.id === 'last')?.cover || catalog[0].cover;
addPackCard({ id: 'all', name: 'Music Library', art: libraryArt }, catalog);

// 先展示基础曲包和剧情，再展示支线、联动与其他作品。新增分类会自动排到最后。
const groupOrder = ['Free', 'Story', 'Story II', 'Side Story', 'Collaboration', 'Variety'];
const packGroups = new Map(groupOrder.map(group => [group, []]));
for (const info of PACKS) {
  const songs = packSongs.get(info.id);
  if (!songs) continue;
  if (info.id === 'single') {
    addPackCard(info, songs);
    continue;
  }
  const group = info.group || 'Other';
  if (!packGroups.has(group)) packGroups.set(group, []);
  packGroups.get(group).push(info);
}
for (const [group, members] of packGroups) {
  if (!members.length) continue;
  addPackGroup(group, members);
}

// 同一首歌即使多个难度通关也只计一次。旧档没有全连记录时不按分数猜测。
function refreshPackProgress({ button, songs, full, clear }) {
  let fullCount = 0;
  let clearCount = 0;
  for (const song of songs) {
    if (player.fullRecalls?.[song.id]) fullCount++;
    if (song.difficulties.some(d => player.clears?.[song.id + '_' + d.ratingClass])) clearCount++;
  }
  full.textContent = fullCount;
  clear.textContent = clearCount;
  button.title = button.getAttribute('aria-label') + ' · 全连 ' + fullCount +
    ' · 通关 ' + clearCount + ' · 共 ' + songs.length + ' 曲';
}

function openPacks() {
  stopPreview();
  home.hidden = menuEl.hidden = true;
  packView.hidden = false;
  $('pagetitle').textContent = '选择一首歌曲';

  // 用曲包 ID 寻找上次选择，不依赖列表顺序。初次进入时以基础包为中心。
  const previous = packEntries.get(gameSave.lastPack());
  for (const entry of packEntries.values()) {
    refreshPackProgress(entry);
    if (entry === previous) entry.button.setAttribute('aria-current', 'true');
    else entry.button.removeAttribute('aria-current');
  }
  const target = previous || packEntries.get('base') || packEntries.get('all');
  // 从首页推荐进入时，目标可能在收起的分类里，先展开该组再定位。
  const tray = target.button.closest('.pack-members');
  packCards.classList.add('restoring');
  if (tray?.inert) setGroupOpen(tray, true);
  // 卡片现在嵌套在分类里，用屏幕上的相对位置计算差值，避开父元素坐标变化。
  const card = target.button.getBoundingClientRect();
  const view = packCards.getBoundingClientRect();
  packCards.scrollLeft += card.left - view.left + (card.width - view.width) / 2;
  packCards.classList.remove('restoring');
}

packCards.addEventListener('wheel', event => {
  // 触控板原生横向滑动不拦截，普通鼠标滚轮才转成横向移动。
  if (Math.abs(event.deltaX) > Math.abs(event.deltaY) || event.ctrlKey) return;
  event.preventDefault();
  packCards.scrollBy({ left: event.deltaY, behavior: shutters.reduced() ? 'instant' : 'smooth' });
}, { passive: false });

const backButton = $('navhome');
// 每次只退一层。把换页放在门板完全合拢之后，避免露出下一页或连续退两次。
function returnOneLevel() {
  if (state === 'result' || state === 'paused') {
    menu();
    openLibrary();
  } else if (!packView.hidden) {
    packView.hidden = true;
    openHome();
  } else if (!menuEl.hidden) {
    openPacks();
  }
}
function returnWithDoors() {
  const gate = shutters.create('返回上一页');
  gate.classList.add('back-gate');
  return shutters.transition(gate, returnOneLevel);
}
$('pack-link').onclick = backButton.onclick = $('return').onclick = returnWithDoors;


// 从主页开始游戏时先显示曲包列表。
document.getElementById('openlibrary').onclick = openPacks;
document.querySelector('[data-panel=World]').onclick = openPacks;

// 横向用于曲包，纵向用于曲目。真实滚动到边界后才通过 CSS 变量模拟回弹。
function elasticScroll(view, horizontal) {
  const axis = horizontal ? 'scrollLeft' : 'scrollTop';
  const point = horizontal ? 'clientX' : 'clientY';
  let drag,
    frame,
    offset = 0,
    velocity = 0,
    suppress = false,
    timer;
  function move(position) {
    view[axis] = position;
    const limit = horizontal
      ? view.scrollWidth - view.clientWidth
      : view.scrollHeight - view.clientHeight;
    const excess = position - Math.max(0, Math.min(position, limit));
    offset = -Math.sign(excess) * Math.min(70, Math.sqrt(Math.abs(excess)) * 4);
    view.style.setProperty('--pull', offset + 'px');
    if (!horizontal) showBar();
  }

  function showBar() {
    const bar = view.parentElement;
    const ratio = view.clientHeight / view.scrollHeight;
    bar.style.setProperty('--thumb', Math.max(4, 100 * ratio) + '%');
    bar.style.setProperty(
      '--thumb-top',
      ((100 - Math.max(4, 100 * ratio)) * view.scrollTop) /
        Math.max(1, view.scrollHeight - view.clientHeight) +
        '%'
    );
    bar.classList.add('scrolling');
    clearTimeout(timer);
    timer = setTimeout(() => bar.classList.remove('scrolling'), 550);
  }

  function settle() {
    if (Math.abs(offset) > 0.4) {
      offset *= 0.77;
      view.style.setProperty('--pull', offset + 'px');
      velocity = 0;
    } else {
      offset = 0;
      view.style.setProperty('--pull', '0px');
      velocity *= 0.91;
      if (Math.abs(velocity) < 0.5) return;
      move(view[axis] + velocity);
    }
    frame = requestAnimationFrame(settle);
  }
  view.addEventListener('dragstart', (e) => e.preventDefault());
  view.addEventListener('pointerdown', (e) => {
    if (e.pointerType !== 'mouse' || e.button !== 0) return;
    cancelAnimationFrame(frame);
    suppress = false;
    velocity = 0;
    drag = {
      id: e.pointerId,
      start: e[point],
      last: e[point],
      time: e.timeStamp,
      scroll: view[axis],
    };
  });
  window.addEventListener('pointermove', (e) => {
    if (e.pointerId !== drag?.id) return;
    const delta = drag.start - e[point];
    if (!suppress && Math.abs(delta) < 5) return;
    suppress = true;
    view.setPointerCapture(e.pointerId);
    velocity = Math.max(
      -70,
      Math.min(70, ((drag.last - e[point]) * 16) / Math.max(8, e.timeStamp - drag.time))
    );
    drag.last = e[point];
    drag.time = e.timeStamp;
    move(drag.scroll + delta);
  });
  function end(e) {
    if (!drag || (e.pointerId != null && e.pointerId !== drag.id)) return;
    if (e.timeStamp - drag.time > 90) velocity = 0;
    drag = null;
    settle();
  }
  for (const type of ['pointerup', 'pointercancel', 'blur']) window.addEventListener(type, end);
  view.addEventListener(
    'click',
    (e) => {
      if (suppress && e.detail) {
        e.stopImmediatePropagation();
        e.preventDefault();
        suppress = false;
      }
    },
    true
  );
  if (!horizontal) view.addEventListener('scroll', showBar, { passive: true });
}
elasticScroll(packCards, true);
elasticScroll(document.getElementById('songlist'), false);
