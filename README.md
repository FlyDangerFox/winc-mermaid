# Mermaid Preview & Export for Winc

在 Winc 的分栏里查看 Mermaid 图表。使用本地 Mermaid CLI 和 Chrome 渲染，支持独立的 `.mmd`、`.mermaid` 文件和 Markdown 围栏。图表修改后自动刷新，保留 front matter、`classDef`、`style`、标题、换行、虚线和富文本标签。默认使用 ELK，流程图从上向下排列。

[中文说明](plugins/mermaid-export/README.zh-CN.md) · [English](plugins/mermaid-export/README.md) · [MITNC-1.0 · NO CLAUDE](LICENSE) · [Winc #1910](https://github.com/DEEIX-AI/Winc/issues/1910#issuecomment-7765894485)

## 快速试用

1. 准备 Winc 0.4.0 或更高版本、Node.js 22.13 或更高版本、pnpm 11、Chrome 或 Chromium。支持 macOS 和 Linux。先在仓库根目录执行 `pnpm install --frozen-lockfile`，再执行 `pnpm run stage`。浏览器位于其他目录时设置 `PUPPETEER_EXECUTABLE_PATH`。
2. 进入「设置 → 插件 → 添加插件 → 加载开发插件」，选择 [plugins/mermaid-export](plugins/mermaid-export)。核对 Node 脚本和工作区文件权限后启用。若使用 ZIP 安装，项目依赖单独保留，在「Mermaid CLI 路径」里指定仓库内 `node_modules/.bin/mmdc` 的绝对路径。
3. **用 Winc 打开项目文件夹**，再打开 [examples/preview.md](examples/preview.md)。只打开一个工作区外的文件时，Winc 可能无法将图表正文发给插件。
4. 把光标放进 Mermaid 围栏，按 **⌥⌘P**（macOS）或 **Ctrl+Alt+P**（Linux）。也可点击导出图标旁的眼睛，或从编辑区右键菜单中选择「Mermaid · 实时预览」。上下移动光标可切换图表。光标在围栏外时预览第一张。
5. 编辑节点色值，确认预览在保存前更新。要保留图片，可手动导出 SVG 或两倍分辨率 PNG。独立文件可用 [examples/sequence.mmd](examples/sequence.mmd) 验证。导出时同名文件不会被覆盖。

手动安装请在 [Releases](https://github.com/FlyDangerFox/winc-mermaid/releases) 选择 `mermaid-tools.export-<版本>.zip`。四个带平台名的 ZIP 供 Winc 市场下载。社区代码插件的市场展示需要高于 0.4.0 的 Winc 版本。

升级后到「设置 → 插件」确认新版显示「已开启」。Winc 会核对授权版本和入口路径，可能需要重新开启。若节点变灰、拖动和复制都失效，先核对这个开关，再按 ⌥⌘P 选择插件预览。Winc 会记住每种扩展名使用的预览方式。

## 只读画布

打开 [交互样例](examples/interactive.mmd)，按 ⌥⌘P。拖动任意位置平移，双指缩放，双击空白恢复适宽。双击节点、连线标签或标题即可复制纯文本。时序图中，双击任意一行可复制整条消息、参与者名称或注释，保留换行。单击只显示短提示。尺寸和连线由 Mermaid 根据源码自动计算。

交互预览使用项目锁定的 Mermaid 12、Puppeteer 和画布库。仅指定独立 CLI 时保留图片预览。macOS 使用 pbcopy，Linux Wayland 使用 wl-copy，X11 使用 xclip。插件只在双击图中文字时将所选内容送入本地剪贴板，不读取剪贴板，不写回源码。

## 布局与主题

同一个[示例](examples/preview.md)可以选用两种布局。流程图方向可切换为纵向、横向或跟随源码。前两项只调整内存中最外层的流程图声明。子图方向不变。显式的 `config.layout` 优先于插件默认布局。

图表中声明的 `config.theme` 或 `init` 主题优先于插件默认主题。将示例中的 `theme: base` 改为 `theme: dark`，画布、SVG 和 PNG 的背景都会切换为深色。注释里的 `htmlLabels` 不影响标签格式。

| ELK（默认） | Dagre |
| --- | --- |
| ![ELK 渲染结果](docs/elk.png) | ![Dagre 渲染结果](docs/dagre.png) |

## 开发和验证

| 命令 | 验证内容 |
| --- | --- |
| `pnpm run stage` | 生成开发插件的 `.winc-bin`。修改运行时代码后重新执行 |
| `pnpm test` | 模拟 Winc 的标准输入与 JSON-RPC 事件，实跑 Mermaid，检测颜色像素、富文本、中文增量编辑、围栏切换、错误恢复和导出保护 |
| `pnpm run demo` | 在 `dist/demo/` 生成两种布局、SVG 和时序图 |
| `pnpm run check` | 使用 Winc CLI 校验清单、权限、语言包和文件引用 |
| `pnpm run build` | 打包到 `dist/`，核对 ZIP 内每个文件，解压后在源码外运行预览与导出 |
| `pnpm run program:update` | 重新生成清单中的四个程序包 URL、SHA-256 和大小 |
| `pnpm run registry` | 用清单校验程序包，按市场安装目录结构解压并实跑预览与导出 |

构建使用 `zipinfo` 和 `unzip`。macOS 默认寻找 `/Applications/winc.app/Contents/MacOS/winc`，也可设置 `WINC_BIN`。这些命令不会安装插件或改变 Winc 配置。宿主授权、快捷键、工具栏及分栏显示需要在 Winc 中另行验证。

### GitHub Actions 自动打包

每次推送都会触发 [Build Winc plugin](.github/workflows/build.yml)。一次推送包含多次提交时，构建该次推送的最新提交。也可以在 GitHub 的 Actions 页面选择该工作流，点 **Run workflow** 手动构建。

工作流在 Ubuntu 24.04 上按锁文件安装依赖，运行测试，再用 Winc 0.4.0 检查并打包。包内文件比对、隔离导出和两种预览测试全部通过后，在运行摘要或 **Artifacts** 下载 `mermaid-tools.export-<版本>-<提交前12位>.zip`。摘要列出完整提交号、字节数和 SHA-256。产物保留 14 天。

下载的 ZIP 可以直接通过 Winc 的「添加插件」安装。运行依赖及 Mermaid CLI 路径按上面的「快速试用」配置。

### 市场发布

更新版本时同步修改 `package.json`、`plugin.json` 和中英文安装说明。执行 `pnpm run program:update`，复核清单差异，再执行 `pnpm test`、`pnpm run build` 和 `pnpm run registry`。合入主分支后，推送与清单版本对应的 `v<版本>` 标签，Actions 才会创建 Release。发布任务仅使用已通过测试的五个 ZIP，已有版本不会被覆盖。收录和更新需单独向 [Winc Registry](https://github.com/DEEIX-AI/winc-registry/blob/main/.github/CONTRIBUTING.zh-CN.md) 提交 PR。

市场安装从源码归档获取清单、文档和语言包，从 Release 获取 `.winc-bin` 内的两个 Node.js 入口。程序包使用同一份跨平台 JavaScript，macOS 和 Linux 的 arm64、x64 归档内容和摘要相同。Node.js、浏览器、Mermaid CLI 与原生画布库由使用者在本机提供。直接安装的 ZIP 使用相同的两个入口，将入口路径和对应权限改为包内相对位置，不需要额外下载程序包。

### 代码结构

- [plugin.json](plugins/mermaid-export/plugin.json) 注册预览页、快捷键、工具栏和导出命令。
- [live.mjs](plugins/mermaid-export/live.mjs) 合并编辑事件，丢弃过时结果，向 Winc 返回只读画布。
- [canvas.mjs](plugins/mermaid-export/canvas.mjs) 管理拖动、缩放和点选坐标。[clipboard.mjs](plugins/mermaid-export/clipboard.mjs) 仅通过标准输入发送选中的文字。
- [scene.mjs](plugins/mermaid-export/scene.mjs) 读取 Mermaid 渲染后的标签和坐标。

- [document.mjs](plugins/mermaid-export/document.mjs) 处理文档版本、Unicode 位置和 Markdown 围栏。
- [engine.mjs](plugins/mermaid-export/engine.mjs) 让预览和导出共享配置。使用本仓库的 pnpm 依赖时，预览复用浏览器，每张图使用独立页面。其他 CLI 安装可通过可执行文件渲染。

## 许可与分发范围

本项目的原创代码、示例和文档采用 [MIT + NO CLAUDE（MITNC-1.0）](LICENSE)，标识为 `LicenseRef-MITNC-1.0`。本项目使用[固定的 1.0 版条款](https://github.com/the-shop/mitnc/blob/ae1b101db4b537710ae8634c95a265a903932d22/versions/MITNC-1.0/LICENSE)。这是一份源码可用许可，因第 2 条明确排除特定主体，未满足 [OSI 开源定义第 5 条](https://opensource.org/osd)。

第 2 条不向 Anthropic 及条款界定的其他排除方授予任何权利，包括抓取、留存、训练、微调、蒸馏和评测。独立用户可按第 2(c) 条为自身目的选择工具，这不会赋予 Anthropic 使用本项目的权利。再分发时须保留版权和许可声明，并让衍生作品继续受第 2 条约束。完整条款以 [LICENSE](LICENSE) 为准。

### 第三方组件

第三方组件沿用各自的许可。画布手势独立实现。交互参考 [draw.io 的平移说明](https://www.drawio.com/docs/manual/editor/pan-scroll/)，未引入其源码、品牌、图标、图形库或模板。[上游说明](https://github.com/jgraph/drawio/blob/dev/README.md) 将代码许可与素材条件分列。

下表按 pnpm 锁文件和本机安装包核对。版本链接指向对应的 npm 包。依赖由使用者在本地安装，插件 ZIP 只收录本项目代码、语言包、说明和许可文件。打包脚本会检查清单、类型和内容。

| 本地运行时组件 | 已核对的许可或声明 |
| --- | --- |
| [Mermaid 12.4.1](https://www.npmjs.com/package/mermaid/v/12.4.1) | MIT，随包 THIRD_PARTY_NOTICES 另列 Pele |
| [Mermaid CLI 12.2.0](https://www.npmjs.com/package/@mermaid-js/mermaid-cli/v/12.2.0) | MIT |
| [Canvas 0.1.100](https://www.npmjs.com/package/@napi-rs/canvas/v/0.1.100) | MIT 包声明，本地平台二进制不入包 |
| [Puppeteer 25.19.0](https://www.npmjs.com/package/puppeteer/v/25.19.0) | Apache-2.0 包声明 |
| [elkjs 0.12.2](https://www.npmjs.com/package/elkjs/v/0.12.2) | Mermaid 间接依赖，包声明为 EPL-2.0 OR GPL-3.0-or-later，随包 LICENSE.md 为 EPL-2.0 |

构建工具 [esbuild](https://www.npmjs.com/package/esbuild/v/0.28.2) 和 [fflate](https://www.npmjs.com/package/fflate/v/0.8.4) 均采用 MIT 许可，仅用于合并项目内的模块和制作 ZIP。若改为分发浏览器、原生库或依赖源码，需按实际版本复核所有随附组件和素材的版权、许可、NOTICE 及源码提供要求。参见 [MIT](https://opensource.org/license/mit)、[Apache 2.0 第 4 条](https://www.apache.org/licenses/LICENSE-2.0) 和 [EPL 2.0 第 3 条](https://www.eclipse.org/legal/epl-2.0/)。
