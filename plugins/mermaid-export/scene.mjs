// SPDX-License-Identifier: LicenseRef-MITNC-1.0

// Runs in the same isolated browser page that paints the preview. Measure
// visible labels *after* Mermaid has laid out the diagram. Do not alter its
// nodes, geometry, source, markup or layout implementation.
async function measure(source, config, background) {
  const mermaid = window.mermaid
  mermaid.initialize({ ...config, startOnLoad: false, securityLevel: 'strict' })
  document.body.style.cssText = 'margin:0;background:' + background
  const mount = document.createElement('div')
  document.body.append(mount)
  const { svg } = await mermaid.render('winc', source)
  mount.innerHTML = svg
  await document.fonts.ready
  const root = mount.querySelector('svg')
  const bounds = root.viewBox.baseVal
  const width = Math.ceil(bounds.width)
  const height = Math.ceil(bounds.height)
  root.setAttribute('width', width)
  root.setAttribute('height', height)
  root.style.cssText = 'display:block;max-width:none'
  const origin = root.getBoundingClientRect()
  const labels = []
  // HTML labels expose the displayed line breaks via innerText. Mermaid's
  // SVG text uses a separate outer tspan for each row, with nested spans
  // for style changes. Never copy markup, metadata, or the original source.
  const parts = new Map()
  let message
  for (const item of root.querySelectorAll('text, foreignObject')) {
    if (item.closest('defs, marker, clipPath, mask, symbol') || !item.checkVisibility({
      checkOpacity: true, checkVisibilityCSS: true,
    })) continue
    const rows = [...item.querySelectorAll('tspan.text-outer-tspan')]
    const value = item.localName === 'foreignObject' ? item.firstElementChild?.innerText
      : rows.length ? rows.map(t => t.textContent).join('\n') : item.textContent
    const text = value?.trim()
    const rect = item.getBoundingClientRect()
    if (!text || !rect.width) continue
    let target = item.closest('g.node, g.edgeLabel, g.cluster-label') || item
    if (item.matches('text.actor, text.noteText') && item.parentElement.matches('g')) {
      target = item.parentElement
    }
    // Mermaid draws a sequence message as sibling rows followed by its
    // arrow. Never join rows across that arrow, even for the same actors.
    const isMessage = item.matches('text.messageText')
    if (isMessage) {
      if (message && item.previousElementSibling === message.last) target = message.first
      message = { first: target, last: item }
    }
    const box = isMessage || target === item ? rect : target.getBoundingClientRect()
    if (!parts.has(target)) {
      const { left, top, right, bottom } = box
      parts.set(target, { left, top, right, bottom, lines: [] })
    }
    const part = parts.get(target)
    part.lines.push(text)
    part.left = Math.min(part.left, box.left)
    part.top = Math.min(part.top, box.top)
    part.right = Math.max(part.right, box.right)
    part.bottom = Math.max(part.bottom, box.bottom)
  }
  for (const { left, top, right, bottom, lines } of parts.values()) {
    const text = lines.join('\n')
    if (right <= left || bottom <= top || text.length > 65536) continue
    labels.push({
      text, x: left - origin.left, y: top - origin.top,
      width: right - left, height: bottom - top,
    })
  }
  // Prefer a smaller label when a group and an inner caption overlap.
  labels.sort((a, b) => a.width * a.height - b.width * b.height)
  return { width, height, labels }
}

export async function readScene(runtime, source, config, background, scale) {
  const page = await runtime.browser.newPage()
  try {
    await page.addScriptTag({ path: runtime.mermaid })
    const { width, height, labels } = await page.evaluate(measure, source, config, background)
    if (width < 1 || height < 1) throw Error('Invalid dimensions')
    const density = Math.min(scale, 12000 / Math.max(width, height), Math.sqrt(16_000_000 / (width * height)))
    if (density < 0.2) throw Error('Diagram too large')
    await page.setViewport({ width, height, deviceScaleFactor: density })
    const png = await page.screenshot({ clip: { x: 0, y: 0, width, height } })
    const image = await runtime.canvas.loadImage(Buffer.from(png))
    return { width, height, labels, image, background, canvas: runtime.canvas }
  } finally {
    await page.close()
  }
}
