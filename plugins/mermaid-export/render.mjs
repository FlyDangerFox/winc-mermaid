// SPDX-License-Identifier: LicenseRef-MITNC-1.0

// The plugin is launched by Winc with cwd set to the source file's directory.
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { parseArgs } from 'node:util'
import { ExportError, render } from './engine.mjs'

function options() {
  const string = { type: 'string' }
  const { values } = parseArgs({
    options: { source: string, name: string, format: string, layout: string, direction: string, theme: string },
  })
  if (!/^[A-Za-z0-9一-鿿][A-Za-z0-9一-鿿_-]{0,63}$/u.test(values.name ?? '')) {
    throw new ExportError('请输入不含目录和扩展名的有效文件名。')
  }
  if (!['block', 'file'].includes(values.source) || !['svg', 'png'].includes(values.format)) {
    throw new ExportError('请检查导出来源和格式。')
  }
  return { ...values, mmdcPath: process.env.MERMAID_EXPORT_CLI }
}

function diagram(source) {
  let text = readFileSync(0, 'utf8')
  if (source === 'block') {
    let block
    try {
      block = JSON.parse(text)
    } catch {
      throw new ExportError('未收到有效的 Winc 代码块。')
    }
    if (block?.kind !== 'codeBlock' || String(block.language).toLowerCase() !== 'mermaid') {
      throw new ExportError('请将光标放在已闭合的 mermaid 代码块正文中。')
    }
    text = block.text
  }
  if (typeof text !== 'string' || !text.trim()) throw new ExportError('图表内容为空。')
  return text
}

try {
  const opts = options()
  const text = diagram(opts.source)
  const output = opts.name + '.' + opts.format
  if (existsSync(output)) throw new ExportError('同名文件已存在，请换一个文件名。')
  writeFileSync(output, await render(text, opts), { flag: 'wx', mode: 0o600 })
} catch (error) {
  if (error instanceof ExportError) console.error(error.message)
  else if (error.code === 'EEXIST') console.error('同名文件已存在，请换一个文件名。')
  else console.error('无法导出图表，请检查运行环境和目录权限。(' + (error.code || 'unknown') + ')')
  process.exitCode = 1
}
