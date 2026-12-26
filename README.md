<div align="center">
  <img src="extension/icons/128.png" width="76" alt="知简图标">
  <h1>知简 · ZhihuLite</h1>
  <p>精简知乎网页版，调节正文宽度，找回刚刚刷过的推荐。</p>
  <p>Microsoft Edge · Google Chrome · Manifest V3</p>
  <p><a href="https://chen-huaneng.github.io/ZhihuLite/">在线演示</a> · <a href="#安装">安装</a> · <a href="docs/usage.md">使用手册</a> · <a href="PRIVACY.md">隐私说明</a> · <a href="CONTRIBUTING.md">开发与测试</a> · <a href="CHANGELOG.md">更新日志</a></p>
</div>

| 阅读 | 布局 | 记录 |
| :---: | :---: | :---: |
| ![分类、折叠与搜索过滤](docs/images/read.png) | ![正文宽度滑块、顶部菜单和右侧栏开关](docs/images/layout.png) | ![推荐缓存示例](docs/images/library.png) |

## 功能演示

[打开在线演示](https://chen-huaneng.github.io/ZhihuLite/)，试调正文宽度、切换右侧栏或按分类查看功能截图。演示无需安装扩展，也不会改动扩展设置。

想离线查看时，[下载源码](https://github.com/chen-huaneng/ZhihuLite/archive/refs/heads/main.zip) 并解压，保留整个 `docs/` 目录，用浏览器打开 [`docs/index.html`](docs/index.html)。

## 功能

- **浏览列表**　用颜色和文字区分问题、回答、文章、视频与想法，直达原问题。选择「不感兴趣」后可仅在本地隐藏，或使用知乎原生反馈。问题详情不显示列表标签和操作按钮。
- **阅读回答**　问题页只在首次加载每条长回答时自动收起，沿用知乎的「阅读全文」。评论打开时，先点两侧空白关闭评论，再点一次收起回答。
- **精简布局**　按模块隐藏顶部导航和右侧栏，自动隐藏可识别的广告。
- **正文宽度**　在「布局 → 正文宽度」拖动滑块，或选中滑块后按左右方向键，在 600–1600 像素之间以 10 像素为单位调节。改动即时生效并自动保存，点击「重置」只恢复知乎默认宽度。
- **搜索过滤**　移除搜索框推荐词并阻止空白搜索。盐选内容、电子书和圈子可分别过滤。
- **本地记录**　推荐缓存默认保留 100 条，可调整为 1–1000 条。浏览历史最多 500 条。支持筛选、逐条删除和清空。

## 安装

无需构建或安装开发依赖。

1. 下载仓库源码并解压，或克隆本仓库。保留其中的 **`extension/`** 目录。
2. 在 Edge 打开 `edge://extensions/`，在 Chrome 打开 `chrome://extensions/`。
3. 打开开发者模式，选择「加载解压缩的扩展」或「加载已解压的扩展程序」，选中直接包含 `manifest.json` 的 **`extension/`**。
4. 刷新已打开的知乎标签页，点击工具栏中的知简图标调整设置。

若下载的是独立安装包 `ZhihuLite-版本号.zip`，解压后直接选择解压目录。

## 更新本地扩展

如果加载的是克隆仓库中的 `extension/`，在仓库的 `main` 分支运行 `git pull --ff-only` 获取远端更新。本机直接修改代码时，保存文件即可。使用 ZIP 安装的用户请将新版扩展文件覆盖到原来加载的目录。

然后打开 `edge://extensions/` 或 `chrome://extensions/`，在知简卡片上点击「重新加载」，再刷新知乎标签页。请沿用原目录，无需卸载。仅更新 README 或演示页时无需重载扩展。

## 使用提示

首页、搜索、问题页、单条回答和专栏文章共用正文宽度。大屏阅读时，可以在「布局」打开「右侧栏 → 隐藏全部」，把正文调到 1100 像素试试。自定义主栏会居中，窗口变窄时自动缩小。

Thanafox 在 [PR #1](https://github.com/chen-huaneng/ZhihuLite/pull/1) 中新增了正文宽度调节，适配了新版问答页。空间足够时，回答卡片可以超过 1000 像素，问题标题、描述、统计和操作栏保持原有排版。这次更新也修复了部分旧版浏览器中搜索框样式导致右侧栏无法隐藏的问题。详见 [1.4.0–1.4.2 更新日志](CHANGELOG.md)。

想暂停全部功能时，关闭面板右上角总开关。仅关闭记录开关不会删除已有数据。

知乎会按账号和页面版本调整界面，部分广告、评论弹层或新卡片可能无法识别。提交问题时请附浏览器版本、页面类型和复现步骤，截图请先遮盖个人信息。

## 参考与致谢

交互设计与实现思路参考了 [Zhihu enhancement](https://greasyfork.org/zh-CN/scripts/419081-zhihu-enhancement/code) 和 [知乎修改器](https://greasyfork.org/zh-CN/scripts/423404-知乎修改器-持续更新-努力实现功能最全的知乎配置插件/code)。知简可独立运行，无需安装用户脚本管理器。项目为第三方浏览器扩展，与知乎官方无隶属关系。
