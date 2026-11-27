import resource from '../../public/stockflow.model.json' with { type: 'json' }

export type MessageKey = keyof typeof resource.locales.en
type Dictionary = Record<MessageKey, string>
type Variables = Record<string, string | number>
const token = /\{([A-Za-z][A-Za-z0-9]*)\}/g
const keys = Object.keys(resource.locales.en)

function placeholders(message: string): string {
  return [...message.matchAll(token)]
    .map((match) => match[1])
    .sort()
    .join(',')
}

export function validateModel(model: unknown): void {
  if (
    !isRecord(model) ||
    model.schemaVersion !== 1 ||
    model.defaultLocale !== 'en' ||
    !isRecord(model.locales)
  ) {
    throw new Error('Unsupported StockFlow content model')
  }
  const { en, ar } = model.locales
  if (!isRecord(en) || !isRecord(ar) || Object.keys(model.locales).length !== 2) {
    throw new Error('Missing supported locale')
  }
  for (const dictionary of [en, ar]) {
    if (Object.keys(dictionary).length !== keys.length) throw new Error('Content keys differ by locale')
    for (const key of keys) {
      const value = dictionary[key]
      const expected = en[key]
      if (
        typeof value !== 'string' ||
        !value.trim() ||
        typeof expected !== 'string' ||
        placeholders(value) !== placeholders(expected) ||
        /[{}]/.test(value.replace(token, ''))
      ) {
        throw new Error(`Invalid content key: ${key}`)
      }
    }
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

export function createCopy(deviceLocale = Intl.DateTimeFormat().resolvedOptions().locale) {
  const locale = deviceLocale.toLowerCase().split(/[-_]/)[0] === 'ar' ? 'ar' : 'en'
  const dictionary: Dictionary = resource.locales[locale]
  const number = new Intl.NumberFormat(locale, { numberingSystem: locale === 'ar' ? 'arab' : 'latn' })
  return {
    rtl: locale === 'ar',
    t(key: MessageKey, vars: Variables = {}): string {
      return (dictionary[key] ?? resource.locales.en[key]).replace(token, (_, name: string) => {
        const value = vars[name]
        if (value === undefined) throw new Error(`Missing interpolation: ${key}.${name}`)
        return typeof value === 'number' ? number.format(value) : value
      })
    },
  }
}

export const copy = createCopy()
