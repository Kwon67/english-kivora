import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

const src = join(process.cwd(), 'src')
const sheets = readdirSync(src, { recursive: true, encoding: 'utf8' }).filter(file => file.endsWith('.css'))

describe('page state in CSS', () => {
  // See RootState: a :has() on the root restyles the whole page on every element added, and freezes the animations.
  it.each(sheets)('%s keeps :has() off html, body and the page theme', file => {
    const css = readFileSync(join(src, file), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '')
    expect(css.match(/(?:^|[\s,(}])(?:html|body|:root|\.premium-theme)(?:[.[][^\s:,{>]*)*:(?:not\()?has\([^{]*/g)).toBeNull()
  })
})
