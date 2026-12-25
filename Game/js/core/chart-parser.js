// 谱面开关只影响天空音符和弧线。地面 Tap 与 Hold 始终解析。
function arcSkyEnabled() {
  return gameSave.option('arcSky');
}

// 按当前时间在弧线两端之间插值。横纵轴使用各自的缓动曲线。
function arcPosition(n, t) {
  const f = n.end === n.t ? 0 : Math.max(0, Math.min(1, (t - n.t) / (n.end - n.t)));
  function ease(kind) {
    switch (kind) {
      case 'si':
        return Math.sin((f * Math.PI) / 2);
      case 'so':
        return 1 - Math.cos((f * Math.PI) / 2);
      case 'b':
        return f * f * (3 - 2 * f);
      default:
        return f;
    }
  }
  const x = ease(n.curve.slice(0, 2)),
    y = ease(n.curve === 'b' ? 'b' : n.curve.slice(2));
  return { x: n.x + (n.x2 - n.x) * x, y: n.y + (n.y2 - n.y) * y };
}

// 弧线本体、引导线与附着的天键分开保存。天键的位置取自它在弧线上的时间点。
function appendArc(out, fields, suffix) {
  // AFF 的第九个字段为音效名，跳过它再读取引导线标记。
  const [start, end, x, x2, curve, y, y2, color, , trace] = fields.split(',');
  const arc = {
    t: +start,
    end: +end,
    x: +x,
    x2: +x2,
    curve,
    y: +y,
    y2: +y2,
    lane: +color === 0 ? 4 : 5,
    type: 'arc',
  };
  if (trace === 'false') out.push(arc);
  else out.traces.push(arc);
  for (const tap of suffix.matchAll(/arctap\((\d+)\)/g)) {
    const t = +tap[1],
      { x, y } = arcPosition(arc, t);
    out.push({ t, end: t, x, y, type: 'sky', lane: x <= 0.5 ? 6 : 7 });
  }
}

// AFF 轨道从 1 起算，内部地面轨道从 0 起算。noinput 分组不参与演奏。
function parse(text) {
  const full = arcSkyEnabled(),
    out = [];
  chartOffset = +(text.match(/AudioOffset:([-\d]+)/) || [0, 0])[1];
  out.traces = [];
  let noInput = false;
  for (const raw of text.split('\n')) {
    const line = raw.trim();
    if (line.startsWith('timinggroup(')) {
      noInput = line.includes('noinput');
      continue;
    }
    if (line.startsWith('}')) {
      noInput = false;
      continue;
    }
    if (noInput) continue;
    let m;
    if ((m = line.match(/^\((\d+),(\d+)\)/))) {
      out.push({ t: +m[1], end: +m[1], lane: +m[2] - 1, type: 'tap' });
    } else if ((m = line.match(/^hold\((\d+),(\d+),(\d+)\)/))) {
      out.push({ t: +m[1], end: +m[2], lane: +m[3] - 1, type: 'hold' });
    } else if (full && (m = line.match(/^arc\(([^)]+)\)(.*)/))) {
      appendArc(out, m[1], m[2]);
    }
  }
  out.sort((a, b) => a.t - b.t);
  out.arcChains = buildArcChains(out);
  return out;
}

// 绘制和音效共用连续音弧分组，计分仍按原始音符逐段处理。
function buildArcChains(out) {
  const chains = [];
  const tails = new Map();
  // 同时起始的片段按结束时间排序，让零时长连接段先接入。
  const arcs = out.filter((n) => n.type === 'arc').sort((a, b) => a.t - b.t || a.end - b.end);
  for (const n of arcs) {
    const key = [n.lane, n.t, n.x, n.y].join('/');
    let chain = tails.get(key);
    n.continuation = Boolean(chain);
    if (!chain) {
      chain = { t: n.t, lane: n.lane, segments: [] };
      chains.push(chain);
    }
    tails.delete(key);
    chain.segments.push(n);
    chain.end = n.end;
    tails.set([n.lane, n.end, n.x2, n.y2].join('/'), chain);
  }
  return chains;
}
