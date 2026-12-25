// 舞台背景、轨道和音符共用同一套屏幕坐标。
function drawSceneBackground() {
  ctx.clearRect(0, 0, W, H);
  const sceneBg = state === 'menu' ? bg : playBackground;
  if (sceneBg.naturalWidth) {
    const scale = Math.max(W / sceneBg.width, H / sceneBg.height);
    ctx.drawImage(
      sceneBg,
      (W - scale * sceneBg.width) / 2,
      (H - scale * sceneBg.height) / 2,
      scale * sceneBg.width,
      scale * sceneBg.height
    );
  }
  ctx.fillStyle = state === 'menu' ? 'rgba(20,14,36,.69)' : 'rgba(255,255,255,.08)';
  ctx.fillRect(0, 0, W, H);
  if (state === 'menu') {
    let g = ctx.createLinearGradient(0, 0, W, 0);
    g.addColorStop(0, '#171323ee');
    g.addColorStop(1, '#17132311');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
    // 加载失败时 complete 也会为真。缺少曲绘只跳过这张图，不能影响演奏画布。
    if (!jacket.complete || !jacket.naturalWidth) return;

    ctx.save();
    try {
      ctx.translate(W * 0.73, H * 0.48);
      ctx.rotate(-0.18);
      ctx.globalAlpha = 0.5;
      ctx.drawImage(jacket, -H * 0.23, -H * 0.23, H * 0.46, H * 0.46);
    } finally {
      // 菜单与演奏共用同一个画布，即使绘制中断也必须还原坐标和透明度。
      ctx.restore();
    }
  }
}

// 地面、天空和阴影共用同一个消失点。
const trackSpan = () => Math.min(0.835 * W, 1.49 * H);
const horizon = () => 10700 / speed;
const depthAt = (dt) => 1 / Math.max(0.32, 1 + (dt * speed) / 1600);

// 将轨道编号、距判定时间和高度映射到屏幕，触摸选轨也使用这套投影。
function point(lane, dt, y = 0, x = null) {
  const z = depthAt(dt),
    sky = x !== null;
  const dx = sky ? (x - 0.5) * 0.6 : (lane - 1.5) / 4;
  return [
    W / 2 + dx * trackSpan() * z,
    H * (-0.044 + z * (0.896 - (sky ? 0.075 + 0.376 * y : 0))),
  ];
}

function drawTrack() {
  if (
    floorArt.naturalWidth &&
    (floorCache.width !== W || floorCache.height !== H || !floorCache.ready)
  ) {
    floorCache.width = W;
    floorCache.height = H;
    const c = floorCache.getContext('2d'),
      span = trackSpan(),
      top = 0.0725 * H;
    for (let y = Math.floor(top); y < H; y++) {
      const z = (y / H + 0.044) / 0.896,
        width = (span * z) / 0.93;
      const v = Math.min(
        255,
        Math.max(0, Math.floor(255 * Math.sqrt(Math.max(0, z - 0.13) / 1.035)))
      );
      c.drawImage(floorArt, 0, v, 1024, 1, (W - width) / 2, y, width, 1);
    }
    for (let i = 1; i < 4; i++) {
      const dx = (i / 4 - 0.5) * span;
      c.fillStyle = '#514760ca';
      c.beginPath();
      c.moveTo(W / 2 + dx * 0.13, top);
      c.lineTo(W / 2 + dx * 1.165 - H * 0.0036, H);
      c.lineTo(W / 2 + dx * 1.165 + H * 0.0036, H);
      c.fill();
    }
    floorCache.ready = true;
  }
  ctx.drawImage(floorCache, 0, 0);
  const w = trackSpan();
  if (lineArt.naturalWidth) ctx.drawImage(lineArt, (W - w) / 2, H * 0.826, w, H * 0.05);
}

function drawHold(n) {
  const near = Math.max(0, n.t - time),
    far = Math.min(horizon(), n.end - time);
  if (far <= near) return;
  const art = n.started && (autoPlay || keys.has(n.lane)) ? holdActiveArt : holdArt;
  if (!art.naturalWidth) return;
  const top = point(n.lane, far)[1],
    bottom = point(n.lane, near)[1];
  const span = trackSpan(),
    dy = bottom - top;
  for (let y = top; y < bottom; y += 2) {
    const lane = (span * (y / H + 0.044)) / 0.896 / 4;
    ctx.drawImage(
      art,
      0,
      ((y - top) * art.height) / dy,
      art.width,
      Math.max(1, (2 * art.height) / dy),
      W / 2 + (n.lane - 1.95) * lane,
      y,
      lane * 0.9,
      2.3
    );
  }
}
const skyLine = sprite('1080/air_input'),
  skyLabel = sprite('1080/skylabel'),
  skyArt = sprite('note_dark');
const arcCap = sprite('1080/arc_cap'),
  arcBody = sprite('arc_body'),
  arcBright = sprite('arc_body_hi');
const arcParticle = new Image();
const arcLight = document.createElement('canvas');
arcLight.width = 0;
arcParticle.onload = () => {
  arcLight.width = arcParticle.naturalWidth;
  arcLight.height = arcParticle.naturalHeight;
  const c = arcLight.getContext('2d');
  c.drawImage(arcParticle, 0, 0);
  c.globalCompositeOperation = 'source-in';
  c.fillStyle = '#b34fd6';
  c.fillRect(0, 0, arcLight.width, arcLight.height);
};
arcParticle.src = resourceURL('assets/particle/particle_arc.png');

function drawSkyLine() {
  const y = 0.401 * H;
  if (skyLine.naturalWidth) ctx.drawImage(skyLine, 0, y - 0.015 * H, W, 0.03 * H);
  if (skyLabel.naturalWidth) {
    ctx.save();
    ctx.translate(W - 0.154 * H, y - 0.032 * H);
    ctx.transform(1, 0, -0.24, 1, 0, 0);
    ctx.drawImage(skyLabel, 0, 0, 0.126 * H, 0.035 * H);
    ctx.restore();
  }
}

function drawNote(n) {
  const dt = n.t - time,
    sky = n.type === 'sky',
    z = depthAt(dt);
  const [x, y] = point(n.lane, dt, n.y, sky ? n.x : null);
  const w = trackSpan() * z * (sky ? 0.23 : 0.222),
    h = w * (sky ? 0.19 : Math.min(0.36, 0.348 * z));
  const art = sky ? skyArt : tapArt;
  if (!art.naturalWidth) return;
  if (sky) {
    ctx.drawImage(art, x - w / 2, y - h / 2, w, h);
    return;
  }
  // 地面短键的远端向轨道中心收窄，保持透视一致。
  const steps = Math.max(1, Math.ceil(h / 2));
  for (let i = 0; i < steps; i++) {
    const k = 1 + ((i / steps - 0.5) * h) / (y + 0.044 * H);
    ctx.drawImage(
      art,
      0,
      (i * art.height) / steps,
      art.width,
      art.height / steps,
      W / 2 + (x - W / 2 - w / 2) * k,
      y - h / 2 + (i * h) / steps,
      w * k,
      h / steps + 0.4
    );
  }
}
