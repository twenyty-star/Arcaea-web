# Arcaea-web

非商业 Web 节奏游戏项目。当前版本包含选曲、搭档选择、触屏和键盘演奏、连击、回忆率、击打音效与结算转场。

## 本地运行

下载或克隆完整仓库，保留 `Game` 内的目录结构，在支持 Ogg 音频的浏览器中打开 [Game/index.html](Game/index.html)。本地文件模式从 [offline-charts.js](Game/js/generated/offline-charts.js) 读取谱面，不需要编译或安装独立的游戏引擎。

也可以把 `Game` 目录作为静态站点根目录。首次通过 HTTP 或 HTTPS 访问会下载大量启动素材和试听片段，建议使用 Wi-Fi。选择可演奏歌曲并点击 START 后，游戏在关门转场期间准备完整音频和谱面。部分曲目只提供试听。

## 修改数据与立绘

静态网站启动时直接读取 [Game/data](Game/data) 中的 JSON。若要让双击 HTML 的离线模式也使用改动，请在项目根目录执行 `node tools/build-offline.cjs`，或在 Windows 双击 `更新离线配置.cmd`。详见[配置说明](配置说明.md)。

## 游戏如何运行

核心是浏览器中的 JavaScript 和 Canvas 2D。每一帧根据音乐播放位置更新音符判定、轨道、连击和回忆率。界面和输入逻辑按功能分散在以下文件中。

按旧文件名查找代码、修改界面或调整搭档位置时，参见[代码目录](代码目录.md)。

| 目录或入口 | 作用 |
| --- | --- |
| [index.html](Game/index.html)、[css](Game/css) | 页面结构、外观、动画和屏幕适配 |
| [boot.js](Game/js/boot.js)、[resources](Game/js/resources) | 启动顺序、下载和资源缓存 |
| [core](Game/js/core) | 谱面解析、输入、判定、计时、回忆率和奖励 |
| [render](Game/js/render)、[audio](Game/js/audio) | 绘制舞台与音符，播放音效、试听与背景音乐 |
| [ui](Game/js/ui) | 开场、主菜单、搭档、设置、选曲、返回和结算 |
| [配置读取](Game/js/data/config.js)、[数据](Game/data) | 读取静态数据与各界面的搭档位置 |
| [本地存档](Game/js/storage/save.js) | 统一管理玩家、搭档选择、设置和历史最高分 |

## 素材与署名

本仓库用于非商业项目展示。美术、字体、音乐、音效及谱面的权利归各自权利人所有。公开访问不代表取得再分发或商用许可。素材来源见 [CREDITS.md](Game/CREDITS.md)，曲目信息及作者见 [songs.json](Game/data/songs.json)。
