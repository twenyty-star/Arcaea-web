// 开局时记录所选服装及觉醒状态。技能展示和结算奖励使用同一份搭档资料。
function selectedPartner() {
  const id =
    document.querySelector('#avatar-picker .selected[data-avatar]')?.dataset.avatar || '0';
  const number = parseInt(id, 10),
    data = PARTNERS[number];
  const awakened = id.endsWith('u') && !!data.awaken;
  return {
    id,
    number,
    awakened,
    skill: awakened ? data.awaken : data.skill,
    name: data.name,
    frag: number === 27 ? 0.5 : data.stats[0],
  };
}
let performancePartner;

// 每次开局单独建立回忆槽。数值是 Web 版的平衡参数，调整时无需改动音符判定。
function createRecall(partner, count) {
  const id = partner?.number;
  const skill = partner?.skill || '';
  let mode = skill.includes('困难') ? 'hard' : skill.includes('简单') ? 'easy' : 'normal';
  // 困难从满槽开始，爱托 & 露娜、榛名有初始加成。
  let value = mode === 'hard' ? 100 : id === 20 ? 30 : id === 26 ? 50 : 0;
  // 用整首歌的判定点分摊增长量，让短谱也能充满回忆槽。
  const budget = id === 68 ? 105 : id === 20 ? 120 : id === 26 ? 100 : 160;
  const gain = budget / Math.max(1, count);
  const pureOnly = id === 23 && !partner.awakened;
  let shields = id === 46 ? 10 : 0;

  function change(kind) {
    if (kind === 'LOST') {
      // 凛可先消耗保护次数，奈美不扣槽，特殊形态的光在流失时归零。
      if (shields > 0) {
        shields--;
        return 0;
      }
      if (id === 68) return 0;
      if (id === 14) return -value;
      if (id === 95 && value >= 90) return 85 - value;
      if (mode === 'hard') return value <= 30 ? -5 : -9;
      return mode === 'easy' ? -1 : -2;
    }
    // FAR 的恢复量为 PURE 的一半。部分搭档会改变这条规则。
    if (pureOnly) return kind === 'PURE' ? gain * 1.25 : 0;
    if (id === 29 && kind === 'FAR') return -1;
    const step = mode === 'hard' ? 0.1 : gain;
    return kind === 'PURE' ? step : step / 2;
  }

  return {
    get mode() { return mode; },
    get value() { return value; },
    // 不把 69.9 显示成 70。困难模式只要没有归零就能通关。
    get label() { return mode === 'hard' ? Math.ceil(value) : Math.floor(value); },
    get clear() { return mode === 'hard' ? value > 0 : value >= 70; },
    get failed() { return mode === 'hard' && value === 0; },
    apply(kind) {
      // 困难归零后不能被同一帧后面的判定救回。
      if (this.failed) return;
      value = Math.max(0, Math.min(100, value + change(kind)));
      if (id === 15 && value === 100) mode = 'hard';
    },
  };
}

function ayuBonus() {
  const chance = Math.random();
  if (chance < 0.0000005) return 9999;
  if (chance < 0.00001) return 616;
  if (chance < 0.10001) return 10 * (1 + Math.floor(Math.random() * 10));
  return Math.floor(Math.random() * 31) - 10;
}

// 本地游玩只计算能从本局成绩和本地历史确定的奖励。各项明细供结算页展开显示。
function settleFragments(partner, play, history) {
  const { number, awakened, frag } = partner;
  const { song, level, rating, score, clear, combo, pure, far, lost } = play;
  const pm = play.stamp === 'pure',
    ex = score >= rewardSettings.highScore;
  const rows = [];
  function add(label, value) {
    if (value) rows.push([label, value]);
    return value;
  }
  const first = clear && !history.clears?.[song.id + '_' + level];
  // 基础奖励读自 rewards.json，搭档技能与取整顺序保持不变。
  const base =
    add('通关', clear
      ? rewardSettings.clear + Math.floor(score / 1000000) + Math.floor(rating / 1.2)
      : 0) +
    add('评级', ex ? rewardSettings.highScoreBonus : 0) +
    add('首次通关', first ? rewardSettings.firstClear : 0);
  if (first) {
    history.clears ??= {};
    history.clears[song.id + '_' + level] = true;
  }
  const same = history.lastPartner === number;
  history.streak = same ? history.streak + 1 : 1;
  history.clearStreak = clear ? (same ? history.clearStreak + 1 : 1) : 0;
  history.lastPartner = number;
  let bonus = 0;
  switch (number) {
    case 2:
      bonus = Math.floor(
        (base * Math.min(2000000, Math.max(1000000, score - 8000000))) / 10000000
      );
      break;
    case 8:
      if (['surrender', 'yosakurafubuki'].includes(song.id)) bonus = 10;
      break;
    case 9:
      if (level <= 1) bonus = 15;
      break;
    case 10:
      if (!awakened && !clear) bonus = -100;
      break;
    case 11:
      if (!awakened && song.side === 0) bonus = 5;
      break;
    case 13:
      bonus = awakened ? (ex ? 10 : 0) - rating : song.side === 1 ? 5 : 0;
      break;
    case 19:
      if (!awakened && score >= 5500000) bonus = ayuBonus();
      break;
    case 21:
      bonus = awakened
        ? Math.min(10, Math.floor(combo / 100)) + (clear ? 5 : 0)
        : Math.floor(combo / 100);
      break;
    case 25:
      if (pm) bonus = 14;
      break;
    case 27:
      if (ex) bonus = 2525;
      break;
    case 47:
      bonus = Math.floor(pure / 50) - lost;
      break;
    case 48:
      bonus = Math.min(10, history.streak);
      break;
    case 49:
      bonus = history.otherPlays || 0;
      break;
    case 59:
      bonus = history.shared || 0;
      break;
    case 62:
      bonus = -10;
      if (clear) history.milk = (history.milk || 0) + 1;
      break;
    case 63:
      if (Math.random() < (history.milk || 0) * 0.11) bonus = 100;
      history.milk = 0;
      break;
    case 73:
      bonus = Math.min(10, history.clearStreak);
      break;
    case 76:
      bonus = Math.min(20, Math.floor((pure + far) / 50));
      break;
    case 84:
      bonus = 10;
      break;
  }
  // 技能消耗最多抵扣本局收益，避免扣减已保存的残片。
  add('搭档', bonus);
  const total = Math.max(0, Math.floor(((base + bonus) * frag) / rewardSettings.fragmentBase));
  history.shared =
    number === 59 ? 0 : Math.min(999, (history.shared || 0) + Math.floor(total / 4));
  history.otherPlays = number === 49 ? 0 : Math.min(10, (history.otherPlays || 0) + 1);
  const multiplier =
    'x' + (frag / rewardSettings.fragmentBase).toFixed(2).replace(/(\.\d)0$/, '$1');
  return { rows, total, multiplier };
}
