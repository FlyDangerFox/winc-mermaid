# 开发、测试与发布

[English](development.md) · **简体中文** · [使用指南](../README.zh-CN.md) · [许可与第三方组件](licensing.zh-CN.md) · [Winc #1910](https://github.com/DEEIX-AI/Winc/issues/1910#issuecomment-7765894485)

## 在本地运行

在 macOS 或 Linux 上准备 Winc 0.4.0 及以上版本、Node.js 22.13 及以上版本、pnpm 11 和 Chrome 或 Chromium。进入仓库根目录，运行以下命令。

```sh
pnpm install --frozen-lockfile
pnpm run stage
```

在 Winc 的「设置 → 插件 → 添加插件 → 加载开发插件」中选择 [plugins/mermaid-export](../plugins/mermaid-export)，核对权限后启用。Winc 直接从这个目录加载插件，启动的是 `.winc-bin` 里的文件。修改运行时代码后重新执行 `pnpm run stage`。

## 验证修改

| 命令 | 检查内容 |
| --- | --- |
| `pnpm test` | 模拟 Winc 的文档和画布事件，实际渲染并检查颜色、富文本、中文编辑、图表切换、错误恢复和导出保护 |
| `pnpm run demo` | 在 `dist/demo/` 生成 ELK 和 Dagre 流程图、SVG 和深色时序图 |
| `pnpm run check` | 用 Winc CLI 校验清单、权限、语言包和文件引用 |
| `pnpm run build` | 在 `dist/` 生成手动安装包，逐项比对包内文件，在源码目录外测试导出和两种预览方式 |
| `pnpm run registry` | 按清单校验程序包，模拟市场安装目录结构，测试导出和预览 |

打包需要 `zipinfo` 和 `unzip`。脚本优先使用 `WINC_BIN` 指定的可执行文件，其次查找 `/Applications/winc.app/Contents/MacOS/winc`，最后在 `PATH` 中查找 `winc`。浏览器安装在其他位置时，请设置 `PUPPETEER_EXECUTABLE_PATH`。

这些命令不会替你安装或启用插件。授权、快捷键、工具栏和分栏显示仍需在 Winc 中验证。可用 [Markdown 示例](../examples/preview.md) 测试颜色和图表切换，用 [独立流程图](../examples/interactive.mmd) 和 [时序图](../examples/sequence.mmd) 测试拖动及文字复制。

<details>
<summary>对比同一份 Markdown 示例的两种布局</summary>

| ELK（默认） | Dagre |
| --- | --- |
| ![ELK 渲染结果](elk.png) | ![Dagre 渲染结果](dagre.png) |

选择「跟随源码」可以保留流程图原来的方向。固定方向只影响最外层的流程图。图中声明的 `config.layout` 和 `config.theme` 优先于插件默认值。把示例中的 `theme: base` 改为 `theme: dark`，检查画布、SVG 和 PNG 的背景是否都切换到深色。

</details>

## 查找构建产物

每次推送都会触发 [Build Winc plugin](../.github/workflows/build.yml)。一次推送包含多次提交时，工作流构建最新提交。也可以在 [Actions](https://github.com/FlyDangerFox/winc-mermaid/actions/workflows/build.yml) 中选择 **Run workflow** 手动构建。

工作流在 Ubuntu 24.04 上按锁文件安装依赖、运行测试，再用 Winc 0.4.0 检查并打包。成功后，在运行摘要或 **Artifacts** 中下载 `mermaid-tools.export-<版本>-<提交前12位>.zip`。摘要列出提交号、字节数和 SHA-256。安装包保留 14 天，使用方法见[插件安装说明](../plugins/mermaid-export/README.zh-CN.md#环境与授权)。

## 发布新版本

1. 同步更新 [package.json](../package.json)、[plugin.json](../plugins/mermaid-export/plugin.json)、首页和插件中英文说明中的版本与下载链接。
2. 运行 `pnpm run program:update`，检查清单中四个程序包的 URL、字节数和 SHA-256。
3. 依次运行 `pnpm test`、`pnpm run build` 和 `pnpm run registry`，检查两种安装方式。
4. 合入主分支后，在待发布提交上推送对应的 `v<版本>` 标签。本项目的 Actions 会重新验证并创建 Release，上传五个 ZIP。已有版本不会被覆盖。
5. 核对 Release 下载和校验值。首次收录或更新版本时，按 [Winc Registry 投稿指南](https://github.com/DEEIX-AI/winc-registry/blob/main/.github/CONTRIBUTING.zh-CN.md) 单独提交 PR，附上构建记录。

手动安装包直接包含预览和导出脚本。市场安装从指定的源码提交获取清单、文档和语言包，再从 Release 获取适配本机的程序包，解压到 `.winc-bin`。macOS 和 Linux 各有 arm64、x64 两种包。四个包使用相同的跨平台 JavaScript，所以摘要一致。Node.js、浏览器、Mermaid CLI 和原生画布库由用户在本机提供。

## 代码入口

| 文件 | 职责 |
| --- | --- |
| [plugin.json](../plugins/mermaid-export/plugin.json) | 声明预览页、快捷键、工具栏按钮、导出命令和权限 |
| [document.mjs](../plugins/mermaid-export/document.mjs) | 处理文档版本、Unicode 位置和 Markdown 代码块 |
| [live.mjs](../plugins/mermaid-export/live.mjs) | 合并编辑事件，丢弃过时结果，向 Winc 返回只读画布或图片 |
| [engine.mjs](../plugins/mermaid-export/engine.mjs) | 让预览和导出共享渲染配置。使用项目依赖预览时复用浏览器，每张图单独打开页面 |
| [scene.mjs](../plugins/mermaid-export/scene.mjs) | 从渲染结果提取标签和坐标 |
| [canvas.mjs](../plugins/mermaid-export/canvas.mjs) 和 [clipboard.mjs](../plugins/mermaid-export/clipboard.mjs) | 处理平移、缩放和双击。通过标准输入把选中的文字传给本地剪贴板工具 |
| [render.mjs](../plugins/mermaid-export/render.mjs) | 校验输入并在源文件旁新建 SVG 或 PNG |
| [program.mjs](../scripts/program.mjs) 和 [winc.mjs](../scripts/winc.mjs) | 生成程序包、打包插件并验证归档内容 |
