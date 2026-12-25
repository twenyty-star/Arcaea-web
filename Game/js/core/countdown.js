// 按帧累计倒计时。暂停时技能横幅和播歌前的静默间隔也一起冻结。
const skillDelayMs = 600,
  skillDurationMs = 1960,
  skillRestMs = 1500;
let countInMs = 0,
  noteLeadMs = 0;

function beginCountIn(partner) {
  prepareSkill(partner);
  noteLeadMs = showSkill ? Math.min(2000, horizon()) : 2000;
  countInMs = noteLeadMs + (showSkill ? skillDelayMs + skillDurationMs + skillRestMs : 0);
  time = -countInMs;
}

function advanceCountIn(now) {
  countInMs = Math.max(0, countInMs - Math.max(0, now - clock));
  clock = now;
  // 技能展示期间提前套用歌曲偏移，避免第一批音符在音乐开始时跳动。
  time = -countInMs + (showSkill ? calibration - chartOffset : 0);
  if (countInMs === 0) {
    state = 'play';
    audio.play().catch(() => pause());
  }
}
const skillArt = {
  normal: sprite('skill_trigger_bg'),
  easy: sprite('skill_trigger_bg_easy'),
  hard: sprite('skill_trigger_bg_hard'),
  title: sprite('skill_trigger_text'),
  portrait: new Image(),
};
const skillLayer = document.createElement('canvas');
skillLayer.style.cssText =
  'position:absolute;inset:0;width:100%;height:100%;z-index:4;pointer-events:none';
skillLayer.hidden = true;
$('hud').append(skillLayer);
let showSkill = false,
  skillBackdrop;

function skillEnabled() {
  return gameSave.option('skill');
}

function prepareSkill(partner) {
  skillLayer.hidden = true;
  showSkill = skillEnabled() && !!partner.skill;
  if (showSkill) {
    const full = partner.id === '0' || partner.id === '55';
    skillArt.portrait.src = resourceURL(
      'assets/char/' + (full ? '1080/' + partner.id : partner.id + '_mp') + '.png'
    );
    skillBackdrop = skillArt[recall.mode];
  }
  return showSkill;
}

function drawSkill() {
  const elapsed = noteLeadMs + skillRestMs + skillDurationMs - countInMs;
  const visible = showSkill && elapsed >= 0 && elapsed < skillDurationMs;
  if (!visible) {
    skillLayer.hidden = true;
    return;
  }
  if (skillLayer.width !== canvas.width || skillLayer.height !== canvas.height) {
    skillLayer.width = canvas.width;
    skillLayer.height = canvas.height;
  }
  skillLayer.hidden = false;
  const c = skillLayer.getContext('2d'),
    u = Math.min(H, W / 1.55);
  const progress = elapsed / skillDurationMs,
    alpha = Math.min(1, progress * 6, (1 - progress) * 6);
  const motion = matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 1;
  const reveal = 1 - motion * (1 - alpha) ** 3;
  c.save();
  c.setTransform(devicePixelRatio, 0, 0, devicePixelRatio, 0, 0);
  c.clearRect(0, 0, W, H);
  c.translate(W / 2, H * 0.398);
  c.globalAlpha = alpha;
  c.beginPath();
  c.rect(-W / 2, -0.31 * u * reveal, W, 0.69 * u * reveal);
  c.clip();
  const width = Math.max(W, 2.152 * u);
  if (skillBackdrop.naturalWidth)
    c.drawImage(skillBackdrop, -width / 2, -0.237 * u, width, 0.576 * u);
  c.save();
  c.beginPath();
  c.rect(-W / 2, -0.136 * u, W, 0.271 * u);
  c.clip();
  const art = skillArt.portrait;
  if (art.naturalWidth) {
    // 光和 Fatalis 的立绘头部高度不同，裁剪时需要分别处理。
    const [scale, anchorX, anchorY] =
      performancePartner.id === '0'
        ? [2.46, 0.392, 0.189]
        : performancePartner.id === '55'
          ? [2.34, 0.474, 0.318]
          : [1.465, 0.5, 0.449];
    const size = u * scale,
      drift = motion * ((progress - 0.5) * 0.21 + (1 - reveal) * 0.12);
    c.drawImage(
      art,
      -size * anchorX + u * drift * 0.19,
      -size * anchorY + u * drift,
      size,
      (size * art.height) / art.width
    );
  }
  c.restore();
  if (skillArt.title.naturalWidth)
    c.drawImage(skillArt.title, -0.117 * u, 0.107 * u, 0.234 * u, 0.038 * u);
  const lines = performancePartner.skill.split('\n');
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.fillStyle = 'white';
  c.shadowColor = '#0b1027';
  c.shadowBlur = 4;
  c.shadowOffsetY = 1;
  c.font =
    '600 ' + u * (lines.length > 1 ? 0.022 : 0.024) + 'px Result,"Microsoft YaHei",sans-serif';
  lines.forEach((line, i) => {
    const y = u * (0.19 + 0.032 * (i - (lines.length - 1) / 2)),
      max = u * 0.48;
    c.strokeStyle = '#15142d';
    c.lineWidth = 0.003 * u;
    c.strokeText(line, 0, y, max);
    c.fillText(line, 0, y, max);
  });
  c.restore();
}
