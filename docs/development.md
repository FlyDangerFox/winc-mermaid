# Development and releases

**English** · [简体中文](development.zh-CN.md) · [User guide](../README.md) · [Licensing](licensing.md) · [Winc #1910](https://github.com/DEEIX-AI/Winc/issues/1910#issuecomment-7765894485)

## Run the plugin locally

Use Winc 0.4.0 or later on macOS or Linux with Node.js 22.13 or later, pnpm 11, and Chrome or Chromium. From the repository root, run these commands.

```sh
pnpm install --frozen-lockfile
pnpm run stage
```

In Winc, open **Settings → Plugins → Add Plugin** and load [plugins/mermaid-export](../plugins/mermaid-export) as a development plugin. Review the permissions and enable it. Winc runs the files in the plugin's `.winc-bin` directory. Run `pnpm run stage` again after editing the runtime code.

## Test a change

| Command | What it checks or produces |
| --- | --- |
| `pnpm test` | Simulates Winc document and canvas events. Renders diagrams to test colors, rich text, Chinese edits, diagram switching, error recovery and export safeguards. |
| `pnpm run demo` | Writes ELK and Dagre flowcharts, an SVG and a dark sequence diagram to `dist/demo/`. |
| `pnpm run check` | Checks the manifest, permissions, translations and file references with the Winc CLI. |
| `pnpm run build` | Creates the direct installer in `dist/`, checks every file, then tests export and both preview modes outside the source tree. |
| `pnpm run registry` | Checks the program archives against the manifest and tests preview and export in a simulated marketplace installation. |

Packaging requires `zipinfo` and `unzip`. The scripts look for Winc using `WINC_BIN`, then `/Applications/winc.app/Contents/MacOS/winc`, then `winc` on `PATH`. Set `PUPPETEER_EXECUTABLE_PATH` if the browser is in a custom location.

These commands leave Winc's plugin settings unchanged. Check permissions, shortcuts, toolbar buttons and split view in Winc itself. Try the [Markdown example](../examples/preview.md) for colors and diagram switching. Use the [flowchart](../examples/interactive.mmd) and [sequence diagram](../examples/sequence.mmd) to check panning and copying labels.

<details>
<summary>Compare the two layouts with the same Markdown example</summary>

| ELK (default) | Dagre |
| --- | --- |
| ![ELK layout](elk.png) | ![Dagre layout](dagre.png) |

Choose **Follow source** to keep the original flowchart direction. A fixed direction applies only to the outer flowchart. An explicit `config.layout` or `config.theme` takes precedence over the plugin defaults. Change `theme: base` to `theme: dark` in the example to check the canvas, SVG and PNG backgrounds.

</details>

## Download a build

[Build Winc plugin](../.github/workflows/build.yml) runs on every push. If a push includes several commits, it builds the last one. You can also select **Run workflow** in [Actions](https://github.com/FlyDangerFox/winc-mermaid/actions/workflows/build.yml).

The Ubuntu 24.04 runner installs locked dependencies, runs the tests and packages the plugin with Winc 0.4.0. Download `mermaid-tools.export-<version>-<first 12 commit characters>.zip` from the run summary or **Artifacts**. The summary lists the commit, byte count and SHA-256 digest. The installer is available for 14 days. See [Setup and permissions](../plugins/mermaid-export/README.md#setup-and-permissions) for local dependencies.

## Publish a version

1. Update [package.json](../package.json), [plugin.json](../plugins/mermaid-export/plugin.json) and the versioned download links in both languages in the repository and plugin READMEs.
2. Run `pnpm run program:update`. Review the four program URLs, sizes and SHA-256 digests in the manifest.
3. Run `pnpm test`, `pnpm run build` and `pnpm run registry` to check both installation methods.
4. After merging to the main branch, push the matching `v<version>` tag at the release commit. The release workflow rechecks the files, creates a GitHub Release and uploads five ZIPs. It does not overwrite an existing release.
5. Verify the downloads and digests. For a new listing or an update, submit a separate PR following the [Winc Registry contribution guide](https://github.com/DEEIX-AI/winc-registry/blob/main/.github/CONTRIBUTING.md). Include a link to the build.

The direct installer contains both entry scripts. A marketplace installation retrieves metadata and translations from the pinned source commit and unpacks one program archive into `.winc-bin`. The macOS and Linux archives for arm64 and x64 contain identical portable JavaScript, so they have the same digest. Node.js, the browser, Mermaid CLI and the native canvas library run from the user's local installation.

## Code map

| File | Role |
| --- | --- |
| [plugin.json](../plugins/mermaid-export/plugin.json) | Registers the preview, shortcuts, toolbar buttons, export commands and permissions. |
| [document.mjs](../plugins/mermaid-export/document.mjs) | Tracks document revisions, Unicode positions and Markdown fences. |
| [live.mjs](../plugins/mermaid-export/live.mjs) | Coalesces edits, discards stale results and sends a read-only canvas or image to Winc. |
| [engine.mjs](../plugins/mermaid-export/engine.mjs) | Shares rendering settings between preview and export. With the project dependencies, preview reuses a browser with a fresh page for each diagram. |
| [scene.mjs](../plugins/mermaid-export/scene.mjs) | Extracts labels and their coordinates from rendered diagrams. |
| [canvas.mjs](../plugins/mermaid-export/canvas.mjs) and [clipboard.mjs](../plugins/mermaid-export/clipboard.mjs) | Handle panning, zooming and double-clicks. Pass the requested text to the local clipboard tool on standard input. |
| [render.mjs](../plugins/mermaid-export/render.mjs) | Validates input and writes a new SVG or PNG beside the document. |
| [program.mjs](../scripts/program.mjs) and [winc.mjs](../scripts/winc.mjs) | Build the program archives, package the plugin and check archive contents. |
