// SPDX-License-Identifier: LicenseRef-MITNC-1.0

import assert from 'node:assert/strict'
import { once } from 'node:events'
import { createServer } from 'node:http'
import { join } from 'node:path'
import test from 'node:test'
import { localCli, root } from '../scripts/command.mjs'
import { closePreview, render } from '../plugins/mermaid-export/engine.mjs'

test('diagram CSS stays offline in the canvas, image fallback and CLI exports', async t => {
  const requests = []
  const server = createServer((request, response) => {
    requests.push(request.url)
    response.writeHead(204).end()
  })
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  t.after(async () => {
    await closePreview()
    server.close()
    server.closeAllConnections()
  })
  const origin = 'http://127.0.0.1:' + server.address().port
  const standalone = join(root, 'node_modules/@mermaid-js/mermaid-cli/src/cli.js')
  for (const [name, options] of [
    ['canvas', { live: true, interactive: true }],
    ['image', { live: true }],
    ['standalone', { live: true, mmdcPath: standalone }],
    ['png', { format: 'png' }],
    ['svg', { format: 'svg' }],
  ]) {
    const source = [
      '---', 'config:', '  htmlLabels: true', '  themeCSS: |',
      '    .nodeLabel { background-image: url("' + origin + '/' + name + '.png"); }',
      '---', 'flowchart TD', 'A["Start"] --> B["Done"]',
    ].join('\n')
    const output = await render(source, { mmdcPath: localCli, ...options })
    if (name === 'canvas') assert.ok(output.labels?.some(label => label.text === 'Done'))
    else if (name === 'svg') assert.match(output.toString(), /<svg\b[\s\S]*Done/)
    else assert.equal(output.subarray(0, 8).toString('hex'), '89504e470d0a1a0a')
    assert.deepEqual(requests, [], name + ' fetched a resource from themeCSS')
  }
})
