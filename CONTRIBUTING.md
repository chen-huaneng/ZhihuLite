# 开发与测试

直接加载 `extension/` 即可调试。修改扩展代码后，在扩展管理页重新加载，再刷新知乎标签页。

| 文件 | 职责 |
| --- | --- |
| `extension/manifest.json` | 版本、站点范围与扩展入口 |
| `extension/common.js` | 设置默认值、链接解析和消息封装 |
| `extension/content.js`、`content.css` | 页面识别、列表操作、折叠、搜索和布局 |
| `extension/export.js`、`render.js`、`pdf.js` | 导出菜单、正文提取、Markdown、长图排版与 PDF 生成 |
| `extension/worker.js` | 串行处理本地记录及设置更新 |
| `extension/panel.*` | 工具栏弹窗与完整设置页 |
| `docs/index.html`、`docs/showcase.*`、`docs/images/` | 离线功能演示，直接用浏览器打开 HTML 即可预览 |
| `tests/` | 独立浏览器配置、模拟页面及回归测试 |

## 本地检查

在仓库根目录使用 Node.js 20 或更高版本，安装需要测试的桌面浏览器。仅开发测试依赖 Playwright Core。

```sh
npm ci
npm run check
npm test
```

只运行一个浏览器可用 `npm test -- edge` 或 `npm test -- chrome`。默认查找系统安装的浏览器。非标准安装可将环境变量 `EDGE_PATH` 或 `CHROME_PATH` 指向浏览器可执行文件。

测试通过浏览器调试接口在临时配置中加载扩展并提供模拟知乎页面，无需登录。若浏览器版本不支持加载解压扩展的调试接口，需更新浏览器。测试不会改动日常配置。

- `question.cjs` 检查节点替换、手动展开、快捷收起、键盘和路由切换。
- `feed.cjs` 检查评论弹窗、文末评论、原生事件顺序、嵌套标题和窄屏换行。
- `export.cjs` 使用模拟回答验证导出菜单、下载内容、PDF 跨页、PNG 长图、缺图与开关。
- `audit.cjs` 在测试副本中统计卡片解析次数，并核对首屏、搜索和布局。
- `width.cjs` 检查拖动与键盘调宽、侧栏开关、窗口缩放、设置保存及重置。
- `regression.cjs` 验证列表、导航、广告、反馈菜单、缓存、历史和设置。

测试截图和结果写入 `test-results/`。提交前请用真实页面抽查变化，避免用真实账号发送测试反馈。报告问题时不要附带浏览器配置、Cookie 或完整的个人历史。

## 打包与发布

版本号以 `extension/manifest.json` 为准。更新版本时同步维护更新日志、使用手册和演示页。静态检查会核对演示页的版本号和本地资源。使用 Python 3.9 或更高版本运行以下命令，无需额外 Python 包。

```sh
npm run check
python scripts/package.py
```

脚本生成 `dist/ZhihuLite-版本号.zip` 并逐项校验。安装包根目录包含 `manifest.json`，只含扩展运行文件。发布时可把它作为 GitHub Release 附件上传。

GitHub Actions 在推送、拉取请求或手动触发时执行静态检查和打包，保留构建产物。完整浏览器测试在本地运行。

## 发布演示页

[在线演示](https://chen-huaneng.github.io/ZhihuLite/) 由 GitHub Pages 从 `main` 分支的 `/docs` 目录发布。推送该目录的改动后，GitHub 会自动部署。演示页使用相对路径，`docs/.nojekyll` 让 Pages 直接发布静态文件。发布页面不会更新本地加载的扩展。
