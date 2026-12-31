// SPDX-License-Identifier: LicenseRef-MITNC-1.0

import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { loadManifest, localCli, markdownBlock, pluginDir, root, runCommand } from './command.mjs'
import { previewOnce, startPreview } from './preview.mjs'

const app = '/Applications/winc.app/Contents/MacOS/winc'
const winc = process.env.WINC_BIN || (existsSync(app) ? app : 'winc')
const cli = (...args) => execFileSync(winc, ['plugin', ...args], { stdio: 'inherit' })

// Only ship the reviewed runtime files. Winc may omit unreferenced dependencies.
const files = [
  'LICENSE', 'README.md', 'README.zh-CN.md', 'locales/en-US.json',
  'locales/zh-CN.json', 'plugin.json', 'render.mjs', 'engine.mjs', 'live.mjs', 'document.mjs',
  'scene.mjs', 'clipboard.mjs', 'canvas.mjs',
]

// Pin the reviewed MITNC-1.0 text with this project's copyright notice.
// The license project's default branch publishes different terms.
function verifyLicense(manifest) {
  const project = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'))
  assert.equal(project.license, 'SEE LICENSE IN LICENSE')
  assert.equal(manifest.license, 'LicenseRef-MITNC-1.0')
  const license = readFileSync(join(root, 'LICENSE'), 'utf8')
  assert.equal(readFileSync(join(pluginDir, 'LICENSE'), 'utf8'), license, 'Plugin license differs from root')
  const digest = createHash('sha256').update(license.replaceAll('\r\n', '\n')).digest('hex')
  assert.equal(digest, '16d371232ba113f432ae5d9ecba07d103078564709d77819359e4aba3e0c1996',
    'Expected the reviewed MITNC-1.0 license and copyright notice')
  assert.equal(project.version, manifest.version)
}

function verifyArchive(archive, dir) {
  const entries = execFileSync('unzip', ['-Z1', archive], { encoding: 'utf8' }).trimEnd().split('\n')
  assert.deepEqual(entries.sort(), [...files].sort(), 'Unexpected ZIP contents')
  const info = execFileSync('zipinfo', ['-l', archive], { encoding: 'utf8' })
  const regular = info.split('\n').filter(line => line.startsWith('-'))
  assert.equal(regular.length, files.length, 'Expected regular files only')
  for (const name of files) {
    const original = readFileSync(join(pluginDir, name))
    const metadata = regular.find(line => line.endsWith(' ' + name))
    assert.equal(Number(metadata?.split(/\s+/)[3]), original.length, 'Size mismatch: ' + name)
    const content = execFileSync('unzip', ['-p', archive, name], { maxBuffer: 1024 * 1024 })
    assert.deepEqual(content, original, 'Content mismatch: ' + name)
    const dest = join(dir, name)
    mkdirSync(dirname(dest), { recursive: true })
    writeFileSync(dest, content, { flag: 'wx' })
  }
  console.log('Verified ' + files.length + ' ZIP entries against the source files.')
}

async function build(manifest) {
  const work = mkdtempSync(join(tmpdir(), 'winc-mermaid-package-'))
  try {
    const file = manifest.id + '-' + manifest.version + '.zip'
    const archive = join(work, file)
    const dir = join(work, 'plugin')
    cli('pack', pluginDir, '-o', archive)
    verifyArchive(archive, dir)
    cli('check', dir)

    // Use the packaged script and explicit external renderer, as for a ZIP install.
    const cwd = join(work, 'demo documents')
    mkdirSync(cwd)
    const result = runCommand('export-block', {
      dir, cwd, stdin: markdownBlock('graph LR\n A["开始"] --> B["完成"]'),
      values: { mmdcPath: localCli, name: 'test' },
    })
    assert.equal(result.status, 0, result.error)
    const svg = readFileSync(result.output, 'utf8')
    assert.match(svg, /<svg\b/)
    assert.ok(svg.includes('开始') && svg.includes('完成'))
    console.log('Isolated ZIP export passed.')
    const png = await previewOnce('flowchart LR\n A(开始) --> B(执行) --> C(完成)', {
      dir, cwd, settings: { mmdcPath: localCli },
    })
    assert.equal(png.subarray(0, 8).toString('hex'), '89504e470d0a1a0a')
    assert.ok(png.readUInt32BE(20) > png.readUInt32BE(16))
    console.log('Isolated ZIP preview passed.')
    const plugin = startPreview({
      dir, cwd, settings: { mmdcPath: localCli }, capabilities: { canvas: { version: 1 } },
    })
    try {
      plugin.open()
      plugin.send('documentOpened', {
        document: 1, revision: 1, language: 'mermaid',
        text: 'flowchart TD\nA("开始")-->B["结束"]',
      })
      const { params } = await plugin.waitFor(m => m.method === 'winc/render' &&
        m.params.nodes.some(n => n.type === 'canvas' || n.type === 'image' || n.tone === 'error'))
      assert.ok(params.nodes.some(n => n.type === 'canvas'), 'No packaged interactive canvas')
      plugin.send('canvasFrame', {
        page: 'live', tab: 2, id: 'diagram', width: 400, height: 300, scale: 1,
        initial: true, format: 'rgbaBase64', events: [],
      }, 81)
      const reply = await plugin.waitFor(m => m.id === 81)
      assert.equal(Buffer.from(reply.result.data, 'base64').length, 400 * 300 * 4)
      console.log('Isolated ZIP interactive canvas passed.')
    } finally {
      await plugin.close()
    }
    mkdirSync(join(root, 'dist'), { recursive: true })
    const output = join(root, 'dist', file)
    copyFileSync(archive, output)
    console.log(join('dist', file))
  } finally {
    rmSync(work, { recursive: true, force: true })
  }
}

const manifest = loadManifest()
verifyLicense(manifest)
cli('check', pluginDir)
if (process.argv[2] === 'build') await build(manifest)
