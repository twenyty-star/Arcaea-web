// 曲包导航与列表手势。library.js 先建立选曲页，这里补齐曲包页和演奏时的曲目信息。
const packView = document.createElement('section');
packView.id = 'pack-view';
packView.hidden = true;
packView.innerHTML =
  '<nav><button id="all-songs">全部歌曲</button><span>选择曲包</span></nav><div class="pack-cards"></div>';
document.body.append(packView);

function openPacks() {
  stopPreview();
  home.hidden = true;
  menuEl.hidden = true;
  packView.hidden = false;
  document.getElementById('pagetitle').textContent = '选择曲包';
}

function closePacks() {
  packView.hidden = true;
  openLibrary();
}
const originalOpenLibrary = openLibrary;
openLibrary = function () {
  packView.hidden = true;
  originalOpenLibrary();
};
document.getElementById('all-songs').onclick = () => {
  filter = 'all';
  pack.value = 'all';
  query = '';
  document.getElementById('search').value = '';
  render();
  closePacks();
};
const packCards = packView.querySelector('.pack-cards');
for (const p of PACKS) {
  const songs = catalog.filter((s) => s.set === p.id);
  if (!songs.length) continue;
  const b = document.createElement('button');
  b.className = 'pack-card';
  const im = document.createElement('img');
  im.loading = 'lazy';
  im.decoding = 'async';
  im.src = resourceURL(p.art || songs[0].cover);
  const title = document.createElement('strong');
  title.textContent = p.name;
  const count = document.createElement('span');
  count.textContent = songs.length + ' ALL';
  b.append(im, title, count);
  b.onclick = () => {
    filter = p.id;
    pack.value = p.id;
    query = '';
    document.getElementById('search').value = '';
    render();
    selectSong(songs.find((s) => s.playable) || songs[0], true);
    closePacks();
  };
  packCards.append(b);
}
packCards.addEventListener(
  'wheel',
  (e) => {
    e.preventDefault();
    packCards.scrollBy({ left: e.deltaY, behavior: 'smooth' });
  },
  { passive: false }
);
const backButton = document.createElement('button');
backButton.id = 'navhome';
backButton.textContent = '返回';
document.body.append(backButton);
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
backButton.onclick = $('return').onclick = returnWithDoors;
const hud = document.querySelector('#hud>div:first-child');
const cover = document.createElement('img');
cover.id = 'playing-cover';
hud.prepend(cover);
const artist = document.createElement('small');
artist.id = 'playing-artist';
hud.append(artist);
const oldSelectSong = selectSong;
selectSong = async function (song, preview = false) {
  cover.src = song.cover;
  artist.textContent = song.artist;
  await oldSelectSong(song, preview);
};
cover.src = chosen.cover;
artist.textContent = chosen.artist;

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
