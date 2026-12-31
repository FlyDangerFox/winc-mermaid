# Mermaid Preview & Export for Winc

**English** · [简体中文](README.zh-CN.md)

Preview Mermaid diagrams beside your code in Winc as you type. Pan, zoom, double-click labels to copy them, or export a diagram as SVG or 2× PNG.

**Installed from the marketplace?** You'll need to [install Mermaid CLI (`mmdc`) separately](plugins/mermaid-export/README.md#setup-and-permissions). The source setup below installs it for you.

## Install the interactive preview

On macOS or Linux, you'll need [Winc](https://github.com/DEEIX-AI/Winc/releases) 0.4.0+, [Node.js](https://nodejs.org/) 22.13+, [pnpm](https://pnpm.io/installation) 11 and Chrome or Chromium.

1. [Download the v0.3.6 source ZIP](https://github.com/FlyDangerFox/winc-mermaid/archive/refs/tags/v0.3.6.zip) and extract it to a permanent location. Winc runs the plugin directly from this folder.
2. Open a terminal in `winc-mermaid-0.3.6` (the folder with `package.json`) and run both commands.

   ```sh
   pnpm install --frozen-lockfile
   pnpm run stage
   ```

3. In Winc, go to **Settings → Plugins → Add Plugin**. Load `plugins/mermaid-export` from the extracted folder as a development plugin.
4. Review the permissions to run Node and read and write workspace files, then enable the plugin. Leave **Mermaid CLI path** blank to use the local renderer.

<details>
<summary>Already have Mermaid CLI (mmdc)? Get the ZIP for image preview and export</summary>

Install [mermaid-tools.export-0.3.6.zip](https://github.com/FlyDangerFox/winc-mermaid/releases/download/v0.3.6/mermaid-tools.export-0.3.6.zip) under **Settings → Plugins → Add Plugin** and enable it. If Winc can't find `mmdc`, set **Mermaid CLI path** to the executable's absolute path. The four platform ZIPs are for Winc's marketplace installer.

For panning, zooming and copying labels with this ZIP, extract the source archive above, run `pnpm install --frozen-lockfile` there and point **Mermaid CLI path** to the full path of `node_modules/.bin/mmdc` in that folder. Keep the folder in place.

</details>

## Preview your first diagram

Open a **folder** in Winc, create `demo.mmd` inside it and paste this example.

```text
flowchart TD
A("Ready?")
A -->|Yes| B("Publish")
A -->|No| C("Revise")
style B fill:#183f66,color:#fff
```

Press **⌥⌘P** on macOS or **Ctrl+Alt+P** on Linux. You can also click the **eye icon** beside Export or right-click in the editor and choose **Mermaid · Live Preview**.

<p align="center">
  <img src="docs/preview.png" width="372" alt="Ready? Yes leads to the dark blue Publish box. No leads to Revise.">
</p>

Change `fill:#183f66` to `fill:#6d28d9` on the last line. The **Publish** box turns purple before you save. Double-click the label to copy `Publish`.

The same shortcut works in `.mermaid` files and [Markdown](examples/preview.md). Move the cursor between `mermaid` code blocks to switch diagrams.

## Work with the preview

| Task | How |
| --- | --- |
| Move or zoom | Drag the diagram or pinch on the trackpad. Double-click empty space to fit the width. |
| Change text or colors | Edit the source. The preview is read-only. |
| Change the layout | Flowcharts use ELK and run top to bottom by default. Switch to Dagre under **Default layout**. To preserve `flowchart LR`, set **Flowchart direction** to **Follow source**. |
| Export an image | Save the file. Click **Export Mermaid**, enter a new name without an extension and choose SVG or 2× PNG. The image appears in the same folder. Existing files stay intact. |

## Troubleshooting

- **Blank preview?** Open the containing folder in Winc, then reopen the file.
- **Gray shapes or no interaction?** Enable the plugin under **Settings → Plugins** and choose **Mermaid · Live Preview**. A standalone `mmdc` provides a static image. Follow the [interactive setup](#install-the-interactive-preview) for panning and copying.
- **Can’t start `mmdc`?** Check that `pnpm install --frozen-lockfile` succeeded in the extracted folder. For a ZIP installation, check **Mermaid CLI path**.
- **Browser not found?** Set `PUPPETEER_EXECUTABLE_PATH` to the full path of your Chrome or Chromium executable.

## Privacy and license

The plugin renders previews and exports locally with the browser page offline. It sends no telemetry and never reads the clipboard. Opening an exported SVG in another app may load external resources referenced in the diagram.

The project's original work uses the source-available [MIT + NO CLAUDE license (MITNC-1.0)](LICENSE).

[Plugin guide](plugins/mermaid-export/README.md) · [Development and releases](docs/development.md) · [Licensing and dependencies](docs/licensing.md)
