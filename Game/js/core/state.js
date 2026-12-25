// 演奏主流程：读取 AFF → 倒计时 → 按音频时间判定和绘制 → 结算。
// 脚本共享顶层状态。library.js 选择谱面，settlement.js 读取最终成绩。
const holdArt = new Image(),
  holdActiveArt = new Image(),
  tapArt = new Image();
holdArt.src = resourceURL('assets/img/note_hold.png');
holdActiveArt.src = resourceURL('assets/img/note_hold_hi.png');
tapArt.src = resourceURL('assets/img/note.png');
const $ = (id) => document.getElementById(id),
  canvas = $('stage'),
  comboLabel = $('combo'),
  ctx = canvas.getContext('2d');
let W, H;

// 画布缓存使用物理像素，绘图坐标和触摸坐标都保留为 CSS 像素。
function resize() {
  W = canvas.width = innerWidth * devicePixelRatio;
  H = canvas.height = innerHeight * devicePixelRatio;
  ctx.setTransform(devicePixelRatio, 0, 0, devicePixelRatio, 0, 0);
  W = innerWidth;
  H = innerHeight;
}
onresize = resize;
resize();
const playBackground = new Image();
playBackground.onerror = () => {
  playBackground.onerror = null;
  playBackground.src = resourceURL('assets/img/bg/1080/base_light.jpg');
};
const bg = new Image(),
  jacket = new Image();

// 演奏状态由选曲、倒计时、输入处理和结算共享。
let level = 0,
  state = 'menu',
  notes = [],
  audio = new Audio(),
  time = 0,
  combo = 0,
  maxCombo = 0,
  pure = 0,
  far = 0,
  lost = 0,
  earned = 0,
  total = 1,
  recall,
  judgeUntil = 0,
  keys = new Set(),
  speed = 3,
  calibration = 0,
  chartOffset = -499,
  clock = 0;
audio.preload = 'none';
