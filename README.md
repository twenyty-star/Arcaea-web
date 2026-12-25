# Arcaea-web

非商业 Web 节奏游戏项目。当前版本包含选曲、搭档选择、触屏和键盘演奏、连击、回忆率、击打音效与结算转场。

## 本地运行

下载或克隆完整仓库，保留 `Game` 内的目录结构，在支持 Ogg 音频的浏览器中打开 [Game/index.html](Game/index.html)。本地文件模式从 [offline-charts.js](Game/offline-charts.js) 读取谱面，不需要编译或安装独立的游戏引擎。

也可以把 `Game` 目录作为静态站点根目录。首次通过 HTTP 或 HTTPS 访问会下载大量启动素材和试听片段，建议使用 Wi-Fi。选择可演奏歌曲并点击 START 后，游戏在关门转场期间准备完整音频和谱面。部分曲目只提供试听。

## 游戏如何运行

核心是浏览器中的 JavaScript 和 Canvas 2D。每一帧根据音乐播放位置更新音符判定、轨道、连击和回忆率。界面和输入逻辑按功能分散在以下文件中。

| 文件 | 作用 |
| --- | --- |
| [game.js](Game/game.js) | 解析 AFF 谱面、处理按键和触摸、按音乐时间判定、绘制轨道与音符、控制击打音效和开关门 |
| [rewards.js](Game/rewards.js) | 搭档选择、回忆率规则与奖励 |
| [settlement.js](Game/settlement.js) | 计分、结算动画和本地成绩 |
| [downloads.js](Game/downloads.js) | 启动加载、浏览器缓存、按需读取歌曲和谱面 |
| [library.js](Game/library.js)、[polish.js](Game/polish.js) | 选曲、曲包导航与返回 |
| [style.css](Game/style.css)、[partners.css](Game/partners.css) | 界面布局、动画和立绘位置 |

## 素材与署名

本仓库用于非商业项目展示。美术、字体、音乐、音效及谱面的权利归各自权利人所有。公开访问不代表取得再分发或商用许可。素材来源见 [CREDITS.md](Game/CREDITS.md)，曲目信息及作者见 [catalog.js](Game/catalog.js)。
