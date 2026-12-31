// SPDX-License-Identifier: LicenseRef-MITNC-1.0

// Exercise the actual manifest arguments with a simulated Winc document, without
// installing the plugin or altering Winc settings.
import { spawnSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

export const root = fileURLToPath(new URL('../', import.meta.url))
export const pluginDir = join(root, 'plugins/mermaid-export')
export const localCli = join(root, 'node_modules/.bin/mmdc')

export function loadManifest(dir = pluginDir) {
  return JSON.parse(readFileSync(join(dir, 'plugin.json'), 'utf8'))
}

export function markdownBlock(text, language = 'mermaid') {
  return JSON.stringify({ kind: 'codeBlock', language, text })
}

export function runCommand(id, {
  dir = pluginDir, cwd, stdin, values = {}, env = process.env,
}) {
  const { commands, settings, inputs } = loadManifest(dir).contributes
  const cmd = commands.find(item => item.id === id)
  if (!cmd || cmd.shell !== false || cmd.command !== 'node') throw Error('Unexpected command: ' + id)
  const variables = { 'plugin:dir': dir, 'file:dir': cwd }
  for (const [type, fields] of [['input', inputs], ['setting', settings]]) {
    for (const field of fields) variables[type + ':' + field.key] = values[field.key] ?? field.default
  }
  const expand = template => template.replace(/\$\{([^}]+)\}/g, (_, key) => {
    if (!Object.hasOwn(variables, key)) throw Error('Unknown Winc variable: ' + key)
    return variables[key]
  })
  const commandEnv = { ...env }
  for (const [key, value] of Object.entries(cmd.env)) commandEnv[key] = expand(value)
  const result = spawnSync(cmd.command, cmd.args.map(expand), {
    input: stdin, encoding: 'utf8', cwd: expand(cmd.cwd), env: commandEnv,
    shell: cmd.shell, timeout: 40000,
  })
  if (result.error) throw result.error
  return { status: result.status, error: result.stderr.trim(), output: expand(cmd.output.path) }
}
