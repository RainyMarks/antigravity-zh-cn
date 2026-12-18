# Antigravity 简体中文汉化补丁

为 Google **Antigravity** 桌面应用（以智能体为核心的新版，Windows）提供简体中文界面。

- **每天检查 Antigravity 更新**：维护端每天自动检查 Antigravity 是否发布新版本，发现更新后同步更新汉化补丁。
- **用户端全自动**：补丁发布新版本、或 Antigravity 自身更新导致汉化失效后，都会在后台自动重新汉化，无需手动操作。
- **外观主题**：8 套深浅配色、远山背景和中文字体优化。在「设置 → 外观」切换，或按 `Ctrl+Alt+T` 打开[配色面板](#外观主题)。

![黛蓝配色的首页预览](docs/dailan.png)

[月白首页](docs/yuebai.png) · [对话与代码高亮](docs/conversation.png) · [配色面板](docs/palette.png) · [原生窗口菜单](docs/screenshot.png)

主题预览由项目预览页加载 Antigravity 2.40.0 样式表生成，项目名和对话均为示例。

## 安装

**方式一：一行命令（推荐）**：在 PowerShell 中运行：

```powershell
irm https://raw.githubusercontent.com/RainyMarks/antigravity-zh-cn/main/install.ps1 | iex
```

无法访问 GitHub 时可改用 jsDelivr 镜像：

```powershell
irm https://cdn.jsdelivr.net/gh/RainyMarks/antigravity-zh-cn@main/install.ps1 | iex
```

**方式二：下载压缩包**：从 [Releases](https://github.com/RainyMarks/antigravity-zh-cn/releases/latest) 下载 zip，解压后双击 `安装汉化.cmd`。

安装过程中如果 Antigravity 正在运行，脚本会询问是否帮你关闭（正在运行的智能体任务会中断）。安装完成后重新打开 Antigravity 即可。

可选参数（两种方式都支持，例如 `安装汉化.cmd -Lang`）：

| 参数 | 作用 |
|---|---|
| `-Lang` | 同时把 Chromium 语言设为 zh-CN（日期格式、原生输入校验提示等变为中文） |
| `-NoTheme` | 不注入外观主题（配色、质感效果与中文字体优化） |
| `-NoAutoUpdate` | 不开启自动更新 |
| `-AppDir "D:\Apps\Antigravity"` | Antigravity 不在默认位置时指定安装目录 |

## 外观主题

装好后界面会换上新的配色和质感：深色模式默认「黛蓝」，浅色模式默认「月白」，第一次打开时右下角会有一张提示卡片。
想换配色、关闭质感效果或换回原生，到 Antigravity **设置 → 外观** 里新增的「配色方案」一栏，或者随时按 `Ctrl+Alt+T` 打开面板。
面板中标有「当前」的模式会立即应用所选配色，另一套配色会在应用切换模式时启用。不同窗口共享设置。用方向键可以在同一组内切换配色，按 `Esc` 关闭面板。

| 深色配色 | 浅色配色 |
|---|---|
| 黛蓝（默认） · 雾蓝灰底，静蓝与烟青 | 月白（默认） · 雾纸底，石青与黛碧 |
| 墨玉 · 松烟墨底，青玉与雾蓝 | 青瓷 · 素瓷底，苍松与霁青 |
| 琥珀 · 沉木炭底，暖珀与陶杏 | 宣纸 · 暖宣底，绛朱与秋茶 |
| 暮紫 · 暮霭灰紫底，烟紫与浅藕 | 蔷薇 · 藕粉纸底，烟梅与浅槿 |

- **质感效果**默认开启。首页的远山、日月和飞鸟随配色变化，有原生壁纸时让出背景。对话区使用更淡的底色，当前对话、聚焦的输入框和发送按钮使用同一组强调色。关闭质感效果可保留基础配色。
- 深色、浅色分别选择，跟随 Antigravity 的「主题」设置自动切换；「对比度」设为高时自动使用高对比度版本。
- 高对比度模式会隐藏首页山景。自动测试涵盖正文、占位文字、选中行、按钮图标和代码高亮等的对比度，具体测量范围见[外观说明](docs/THEME.md)。
- 圆角可选紧凑、标准、圆润。
- **中文字体优化**（默认开启）：Antigravity 的字体不含中文，正文的中文会落到微软雅黑细体，笔画偏细；开启后中文改用常规字重。
- 在面板里选「原生」，或在 Antigravity 自带的「预设」里另选预设，该模式就交还给 Antigravity 原生配色。
- 只替换 Antigravity 自己的设计变量，并在它的语义类上加绘制效果，不改任何元素的尺寸和位置，Antigravity 改版时不容易失效。
  不需要调试端口或后台程序，卸载汉化即完全还原。原理见 [docs/THEME.md](docs/THEME.md)。

## 自动更新

补丁安装在 `%LOCALAPPDATA%\antigravity-zh-cn`，并创建一个计划任务 `AntigravityZhCN`（登录时及每小时运行一次，后台静默，不弹窗）：

1. 从 GitHub Releases 检查补丁新版本（失败时改用 jsDelivr 镜像），下载后逐文件校验 SHA-256；
2. 如果补丁有新版本，或者 Antigravity 更新后汉化丢失，就在 **Antigravity 未运行时**自动重新打补丁。

此外，汉化后的 Antigravity **退出时**会立即触发一次上述检查（会等 Antigravity 自身的更新安装程序结束后再处理），因此通常下次打开时就已经是最新汉化。

> Antigravity 正在运行时无法修改它的文件，所以新汉化总是在你退出 Antigravity 后才生效。
> 如果 Antigravity 通过「重启以更新」升级后立即重新打开（此时为英文界面），后台会一直等待，你一关闭 Antigravity 就自动重新汉化。

常用命令：

```powershell
$agzh = "$env:LOCALAPPDATA\antigravity-zh-cn\agzh.ps1"
powershell -ExecutionPolicy Bypass -File $agzh -Action Status   # 查看状态
powershell -ExecutionPolicy Bypass -File $agzh -Action Update   # 立即检查更新
```

日志位于 `%LOCALAPPDATA%\antigravity-zh-cn\logs\`。

## 卸载

双击 `%LOCALAPPDATA%\antigravity-zh-cn\卸载汉化.cmd`（或 zip 包里的同名文件，或运行 `agzh.ps1 -Action Uninstall`）：还原英文原版 `app.asar`、删除计划任务，并可选择删除补丁文件。

## 汉化范围

| 部分 | 方式 |
|---|---|
| 主界面：侧边栏、对话、项目邀请、设置、自定义、插件/技能/MCP、权限、Git、浏览器、模型选择和配额提示等 | 运行时翻译，词典超过 8000 条，含 1100 多条带参数模板 |
| 相对时间（2mo、3d、5 minutes ago…） | 正则规则 |
| 原生右键菜单、系统通知、页面内 confirm/alert 对话框 | preload 中拦截翻译 |
| 托盘菜单、退出确认、检查更新、打开文件夹、设备选择、通行密钥、连接信息、WSL 提示、首次启动向导 | 替换 Electron 外壳中的界面文字 |

**不会翻译**：智能体回复正文（Markdown 区域）、代码块、编辑器、终端、输入框中的内容、项目/对话名称、模型和产品名称（Gemini、Claude、Turbo、MCP 等）。

## 原理

- 只修改 `resources\app.asar`（Electron 外壳），保留 `language_server.exe`。首次修改前会备份为 `app.asar.zh-cn-backup`，卸载时原样还原。
- 主界面由 language_server 在本地提供，是编译后的 React 应用。补丁在 `preload.js` 末尾注入翻译器，用 MutationObserver 监听 DOM，
  只替换**整段文字与词典精确匹配**的文本节点，以及 `title` / `placeholder` / `aria-label` 等属性，避免误改你的内容。
- 翻译器运行在 preload 的隔离环境（isolated world）中，不修改页面脚本，不影响功能逻辑。
- 外观主题同样注入 `preload.js`：配色变量在打补丁时预先算好，页面里只在 `<html>` 上切换几个属性。
- 打补丁借用 `Antigravity.exe` 自带的 Node 运行时（`ELECTRON_RUN_AS_NODE`），无需安装 Node.js。下载由 PowerShell 完成，会使用系统代理设置。

## 常见问题

**某些地方还是英文？** 部分文字（例如额度、套餐说明）由服务器下发，不在本地代码里，需要逐步补充。欢迎在 [Issues](https://github.com/RainyMarks/antigravity-zh-cn/issues) 中反馈截图或原文。

**Antigravity 更新后变回英文了？** 退出 Antigravity 即可，后台会自动重新汉化；也可以运行 `agzh.ps1 -Action Update`。

**安装时提示“自动更新任务无法访问补丁文件”？** 请在自己打开的 PowerShell 窗口中运行安装命令，不要在其他应用（例如 AI 助手桌面版）内置的终端里运行。部分打包应用（MSIX）会把写入 `%LOCALAPPDATA%` 的新文件重定向到它自己的私有目录，计划任务和 Antigravity 都无法访问这些文件，自动更新会因此失效。

**想修改某条译文？** 编辑 `%LOCALAPPDATA%\antigravity-zh-cn\zh-cn\dict.json` 后运行一次 `安装汉化.cmd` 即可生效；注意下次自动更新会覆盖本地修改，欢迎直接提交 PR。

## 参与贡献

翻译、补漏和适配新版本的流程见 [docs/MAINTAINING.md](docs/MAINTAINING.md)，译文规范见 [docs/TRANSLATION_GUIDE.md](docs/TRANSLATION_GUIDE.md)。

## 免责声明

本项目为非官方社区项目，与 Google 无关。Antigravity 是 Google 的产品，本仓库不包含其任何代码，仅在你的电脑上修改已安装的应用文件。使用风险自负。

## 许可证

[MIT](LICENSE)
