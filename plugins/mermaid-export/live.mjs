// SPDX-License-Identifier: LicenseRef-MITNC-1.0

import { viewport, drawFrame } from './canvas.mjs'
import { copyText } from './clipboard.mjs'
import { diagramAt, newText } from './document.mjs'
import { closePreview, ExportError, render } from './engine.mjs'

// Only framed messages belong on stdout. Lengths count UTF-8 bytes, not characters.
function send(method, params, id) {
  write({ method, params, id })
}

function write(message) {
  const body = JSON.stringify({ jsonrpc: '2.0', ...message })
  process.stdout.write('Content-Length: ' + Buffer.byteLength(body) + '\r\n\r\n' + body)
}

async function* messages(stream) {
  let buffer = Buffer.alloc(0)
  let length
  for await (const chunk of stream) {
    buffer = Buffer.concat([buffer, chunk])
    while (buffer.length) {
      if (length === undefined) {
        const end = buffer.indexOf('\r\n\r\n')
        if (end === -1) break
        const header = buffer.toString('ascii', 0, end)
        length = Number(/^Content-Length:\s*(\d+)$/im.exec(header)?.[1])
        if (!Number.isSafeInteger(length) || length <= 0) throw Error('Invalid Winc frame')
        buffer = buffer.subarray(end + 4)
      }
      if (buffer.length < length) break
      yield JSON.parse(buffer.toString('utf8', 0, length))
      buffer = buffer.subarray(length)
      length = undefined
    }
  }
}

let canvasAvailable = false
let settings = {}
const docs = new Map()
const pages = new Map()
const requests = new Map()
let nextId = 1
const queue = new Set()
let busy = false

function show(page, ...nodes) {
  send('winc/render', { page: 'live', tab: page.tab, width: 'wide', nodes })
}

function note(text, tone) {
  return tone ? { type: 'text', text, tone } : { type: 'text', text, muted: true }
}

function redraw(page) {
  send('winc/redrawCanvas', { page: 'live', tab: page.tab, id: 'diagram' })
}

function clearScene(page) {
  clearTimeout(page.hintTimer)
  page.error = page.scene = page.image = undefined
  page.view = viewport()
}

function showPreview(page, error) {
  const nodes = error ? [note(error, 'error')] : []
  if (page.scene) {
    // Winc sizes a sole root canvas to the actual available area. There is
    // no second toolbar, inspector or editor in the preview.
    nodes.push({
      type: 'canvas', id: 'diagram', version: 1, formats: ['rgbaFile', 'rgbaBase64'],
      ...(error ? { height: Math.min(4096, Math.max(96, Math.round((page.height || 640) - 96))) } : {}),
      label: 'Mermaid · 拖动平移，双击文字复制，双击空白适宽',
    })
  } else if (page.image) {
    const width = Math.max(1, Math.round(Math.min(page.image.width, page.width || 4096)))
    nodes.push({ ...page.image, width })
  }
  show(page, ...nodes)
  if (page.scene) redraw(page)
}

function canvasFrame(id, params) {
  const page = pages.get(params.tab)
  if (params.page !== 'live' || params.id !== 'diagram' || !page?.scene) {
    write({ id, error: { code: -32800, message: 'Cancelled' } })
    return
  }
  const scene = page.scene
  const hint = message => {
    if (pages.get(page.tab) !== page || page.scene !== scene) return
    clearTimeout(page.hintTimer)
    page.view.hint = message
    redraw(page)
    page.hintTimer = setTimeout(() => {
      page.view.hint = undefined
      redraw(page)
    }, 1250)
  }
  try {
    const result = drawFrame(page, params, {
      copy(text) {
        void copyText(text).then(ok => hint(ok ? '已复制' : '复制失败，请检查剪贴板工具'))
      },
      hint,
    })
    write({ id, result })
  } catch {
    write({ id, error: { code: -32000, message: '画布刷新失败，请重新打开预览。' } })
  }
}

// Render in Chromium so that Winc does not have to reinterpret Mermaid CSS,
// fonts, markers, arrowheads, or HTML labels. Stay within Winc's image limits.
async function preview(text, options) {
  for (const scale of [2, 1]) {
    const png = await render(text, { ...options, format: 'png', scale, live: true, interactive: canvasAvailable })
    if (png.canvas) return png
    const width = png.readUInt32BE(16)
    const height = png.readUInt32BE(20)
    if (png.length > 3_000_000 || width * height > 16_000_000) continue
    return {
      type: 'image', mime: 'image/png', alt: 'Mermaid',
      width: Math.min(4096, Math.ceil(width / scale)), data: png.toString('base64'),
    }
  }
  throw new ExportError('图表超出 Winc 预览大小限制，请导出 SVG 查看。')
}

// Serialize browser work. Each tab only retains its latest pending edit.
// A job that finished after another edit or a tab close must never repaint.
async function drain() {
  if (busy) return
  busy = true
  try {
    for (const page of queue) {
      queue.delete(page)
      const job = page.job
      try {
        const image = await preview(job.text, job.settings)
        if (page.job !== job) continue
        clearTimeout(page.hintTimer)
        page.view.hint = page.view.drag = undefined
        page.error = undefined
        page.scene = image.canvas ? image : undefined
        page.image = image.canvas ? undefined : image
        showPreview(page)
      } catch (error) {
        if (page.job !== job) continue
        const message = error instanceof ExportError ? error.message : 'Mermaid 渲染失败，请检查本地运行环境。'
        page.error = message + (page.scene || page.image ? ' 下方为上次成功的预览。' : '')
        showPreview(page, page.error)
      }
    }
  } finally {
    busy = false
    if (!pages.size) await closePreview()
  }
}

function cancel(page) {
  clearTimeout(page.timer)
  queue.delete(page)
  page.job = undefined
}

function refresh(page) {
  const doc = docs.get(page.document)
  if (!doc) {
    cancel(page)
    clearScene(page)
    page.timer = setTimeout(() => {
      show(page, note('Winc 尚未发送正文。请用 Winc 打开图表所在的文件夹，再打开文件并选择「Mermaid · 实时预览」。'),
        note('若已在工作区内，请检查插件的工作区文件权限和 16 MiB 文档限制。'))
    }, 1000)
    return
  }
  const diagram = diagramAt(doc, page.line)
  if (!diagram || !diagram.text.trim() || diagram.unfinished) {
    cancel(page)
    clearScene(page)
    const text = !diagram ? '在 Markdown 中添加 mermaid 代码块即可预览。'
      : diagram.unfinished ? '请先闭合 mermaid 代码块。' : '请输入 Mermaid 图表内容。'
    show(page, note(text))
    return
  }
  if (page.job?.block === diagram.block && page.job.text === diagram.text && page.job.settings === settings) return
  if (page.job?.block !== diagram.block) clearScene(page)
  cancel(page)
  page.job = { ...diagram, settings }
  if (!page.image && !page.scene) show(page, note('正在渲染 Mermaid…'))
  page.timer = setTimeout(() => {
    queue.add(page)
    void drain()
  }, 200)
}

function update(params) {
  const { document, revision } = params
  const previous = docs.get(document)
  if (previous && revision < previous.revision) return
  const text = newText(previous, params)
  if (text === null) {
    // A delta is only valid on its exact base. Never apply it to another
    // revision, or use an editor snapshot belonging to a different document.
    docs.delete(document)
    if (![...requests.values()].includes(document)) {
      requests.set(nextId, document)
      send('winc/getEditor', {}, nextId++)
    }
  } else {
    docs.set(document, {
      text, revision, language: params.language ?? previous?.language,
      name: params.name ?? previous?.name, path: params.path ?? previous?.path,
    })
  }
  for (const page of pages.values()) if (page.document === document) refresh(page)
}

function receive({ id, method, params = {}, result }) {
  if (method === undefined && requests.has(id)) {
    const document = requests.get(id)
    requests.delete(id)
    if (result?.document === document && typeof result.text === 'string') update(result)
    return
  }
  switch (method) {
    case 'winc/canvasFrame':
      canvasFrame(id, params)
      break
    case 'winc/pageResized': {
      const page = pages.get(params.tab)
      if (!page || params.page !== 'live') return
      page.width = params.width
      page.height = params.height
      if (page.image || page.error) showPreview(page, page.error)
      break
    }
    case 'winc/initialize':
      canvasAvailable = params.capabilities?.canvas?.version === 1
      // fall through
    case 'winc/settingsChanged':
      settings = params.settings ?? {}
      for (const page of pages.values()) refresh(page)
      break
    case 'winc/pageOpened': {
      if (params.page !== 'live' || !params.preview) return
      const previous = pages.get(params.tab)
      if (previous) {
        cancel(previous)
        clearScene(previous)
      }
      const page = {
        tab: params.tab, document: params.preview.document, view: viewport(),
        width: params.width, height: params.height,
      }
      pages.set(page.tab, page)
      send('winc/watchSelection', { enabled: true })
      refresh(page)
      break
    }
    case 'winc/documentOpened':
    case 'winc/documentChanged':
      update(params)
      break
    case 'winc/selectionChanged': {
      const selection = params.selections?.[0]
      if (!selection) return
      const line = (selection.reversed ? selection.start : selection.end).line
      for (const page of pages.values()) {
        if (page.document !== params.document || line === page.line) continue
        const doc = docs.get(page.document)
        if (doc && params.revision < doc.revision) continue
        page.line = line
        if (doc && doc.revision === params.revision) refresh(page)
      }
      break
    }
    case 'winc/documentClosed':
      docs.delete(params.document)
      for (const [key, document] of requests) if (document === params.document) requests.delete(key)
      for (const page of pages.values()) if (page.document === params.document) refresh(page)
      break
    case 'winc/pageClosed':
      if (params.page !== 'live' || !pages.has(params.tab)) return
      cancel(pages.get(params.tab))
      clearScene(pages.get(params.tab))
      pages.delete(params.tab)
      if (!pages.size) {
        send('winc/watchSelection', { enabled: false })
        if (!busy) void closePreview()
      }
      break
  }
}

try {
  for await (const message of messages(process.stdin)) {
    if (message.method === 'winc/exit') break
    receive(message)
  }
} finally {
  for (const page of pages.values()) { cancel(page); clearScene(page) }
  pages.clear()
  await closePreview()
}
