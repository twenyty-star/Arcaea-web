// 所有判定和绘图函数加载后再启动第一帧，避免网络慢时遇到尚未定义的函数。
// 演奏时间跟随音频播放位置。倒计时结束的那一帧也要立即执行判定。
function frame(now) {
  requestAnimationFrame(frame);
  drawSceneBackground();
  if (state === 'menu') return;
  if (state === 'countdown') advanceCountIn(now);
  if (state === 'play') {
    time = audio.currentTime * 1000 - chartOffset + calibration;
    judgeFrame();
    if (recall.failed || audio.ended) finish();
  }
  drawPerformance(now);
  updatePlayHud(now);
}

// 实时分数只展示基础得分，结算时另加 PURE 奖励。
function updatePlayHud(now) {
  // 在本帧所有判定结束后显示当前连击，长按和音弧的补判也会计入。
  // 断连、暂停或离开演奏时隐藏数字，结算仍使用独立的 maxCombo。
  const comboText = state === 'play' && combo > 0 ? String(combo) : '';
  if (comboLabel.textContent !== comboText) comboLabel.textContent = comboText;

  if (state === 'countdown') {
    $('judge').textContent = showSkill ? '' : Math.ceil(-time / 1000);
  } else if (now > judgeUntil) $('judge').textContent = '';
  $('score').textContent = String(Math.round((earned / total) * 10000000)).padStart(8, '0');
  $('accuracy').textContent =
    ((pure + far ? earned / (pure + far + lost) : 1) * 100).toFixed(2) + '%';
  $('progress').style.width =
    (audio.duration ? (100 * audio.currentTime) / audio.duration : 0) + '%';
}
requestAnimationFrame(frame);
window.rhythm = {
  parse,
  press,
  getState: () => ({ state, time, combo, pure, far, lost, notes, earned }),
};
