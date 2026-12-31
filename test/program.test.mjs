// SPDX-License-Identifier: LicenseRef-MITNC-1.0

import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import test from 'node:test'
import { unzipSync } from 'fflate'
import { loadManifest, pluginDir } from '../scripts/command.mjs'
import { programArchive, releaseEntries } from '../scripts/program.mjs'

test('both marketplace descriptions mention the separate Mermaid CLI requirement', () => {
  const { description } = loadManifest()
  assert.equal(description, '%description%')
  for (const locale of ['en-US', 'zh-CN']) {
    const messages = JSON.parse(readFileSync(join(pluginDir, 'locales', locale + '.json'), 'utf8'))
    assert.match(messages.description, /Mermaid CLI.*mmdc/)
    assert.match(messages.description, locale === 'en-US' ? /separately/i : /另装/)
  }
})

test('Winc receives only the two portable entry points and license in a reproducible ZIP', () => {
  const manifest = loadManifest()
  assert.equal(manifest.main.command, 'node ${plugin:dir}/.winc-bin/live.mjs')
  const files = {
    LICENSE: readFileSync(join(pluginDir, 'LICENSE')),
    'render.mjs': readFileSync(join(pluginDir, '.winc-bin/render.mjs')),
    'live.mjs': readFileSync(join(pluginDir, '.winc-bin/live.mjs')),
  }
  const zip = programArchive(files)
  assert.deepEqual(zip, programArchive({ ...files, 'unused.txt': Buffer.from('ignored') }))
  const contents = unzipSync(zip)
  assert.deepEqual(Object.keys(contents).sort(), Object.keys(files).sort())
  for (const name of Object.keys(files)) {
    assert.deepEqual(Buffer.from(contents[name]), files[name])
    assert.match(files[name].toString(), /SPDX-License-Identifier: LicenseRef-MITNC-1\.0/)
  }
  const entries = releaseEntries(manifest, zip)
  assert.deepEqual(Object.keys(entries).sort(), ['linux-arm64', 'linux-x64', 'macos-arm64', 'macos-x64'])
  for (const [target, entry] of Object.entries(entries)) {
    assert.equal(entry.url, 'https://github.com/FlyDangerFox/winc-mermaid/releases/download/v' +
      manifest.version + '/mermaid-tools.export-' + target + '.zip')
    assert.equal(entry.size, zip.length)
    assert.match(entry.sha256, /^[a-f0-9]{64}$/)
  }
})
