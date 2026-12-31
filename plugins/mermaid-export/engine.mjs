// SPDX-License-Identifier: LicenseRef-MITNC-1.0

import { execFile } from 'node:child_process'
import { existsSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import { dirname, isAbsolute, join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { readScene } from './scene.mjs'

export class ExportError extends Error {}

// Keep the original YAML, comments and init directives in the rendering copy.
// Only a delimiter with the opening indentation closes Mermaid front matter.
function splitHeader(text) {
  text = text.replace(/^\uFEFF/, '')
  const front = /^([ \t]*)---[ \t]*\r?\n((?:[^\n]*\n)*?)\1---[ \t]*\r?\n/.exec(text)
  const yaml = front?.[2] ?? ''
  const rest = text.slice(front?.[0].length ?? 0)
  const prefix = /^(?:\s|%%\{[\s\S]*?\}%%|%%[^\r\n]*)*/.exec(rest)[0]
  return { yaml, prefix, header: (front?.[0] ?? '') + prefix, body: rest.slice(prefix.length) }
}

// Standalone CLI installs may not expose the JS parser. Only accept the
// specific block-style YAML paths we use, never words inside comments,
// titles or unrelated subtrees. Mermaid itself still reads the full source.
function plainOptions(yaml) {
  const options = {}
  const parents = []
  for (const line of yaml.split(/\r?\n/)) {
    const content = line.trimStart()
    if (!content || content.startsWith('#')) continue
    const indent = line.length - content.length
    while (parents.length && parents.at(-1).indent >= indent) parents.pop()
    const entry = /^([\w-]+):(?:\s+(.*))?$/.exec(content.trimEnd())
    if (!entry) continue
    const [, key, raw = ''] = entry
    if (!raw || /^[#|>]/.test(raw)) {
      parents.push({ key, indent })
      continue
    }
    const path = [...parents.map(p => p.key), key].join('.')
    const value = raw.replace(/\s+#.*$/, '').trim().replace(/^(["'])(.*)\1$/, '$2')
    if (path === 'config.theme') options.theme = value
    // Mermaid 12 uses the top-level fontFamily to draw SVG text. Preserve a
    // plain YAML font list even when the Node parser strips this CSS field.
    if (path === 'config.themeVariables.fontFamily' && /^[\p{L}\p{N} ,.'"_\-]+$/u.test(value)) {
      options.fontFamily = value
    }
    if (!/^(true|false)$/i.test(value)) continue
    if (path === 'config.htmlLabels') options.htmlLabels = value.toLowerCase() === 'true'
    if (path === 'config.flowchart.htmlLabels') options.flowLabels = value.toLowerCase() === 'true'
  }
  return options
}

function projectCli(cli) {
  return cli.endsWith('/node_modules/.bin/mmdc') && existsSync(cli)
}

async function diagramOptions(cli, { header, yaml, prefix }) {
  if (!yaml && !prefix.includes('%%{')) return {}
  const options = plainOptions(yaml)
  // Resolve only beside the configured pnpm CLI, never in the document's
  // directory. Parse the header with a fixed diagram so the document body
  // is rendered only once. Mermaid handles inline YAML and legacy directives.
  if (projectCli(cli) && existsSync(join(dirname(cli), '../mermaid/package.json'))) {
    try {
      const module = createRequire(cli).resolve('mermaid')
      const { default: mermaid } = await import(pathToFileURL(module).href)
      const parsed = await mermaid.parse(header + '\ninfo', { suppressErrors: true })
      if (parsed?.config) {
        const { theme, htmlLabels, flowchart } = parsed.config
        return { theme, htmlLabels: htmlLabels ?? flowchart?.htmlLabels, fontFamily: options.fontFamily }
      }
    } catch { /* The selected CLI may use another Mermaid version. */ }
  }
  for (const match of prefix.matchAll(/^[ \t]*%%\{\s*(?:init|initialize)\s*:\s*(\{[\s\S]*?\})\s*\}%%/gm)) {
    try {
      // Mermaid also accepts single-quoted JSON in legacy directives.
      const init = JSON.parse(match[1].includes('"') ? match[1] : match[1].replaceAll("'", '"'))
      if (typeof init.theme === 'string') options.theme = init.theme
      if (typeof init.htmlLabels === 'boolean') options.htmlLabels = init.htmlLabels
      if (typeof init.flowchart?.htmlLabels === 'boolean') options.flowLabels = init.flowchart.htmlLabels
    } catch { /* Leave non-JSON directives to Mermaid. */ }
  }
  options.htmlLabels ??= options.flowLabels
  return options
}

// Only the outer declaration is eligible. Leave YAML, init directives, subgraph
// directions, text labels and other kinds of diagram byte-for-byte intact.
function orientedText({ header, body }, direction) {
  if (direction === 'source') return header + body
  return header + body.replace(
    /^((?:graph|flowchart)\b)(?:[ \t]+(TD|TB|BT|LR|RL)\b)?(?=[\s;]|$)/i,
    (_, kind, current) => kind + ' ' + (direction === 'TD' && current === 'TB' ? 'TB' : direction),
  )
}

export function orient(source, direction) {
  return orientedText(splitHeader(source), direction)
}

function renderer(specified) {
  if (specified) {
    if (!isAbsolute(specified)) throw new ExportError('请指定 mmdc 的绝对路径。')
    return specified
  }
  // Resolve relative to the plugin source, never to the Markdown being viewed.
  const plugin = new URL(import.meta.url.includes('/.winc-bin/') ? '../' : './', import.meta.url)
  const local = fileURLToPath(new URL('../../node_modules/.bin/mmdc', plugin))
  return existsSync(local) ? local : 'mmdc'
}

export function browserEnv() {
  if (process.env.PUPPETEER_EXECUTABLE_PATH) return process.env
  const candidates = process.platform === 'darwin'
    ? ['/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
       '/Applications/Chromium.app/Contents/MacOS/Chromium']
    : ['/usr/bin/google-chrome', '/usr/bin/google-chrome-stable', '/usr/bin/chromium', '/usr/bin/chromium-browser']
  const executable = candidates.find(path => existsSync(path))
  return executable ? { ...process.env, PUPPETEER_EXECUTABLE_PATH: executable } : process.env
}


function failure(error) {
  // Do not return stderr: it can contain source text and local paths.
  const line = error.match(/(?:parse|lexical) error on line (\d+)/i)?.[1]
  if (line) return new ExportError('Mermaid 语法错误，请检查图内第 ' + line + ' 行附近。')
  if (/chrome|browser|executablePath/i.test(error)) {
    return new ExportError('浏览器启动失败，请检查 Chrome、Chromium 或 PUPPETEER_EXECUTABLE_PATH。')
  }
  return new ExportError('渲染失败，请检查图表类型、语法和 Mermaid CLI 版本。')
}

function run(cli, args, cwd, text) {
  return new Promise((resolve, reject) => {
    const child = execFile(cli, args, {
      cwd, env: browserEnv(), encoding: 'buffer', shell: false,
      timeout: 30000, maxBuffer: 32 * 1024 * 1024,
    }, (error, stdout, stderr) => {
      if (!error) return resolve(stdout)
      if (['ENOENT', 'EACCES'].includes(error.code)) {
        return reject(new ExportError('无法启动 mmdc。请设置 Mermaid CLI 路径，或在开发项目执行 pnpm install。'))
      }
      if (error.code === 'ERR_CHILD_PROCESS_STDIO_MAXBUFFER') {
        return reject(new ExportError('导出结果超过 32 MiB，请简化图表。'))
      }
      if (error.killed) return reject(new ExportError('渲染超过 30 秒，请检查图表规模与浏览器环境。'))
      reject(failure(stderr.toString('utf8')))
    })
    // A failed launch or early exit can also close the pipe.
    child.stdin.on('error', error => { if (error.code !== 'EPIPE') reject(error) })
    child.stdin.end(text)
  })
}

function validate(bytes, format) {
  if (format === 'svg') {
    const svg = bytes.toString('utf8').trim()
    if (!/^<svg[\s>]/.test(svg) || !svg.endsWith('</svg>')) {
      throw new ExportError('渲染器未返回完整的 SVG。')
    }
  } else if (!bytes.subarray(0, 8).equals(Buffer.from('89504e470d0a1a0a', 'hex'))
      || !bytes.subarray(-12).equals(Buffer.from('0000000049454e44ae426082', 'hex'))) {
    throw new ExportError('渲染器未返回完整的 PNG。')
  }
  return bytes
}

// Winc can terminate the plugin's process group without sending winc/exit.
// Chrome is in its own group, but it exits when the debugging pipe closes.
// Standalone mmdc creates its own pages, so also block network traffic at
// launch. The proxy has no route, even for literal IPs and loopback URLs.
const launchOptions = {
  pipe: true,
  args: [
    '--host-resolver-rules=MAP * ~NOTFOUND',
    '--proxy-server=http://offline.invalid:9',
    '--proxy-bypass-list=<-loopback>',
  ],
}

// Both the canvas and Mermaid CLI's renderMermaid create a page per diagram.
// Set it offline before either renderer can see document-controlled CSS.
function offlinePages(browser) {
  return {
    async newPage() {
      const page = await browser.newPage()
      try {
        await page.setOfflineMode(true)
        return page
      } catch (error) {
        await page.close().catch(() => {})
        throw error
      }
    },
  }
}

let session

export async function closePreview() {
  const current = session
  session = undefined
  await current?.browser.close().catch(() => {})
}

async function warmRenderer(cli) {
  if (session?.cli === cli && session.browser.connected) return session
  await closePreview()
  if (!projectCli(cli)) return
  const modules = dirname(dirname(cli))
  const local = createRequire(cli)
  const resolve = local.resolve
  const packages = ['@mermaid-js/mermaid-cli', 'puppeteer']
  if (!packages.every(name => existsSync(join(modules, name, 'package.json')))) return
  const [{ renderMermaid }, { default: puppeteer }] = await Promise.all(
    packages.map(name => import(pathToFileURL(resolve(name)).href)),
  )
  const browser = await puppeteer.launch({
    ...launchOptions,
    executablePath: browserEnv().PUPPETEER_EXECUTABLE_PATH, headless: true, protocolTimeout: 30000,
  })
  session = { cli, renderMermaid, browser, pages: offlinePages(browser) }
  try {
    // Resolve these only at the trusted pnpm location, never from an open document.
    session.mermaid = local.resolve('mermaid/dist/mermaid.min.js')
    session.canvas = local('@napi-rs/canvas')
  } catch {
    // Other Mermaid CLI installations retain their ordinary PNG preview.
  }
  return session
}

export async function render(source, {
  format = 'png', layout = 'elk', direction = 'TD', theme = 'default', mmdcPath, scale = 2, live = false, interactive = false,
} = {}) {
  if (!['svg', 'png'].includes(format) || !['elk', 'dagre'].includes(layout)
      || !['default', 'dark', 'forest', 'neutral'].includes(theme)
      || !['TD', 'LR', 'source'].includes(direction)) {
    throw new ExportError('请检查图表格式、布局、方向和主题。')
  }
  const cli = renderer(mmdcPath)
  const parts = splitHeader(source)
  const text = orientedText(parts, direction)
  const options = await diagramOptions(cli, parts)
  const background = (options.theme ?? theme) === 'dark' ? '#181b22' : '#ffffff'
  const { fontFamily, htmlLabels } = options
  const config = {
    layout,
    ...(fontFamily ? { fontFamily } : {}),
    htmlLabels: typeof htmlLabels === 'boolean' ? htmlLabels : /<(?:b|strong|em|i|u|s|sub|sup|span)\b/i.test(parts.body),
    securityLevel: 'strict',
    flowchart: { diagramPadding: 16 },
    // With SVG text, translucent edge labels let lines cross the glyphs.
    themeCSS: '.edgeLabel rect.background { opacity: 1; fill: ' + background + '; }',
  }
  if (live) {
    const runtime = await warmRenderer(cli).catch(() => undefined)
    if (interactive && runtime?.mermaid && runtime.canvas) {
      try {
        return await readScene(runtime, text, { theme, ...config }, background, scale)
      } catch (error) {
        if (error.message === 'Diagram too large') throw new ExportError('图表过大，请导出 SVG 查看。')
        // CLI extensions may provide a diagram type the core module cannot render.
      }
    }
    if (runtime) {
      try {
        const { data } = await runtime.renderMermaid(runtime.pages, text, 'png', {
          mermaidConfig: { theme, ...config }, backgroundColor: background,
          viewport: { width: 0, height: 0, deviceScaleFactor: scale },
        })
        return validate(Buffer.from(data), 'png')
      } catch (error) {
        throw failure(error.message)
      }
    }
  }
  const work = mkdtempSync(join(tmpdir(), 'winc-mermaid-'))
  try {
    const path = join(work, 'config.json')
    const puppeteerConfig = join(work, 'puppeteer.json')
    writeFileSync(path, JSON.stringify(config))
    writeFileSync(puppeteerConfig, JSON.stringify(launchOptions))
    const args = [
      '-i', '-', '-o', '-', '-q', '-e', format, '-c', path, '-p', puppeteerConfig, '-t', theme,
      '-b', background,
      ...(format === 'png' ? ['-s', String(scale)] : ['--no-font-embed']),
    ]
    return validate(await run(cli, args, work, text), format)
  } finally {
    rmSync(work, { recursive: true, force: true })
  }
}
