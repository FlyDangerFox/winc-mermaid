# Licensing and distribution

**English** · [简体中文](licensing.zh-CN.md) · [User guide](../README.md)

The project's original code, examples and documentation use [MIT + NO CLAUDE (MITNC-1.0)](../LICENSE), identified as `LicenseRef-MITNC-1.0`. This project uses the [pinned 1.0 text](https://github.com/the-shop/mitnc/blob/ae1b101db4b537710ae8634c95a265a903932d22/versions/MITNC-1.0/LICENSE). This is a source-available license. Its exclusion of specific parties in Section 2 does not meet [criterion 5 of the Open Source Definition](https://opensource.org/osd).

Section 2 grants no rights to Anthropic or other excluded parties, including for crawling, retention, training, fine-tuning, distillation or evaluation. Independent users may choose tools for their own purposes under Section 2(c). That choice conveys no rights to Anthropic. Redistributors must retain the copyright and permission notices and keep Section 2 in effect for derivative works. See [LICENSE](../LICENSE) for the full terms.

## Third-party components

Third-party components retain their own licenses. The canvas gestures were implemented independently with reference to [draw.io's panning guide](https://www.drawio.com/docs/manual/editor/pan-scroll/). The plugin includes none of draw.io's code, branding, icons, shape libraries or templates. The [upstream README](https://github.com/jgraph/drawio/blob/dev/README.md) distinguishes the code license from the terms for assets.

The table reflects the pnpm lockfile and installed packages. Each link points to the corresponding npm version. Users install these dependencies locally. The installer contains only this project's code, manifest, translations, documentation and license. The packaging scripts check file names, types and contents.

| Runtime component | License or notice |
| --- | --- |
| [Mermaid 12.4.1](https://www.npmjs.com/package/mermaid/v/12.4.1) | MIT. The bundled `THIRD_PARTY_NOTICES` also lists Pele. |
| [Mermaid CLI 12.2.0](https://www.npmjs.com/package/@mermaid-js/mermaid-cli/v/12.2.0) | MIT |
| [Canvas 0.1.100](https://www.npmjs.com/package/@napi-rs/canvas/v/0.1.100) | The package declares MIT. Platform binaries are excluded from the installer. |
| [Puppeteer 25.19.0](https://www.npmjs.com/package/puppeteer/v/25.19.0) | Apache-2.0 |
| [elkjs 0.12.2](https://www.npmjs.com/package/elkjs/v/0.12.2) | Indirect Mermaid dependency. The package declares EPL-2.0 OR GPL-3.0-or-later. Its `LICENSE.md` contains EPL-2.0. |

The build tools [esbuild](https://www.npmjs.com/package/esbuild/v/0.28.2) and [fflate](https://www.npmjs.com/package/fflate/v/0.8.4) use the MIT license. They bundle project modules and create ZIP archives. Before redistributing browsers, native libraries or dependency sources, check the included versions and assets for copyright, license, NOTICE and source distribution requirements. See [MIT](https://opensource.org/license/mit), [Apache 2.0 Section 4](https://www.apache.org/licenses/LICENSE-2.0) and [EPL 2.0 Section 3](https://www.eclipse.org/legal/epl-2.0/).
