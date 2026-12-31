// SPDX-License-Identifier: LicenseRef-MITNC-1.0

import assert from 'node:assert/strict'
import { execFileSync, spawnSync } from 'node:child_process'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import { setTimeout as delay } from 'node:timers/promises'
import { startPreview } from '../scripts/preview.mjs'

// Check process relationships only. A zombie waiting to be reaped has exited.
function processes() {
  const rows = execFileSync('ps', ['-ax', '-o', 'pid=,ppid=,pgid=,stat='], { encoding: 'utf8' })
  return rows.trim().split('\n').flatMap(row => {
    const [pid, parent, group, status] = row.trim().split(/\s+/)
    return status.startsWith('Z') ? [] : [{ pid: +pid, parent: +parent, group: +group }]
  })
}

function hasTestProfile(pid, cwd) {
  const { status, stdout } = spawnSync('ps', ['-ww', '-p', String(pid), '-o', 'command='], { encoding: 'utf8' })
  return status === 0 && stdout.includes('--user-data-dir=' + cwd + '/')
}

async function groupExited(group) {
  for (let i = 0; i < 50; i++) {
    if (!processes().some(p => p.group === group)) return true
    await delay(100)
  }
  return false
}

test('Chrome exits when Winc kills the preview process group without winc/exit', {
  skip: !['darwin', 'linux'].includes(process.platform),
}, async t => {
  const cwd = mkdtempSync(join(tmpdir(), 'winc-browser-'))
  t.after(() => rmSync(cwd, { recursive: true, force: true }))
  const plugin = startPreview({
    cwd, detached: true, capabilities: { canvas: { version: 1 } },
    env: { ...process.env, PUPPETEER_TMP_DIR: cwd },
  })
  let killed = false
  let browser
  try {
    plugin.open()
    plugin.send('documentOpened', { document: 1, revision: 1, language: 'mermaid', text: 'graph TD\nA-->B' })
    const { params } = await plugin.waitFor(m => m.method === 'winc/render' &&
      m.params.nodes.some(n => n.type === 'canvas' || n.type === 'image' || n.tone === 'error'))
    assert.equal(params.nodes[0].type, 'canvas', 'Expected a real interactive preview')
    plugin.send('canvasFrame', {
      page: 'live', tab: 2, id: 'diagram', width: 320, height: 240, scale: 1,
      initial: true, format: 'rgbaBase64', events: [],
    }, 81)
    const frame = await plugin.waitFor(m => m.id === 81)
    assert.equal(Buffer.from(frame.result.data, 'base64').length, 320 * 240 * 4)

    const running = processes()
    assert.ok(running.some(p => p.pid === plugin.pid && p.group === plugin.pid))
    browser = running.find(p => p.parent === plugin.pid && p.group === p.pid && hasTestProfile(p.pid, cwd))
    assert.ok(browser, 'Expected Chrome in a separate group with a private test profile')
    const start = performance.now()
    const members = running.filter(p => p.group === browser.group).length
    killed = true
    await plugin.killGroup()
    const exited = await groupExited(browser.group)
    t.diagnostic(`Chrome group: ${members} process(es) before shutdown, checked after ${Math.ceil(performance.now() - start)} ms`)
    assert.ok(exited, 'Chrome survived the preview process group')
  } finally {
    if (!killed) await plugin.close()
    // Clean up a regressed browser only if its leader still owns our private profile.
    if (browser && hasTestProfile(browser.pid, cwd)) {
      process.kill(browser.pid, 'SIGTERM')
      assert.ok(await groupExited(browser.group), 'Failed to stop the test browser')
    }
  }
})
