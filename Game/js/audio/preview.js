// 试听使用独立播放器，离开页面或开始演奏时释放音源。
const previewAudio = new Audio();

function stopPreview() {
  previewAudio.pause();
  if (previewAudio.hasAttribute('src')) {
    previewAudio.removeAttribute('src');
    previewAudio.load();
  }
}

function playPreview(song) {
  const path = MENU_ASSETS.clips[song.id];

  // 只允许播放预先下载的短片段，避免选歌时请求完整音轨。
  if (!path?.endsWith('/preview.ogg')) return;
  previewAudio.src = resourceURL(path);
  previewAudio.volume = 0.65;
  previewAudio.loop = true;
  previewAudio.play().catch(() => {});
}
document.addEventListener('visibilitychange', () => {
  if (document.hidden) stopPreview();
});
