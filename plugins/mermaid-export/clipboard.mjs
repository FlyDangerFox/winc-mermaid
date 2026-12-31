// SPDX-License-Identifier: LicenseRef-MITNC-1.0

import { spawn } from 'node:child_process'

// Only write the chosen label on explicit user action. No shell, clipboard
// reads, temporary documents, source text in arguments or external service.
export function clipboardWriter(platform, env) {
  if (platform === 'darwin') return ['/usr/bin/pbcopy']
  if (platform === 'linux' && env.WAYLAND_DISPLAY) return ['/usr/bin/wl-copy', '--type', 'text/plain;charset=utf-8']
  if (platform === 'linux' && env.DISPLAY) return ['/usr/bin/xclip', '-selection', 'clipboard', '-in']
}

export function copyText(text) {
  const command = clipboardWriter(process.platform, process.env)
  if (!command || !text || text.length > 65536) return Promise.resolve(false)
  return new Promise(resolve => {
    const [executable, ...args] = command
    const child = spawn(executable, args, {
      stdio: ['pipe', 'ignore', 'ignore'], shell: false, timeout: 3000,
      env: process.platform === 'darwin' ? { ...process.env, LC_ALL: 'en_US.UTF-8' } : process.env,
    })
    child.once('error', () => resolve(false))
    child.stdin.once('error', () => resolve(false))
    child.once('close', status => resolve(status === 0))
    child.stdin.end(text, 'utf8')
  })
}
