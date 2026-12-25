// 旧版页面切换入口。当前启动清单未加载此文件，开关门转场见 ui/transitions.js 的 shutters。
// 切换时暂时保留新旧两个画面，供过渡动画使用。
let replaying = false;
document.addEventListener(
  'click',
  (e) => {
    const target = e.target.closest('button,.songrow,.pack-card');
    if (
      replaying ||
      !target ||
      !document.startViewTransition ||
      matchMedia('(prefers-reduced-motion: reduce)').matches ||
      document.body.classList.contains('playing') ||
      target.closest('#avatar-picker') ||
      target.matches('#avatar,.songrow,.updates-carousel .previous,.updates-carousel .next')
    )
      return;
    e.preventDefault();
    e.stopImmediatePropagation();
    document.startViewTransition(() => {
      replaying = true;
      try {
        target.click();
      } finally {
        replaying = false;
      }
    });
  },
  true
);
