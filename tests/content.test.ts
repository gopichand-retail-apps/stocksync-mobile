import assert from 'node:assert/strict'
import { test } from 'node:test'
import model from '../public/stockflow.model.json' with { type: 'json' }
import { createCopy, validateModel } from '../src/shared/content.ts'

test('bundles matching English and RTL templates and falls back for unsupported devices', () => {
  assert.doesNotThrow(() => validateModel(model))
  assert.equal(createCopy('de-DE').t('each'), 'each')
  const arabic = createCopy('ar-EG')
  assert.equal(arabic.rtl, true)
  for (const key of ['connectedTitle', 'signInMicrosoft', 'signInUnavailable', 'signOut'] as const) {
    assert.match(arabic.t(key), /\p{Script=Arabic}/u)
    assert.doesNotMatch(arabic.t(key), /\?/)
  }
  assert.match(arabic.t('countProgress', { counted: 1, total: 2 }), /١.*٢/)
  assert.throws(() => createCopy('en-US').t('skuValue'), /Missing interpolation/)
  const invalid = structuredClone(model)
  invalid.locales.ar.skuValue = 'بدون قيمة'
  assert.throws(() => validateModel(invalid), /Invalid content key/)
  assert.throws(() => validateModel({ schemaVersion: 2 }), /Unsupported/)
})
