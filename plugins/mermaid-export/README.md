# Mermaid Preview & Export

Preview a standalone `.mmd` or `.mermaid` file or the Mermaid block under the cursor in Markdown. The local Mermaid renderer handles front matter, titles, styles, rich labels and line breaks. Flowcharts use ELK and run top to bottom by default.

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
- The development plugin finds Mermaid CLI 12.2.0 in `node_modules/.bin/mmdc` after `pnpm install --frozen-lockfile` in the checkout. The ZIP contains only the plugin. Set **Mermaid CLI path** to the absolute path of a trusted `mmdc` executable or make it available on Winc's PATH.
- Version 0.3.4 keeps the Node entries and workspace permission of 0.2.0. Winc grants both read and write access. Preview subscribes to the editor buffer. Only manual export creates a new image beside the source.
- If the diagram turns gray after an upgrade, check that the current version is enabled in Settings → Plugins, then choose Mermaid · Live Preview. Winc 0.4.0 may require approval for the new version.
- Use trusted programs and diagrams. No dependencies are installed automatically. External resources referenced in diagrams may cause browser requests.

## Export

Open a local file with a saved path. For Markdown, place the cursor inside a complete Mermaid block. Choose **Export Mermaid** on the toolbar or in the editor menu. Enter a new file name without an extension and choose SVG or 2× PNG. Winc opens the new file beside the source. Existing files are never replaced.

## License

The plugin's original material uses the [MIT + NO CLAUDE license (MITNC-1.0)](LICENSE), a source-available license. Section 2 grants no rights to Anthropic or other excluded parties, including for crawling, retention, training, fine-tuning, distillation or evaluation. Redistributors must preserve the copyright and permission notices. Section 2 also applies to derivative works. Third-party dependencies retain their own licenses.

[简体中文](README.zh-CN.md)
