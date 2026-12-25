// 缓存音弧纹理，按时间投影弧线、阴影和接触效果。
const ribbons = new Map(),
  arcLayer = document.createElement('canvas');

function arcTexture(art, blue) {
  if (!art.naturalWidth) return null;
  const key = art.src + blue;
  if (!ribbons.has(key)) {
    const c = document.createElement('canvas');
    c.width = art.width;
    c.height = art.height;
    const paint = c.getContext('2d');
    paint.drawImage(art, 0, 0);
    paint.globalCompositeOperation = 'multiply';
    paint.fillStyle = blue ? '#00c4d8' : '#ff97df';
    paint.fillRect(0, 0, c.width, c.height);
    ribbons.set(key, c);
  }
  return ribbons.get(key);
}

// 弧线使用直立的三角形截面，急转时也保持朝向。
// 相邻截面共用采样点的顶点与两侧边缘，保证表面连续。
function arcVertex(pos, dt) {
  const z = depthAt(dt),
    [x, y] = point(0, dt, pos.y, pos.x);
  return { x, y, z, r: trackSpan() * 0.057 * z, floor: H * (-0.044 + 0.896 * z) };
}

// 裁剪到可见时间范围后采样。相邻弧段共享端点，避免连接处出现缝隙。
function projectSegments(segments, cut) {
  const points = [],
    limit = time + horizon();
  for (let j = segments.length - 1; j >= 0; j--) {
    const n = segments[j],
      near = Math.max(cut, n.t),
      far = Math.min(limit, n.end);
    if (far < near) continue;
    if (far === near) {
      if (n.t === n.end)
        points.push(arcVertex({ x: n.x2, y: n.y2 }, near - time), arcVertex(n, near - time));
      continue;
    }
    // 按深度采样来限制相邻截面的宽度差。
    // 快速弯折的远端弧线还需按谱面时间细分，才能保留缓动曲线。
    const z0 = depthAt(far - time),
      z1 = depthAt(near - time);
    const steps = Math.max(1, Math.ceil(Math.log(z1 / z0) / 0.095));
    const times = [];
    for (let i = 1; i < steps; i++)
      times.push(time + ((1 / (z0 * (z1 / z0) ** (i / steps)) - 1) * 1600) / speed);
    if (n.curve !== 's' && (n.x !== n.x2 || n.y !== n.y2)) {
      const count = Math.ceil((24 * (far - near)) / (n.end - n.t));
      for (let i = 1; i < count; i++) times.push(near + ((far - near) * i) / count);
    }
    if (!points.length) points.push(arcVertex(arcPosition(n, far), far - time));
    times.sort((a, b) => b - a);
    times.push(near);
    for (const t of times) points.push(arcVertex(arcPosition(n, t), t - time));
  }
  return points;
}

function drawShadow(points, trace) {
  if (points.length < 2) return;
  const radius = trackSpan() * (trace ? 0.004 : 0.053);
  ctx.fillStyle = trace ? '#352d4822' : '#120b171c';
  ctx.beginPath();
  for (const p of points) ctx.lineTo(p.x - radius * p.z, p.floor);
  for (let i = points.length - 1; i >= 0; i--) {
    const p = points[i];
    ctx.lineTo(p.x + radius * p.z, p.floor);
  }
  ctx.closePath();
  ctx.fill();
}

function arcView(chain) {
  const current = chain.segments.find((n) => n.t <= time && time < n.end);
  const active = current?.started && (autoPlay || keys.has(chain.lane));
  // 接住的弧线裁到手指位置，漏接的弧线继续穿过判定面。
  if (active) chain.lastContact = time;
  const finished = chain.segments[chain.segments.length - 1].caughtEnd;
  const cut = finished
    ? chain.end
    : Math.max(time - 1088 / speed, chain.lastContact ?? chain.t);
  const points = projectSegments(chain.segments, cut);
  const contact = current ? arcVertex(arcPosition(current, time), 0) : null;
  return { chain, points, contact, active };
}

function paintArcFace(c, a, b, side, texture) {
  // 将纹理映射到斜面，让中间的条纹对齐远近两端截面的中点。
  const ax = a.x + (side * a.r) / 2,
    ay = a.y - a.r / 2;
  const dx = b.x + (side * b.r) / 2 - ax,
    dy = b.y - b.r / 2 - ay;
  const length = Math.hypot(dx, dy);
  if (length < 0.001 || Math.abs(side * dy - dx) < 0.0001) return;
  // 在不透明图层沿行进方向稍作延伸，消除抗锯齿产生的接缝。
  const pad = Math.min(0.45, 1.3 / Math.abs(side * dy - dx));
  const r0 = (a.r - (b.r - a.r) * pad) / 2,
    r1 = (b.r + (b.r - a.r) * pad) / 2;
  const w = Math.max(r0, r1);
  c.save();
  c.transform(side, 1, dx, dy, ax, ay);
  c.beginPath();
  c.moveTo(-r0, -pad);
  c.lineTo(r0, -pad);
  c.lineTo(r1, 1 + pad);
  c.lineTo(-r1, 1 + pad);
  c.closePath();
  c.clip();
  const v = (z) => texture.height * (0.25 + (0.5 * z) / (z + 1));
  c.drawImage(
    texture,
    3,
    v(a.z),
    texture.width - 6,
    Math.max(1, v(b.z) - v(a.z)),
    -w,
    -pad,
    2 * w,
    1 + 2 * pad
  );
  c.restore();
}

function drawRibbon({ chain, points, active }) {
  if (points.length < 2) return;
  const blue = chain.lane === 4,
    texture = arcTexture(active ? arcBright : arcBody, blue);
  if (!texture) return;
  const c = arcLayer.getContext('2d');
  let left = W,
    top = H,
    right = 0,
    bottom = 0;
  for (const p of points) {
    left = Math.min(left, p.x - p.r);
    right = Math.max(right, p.x + p.r);
    top = Math.min(top, p.y - p.r);
    bottom = Math.max(bottom, p.y);
  }
  const x = Math.max(0, Math.floor(left) - 3),
    y = Math.max(0, Math.floor(top) - 3);
  const w = Math.min(W, Math.ceil(right) + 3) - x,
    h = Math.min(H, Math.ceil(bottom) + 3) - y;
  if (w <= 0 || h <= 0) return;
  c.clearRect(x, y, w, h);
  // 先连续铺底，避免斜面接近侧视时出现细缝。
  c.fillStyle = blue ? '#0098b8' : '#b361ac';
  for (const side of [-1, 1]) {
    c.beginPath();
    for (const p of points) c.lineTo(p.x, p.y - p.r);
    for (let i = points.length - 1; i >= 0; i--) {
      const p = points[i];
      c.lineTo(p.x + side * p.r, p.y);
    }
    c.closePath();
    c.fill();
  }
  // 急转处的背面可能折到正面后方。先绘制被遮挡的部分，避免可见面出现缺口。
  for (const back of [true, false]) {
    for (let i = 1; i < points.length; i++) {
      const a = points[i - 1],
        b = points[i];
      const dx = b.x - a.x,
        dy = b.y - b.r - (a.y - a.r);
      if (dy + dx < 0 === back) paintArcFace(c, a, b, -1, texture);
      if (dy - dx < 0 === back) paintArcFace(c, a, b, 1, texture);
    }
  }
  ctx.save();
  ctx.globalAlpha = active ? 0.79 : 0.56;
  ctx.drawImage(arcLayer, x, y, w, h, x, y, w, h);
  ctx.restore();
}

function drawGuide({ chain, points }) {
  if (chain.t <= time || !points.length) return;
  const p = points[points.length - 1],
    w = p.r * 0.43;
  const rgb = chain.lane === 4 ? '0,158,207' : '220,62,162';
  const gradient = ctx.createLinearGradient(p.x - w, 0, p.x + w, 0);
  for (const [stop, alpha] of [
    [0, 0],
    [0.43, 0.27],
    [0.5, 0.86],
    [0.57, 0.27],
    [1, 0],
  ])
    gradient.addColorStop(stop, 'rgba(' + rgb + ',' + alpha + ')');
  ctx.fillStyle = gradient;
  ctx.fillRect(p.x - w, p.y, 2 * w, p.floor - p.y);
}

function drawArcContact({ chain, contact, active }) {
  const age = time - chain.end;
  if (!contact && (age < 0 || age > 165)) return;
  const last = chain.segments[chain.segments.length - 1];
  const { x, y } = contact || arcVertex({ x: last.x2, y: last.y2 }, 0);
  const fade = contact ? 0 : age / 165;
  const size = trackSpan() * 0.064 * (1 + fade * 0.92);
  ctx.save();
  if (active && arcLight.width) {
    // 柔化棱柱近端边缘，同时保留端面的点状纹理。
    const halo = size * 3.8;
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = 0.43;
    ctx.drawImage(arcLight, x - halo / 2, y - halo / 2, halo, halo);
    ctx.globalCompositeOperation = 'source-over';
  }
  if (arcCap.naturalWidth) {
    ctx.globalAlpha = (active ? 0.86 : 0.64) * (1 - fade);
    ctx.drawImage(arcCap, x - size / 2, y - size / 2, size, size);
  }
  const glow = active ? 1 : last.caughtEnd ? Math.max(0, 1 - age / 115) : 0;
  if (glow && arcLight.width) {
    // 四角星粒子跟随当前判定位置，用叠加混合营造发光效果。
    ctx.globalCompositeOperation = 'lighter';
    const beat = (time - chain.t) / 490;
    for (let i = 0; i < 5; i++) {
      const life = (beat + i / 5) % 1;
      const width = trackSpan() * (0.355 - 0.31 * life);
      ctx.globalAlpha = 0.28 * glow * (1 - life * 0.48) * Math.min(1, life * 14);
      ctx.drawImage(arcLight, x - width / 2, y - width / 2, width, width);
    }
  }
  ctx.restore();
}
