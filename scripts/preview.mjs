// SPDX-License-Identifier: LicenseRef-MITNC-1.0

import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { join } from 'node:path'
import { loadManifest, pluginDir } from './command.mjs'

export function frame(method, params, id) {
  const body = JSON.stringify({ jsonrpc: '2.0', method: 'winc/' + method, params, id })
  return Buffer.from('Content-Length: ' + Buffer.byteLength(body) + '\r\n\r\n' + body)
}

// A separate Winc-side reader checks framing, including split headers and PNGs
// that span multiple standard output chunks.
async function* replies(stdout) {
  let buffer = Buffer.alloc(0)
  for await (const part of stdout) {
    buffer = Buffer.concat([buffer, part])
    while (true) {
      const index = buffer.indexOf('\r\n\r\n')
      if (index < 0) break
      const header = buffer.toString('ascii', 0, index)
      assert.match(header, /^Content-Length: \d+$/)
      const end = index + 4 + Number(header.split(':')[1])
      if (buffer.length < end) break
      const message = JSON.parse(buffer.toString('utf8', index + 4, end))
      assert.equal(message.jsonrpc, '2.0')
      yield message
      buffer = buffer.subarray(end)
    }
  }
  assert.equal(buffer.length, 0)
}

export function startPreview({ dir = pluginDir, cwd, settings = {}, capabilities, detached = false, env }) {
  const manifest = loadManifest(dir)
  const { command } = manifest.main
  const [node, entry] = command.split(' ')
  assert.equal(node, 'node')
  const script = manifest.main.binaries ? '.winc-bin/live.mjs' : 'live.mjs'
  assert.equal(entry, '${plugin:dir}/' + script)
  const child = spawn(node, [join(dir, script)], {
    cwd, detached, env, stdio: ['pipe', 'pipe', 'inherit'], timeout: 45000,
  })
  const done = once(child, 'close')
  const stream = replies(child.stdout)
  const send = (method, params, id) => child.stdin.write(frame(method, params, id))
  const defaults = Object.fromEntries(manifest.contributes.settings.map(field => [field.key, field.default]))
  send('initialize', { protocol: 1, settings: { ...defaults, ...settings }, capabilities })
  return {
    pid: child.pid,
    async killGroup() {
      assert.ok(detached && child.pid > 1 && child.exitCode === null && child.signalCode === null)
      process.kill(-child.pid, 'SIGKILL')
      // Discard queued redraws. The reply iterator may be paused on a complete frame.
      child.stdin.destroy()
      child.stdout.destroy()
      assert.deepEqual(await done, [null, 'SIGKILL'])
    },
    send,
    write: bytes => child.stdin.write(bytes),
    open(document = 1, tab = 2, language = 'mermaid', revision = 1) {
      send('pageOpened', { page: 'live', tab, preview: { document, revision, language }, width: 600 })
    },
    async waitFor(matches) {
      while (true) {
        const { value, done } = await stream.next()
        if (done) throw Error('Preview stopped before a reply')
        if (matches(value)) return value
      }
    },
    async result(tab = 2) {
      const { params } = await this.waitFor(({ method, params }) =>
        method === 'winc/render' && params.tab === tab &&
        params.nodes.some(node => node.type === 'image' || node.tone === 'error'))
      assert.equal(params.page, 'live')
      return params.nodes
    },
    async close() {
      child.stdin.end(frame('exit', {}))
      while (!(await stream.next()).done) { /* drain queued notifications */ }
      assert.deepEqual(await done, [0, null])
    },
  }
}

export async function previewOnce(text, options) {
  const plugin = startPreview(options)
  try {
    plugin.open()
    plugin.send('documentOpened', { document: 1, revision: 1, language: 'mermaid', text })
    const [image] = await plugin.result()
    assert.equal(image.type, 'image', image.text)
    assert.equal(image.mime, 'image/png')
    return Buffer.from(image.data, 'base64')
  } finally {
    await plugin.close()
  }
}
