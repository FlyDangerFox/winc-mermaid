// SPDX-License-Identifier: LicenseRef-MITNC-1.0

import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { basename, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { buildSync } from 'esbuild'
import { zipSync } from 'fflate'
import { loadManifest, pluginDir, root } from './command.mjs'

export const targets = ['macos-arm64', 'macos-x64', 'linux-arm64', 'linux-x64']
export const programs = ['live.mjs', 'render.mjs']

// Winc downloads the selected archive into .winc-bin for installed plugins.
// A development folder needs the same files staged locally.
export function stage() {
  const result = buildSync({
    absWorkingDir: pluginDir, entryPoints: programs, outdir: '.winc-bin',
    bundle: true, platform: 'node', target: 'node22', format: 'esm',
    outExtension: { '.js': '.mjs' }, write: false, metafile: true,
    banner: { js: '// SPDX-License-Identifier: LicenseRef-MITNC-1.0' },
  })
  // Never ship the external rendering stack, paths or a package from node_modules.
  for (const name of Object.keys(result.metafile.inputs)) assert.match(name, /^[a-z]+\.mjs$/)
  const files = { LICENSE: readFileSync(join(pluginDir, 'LICENSE')) }
  mkdirSync(join(pluginDir, '.winc-bin'), { recursive: true })
  for (const { path, contents } of result.outputFiles) {
    assert.ok(programs.includes(basename(path)))
    files[basename(path)] = contents
    writeFileSync(path, contents)
  }
  return files
}

export function programArchive(files) {
  // The host selects native tools at runtime. All four targets use the same
  // Node ESM program. Fix order, file modes and DOS date for stable digests.
  return Buffer.from(zipSync(Object.fromEntries(['LICENSE', ...programs].map(name => [name, files[name]])), {
    level: 0, os: 3, attrs: 0o100644 << 16, mtime: new Date(2000, 0, 1),
  }))
}

export function releaseEntries(manifest, zip) {
  const release = 'https://github.com/FlyDangerFox/winc-mermaid/releases/download/v' + manifest.version
  const sha256 = createHash('sha256').update(zip).digest('hex')
  return Object.fromEntries(targets.map(target => [target, {
    url: release + '/' + manifest.id + '-' + target + '.zip', sha256, size: zip.length,
  }]))
}

export function writePrograms(manifest, files) {
  const zip = programArchive(files)
  const entries = releaseEntries(manifest, zip)
  assert.deepEqual(manifest.main.binaries, entries, 'Program changed. Run pnpm run program:update before release.')
  const dir = join(root, 'dist', 'programs')
  mkdirSync(dir, { recursive: true })
  for (const { url } of Object.values(entries)) writeFileSync(join(dir, basename(url)), zip)
  return join(dir, basename(entries['linux-x64'].url))
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const files = stage()
  if (process.argv[2] === '--update') {
    const manifest = loadManifest()
    const entries = releaseEntries(manifest, programArchive(files))
    const path = join(pluginDir, 'plugin.json')
    const current = readFileSync(path, 'utf8')
    const start = current.indexOf('    "binaries": ')
    const end = current.indexOf('\n  },', start)
    assert.ok(start > 0 && end > start)
    const field = '    "binaries": ' + JSON.stringify(entries, null, 2).replaceAll('\n', '\n    ')
    const next = current.slice(0, start) + field + current.slice(end)
    manifest.main.binaries = entries
    assert.deepEqual(JSON.parse(next), manifest)
    writeFileSync(path, next)
  }
}
