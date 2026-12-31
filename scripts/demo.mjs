// SPDX-License-Identifier: LicenseRef-MITNC-1.0

import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { basename, join } from 'node:path'
import { tmpdir } from 'node:os'
import { markdownBlock, root, runCommand } from './command.mjs'

const example = file => readFileSync(join(root, 'examples', file), 'utf8')
const graph = example('preview.md').split('```mermaid\n')[1].split('```')[0]
const output = join(root, 'dist/demo')
const cwd = mkdtempSync(join(tmpdir(), 'winc-mermaid-demo-'))
try {
  mkdirSync(output, { recursive: true })
  for (const [id, stdin, values] of [
    ['export-block', markdownBlock(graph), { name: 'cache-elk', format: 'svg' }],
    ['export-block', markdownBlock(graph), { name: 'cache-elk', format: 'png' }],
    ['export-block', markdownBlock(graph), { name: 'cache-dagre', format: 'png', layout: 'dagre' }],
    ['export-file', example('sequence.mmd'), { name: 'sequence', format: 'png', theme: 'dark' }],
  ]) {
    const result = runCommand(id, { cwd, stdin, values })
    if (result.status !== 0) throw Error(result.error)
    const target = join(output, basename(result.output))
    copyFileSync(result.output, target)
    console.log(join('dist', 'demo', basename(target)))
  }
} finally {
  rmSync(cwd, { recursive: true, force: true })
}
