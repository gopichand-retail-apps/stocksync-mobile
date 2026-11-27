import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  cameraFormats,
  isCameraFormat,
  normalizeLookup,
  parseQuantity,
  validateCatalogInput,
  validateName,
  validateObservation,
} from '../src/domain/inventory.ts'

const product = { name: ' Test item ', sku: ' INV-01 ', barcode: '001204100007', format: 'upc_a' } as const

test('recognizes allowed formats and retains the exact barcode in catalog and scan input', () => {
  assert.deepEqual(validateCatalogInput(product), { ...product, name: 'Test item', sku: 'INV-01' })
  assert.equal(
    normalizeLookup({ source: 'camera', value: product.barcode, format: 'upc_a' }),
    product.barcode,
  )
  assert.equal(
    normalizeLookup({ source: 'manual', value: `  ${product.barcode}\r\n` }),
    `  ${product.barcode}`,
  )
  assert.equal(normalizeLookup({ source: 'manual', value: '0\n' }), '0')
  assert.equal(normalizeLookup({ source: 'manual', value: '0\r' }), '0')
  assert.equal(normalizeLookup({ source: 'manual', value: 'café منتجات 📦' }), 'café منتجات 📦')
  assert.ok(cameraFormats.every(isCameraFormat))
  assert.equal(isCameraFormat('unknown'), false)
})

test('rejects malformed identifiers, unsupported numeric layout and unsafe or oversized scan strings', () => {
  for (const name of ['', ' ', 'x'.repeat(65), 'name\u0001'])
    assert.throws(() => validateName(name), /nameRequired/)
  for (const sku of ['', 'A C', '☃', 'A'.repeat(65)]) {
    assert.throws(() => validateCatalogInput({ ...product, sku }), /invalidSku/)
  }
  for (const barcode of ['00012', '0012ABC00007', ' barcode\n', '💼'.repeat(33)]) {
    assert.throws(() => validateCatalogInput({ ...product, barcode }), /invalidBarcode/)
  }
  for (const value of ['', '  ', '42\r\n\r\n', '\uD800', 'é'.repeat(65)]) {
    assert.throws(() => normalizeLookup({ source: 'manual', value }), /invalidCode/)
  }
  assert.equal(normalizeLookup({ source: 'manual', value: 'é'.repeat(64) }).length, 64)
})

test('parses only bounded whole-unit quantities, including zero and Arabic input', () => {
  for (const [input, quantity] of [
    ['0', 0],
    ['000012', 12],
    ['١٢', 12],
    ['۳', 3],
    ['100000', 100_000],
  ] as const) {
    assert.equal(parseQuantity(input), quantity)
  }
  for (const input of ['', ' ', '-1', '1e2', '1.5', '100001', '0000000']) {
    assert.throws(() => parseQuantity(input), /quantityError/)
  }
  assert.equal(validateObservation(0, '  empty shell  '), 'empty shell')
  assert.equal(validateObservation(100_000, 'x'.repeat(180)).length, 180)
  for (const value of [Number.NaN, -1, 1.2, 100_001]) {
    assert.throws(() => validateObservation(value, ''), /quantityError/)
  }
  assert.throws(() => validateObservation(1, 'x'.repeat(181)), /noteError/)
})
