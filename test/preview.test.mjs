// SPDX-License-Identifier: LicenseRef-MITNC-1.0

import assert from 'node:assert/strict'
import { mkdtempSync, readdirSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import { loadManifest } from '../scripts/command.mjs'
import { countColors } from '../scripts/colors.mjs'
import { frame, startPreview } from '../scripts/preview.mjs'
import { diagramAt, newText } from '../plugins/mermaid-export/document.mjs'
import { orient, render } from '../plugins/mermaid-export/engine.mjs'

const graph = [
  '---', 'title: 流程示例', 'config:', '  theme: base', '  themeVariables:',
  '    lineColor: "#556878"', '    fontFamily: "PingFang SC, sans-serif"',
  '  flowchart:', '    htmlLabels: false', '---',
  'flowchart LR', '  A("起点<br/>第一行") --> B{"通过？"}', '  B -.-> C("结束")',
  '  classDef start fill:#153F62,stroke:#16395D,color:#ffffff',
  '  class A start', '  style B fill:#D8F6EB', '  style C fill:#FFF0C9',
].join('\n')

function run(t, capabilities) {
  const cwd = mkdtempSync(join(tmpdir(), 'Mermaid 实时预览 '))
  const plugin = startPreview({ cwd, capabilities })
  t.after(async () => {
    await plugin.close()
    assert.deepEqual(readdirSync(cwd), [])
    rmSync(cwd, { recursive: true, force: true })
  })
  return plugin
}

test('the eye, editor menu and platform shortcuts select the same preview page', () => {
  const { id, type, contributes: c } = loadManifest()
  assert.equal(type, 'code')
  const page = c.pages.find(p => p.where === 'preview')
  assert.deepEqual(page.preview.languages, ['markdown', 'mermaid'])
  const target = 'page:' + id + '.' + page.id
  assert.ok(c.menus.some(m => m.command === target && m.where.includes('editor')))
  assert.ok(c.buttons.some(b => b.command === target && b.icon === 'winc:preview' && b.where === 'toolbar'))
  for (const [os, key] of [['macos', 'alt+cmd+p'], ['linux', 'ctrl+alt+p']]) {
    assert.ok(c.keybindings.some(k => k.command === target && k.platforms.includes(os) && k.key === key))
  }
  const defaults = Object.fromEntries(c.settings.map(s => [s.key, s.default]))
  assert.equal(defaults.layout, 'elk')
  assert.equal(defaults.direction, 'TD')
})

test('only reorient the top-level flowchart, preserve the front matter, labels and subgraphs', () => {
  const source = graph.replace('flowchart LR', '%%{init: {"theme":"base"}}%%\n%% graph LR\nflowchart RL;')
    + '\n subgraph 内部\n direction LR\n Z["graph LR"]\n end'
  assert.equal(orient(source, 'TD'), source.replace('flowchart RL;', 'flowchart TD;'))
  assert.equal(orient(source, 'source'), source)
  assert.equal(orient('graph TB\n A-->B', 'LR'), 'graph LR\n A-->B')
  assert.equal(orient('graph\n A-->B', 'TD'), 'graph TD\n A-->B')
  assert.equal(orient('sequenceDiagram\n A->>B: graph LR', 'TD'), 'sequenceDiagram\n A->>B: graph LR')
})

test('one-based Unicode changes support surrogate pairs, CRLF and sequential deltas', () => {
  const previous = { text: '文😀中\r\n次行', revision: 2 }
  const at = (line, column) => ({ line, column })
  const changes = [
    { start: at(1, 3), end: at(2, 2), text: '新\n' },
    { start: at(2, 1), end: at(2, 2), text: '完成' },
  ]
  assert.equal(newText(previous, { changes, baseRevision: 2 }), '文😀新\n完成')
  assert.equal(newText(previous, { changes, baseRevision: 3 }), null)
  assert.equal(newText(previous, { text: '全文' }), '全文')
})

test('skip examples nested inside a different fence and recognize quoted diagrams', () => {
  const doc = { language: 'markdown', text: [
    '~~~~js', '\x60\x60\x60mermaid', 'skip', '\x60\x60\x60', '~~~~', '> ~~~Mermaid',
    '> graph TD', '> A-->B', '> ~~~', '~~~mermaid', 'unfinished',
  ].join('\r\n') }
  assert.deepEqual(diagramAt(doc, 1), { text: 'graph TD\nA-->B', block: 1, unfinished: false })
  assert.equal(diagramAt(doc, 10).unfinished, true)
})

test('quote spacing and nesting do not swallow a later Markdown diagram', () => {
  const doc = { language: 'markdown', text: [
    '> ~~~mermaid', '> flowchart LR', '>A --> B', '>~~~', '',
    '~~~mermaid', 'flowchart TD', 'B --> C', '~~~',
    ' > > ~~~mermaid', '>> graph RL', '> >D --> E', '  >>~~~',
  ].join('\r\n') }
  assert.deepEqual([3, 8, 11].map(line => diagramAt(doc, line)), [
    { block: 1, text: 'flowchart LR\nA --> B', unfinished: false },
    { block: 2, text: 'flowchart TD\nB --> C', unfinished: false },
    { block: 3, text: 'graph RL\nD --> E', unfinished: false },
  ])
  const open = { ...doc, text: '> ~~~mermaid\n> graph TD\n~~~mermaid\ngraph RL\n~~~' }
  assert.equal(diagramAt(open, 2).unfinished, true)
  assert.deepEqual(diagramAt(open, 3), { block: 2, text: 'graph RL', unfinished: false })
})

test('an indented front matter block preserves CRLF and only changes the outer direction', () => {
  const header = '\uFEFF  ---\r\n  title: graph LR\r\n  config:\r\n    theme: dark\r\n  ---\r\n%% graph RL\r\n'
  const source = header + 'flowchart LR\r\nA --> B'
  assert.equal(orient(source, 'TD'), header.slice(1) + 'flowchart TD\r\nA --> B')
  assert.equal(orient(source, 'source'), source.slice(1))
  assert.equal(orient('---\n---\ngraph LR\nA-->B', 'TD'), '---\n---\ngraph TD\nA-->B')
})

test('a resize after clearing the document cannot redisplay a previous render error', async t => {
  const plugin = run(t, { canvas: { version: 1 } })
  const page = { page: 'live', tab: 2 }
  const next = check => plugin.waitFor(m => m.method === 'winc/render' && check(m.params.nodes[0]))
  plugin.open()
  plugin.send('documentOpened', { document: 1, revision: 1, language: 'mermaid', text: 'graph TD\nA-->B' })
  await next(node => node.type === 'canvas')
  plugin.send('documentChanged', { document: 1, revision: 2, text: 'graph TD\nA-->B[' })
  await next(node => node.tone === 'error')
  plugin.send('documentChanged', { document: 1, revision: 3, text: '' })
  await next(node => node.text?.includes('请输入'))
  plugin.send('pageResized', { ...page, width: 350, height: 200 })
  plugin.send('pageClosed', page)
  await plugin.waitFor(m => {
    if (m.method === 'winc/render') assert.ok(!m.params.nodes.some(n => n.tone === 'error'))
    return m.method === 'winc/watchSelection' && !m.params.enabled
  })
})

test('real SVG preserves title, fonts, line breaks, HTML, Markdown and custom colors', async () => {
  const source = graph.replace('htmlLabels: false', 'htmlLabels: true')
    .replace('第一行', '<b>第一行</b>').replace('结束', '\x60**完成**\x60')
  const svg = (await render(source, { format: 'svg' })).toString()
  for (const token of ['流程示例', 'PingFang SC', '<b>第一行</b>', '<br', '<strong>完成</strong>', '#153F62', '#556878']) {
    assert.ok(svg.includes(token), 'Expected ' + token)
  }
})

test('when no buffer arrives, explain the workspace scope and recover after opening a folder', async t => {
  const plugin = run(t)
  plugin.open()
  const { params } = await plugin.waitFor(m => m.method === 'winc/render')
  assert.match(params.nodes[0].text, /文件夹/)
  plugin.send('documentOpened', { document: 1, revision: 1, language: 'mermaid', text: graph })
  const [image] = await plugin.result()
  assert.equal(image.type, 'image')
})

test('framed preview returns colored PNG and handles unsaved edits, errors, recovery and settings', async t => {
  const plugin = run(t)
  plugin.open()
  const opened = frame('documentOpened', { document: 1, revision: 1, language: 'mermaid', text: graph })
  const index = opened.indexOf('流程示例') + 1
  for (const part of [opened.subarray(0, 6), opened.subarray(6, index), opened.subarray(index)]) plugin.write(part)
  const [first] = await plugin.result()
  assert.equal(first.mime, 'image/png', first.text)
  const png = Buffer.from(first.data, 'base64')
  assert.ok(png.readUInt32BE(20) > png.readUInt32BE(16))
  const counts = await countColors(png, ['#153F62', '#D8F6EB', '#FFF0C9', '#556878'])
  for (const [name, pixels] of Object.entries(counts)) assert.ok(pixels > 100, name)
  const line = graph.split('\n').findIndex(l => l.includes('#153F62')) + 1
  const column = graph.split('\n')[line - 1].indexOf('#153F62') + 1
  plugin.send('documentChanged', {
    document: 1, baseRevision: 1, revision: 2, changes: [
      { start: { line, column }, end: { line, column: column + 7 }, text: '#0AC890' },
    ],
  })
  const [second] = await plugin.result()
  assert.notEqual(second.data, first.data)
  const updated = await countColors(Buffer.from(second.data, 'base64'), ['#0AC890', '#153F62'])
  assert.equal(updated['#153F62'], 0)
  assert.ok(updated['#0AC890'] > 500)
  plugin.send('documentChanged', { document: 1, revision: 3, text: 'graph TD\nA --> B[' })
  const [error, last] = await plugin.result()
  assert.equal(error.tone, 'error')
  assert.match(error.text, /上次成功/)
  assert.equal(last.data, second.data)
  plugin.write(Buffer.concat([
    frame('documentChanged', { document: 1, revision: 4, text: 'broken' }),
    frame('documentChanged', { document: 1, revision: 5, text: graph }),
    frame('documentChanged', { document: 1, revision: 4, text: 'old' }),
    frame('settingsChanged', { settings: { direction: 'source' } }),
  ]))
  const [horizontal] = await plugin.result()
  const data = Buffer.from(horizontal.data, 'base64')
  assert.ok(data.readUInt32BE(16) > data.readUInt32BE(20))
  plugin.send('pageClosed', { page: 'live', tab: 2 })
  await plugin.waitFor(m => m.method === 'winc/watchSelection' && m.params.enabled === false)
})

test('documents can arrive before their page, selection switches blocks, a revision gap requests a snapshot', async t => {
  const plugin = run(t)
  const text = ['~~~mermaid', 'flowchart TD', 'A-->B', '~~~', '~~~mermaid', 'bad diagram', '~~~'].join('\n')
  plugin.send('documentOpened', { document: 1, revision: 1, language: 'markdown', text })
  plugin.open(1, 2, 'markdown')
  assert.equal((await plugin.result())[0].type, 'image')
  plugin.send('selectionChanged', {
    document: 1, revision: 1, selections: [{ start: { line: 6 }, end: { line: 7 }, reversed: true }],
  })
  const errors = await plugin.result()
  assert.equal(errors.length, 1, 'another block must not reuse a stale image')
  assert.equal(errors[0].tone, 'error')
  plugin.send('documentChanged', { document: 1, revision: 3, baseRevision: 2, changes: [] })
  const request = await plugin.waitFor(m => m.method === 'winc/getEditor')
  assert.equal(typeof request.id, 'number')
})
