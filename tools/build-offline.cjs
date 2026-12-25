// 在项目根目录执行 node tools/build-offline.cjs，同步双击 HTML 时使用的数据。
// 只使用 Node.js 自带工具，不需要安装额外的包。
const fs = require('node:fs');
const path = require('node:path');
const config = require('../Game/js/data/config.js');
const folder = path.join(__dirname, '../Game/data');
const data = {};

// 每次都从 JSON 原件生成，任何一个文件格式错误都会在写入前停止。
for (const name of config.files) {
  const file = path.join(folder, name + '.json');
  try {
    data[name] = JSON.parse(fs.readFileSync(file, 'utf8').replace(/^\uFEFF/, ''));
  } catch (error) {
    throw Error(file + ' 读取失败，' + error.message);
  }
}
config.validate(data);
const output = path.join(folder, '../js/generated/offline-config.js');
const body = '// 自动生成的离线副本。请修改 data 下的 JSON 后重新生成。\n' +
  'window.offlineConfig = ' + JSON.stringify(data, null, 2) + ';\n';

// 先写入临时文件，成功后再替换旧副本，避免中途中断损坏离线模式。
fs.writeFileSync(output + '.tmp', body);
fs.renameSync(output + '.tmp', output);
console.log('已同步离线配置', output);
