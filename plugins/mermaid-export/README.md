# Mermaid Preview & Export

Preview a standalone `.mmd` or `.mermaid` file or the Mermaid block under the cursor in Markdown. The local Mermaid renderer handles front matter, titles, styles, rich labels and line breaks. Flowcharts use ELK and run top to bottom by default.

**Marketplace and ZIP installs require a separate installation of Mermaid CLI (`mmdc`).** Follow the [setup instructions](#setup-and-permissions) before opening a preview.

## Live preview

1. Open the containing folder in Winc. Open a diagram file or place the cursor inside a closed `mermaid` fence.
2. Use **Mermaid · Live Preview** next to the export button, the editor context menu, **⌥⌘P** on macOS or **Ctrl+Alt+P** on Linux.
3. Edit without saving. Markdown shows one diagram at a time and falls back to the first block outside a fence. Syntax errors are marked above the last successful preview.
4. Use **Preview With** to switch back to the built-in preview. Winc remembers the provider for each file extension.

The layout, flowchart direction and theme settings apply to both preview and export. A diagram's `config.layout` and `config.theme` take precedence over the plugin defaults. With the pinned dependencies, the canvas, SVG and PNG backgrounds also follow the theme set in an `init` directive. Vertical or horizontal mode changes only the outer `graph` or `flowchart` declaration in memory. Choose **Follow source** to preserve the original direction. Subgraph directions and other diagram types stay intact.

## Pan and copy

Drag anywhere to pan. Pinch to zoom. Double-click empty space to restore the fitted view. Small diagrams have a cap on initial magnification. Double-click a shape, edge label or title to copy its displayed text with line breaks. In a sequence diagram, double-click any line to copy the entire message, participant name or note. A single click shows a brief hint. Dragging does not copy.

The preview is read-only. Edit the source to change the layout. The canvas requires Winc canvas support and the pinned project dependencies. Standalone CLI installations retain image previews. Copy sends only the requested label on standard input to pbcopy on macOS, wl-copy on Linux Wayland or xclip on X11. The plugin never reads the clipboard.

## Setup and permissions

- Winc 0.4.0 or later on macOS or Linux, Node.js 22.13 or later, and Chrome or Chromium. Set `PUPPETEER_EXECUTABLE_PATH` if needed.
- **Interactive preview and export** — Download and extract the [v0.3.6 source ZIP](https://github.com/FlyDangerFox/winc-mermaid/archive/refs/tags/v0.3.6.zip). Run `pnpm install --frozen-lockfile` at the root with pnpm 11 to install Mermaid CLI and the canvas dependencies. Keep the folder and set **Mermaid CLI path** in Winc to the absolute path of its `node_modules/.bin/mmdc`.
- **Image preview and export** — If you already have a standalone `mmdc` on PATH, Winc can use it directly. Otherwise, set **Mermaid CLI path** to the executable's absolute path.
- The marketplace downloads a verified program archive into `.winc-bin`. For direct installation, use [mermaid-tools.export-0.3.6.zip](https://github.com/FlyDangerFox/winc-mermaid/releases/download/v0.3.6/mermaid-tools.export-0.3.6.zip). The four platform archives are for Winc's installer. To load this plugin in place during development, run `pnpm run stage` after installing or changing the sources.
- Winc grants workspace read/write access and permission to run Node with the preview and export entry points. No shell command is requested.
- If the diagram turns gray after an upgrade, check that the current version is enabled in Settings → Plugins, then choose Mermaid · Live Preview. Winc 0.4.0 may require approval for the new version.
- Use trusted programs and diagrams. The plugin does not install dependencies automatically.

## Data handling

- Winc supplies the editor buffer (including unsaved text), document metadata, selection and plugin settings. The preview keeps document state in memory and passes the selected diagram to the local renderer.
- The renderer uses temporary configuration files and a browser profile. Canvas frames may be written to files supplied by Winc. Export creates a new image beside the document. Double-clicking a label writes its text to the system clipboard. The plugin never edits the source or reads the clipboard.
- The plugin sends no telemetry or document content to a hosted rendering service. The selected CLI runs locally with the user's permissions.
- The rendering page stays offline during preview and export. Remote resources referenced by the diagram, including those in `themeCSS`, won't load. An exported SVG can still contain external URLs that another app may fetch when you open it.

## Export

Open a local file with a saved path. For Markdown, place the cursor inside a complete Mermaid block. Choose **Export Mermaid** on the toolbar or in the editor menu. Enter a new file name without an extension and choose SVG or 2× PNG. Winc opens the new file beside the source. Existing files are never replaced.

## License

The plugin's original material uses the [MIT + NO CLAUDE license (MITNC-1.0)](LICENSE), a source-available license. Section 2 grants no rights to Anthropic or other excluded parties, including for crawling, retention, training, fine-tuning, distillation or evaluation. Redistributors must preserve the copyright and permission notices. Section 2 also applies to derivative works. Third-party dependencies retain their own licenses.

[简体中文](README.zh-CN.md)
