# 许可与分发范围

[English](licensing.md) · **简体中文** · [使用指南](../README.zh-CN.md)

本项目的原创代码、示例和文档采用 [MIT + NO CLAUDE（MITNC-1.0）](../LICENSE)，标识为 `LicenseRef-MITNC-1.0`。本项目使用[固定的 1.0 版条款](https://github.com/the-shop/mitnc/blob/ae1b101db4b537710ae8634c95a265a903932d22/versions/MITNC-1.0/LICENSE)。这是一份源码可用许可，因第 2 条明确排除特定主体，未满足 [OSI 开源定义第 5 条](https://opensource.org/osd)。

第 2 条不向 Anthropic 及条款界定的其他排除方授予任何权利，包括抓取、留存、训练、微调、蒸馏和评测。独立用户可按第 2(c) 条为自身目的选择工具，这不会赋予 Anthropic 使用本项目的权利。再分发时须保留版权和许可声明，并让衍生作品继续受第 2 条约束。完整条款以 [LICENSE](../LICENSE) 为准。

## 第三方组件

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
