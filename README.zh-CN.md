# Mermaid 预览与导出

[English](README.md) · **简体中文**

在 Winc 左侧写 Mermaid，右侧的图跟着更新。可以拖动平移、双指缩放、双击复制文字，也可以导出 SVG 或 2 倍分辨率的 PNG。

**已从插件市场安装？** 还需要[单独安装 Mermaid CLI（`mmdc`）](plugins/mermaid-export/README.zh-CN.md#环境与授权)。按下方步骤从源码安装时，会一并装好这个工具。

## 安装交互预览

支持 macOS 和 Linux。先准备好 [Winc](https://github.com/DEEIX-AI/Winc/releases) 0.4.0 及以上版本、[Node.js](https://nodejs.org/) 22.13 及以上版本、[pnpm](https://pnpm.io/installation) 11 和 Chrome 或 Chromium。

1. [下载 v0.3.6 源码包](https://github.com/FlyDangerFox/winc-mermaid/archive/refs/tags/v0.3.6.zip)，解压后保留整个文件夹。Winc 会从这里运行插件。
2. 在解压后的 `winc-mermaid-0.3.6` 文件夹里打开终端。确认能看到 `package.json`，依次运行这两条命令。

   ```sh
   pnpm install --frozen-lockfile
   pnpm run stage
   ```

3. 打开 Winc 的「设置 → 插件 → 添加插件 → 加载开发插件」，选择解压目录里的 **`plugins/mermaid-export`** 文件夹。
4. 核对 Node 运行权限和工作区文件读写权限，然后启用插件。「Mermaid CLI 路径」留空即可，插件会自动找到刚装好的工具。

<details>
<summary>已装 Mermaid 命令行工具（mmdc）？可直接用 ZIP 预览和导出图片</summary>

下载 [mermaid-tools.export-0.3.6.zip](https://github.com/FlyDangerFox/winc-mermaid/releases/download/v0.3.6/mermaid-tools.export-0.3.6.zip)，在「设置 → 插件 → 添加插件」中选中这个 ZIP，安装并启用。如果 Winc 找不到 `mmdc`，在「Mermaid CLI 路径」中填入它的绝对路径。其余四个带平台名的 ZIP 由 Winc 市场安装时自动选取。

如果还想拖动、缩放和复制文字，解压上面的源码包，在里面运行 `pnpm install --frozen-lockfile`，再把「Mermaid CLI 路径」设为该目录下 `node_modules/.bin/mmdc` 的完整路径。以后请保留这个目录。

</details>

## 预览第一张图

先用 Winc **打开一个文件夹**，在里面新建 `demo.mmd`，粘贴这段代码。

```text
flowchart TD
A("可以发布吗？")
A -->|"是"| B("发布")
A -->|"否"| C("修改")
style B fill:#183f66,color:#fff
```

macOS 按 **⌥⌘P**，Linux 按 **Ctrl+Alt+P**。也可以点击工具栏里导出按钮旁的眼睛图标，或在编辑区右键选择「Mermaid · 实时预览」。

<p align="center">
  <img src="docs/preview.zh-CN.png" width="372" alt="可以发布吗？「是」指向深蓝色的「发布」方块，「否」指向「修改」方块。">
</p>

把最后一行的 `fill:#183f66` 改成 `fill:#6d28d9`。不用保存，**「发布」方块就会从深蓝变成紫色**。双击方块上的文字，就能复制「发布」两个字。

同样的快捷键也能预览 `.mermaid` 文件和 [Markdown](examples/preview.md) 里的图。把光标移到另一个 `mermaid` 代码块，预览就会切换到对应的图。

## 常用操作

| 想做什么 | 怎么操作 |
| --- | --- |
| 平移缩放 | 拖动画布平移，触控板双指捏合缩放，双击空白处恢复适宽。 |
| 编辑图表 | 在左侧修改源码，右侧预览只读。 |
| 切换布局 | 流程图默认用 ELK 从上到下排列。在「默认布局」中可切换到 Dagre。若要保留 `flowchart LR` 指定的方向，在「流程图方向」中选「跟随源码」。 |
| 导出图片 | 先保存文件，点击「导出 Mermaid 图」，输入不带扩展名的新文件名，选择 SVG 或 2 倍分辨率的 PNG。图片和源文件保存在同一目录，不会覆盖同名文件。 |

## 常见问题

- **预览空白？** 用 Winc 打开文件所在的文件夹，再打开文件。
- **节点全灰，或者拖不动？** 在「设置 → 插件」中确认插件已开启，再选择「Mermaid · 实时预览」。单独安装的 `mmdc` 只能预览静态图片。要拖动或复制文字，请参考[安装交互预览](#安装交互预览)。
- **无法启动 `mmdc`？** 确认解压目录里的 `pnpm install --frozen-lockfile` 已成功执行。用安装包的用户请检查「Mermaid CLI 路径」。
- **找不到浏览器？** 将环境变量 `PUPPETEER_EXECUTABLE_PATH` 设为 Chrome 或 Chromium 可执行文件的完整路径。

## 隐私与许可

插件在本机预览和导出图表，渲染页面保持离线。插件不发送遥测数据，也不读取剪贴板。用其他应用打开导出的 SVG 时，该应用可能加载图中引用的外部资源。

本项目的原创内容采用 [MIT + NO CLAUDE（MITNC-1.0）](LICENSE) 源码可用许可。

[插件使用说明](plugins/mermaid-export/README.zh-CN.md) · [开发与发布](docs/development.zh-CN.md) · [许可与第三方组件](docs/licensing.zh-CN.md)
