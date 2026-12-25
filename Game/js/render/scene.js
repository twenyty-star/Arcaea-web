// 绘制顺序影响遮挡关系，调整轨道或光效时注意前后层次。
function drawPerformance(now) {
  drawTrack();
  if (showSkill && countInMs > noteLeadMs) {
    drawSkill();
    return;
  }
  if (!skillLayer.hidden) skillLayer.hidden = true;
  const visible = (n) => n.t - time <= horizon() && n.end - time >= -1088 / speed;
  const arcs = [],
    traces = [];
  if (hasSky) {
    for (const n of notes.traces)
      if (visible(n)) traces.push(projectSegments([n], time - 1088 / speed));
    for (const chain of notes.arcChains) {
      if (visible(chain) || (time >= chain.end && time - chain.end < 165))
        arcs.push(arcView(chain));
    }
    for (const arc of arcs) drawShadow(arc.points, false);
    for (const p of traces) drawShadow(p, true);
  }
  for (let i = notes.length - 1; i >= 0; i--) {
    const n = notes[i];
    if (n.done || n.lane >= 4 || !visible(n)) continue;
    if (n.type === 'hold') drawHold(n);
    else drawNote(n);
  }
  for (const points of traces) {
    ctx.strokeStyle = '#544c64a6';
    ctx.lineWidth = Math.max(1, H * 0.003);
    ctx.beginPath();
    for (const p of points) ctx.lineTo(p.x, p.y);
    ctx.stroke();
  }
  if (arcs.length) {
    if (arcLayer.width !== W || arcLayer.height !== H) {
      arcLayer.width = W;
      arcLayer.height = H;
    }
    for (let i = arcs.length - 1; i >= 0; i--) {
      drawGuide(arcs[i]);
      drawRibbon(arcs[i]);
    }
  }
  if (hasSky) {
    for (const n of notes) if (n.type === 'sky' && !n.done && visible(n)) drawNote(n);
    drawSkyLine();
    for (const arc of arcs) drawArcContact(arc);
  }
  drawFlashes(now);
}
