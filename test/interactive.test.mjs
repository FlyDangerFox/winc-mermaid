// SPDX-License-Identifier: LicenseRef-MITNC-1.0

import assert from 'node:assert/strict'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import { createCanvas } from '@napi-rs/canvas'
import { drawFrame, viewport } from '../plugins/mermaid-export/canvas.mjs'
import { clipboardWriter } from '../plugins/mermaid-export/clipboard.mjs'
import { closePreview, render } from '../plugins/mermaid-export/engine.mjs'
import { startPreview } from '../scripts/preview.mjs'

const text = [
  '---', 'title: 测试图', 'config:', '  flowchart:', '    htmlLabels: false', '---',
  'flowchart TB', '  A("测试<br/>第二行") -->|通过| B["结束"]',
  '  style A fill:#153F62,stroke:#123A58,color:#fff', '  style B fill:#9BDDCE',
].join('\n')
const pointer = (type, x, y, clicks = 1) => ({ type, button: 'left', x, y, clicks })
const click = (x, y, count = 1) => [pointer('down', x, y, count), pointer('up', x, y)]

function draw(page, events, handlers, width = 1000, height = 720, scale = 2) {
  const result = drawFrame(page, { width, height, scale, format: 'rgbaBase64', events }, handlers)
  const bytes = Buffer.from(result.data, 'base64')
  assert.equal(bytes.length, result.width * result.height * 4)
  assert.ok(bytes.length <= 778240)
  return bytes
}

test('drag anywhere pans, a double-click copies only the displayed text, and blank space resets fit', () => {
  const scene = {
    canvas: { createCanvas }, width: 1000, height: 600, background: '#ffffff',
    labels: [{ text: '测试\n第二行', width: 200, height: 100, x: 100, y: 100 }], image: createCanvas(1000, 600),
  }
  const page = { view: viewport(), scene }
  const copies = []
  const hints = []
  const frame = (events, w) => draw(page, events, { copy: t => copies.push(t), hint: t => hints.push(t) }, w)
  frame(click(100, 95))
  assert.equal(page.view.zoom, 0.5)
  assert.deepEqual(hints, ['双击复制文字'])
  frame([pointer('down', 100, 95, 2), pointer('move', 115, 130), pointer('up', 160, 155)])
  assert.equal(page.view.x, 60)
  assert.equal(page.view.y, 90)
  assert.deepEqual(copies, [])
  frame(click(160, 155, 2))
  assert.deepEqual(copies, ['测试\n第二行'])
  frame(click(5, 5, 2), 600)
  assert.equal(page.view.zoom, 0.3)
  assert.equal(page.view.x, 0)
  frame([{ type: 'pinch', factor: 3, x: 130, y: 0 }, { type: 'wheel', dx: 0, dy: 80 }], 600)
  assert.ok(Math.abs(page.view.zoom - 0.9) < 0.01)
  frame([pointer('down', 80, 80, 2), { type: 'cancel' }, pointer('up', 80, 80)])
  assert.equal(copies.length, 1)
})

test('clipboard writers are fixed system programs and do not take diagram text as arguments', () => {
  assert.deepEqual(clipboardWriter('darwin', {}), ['/usr/bin/pbcopy'])
  assert.equal(clipboardWriter('linux', { WAYLAND_DISPLAY: 'one' })[0], '/usr/bin/wl-copy')
  assert.equal(clipboardWriter('linux', { DISPLAY: ':0' })[0], '/usr/bin/xclip')
  assert.equal(clipboardWriter('linux', {}), undefined)
})

test('macOS canvas hints render distinct Simplified Chinese glyphs instead of missing-character boxes',
  { skip: process.platform !== 'darwin' }, () => {
    const scene = {
      canvas: { createCanvas }, width: 128, height: 64, background: '#ffffff',
      labels: [], image: createCanvas(128, 64),
    }
    const page = { view: viewport(), scene }
    const glyphs = new Set()
    for (const char of new Set('双击复制文字已失败请检查剪贴板工具')) {
      page.view.hint = char
      const pixels = draw(page, [], {}, 256, 128, 2)
      const key = pixels.toString('base64')
      assert.ok(!glyphs.has(key), 'Repeated missing glyph at ' + char)
      glyphs.add(key)
    }
  })

test('SVG and HTML previews copy labels, title and edge text without markup in both layouts', async () => {
  try {
    for (const layout of ['elk', 'dagre']) {
      const source = layout === 'elk' ? text : text.replace('false', 'true').replace('第二行', '<b>第二行</b>')
      const scene = await render(source, { live: true, interactive: true, layout })
      const page = { view: viewport(), scene }
      const copies = []
      const handlers = { copy: t => copies.push(t), hint: assert.fail }
      const first = draw(page, [], handlers)
      assert.ok(first.includes(Buffer.from([21, 63, 98, 255])))
      for (const expected of ['测试图', '测试\n第二行', '通过', '结束']) {
        const box = scene.labels.find(label => label.text === expected)
        assert.ok(box, expected)
        const x = page.view.x + (box.x + box.width / 2) * page.view.zoom
        const y = page.view.y + (box.y + box.height / 2) * page.view.zoom
        draw(page, click(x, y, 2), handlers)
        assert.equal(copies.at(-1), expected)
      }
      assert.equal(copies.length, 4)
    }
  } finally {
    await closePreview()
  }
})

test('sequence messages, actors and notes copy complete multiline labels independently', async t => {
  t.after(closePreview)
  const source = [
    'sequenceDiagram', 'participant A as Top<br/>Bottom', 'participant B as Reader',
    'A->>B: Hello<br/>world', 'A->>B: Next', 'Note over A,B: Row 1<br/>Row 2',
    'B->>B: One<br/>Two<br/>Three',
  ].join('\n')
  const scene = await render(source, { live: true, interactive: true })
  const page = { view: viewport(), scene }
  const copies = []
  const handlers = { copy: value => copies.push(value), hint: assert.fail }
  draw(page, [], handlers)
  assert.equal(scene.labels.filter(l => l.text === 'Top\nBottom').length, 2)
  for (const text of ['Hello\nworld', 'Next', 'Top\nBottom', 'Row 1\nRow 2', 'One\nTwo\nThree']) {
    const box = scene.labels.find(l => l.text === text)
    assert.ok(box, text)
    const rows = text.split('\n').length
    for (let row = 0; row < rows; row++) {
      const x = page.view.x + (box.x + box.width / 2) * page.view.zoom
      const y = page.view.y + (box.y + box.height * (row + 0.5) / rows) * page.view.zoom
      const before = copies.length
      draw(page, click(x, y, 2), handlers)
      assert.equal(copies.length, before + 1)
      assert.equal(copies.at(-1), text)
    }
  }
})

test('canvas and image backgrounds follow the document theme in both directions', async t => {
  t.after(closePreview)
  const dark = '  ---\n  config:\n    theme: dark\n  ---\nflowchart LR\nA-->B-->C'
  const canvas = (source, opts) => render(source, { live: true, interactive: true, ...opts })
  const vertical = await canvas(dark)
  assert.equal(vertical.background, '#181b22')
  assert.ok(vertical.height > vertical.width)
  const frame = draw({ scene: vertical, view: viewport() }, [], {})
  assert.deepEqual([...frame.subarray(0, 4)], [24, 27, 34, 255])
  const horizontal = await canvas(dark, { direction: 'source' })
  assert.ok(horizontal.width > horizontal.height)
  const light = await canvas(dark.replace('dark', 'default'), { theme: 'dark' })
  assert.equal(light.background, '#ffffff')
  const init = await canvas("%%{init: {'theme':'dark'}}%%\ngraph TD\nA-->B")
  assert.equal(init.background, '#181b22')
})

test('comments and unrelated header strings cannot disable HTML labels', async t => {
  t.after(closePreview)
  const graph = 'flowchart TD\nA["<b>Start</b>"] --> B["<i>End</i>"]'
  for (const header of [
    '%% htmlLabels: false\n',
    '---\nconfig:\n  # htmlLabels: false\n  theme: base\n---\n',
    '---\ntitle: "example htmlLabels: false"\nconfig: {theme: dark}\n---\n',
  ]) {
    const scene = await render(header + graph, { live: true, interactive: true })
    const values = scene.labels.map(label => label.text)
    assert.ok(values.includes('Start') && values.includes('End'))
    if (header.includes('theme: dark')) assert.equal(scene.background, '#181b22')
  }
})

test('Winc renders a full-pane read-only canvas, pans and refreshes after source changes', async t => {
  const cwd = mkdtempSync(join(tmpdir(), '只读预览 '))
  const plugin = startPreview({ cwd, capabilities: { canvas: { version: 1 } } })
  t.after(async () => {
    await plugin.close()
    rmSync(cwd, { recursive: true, force: true })
  })
  const params = { page: 'live', tab: 2 }
  const target = { path: join(cwd, 'frame'), token: 42, remote: null }
  writeFileSync(target.path, '')
  const wait = predicate => plugin.waitFor(msg => {
    assert.notEqual(msg.method, 'winc/applyEdit', 'unexpected source write')
    if (msg.method === 'winc/render') {
      const nodes = msg.params.nodes
      assert.ok(nodes.every(n => ['text', 'canvas'].includes(n.type)))
      assert.ok(nodes.every(n => n.tone !== 'error'))
      if (nodes.some(n => n.type === 'canvas')) {
        assert.equal(nodes.length, 1, 'no extra controls')
        assert.equal(nodes[0].height, undefined, 'fill the available area')
      }
    }
    return predicate(msg)
  })
  const open = () => wait(m => m.method === 'winc/render' && m.params.nodes[0]?.type === 'canvas')
  async function frame(id, events = []) {
    plugin.send('canvasFrame', { ...params, id: 'diagram', width: 1000, height: 920,
      scale: 2, format: 'rgbaFile', target, initial: id === 71, events }, id)
    const { result, error } = await wait(m => m.id === id)
    assert.ok(!error, error?.message)
    const bytes = readFileSync(target.path)
    assert.deepEqual(result, { width: 1000, height: 920, bytes: bytes.length, token: 42 })
    assert.equal(bytes.length, 1000 * 920 * 4)
    return bytes
  }
  plugin.open()
  const source = text.replace('style A fill:', 'class A start\n  classDef start fill:')
  plugin.send('documentOpened', { document: 1, revision: 1, language: 'mermaid', text: source })
  await open()
  const initial = await frame(71)
  assert.ok(initial.includes(Buffer.from([21, 63, 98, 255])), 'classDef fill missing from Winc frame')
  assert.ok(initial.includes(Buffer.from([155, 221, 206, 255])), 'style fill missing from Winc frame')
  assert.ok(!(await frame(72, [pointer('down', 250, 90), pointer('up', 340, 120)])).equals(initial))
  plugin.send('click', { ...params, id: 'apply' })
  plugin.send('input', { ...params, id: 'width-1', value: '999' })
  assert.ok((await frame(73, click(5, 5, 2))).equals(initial))
  plugin.send('documentChanged', { document: 1, revision: 2, text: source.replace('第二行', '第三行') })
  await open()
  assert.ok(!(await frame(74)).equals(initial))
})
