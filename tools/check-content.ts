import { readFileSync } from 'node:fs'
import { type Node, type ParseError, parseTree } from 'jsonc-parser'
import { validateModel } from '../src/shared/content.ts'

const raw = readFileSync('public/stockflow.model.json', 'utf8')
const errors: ParseError[] = []
const tree = parseTree(raw, errors, { disallowComments: true, allowTrailingComma: false })
if (!tree || errors.length) throw new Error('Invalid strict content JSON')

function checkDuplicates(node: Node): void {
  const seen = new Set<string>()
  for (const child of node.children ?? []) {
    if (child.type === 'property') {
      const key = String(child.children?.[0]?.value)
      if (seen.has(key)) throw new Error(`Duplicate content key: ${key}`)
      seen.add(key)
    }
    checkDuplicates(child)
  }
}

checkDuplicates(tree)
validateModel(JSON.parse(raw))
console.log('StockFlow content schema, keys and interpolation verified')
