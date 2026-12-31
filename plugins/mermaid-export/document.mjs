// SPDX-License-Identifier: LicenseRef-MITNC-1.0

// Winc positions are one-based, with columns in Unicode code points.
// JavaScript string offsets count UTF-16 code units instead.
function offset(text, { line, column }) {
  if (!Number.isInteger(line) || !Number.isInteger(column) || line < 1 || column < 1) return -1
  let index = 0
  for (let row = 1; row < line; row++) {
    index = text.indexOf('\n', index) + 1
    if (!index) return -1
  }
  for (let col = 1; col < column; col++) {
    if (index >= text.length || text[index] === '\r' || text[index] === '\n') return -1
    index += text.codePointAt(index) > 0xffff ? 2 : 1
  }
  return index
}

export function newText(previous, event) {
  if (typeof event.text === 'string') return event.text
  if (!previous || previous.revision !== event.baseRevision || !Array.isArray(event.changes)) return null
  let text = previous.text
  for (const change of event.changes) {
    const start = offset(text, change.start)
    const end = offset(text, change.end)
    if (start < 0 || end < start || typeof change.text !== 'string') return null
    text = text.slice(0, start) + change.text + text.slice(end)
  }
  return text
}

// A quote marker may have a different indentation and optional space on each
// line. Strip exactly the opening depth, preserving the diagram's own indent.
function unquote(line, depth) {
  for (let n = 0; n < depth; n++) {
    const marker = /^ {0,3}>[ \t]?/.exec(line)
    if (!marker) return
    line = line.slice(marker[0].length)
  }
  return line
}

// Skip complete fences of other languages, including examples that themselves
// contain a shorter Markdown fence. A cursor outside a diagram selects the first.
export function diagramAt({ text, language, name, path }, line) {
  if (language?.toLowerCase() !== 'markdown' && !/\.(md|markdown)$/i.test(name ?? path ?? '')) {
    return { text, block: 0 }
  }
  const lines = text.split(/\r?\n/)
  let first
  let block = 0
  for (let i = 0; i < lines.length; i++) {
    const opener = /^((?: {0,3}>[ \t]?)*)( {0,3})(\x60{3,}|~{3,})(.*)$/.exec(lines[i])
    if (!opener) continue
    const [, quote, indent, fence, info] = opener
    if (fence.startsWith('\x60') && info.includes('\x60')) continue
    const isMermaid = /^mermaid(?:\s|$)/i.test(info.trim())
    const end = new RegExp('^ {0,3}' + fence[0] + '{' + fence.length + ',}[ \\t]*$')
    const dedent = new RegExp('^ {0,' + indent.length + '}')
    const start = i + 1
    const body = []
    const depth = quote.split('>').length - 1
    let closed = false
    for (i++; i < lines.length; i++) {
      const value = unquote(lines[i], depth)
      if (value === undefined) {
        // The quote ended. Reconsider this line as a potential new opener.
        i--
        break
      }
      if (end.test(value)) {
        closed = true
        break
      }
      if (isMermaid) body.push(value.replace(dedent, ''))
    }
    if (!isMermaid) continue
    const diagram = { text: body.join('\n'), block: ++block, unfinished: !closed }
    if (line >= start && line <= i + 1) return diagram
    first ??= diagram
  }
  return first
}
