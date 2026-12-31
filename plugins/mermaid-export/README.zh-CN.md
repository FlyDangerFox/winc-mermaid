# Mermaid Preview & Export

用本机 Mermaid 渲染器预览 `.mmd`、`.mermaid` 和 Markdown 中的 Mermaid 代码块。支持图表标题、主题变量、节点和连线样式、换行及 Markdown 标签。默认使用 ELK，流程图从上向下排列。

**从插件市场或 ZIP 安装后，还需单独安装 Mermaid CLI（`mmdc`）。** 首次预览前请按[环境与授权](#环境与授权)完成配置。

## 实时预览

1. 用 Winc 打开图表所在的文件夹，打开文件。在 Markdown 中把光标放进一对完整的 `mermaid` 围栏。
2. 点击工具栏导出按钮旁的「Mermaid · 实时预览」，也可以用编辑区右键菜单。macOS 快捷键为 **⌥⌘P**，Linux 为 **Ctrl+Alt+P**。
3. 修改图表即可更新右侧预览，无需保存。Markdown 每次显示一张图，光标在围栏外时显示第一张。语法出错时会标注上一次成功的预览。
4. 在「选择预览方式」里可切回 Winc 内置预览。Winc 会按文件扩展名记住选择。

在插件设置里调整布局、方向和主题。支持 ELK 或 Dagre。图中显式声明的 `config.layout` 和 `config.theme` 优先。使用项目锁定的依赖时，画布、SVG 和 PNG 的背景也会跟随 `init` 指令中的主题。方向选项仅改变渲染副本最外层的 `graph` 或 `flowchart`，保留子图方向、其他图种和磁盘原文。需要保留 `LR`、`RL` 或 `BT` 时选「跟随源码」。预览和导出共用这些选项。

## 拖动和复制

- 拖动任意位置移动视野。双指捏合缩放，双击空白处恢复适宽。小图限制初始放大倍数，避免文字过大。
- 双击方块、连线标签或标题，复制对应的纯文本。时序图中，双击任意一行即可复制整条消息、参与者名称或注释，保留换行。单击只给出短提示，拖动不会复制。
- 预览只读。修改左侧源码后，由 Mermaid 自动计算尺寸和连线。插件不改写文档，也不读剪贴板。

画布需要支持画布的 Winc 和本仓库锁定的依赖。普通独立 CLI 仍可提供图片预览。复制在 macOS 调用系统 pbcopy，Linux Wayland 使用 wl-copy，X11 使用 xclip。复制只把已选文字送到本地工具的标准输入。

## 环境与授权

- macOS 或 Linux，Winc 0.4.0 及以上、Node.js 22.13 及以上、Chrome 或 Chromium。浏览器不在常见位置时可设置 `PUPPETEER_EXECUTABLE_PATH`。
- **交互预览与导出**　下载并解压 [v0.3.6 源码包](https://github.com/FlyDangerFox/winc-mermaid/archive/refs/tags/v0.3.6.zip)，在根目录用 pnpm 11 执行 `pnpm install --frozen-lockfile`，一次装好 Mermaid CLI 和画布依赖。保留这个文件夹，把 Winc 的「Mermaid CLI 路径」设为其中 `node_modules/.bin/mmdc` 的绝对路径。
- **图片预览与导出**　如果已经单独安装了 `mmdc`，Winc 可以从 PATH 查找。找不到时，请在「Mermaid CLI 路径」中填写它的绝对路径。
- 市场安装时，Winc 会下载对应平台的程序包，校验后解压到 `.winc-bin`。手动安装请选择 [mermaid-tools.export-0.3.6.zip](https://github.com/FlyDangerFox/winc-mermaid/releases/download/v0.3.6/mermaid-tools.export-0.3.6.zip)。其余四个带平台名的压缩包供 Winc 安装时使用。加载开发插件时，安装依赖或修改源码后需执行 `pnpm run stage`。
- 插件申请工作区文件读写权限，以及用 Node 启动预览和导出入口的权限。两个入口都不通过 Shell 执行。
- 升级后若预览只剩灰色方块，请确认「设置 → 插件」中当前版本显示「已开启」，再选择「Mermaid · 实时预览」。Winc 0.4.0 可能需要对新版本重新授权。
- 只使用可信的程序和图表。本插件不自动安装依赖。

## 数据处理

- Winc 提供编辑器缓冲区（含未保存的文本）、文档信息、光标选区和插件设置。预览进程在内存中维护文档状态，将当前图表交给本机渲染器。
- 渲染器会使用临时配置文件和浏览器用户目录。画布可能将像素写到 Winc 指定的帧文件。手动导出会在源文件旁新建图片。双击标签时将文字写入系统剪贴板。插件不改写源码，不读取剪贴板。
- 插件不发送遥测数据，也不向在线渲染服务上传文档。所选 CLI 以当前用户权限运行。
- 预览和导出时，渲染页面保持离线，不加载图表或 `themeCSS` 引用的远程资源。导出的 SVG 仍可能包含外部网址，用其他应用打开时，该应用可能访问这些网址。

## 导出

在已保存到本机的文件中，点击「导出 Mermaid 图」或在编辑区右键菜单里查找 Mermaid。导出 Markdown 时将光标放在 Mermaid 围栏正文中。选择 SVG 或 2× PNG，输入不含扩展名的新文件名。图像保存在源文件旁，Winc 会打开结果。不会覆盖同名文件。

## 许可

本插件的原创内容采用 [MIT + NO CLAUDE（MITNC-1.0）](LICENSE) 源码可用许可。第 2 条不向 Anthropic 及其他排除方授权，包括抓取、留存、训练、微调、蒸馏和评测。再分发时须保留版权和许可声明，衍生作品继续受第 2 条约束。第三方依赖沿用各自的许可。
