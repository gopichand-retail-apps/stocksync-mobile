export const cameraFormats = ['ean13', 'ean8', 'upc_a', 'upc_e', 'code128', 'code39', 'qr'] as const
export type CameraFormat = (typeof cameraFormats)[number]
export type BarcodeFormat = CameraFormat | 'unspecified'
export type LookupIntent =
  | { value: string; source: 'manual' }
  | {
      value: string
      source: 'camera'
      format: CameraFormat
    }

export type InventoryErrorCode =
  | 'nameRequired'
  | 'invalidSku'
  | 'invalidBarcode'
  | 'invalidCode'
  | 'duplicateSku'
  | 'duplicateBarcode'
  | 'catalogLimit'
  | 'draftLimit'
  | 'selectRequired'
  | 'quantityError'
  | 'noteError'
  | 'stale'

export class InventoryError extends Error {
  readonly code: InventoryErrorCode

  constructor(code: InventoryErrorCode) {
    super(code)
    this.code = code
  }
}

export interface CatalogInput {
  name: string
  sku: string
  barcode: string
  format: BarcodeFormat
}

export const MAX_QUANTITY = 100_000
export const MAX_CATALOG_ITEMS = 1_000
export const MAX_DRAFTS = 100
export const LOOKUP_PAGE_SIZE = 20
export const MAX_NOTE_LENGTH = 180

export function validateName(input: string): string {
  const name = input.trim()
  if (!name || name.length > 64 || /\p{Cc}/u.test(name)) throw new InventoryError('nameRequired')
  return name
}

function utf8Length(input: string): number {
  let length = 0
  for (const character of input) {
    const point = character.codePointAt(0) ?? 0
    if (point < 0x80) length += 1
    else if (point < 0x800) length += 2
    else if (point < 0x10000) length += 3
    else length += 4
  }
  return length
}

function isBarcode(value: string): boolean {
  return value.trim().length > 0 && !/[\p{Cc}\p{Cs}]/u.test(value) && utf8Length(value) <= 128
}

const numericLength = { ean13: 13, ean8: 8, upc_a: 12, upc_e: 8 } as const

export function validateCatalogInput(input: CatalogInput): CatalogInput {
  const name = validateName(input.name)
  const sku = input.sku.trim()
  if (!/^[A-Za-z0-9._-]{1,64}$/.test(sku)) throw new InventoryError('invalidSku')
  const { barcode, format } = input
  const length = Object.entries(numericLength).find(([symbology]) => symbology === format)?.[1]
  if (
    !isBarcode(barcode) ||
    (length !== undefined && (!/^\d+$/.test(barcode) || barcode.length !== length))
  ) {
    throw new InventoryError('invalidBarcode')
  }
  return { name, sku, barcode, format }
}

export function normalizeLookup(intent: LookupIntent): string {
  const value = intent.source === 'manual' ? intent.value.replace(/(?:\r\n|\r|\n)$/, '') : intent.value
  if (!isBarcode(value)) throw new InventoryError('invalidCode')
  return value
}

export function parseQuantity(input: string): number {
  const digits = input
    .trim()
    .replace(/[٠-٩]/g, (digit) => String(digit.charCodeAt(0) - 0x660))
    .replace(/[۰-۹]/g, (digit) => String(digit.charCodeAt(0) - 0x6f0))
  const quantity = Number(digits)
  if (!/^\d{1,6}$/.test(digits) || quantity > MAX_QUANTITY) throw new InventoryError('quantityError')
  return quantity
}

export function validateObservation(quantity: number, input: string): string {
  if (!Number.isInteger(quantity) || quantity < 0 || quantity > MAX_QUANTITY) {
    throw new InventoryError('quantityError')
  }
  const note = input.trim()
  if (note.length > MAX_NOTE_LENGTH) throw new InventoryError('noteError')
  return note
}

export function isCameraFormat(value: string): value is CameraFormat {
  return cameraFormats.some((format) => format === value)
}
