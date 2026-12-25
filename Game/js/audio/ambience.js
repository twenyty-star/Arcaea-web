// 根据主菜单、曲库和结算状态切换背景音乐。
const ambience = new Audio();
ambience.volume = 0.45;
let ambienceTrack = '';
let resultCue = null;
let resultTrack = '';

// 根据场景切换背景音乐。结算音效有自己的播放时机。
function syncAmbience() {
  if (state !== 'result') {
    resultTrack = '';
    if (resultCue) resultCue.pause();
    resultCue = null;
  }
  const track = document.querySelector('#opening-screen[open]')
    ? 'title_konzetsu'
    : state === 'result'
      ? resultTrack
      : state === 'menu' && !home.hidden
        ? 'mainmenu_core'
        : '';
  if (track !== ambienceTrack) {
    ambience.pause();
    ambienceTrack = track;
    ambience.loop = false;
    if (track) ambience.src = resourceURL('assets/audio/bgm/' + track + '_full.ogg');
  }
  if (track && ambience.paused)
    return ambience.play().then(
      () => true,
      (error) => (error.name === 'NotAllowedError' ? false : null)
    );
  return Promise.resolve(Boolean(track));
}

ambience.addEventListener('ended', () => {
  if (!ambienceTrack || !ambience.ended) return;
  ambience.src = resourceURL('assets/audio/bgm/' + ambienceTrack + '_loop.ogg');
  ambience.loop = true;
  ambience.play().catch(() => {});
});

function playResultCue(track) {
  const cue = new Audio(resourceURL('assets/audio/grade_appear.wav'));
  resultCue = cue;
  cue.volume = 0.45;
  const next = () => {
    if (resultCue !== cue || state !== 'result') return;
    resultCue = null;
    resultTrack = track + '_core';
    syncAmbience();
  };
  cue.addEventListener('ended', next, { once: true });
  cue.play().catch(next);
}

addEventListener('game-start', () => {
  const observer = new MutationObserver(syncAmbience);
  observer.observe(home, { attributes: true, attributeFilter: ['hidden'] });
  observer.observe(document.body, { attributes: true, attributeFilter: ['class'] });
  document.addEventListener('click', syncAmbience);
  document.addEventListener('keydown', syncAmbience);
  syncAmbience();
});
