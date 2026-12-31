// SPDX-License-Identifier: LicenseRef-MITNC-1.0

import assert from 'node:assert/strict'
import { mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import test from 'node:test'
import { createCanvas, loadImage } from '@napi-rs/canvas'
import { loadManifest, localCli, markdownBlock, root, runCommand } from '../scripts/command.mjs'

const graph = 'graph LR\n A["发送请求"] --> B{"命中缓存？"}\n B -->|是| C["直接返回"]\n B -->|否| D["查询数据库"]'
const testDir = t => {
  const path = mkdtempSync(join(tmpdir(), 'Mermaid 测试 '))
  t.after(() => rmSync(path, { recursive: true, force: true }))
  return path
}

test('manifest limits commands to the relevant document kinds and requests no shell', () => {
  const { permissions, contributes: { commands } } = loadManifest()
  assert.deepEqual(permissions, [
    { kind: 'process', command: 'node', args: ['${plugin:dir}/.winc-bin/render.mjs'] },
    { kind: 'process', command: 'node', args: ['${plugin:dir}/.winc-bin/live.mjs'] },
    'file',
  ])
  const block = commands.find(c => c.id === 'export-block')
  const file = commands.find(c => c.id === 'export-file')
  assert.deepEqual(block.when.languages, ['markdown'])
  assert.equal(block.stdin, 'codeBlockJson')
  assert.deepEqual(file.when.extensions, ['mmd', 'mermaid'])
  assert.equal(file.stdin, 'document')
  for (const command of commands) {
    assert.equal(command.in, 'background')
    assert.equal(command.shell, false)
    assert.equal(command.output.to, 'open')
    assert.equal(command.runOnSave, undefined)
    assert.equal(command.args[0], permissions[0].args[0])
  }
})

test('uses project-local CLI without a global mmdc, preserves Chinese labels and edges', t => {
  const cwd = testDir(t)
  const result = runCommand('export-block', {
    cwd, stdin: markdownBlock(graph, 'Mermaid'), values: { name: '缓存流程' },
    env: { ...process.env, PATH: dirname(process.execPath) + ':/usr/bin:/bin' },
  })
  assert.equal(result.status, 0, result.error)
  assert.equal(result.output, join(cwd, '缓存流程.svg'))
  const svg = readFileSync(result.output, 'utf8')
  assert.match(svg, /^<svg\b/)
  assert.doesNotMatch(svg, /<foreignObject\b/)
  for (const label of ['发送请求', '命中缓存？', '直接返回', '查询数据库', '是', '否']) {
    assert.ok(svg.includes(label), 'Missing label: ' + label)
  }
  for (const edge of ['A_B', 'B_C', 'B_D']) assert.ok(svg.includes('L_' + edge + '_'))
  assert.deepEqual(readdirSync(cwd), ['缓存流程.svg'])
})

test('standalone documents render as binary PNG using the configured CLI', t => {
  const cwd = testDir(t)
  const result = runCommand('export-file', {
    cwd, stdin: readFileSync(join(root, 'examples/sequence.mmd'), 'utf8'),
    values: { format: 'png', theme: 'dark', name: 'sequence', mmdcPath: localCli },
  })
  assert.equal(result.status, 0, result.error)
  assert.equal(result.output, join(cwd, 'sequence.png'))
  const png = readFileSync(result.output)
  assert.equal(png.subarray(0, 8).toString('hex'), '89504e470d0a1a0a')
  assert.ok(png.readUInt32BE(16) > 100 && png.readUInt32BE(20) > 100)
  assert.equal(png.subarray(-8, -4).toString(), 'IEND')
})

test('SVG and PNG export use the declared theme and ignore commented label settings', async t => {
  const cwd = testDir(t)
  const stdin = [
    '---', 'title: Night', 'config:', '  theme: dark', '  # htmlLabels: false', '---',
    'flowchart TD', 'A["<b>Start</b>"] -->|Next| B',
  ].join('\n')
  const svg = runCommand('export-file', { cwd, stdin })
  assert.equal(svg.status, 0, svg.error)
  const markup = readFileSync(svg.output, 'utf8')
  assert.match(markup, /background-color:\s*rgb\(24, 27, 34\)/)
  assert.match(markup, /<b>Start<\/b>/)
  // Call the executable directly as a standalone CLI without the pnpm parser.
  const mmdcPath = join(root, 'node_modules/@mermaid-js/mermaid-cli/src/cli.js')
  const png = runCommand('export-file', { cwd, stdin, values: { mmdcPath, format: 'png' } })
  assert.equal(png.status, 0, png.error)
  const image = await loadImage(readFileSync(png.output))
  const ctx = createCanvas(1, 1).getContext('2d')
  ctx.drawImage(image, 0, 0)
  assert.deepEqual([...ctx.getImageData(0, 0, 1, 1).data], [24, 27, 34, 255])
})

test('ELK and Dagre route differently and diagram front matter overrides the default', t => {
  const cwd = testDir(t)
  const routes = (layout, name, source) => {
    const result = runCommand('export-block', { cwd, stdin: markdownBlock(source), values: { layout, name } })
    assert.equal(result.status, 0, result.error)
    const svg = readFileSync(result.output, 'utf8')
    const paths = [...svg.matchAll(/<path\b[^>]*\sd="([^"]+)"[^>]*>/g)]
      .filter(([tag]) => tag.includes('flowchart-link')).map(([, d]) => d)
    assert.equal(paths.length, 3)
    return paths
  }
  const elk = routes('elk', 'elk', graph)
  assert.notDeepEqual(elk, routes('dagre', 'dagre', graph))
  assert.deepEqual(elk, routes('dagre', 'override', '---\nconfig:\n  layout: elk\n---\n' + graph))
})

test('refuses to replace an existing image', t => {
  const cwd = testDir(t)
  const previous = join(cwd, 'diagram.svg')
  writeFileSync(previous, 'unchanged')
  const result = runCommand('export-file', { cwd, stdin: graph })
  assert.equal(result.status, 1)
  assert.match(result.error, /已存在/)
  assert.equal(readFileSync(previous, 'utf8'), 'unchanged')
})

test('invalid Mermaid produces a diagram-relative line number and no file', t => {
  const cwd = testDir(t)
  const result = runCommand('export-block', { cwd, stdin: markdownBlock('graph TD\nA --> B[') })
  assert.equal(result.status, 1)
  assert.match(result.error, /第 \d+ 行/)
  assert.deepEqual(readdirSync(cwd), [])
})

for (const [label, stdin, values, expected] of [
  ['foreign code block', markdownBlock(graph, 'js'), {}, /光标/],
  ['empty diagram', markdownBlock(' \n'), {}, /为空/],
  ['malformed JSON', 'not a block', {}, /Winc/],
  ['invalid name', markdownBlock(graph), { name: 'bad/name' }, /文件名/],
  ['invalid format', markdownBlock(graph), { format: 'html' }, /格式/],
  ['invalid layout', markdownBlock(graph), { layout: 'other' }, /布局/],
  ['invalid direction', markdownBlock(graph), { direction: 'other' }, /方向/],
  ['missing renderer', markdownBlock(graph), { mmdcPath: '/missing/mermaid-cli/mmdc' }, /mmdc/],
]) {
  test(label + ' leaves the document directory untouched', t => {
    const cwd = testDir(t)
    const result = runCommand('export-block', { cwd, stdin, values })
    assert.equal(result.status, 1)
    assert.match(result.error, expected)
    assert.deepEqual(readdirSync(cwd), [])
  })
}
