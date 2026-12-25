// 提前创建绘制所需的贴图和画布，供轨道、击打特效和倒计时复用。
function sprite(name) {
  const img = new Image();
  img.src = resourceURL('assets/img/' + name + '.png');
  return img;
}
const floorArt = sprite('track'),
  lineArt = sprite('track_critical_line'),
  touchArt = sprite('touch_effect');
const verdictArt = {
  PURE: sprite('hit_pure'),
  FAR: sprite('hit_far'),
  LOST: sprite('hit_lost'),
};
const flashes = [],
  floorCache = document.createElement('canvas');

const tapFlashArt = sprite('note_light');

function drawTapFlash(x, y, t, kind) {
  const size = Math.min(H * 0.49, W * 0.28);
  const frame = Math.min(15, Math.floor(t * 16));
  if (tapFlashArt.naturalWidth) {
    ctx.drawImage(
      tapFlashArt,
      (frame % 4) * 256,
      Math.floor(frame / 4) * 256,
      256,
      256,
      x - size / 2,
      y - size / 2,
      size,
      size
    );
  }
  const label = verdictArt[kind],
    width = size * 0.32;
  if (label.naturalWidth)
    ctx.drawImage(label, x - width / 2, y - size * 0.27 - width / 2, width, width);
}

function drawFlashes(now) {
  while (flashes.length && now - flashes[0].at > 400) flashes.shift();
  for (const { kind, lane, at, type, x: px, y: py } of flashes) {
    const t = (now - at) / 400,
      [x, y] = point(lane, 0, py, px),
      size = H * (0.12 + 0.06 * t);
    ctx.save();
    ctx.globalAlpha = 1 - t * t;
    if (type === 'arc') {
      // 每个判定点都计分，光效跟随当前接触位置，避免沿旧位置拖尾。
      ctx.globalAlpha = Math.max(0, 1 - Math.max(0, t)) ** 1.5;
      const label = verdictArt[kind],
        w = trackSpan() * 0.103;
      if (label.naturalWidth)
        ctx.drawImage(label, x - w / 2, y - H * (0.158 + 0.043 * t) - w / 2, w, w);
      ctx.restore();
      continue;
    }
    if ((type === 'tap' || type === 'sky') && kind !== 'LOST') {
      drawTapFlash(x, y, Math.max(0, t), kind);
      ctx.restore();
      continue;
    }
    if (kind !== 'LOST') {
      const glow = ctx.createRadialGradient(x, y, 0, x, y, size / 2);
      glow.addColorStop(0, 'white');
      glow.addColorStop(0.12, '#fbddff');
      glow.addColorStop(0.35, '#cf76e8aa');
      glow.addColorStop(1, '#c876de00');
      ctx.fillStyle = glow;
      ctx.fillRect(x - size / 2, y - size / 2, size, size);
      const frame = Math.min(11, Math.floor(t * 12));
      if (touchArt.naturalWidth)
        ctx.drawImage(
          touchArt,
          (frame % 4) * 128,
          Math.floor(frame / 4) * 128,
          128,
          128,
          x - size / 2,
          y - size / 2,
          size,
          size
        );
    }
    if (verdictArt[kind].naturalWidth)
      ctx.drawImage(
        verdictArt[kind],
        x - W * 0.042,
        y - H * (0.24 + 0.025 * t),
        W * 0.084,
        W * 0.08
      );
    ctx.restore();
  }
}
