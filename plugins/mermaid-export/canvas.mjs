// SPDX-License-Identifier: LicenseRef-MITNC-1.0

import { constants, writeFileSync } from 'node:fs'

const clamp = (n, low, high) => Math.min(high, Math.max(low, n))

export function viewport() {
  return { auto: true, x: 0, y: 0, zoom: 1 }
}

function fit(v, scene) {
  v.auto = true
  v.zoom = Math.min(1.25, v.width / scene.width)
  v.x = (v.width - scene.width * v.zoom) / 2
  v.y = Math.max(0, (v.height - scene.height * v.zoom) / 2)
}

// Moving the camera must work even when the drawing initially fits. Keep
// part of the drawing visible so it cannot be lost beyond a viewport edge.
function constrain(v, scene) {
  const margin = Math.min(48, v.width / 3, v.height / 3, scene.width * v.zoom / 2, scene.height * v.zoom / 2)
  v.x = clamp(v.x, margin - scene.width * v.zoom, v.width - margin)
  v.y = clamp(v.y, margin - scene.height * v.zoom, v.height - margin)
}

function zoomAt(v, scene, factor, x = v.width / 2, y = v.height / 2) {
  const old = v.zoom
  v.auto = false
  v.zoom = clamp(old * factor, Math.min(0.1, v.width / scene.width, v.height / scene.height), 5)
  v.x = x - (x - v.x) * v.zoom / old
  v.y = y - (y - v.y) * v.zoom / old
  constrain(v, scene)
}

function labelAt(v, scene, x, y) {
  const px = (x - v.x) / v.zoom
  const py = (y - v.y) / v.zoom
  return scene.labels.find(label => px >= label.x && px <= label.x + label.width &&
    py >= label.y && py <= label.y + label.height)
}

function pointer(v, scene, event, handlers) {
  const { x, y, type } = event
  if (type === 'down') {
    v.hint = undefined
    v.drag = { x, y, left: v.x, top: v.y, clicks: event.clicks, button: event.button }
  }
  if (type === 'cancel') v.drag = undefined
  if ((type === 'move' || type === 'up') && v.drag) {
    const drag = v.drag
    const dx = x - drag.x
    const dy = y - drag.y
    if (Math.hypot(dx, dy) > 3) drag.moved = true
    if (drag.moved) {
      v.auto = false
      v.x = drag.left + dx
      v.y = drag.top + dy
    } else if (type === 'up' && drag.button === 'left') {
      const hit = labelAt(v, scene, x, y)
      if (drag.clicks === 2) {
        if (hit) handlers.copy(hit.text)
        else fit(v, scene)
      } else if (hit && drag.clicks === 1) {
        handlers.hint('双击复制文字')
      }
    }
    if (type === 'up') v.drag = undefined
  }
  if (type === 'wheel' || type === 'pinch' || type === 'key') {
    v.hint = v.drag = undefined
    v.auto = false
  }
  if (type === 'wheel') {
    v.x -= event.dx
    v.y -= event.dy
  }
  if (type === 'pinch') zoomAt(v, scene, event.factor, x, y)
  if (type === 'key') {
    if (event.key === 'ArrowLeft') v.x += 48
    if (event.key === 'ArrowRight') v.x -= 48
    if (event.key === 'ArrowUp') v.y += 48
    if (event.key === 'ArrowDown') v.y -= 48
    if (event.key === 'Home' || event.key === '0') fit(v, scene)
    if (event.key === 'End') v.y = v.height - scene.height * v.zoom
    if (event.key === 'PageUp') v.y += v.height * 0.85
    if (event.key === 'PageDown') v.y -= v.height * 0.85
    if (event.key === '+' || event.key === '-') zoomAt(v, scene, event.key === '+' ? 1.2 : 1 / 1.2)
  }
  constrain(v, scene)
}

function drawHint(ctx, v) {
  // The native canvas can see Hiragino Sans GB even on Macs where PingFang
  // is available only through the browser's system font lookup.
  ctx.font = '13px "PingFang SC", "Hiragino Sans GB", "Noto Sans CJK SC", "Source Han Sans SC", "Songti SC", sans-serif'
  const width = Math.min(ctx.measureText(v.hint).width + 26, v.width - 10)
  const y = v.height - 48
  ctx.beginPath()
  ctx.roundRect((v.width - width) / 2, y, width, 30, 15)
  ctx.fillStyle = 'rgba(30, 36, 46, 0.9)'
  ctx.fill()
  ctx.fillStyle = 'white'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText(v.hint, v.width / 2, y + 15, Math.max(1, width - 16))
}

// Winc sends physical frame dimensions, but pointer coordinates and the
// canvas height are logical pixels. A small inline frame must hit the same
// node as a full-resolution Retina frame. No Chromium work in this path.
export function drawFrame(page, params, handlers) {
  const { view: v, scene } = page
  const { width, height, scale, events, format, target } = params
  if (!(width > 0 && height > 0 && scale > 0) || !['rgbaFile', 'rgbaBase64'].includes(format)) {
    throw Error('Invalid canvas request')
  }
  const newWidth = width / scale
  const newHeight = height / scale
  if (v.width && (v.width !== newWidth || v.height !== newHeight)) {
    v.x += (newWidth - v.width) / 2
    v.y += (newHeight - v.height) / 2
    v.drag = undefined
  }
  v.width = newWidth
  v.height = newHeight
  if (v.auto) fit(v, scene)
  else constrain(v, scene)
  for (const event of events ?? []) pointer(v, scene, event, handlers)
  const limit = format === 'rgbaFile' ? 67108864 : 778240
  const ratio = Math.min(1, 8192 / Math.max(width, height), Math.sqrt(limit / (4 * width * height)))
  const w = Math.max(1, Math.floor(width * ratio))
  const h = Math.max(1, Math.floor(height * ratio))
  const surface = scene.canvas.createCanvas(w, h)
  const ctx = surface.getContext('2d')
  ctx.scale(w / v.width, h / v.height)
  ctx.fillStyle = scene.background
  ctx.fillRect(0, 0, v.width, v.height)
  ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(scene.image, v.x, v.y, scene.width * v.zoom, scene.height * v.zoom)
  if (v.hint) drawHint(ctx, v)
  const pixels = ctx.getImageData(0, 0, w, h).data
  const raw = Buffer.from(pixels.buffer, pixels.byteOffset, pixels.byteLength)
  if (format === 'rgbaFile') {
    // The frame path is supplied by Winc, never by Mermaid or the workspace.
    writeFileSync(target.path, raw, { flag: constants.O_WRONLY | constants.O_TRUNC | constants.O_NOFOLLOW })
    return { width: w, height: h, bytes: raw.length, token: target.token }
  }
  return { width: w, height: h, data: raw.toString('base64') }
}
