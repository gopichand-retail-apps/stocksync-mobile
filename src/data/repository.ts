import {
  type BarcodeFormat,
  type CatalogInput,
  InventoryError,
  type LookupIntent,
  LOOKUP_PAGE_SIZE,
  MAX_CATALOG_ITEMS,
  MAX_DRAFTS,
  normalizeLookup,
  validateCatalogInput,
  validateName,
  validateObservation,
} from '../domain/inventory.ts'
import type { SerialDatabase, SqlConnection, WriteReceipt } from './database.ts'
import { draftLifecycleMigration, initialSchema, SCHEMA_VERSION } from './schema.ts'

export interface Workspace {
  name: string
  location: string
}

export interface Product extends CatalogInput {
  id: number
  format: BarcodeFormat
}

export type LookupCursor = Pick<Product, 'sku' | 'id'>

export interface LookupPage {
  items: Product[]
  next?: LookupCursor
}

export interface CountSummary {
  id: number
  counted: number
  total: number
}

export type DraftStatus = 'active' | 'archived' | 'discarded'

export const DRAFT_HISTORY_PAGE_SIZE = 50

export interface CountLine {
  position: number
  sku: string
  name: string
  quantity: number | null
  note: string
}

export interface Assignment {
  id: number
  revision: number
  cursor: number
  status: DraftStatus
  lines: CountLine[]
}

interface CountEdit {
  id: number
  revision: number
  position: number
}

interface Observation extends CountEdit {
  quantity: number
  note: string
}

type CountChange = Pick<CountEdit, 'revision' | 'position'>
type SavedObservation = CountChange & Pick<Observation, 'quantity' | 'note'>

const products = `
  SELECT p.id, p.sku, p.name, a.value AS barcode, a.format FROM product p
  JOIN barcode_alias a ON a.product_id = p.id
`

const nameKey = (value: string) => value.trim().normalize('NFC').toLowerCase()

async function enforceActiveDraftLimit(db: SqlConnection) {
  const full = await db.getFirstAsync(
    "SELECT 1 FROM assignment WHERE status = 'active' LIMIT 1 OFFSET ?",
    MAX_DRAFTS,
  )
  if (full) throw new InventoryError('draftLimit')
}

export class StockFlowRepository {
  private readonly database: SerialDatabase

  constructor(database: SerialDatabase) {
    this.database = database
  }

  initialize(): Promise<void> {
    return this.database.write(async (db) => {
      const version = (await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version'))?.user_version
      if (version === SCHEMA_VERSION) return
      if (version !== 0 && version !== 1) throw new Error('Unsupported local database schema')
      if (version === 0) await db.execAsync(initialSchema)
      await db.execAsync(draftLifecycleMigration)
    })
  }

  getWorkspace(): Promise<Workspace | null> {
    return this.database.read((db) => db.getFirstAsync<Workspace>('SELECT name, location FROM workspace'))
  }

  async createWorkspace(input: Workspace): Promise<void> {
    const name = validateName(input.name)
    const location = validateName(input.location)
    await this.database.write(async (db) => {
      await db.runAsync('INSERT INTO workspace (id, name, location) VALUES (1, ?, ?)', name, location)
    })
  }

  listProducts(): Promise<Product[]> {
    return this.database.read((db) => db.getAllAsync<Product>(`${products} ORDER BY p.sku`))
  }

  async addProduct(input: CatalogInput): Promise<WriteReceipt<Product>> {
    const item = validateCatalogInput(input)
    const { name, sku, barcode, format } = item
    return this.database.writeWithReceipt(
      async (db) => {
        const duplicateSku = await db.getFirstAsync('SELECT id FROM product WHERE sku = ?', sku)
        if (duplicateSku) throw new InventoryError('duplicateSku')
        const duplicateBarcode = await db.getFirstAsync(
          'SELECT id FROM barcode_alias WHERE value = ? AND format = ?',
          barcode,
          format,
        )
        if (duplicateBarcode) throw new InventoryError('duplicateBarcode')
        const full = await db.getFirstAsync('SELECT 1 FROM product LIMIT 1 OFFSET ?', MAX_CATALOG_ITEMS - 1)
        if (full) throw new InventoryError('catalogLimit')
        const { lastInsertRowId } = await db.runAsync(
          'INSERT INTO product (sku, name, lookup_name) VALUES (?, ?, ?)',
          sku,
          name,
          nameKey(name),
        )
        await db.runAsync(
          'INSERT INTO barcode_alias (product_id, value, format) VALUES (?, ?, ?)',
          lastInsertRowId,
          barcode,
          format,
        )
        return { ...item, id: lastInsertRowId }
      },
      async (db, item) =>
        Boolean(
          await db.getFirstAsync(
            `${products} WHERE p.id = ? AND p.sku = ? COLLATE BINARY AND p.name = ? AND a.value = ? AND a.format = ?`,
            item.id,
            item.sku,
            item.name,
            item.barcode,
            item.format,
          ),
        ),
    )
  }

  async lookup(intent: LookupIntent, after?: LookupCursor): Promise<LookupPage> {
    const value = normalizeLookup(intent)
    return this.database.read(async (db) => {
      if (intent.source === 'camera') {
        const items = await db.getAllAsync<Product>(
          `${products} WHERE a.value = ? AND a.format IN (?, 'unspecified') ORDER BY p.sku LIMIT ?`,
          value,
          intent.format,
          LOOKUP_PAGE_SIZE,
        )
        return { items }
      }
      if (!after) {
        const items = await db.getAllAsync<Product>(
          `${products} WHERE a.value = ? OR p.sku = ? ORDER BY p.sku LIMIT ?`,
          value,
          value.trim(),
          LOOKUP_PAGE_SIZE,
        )
        if (items.length > 0) return { items }
      }
      const rows = await db.getAllAsync<Product>(
        `${products} WHERE instr(p.lookup_name, ?) > 0
        ${after ? 'AND (p.sku, p.id) > (?, ?)' : ''} ORDER BY p.sku, p.id LIMIT ?`,
        nameKey(value),
        ...(after ? [after.sku, after.id] : []),
        LOOKUP_PAGE_SIZE + 1,
      )
      const items = rows.slice(0, LOOKUP_PAGE_SIZE)
      const last = items.at(-1)
      return {
        items,
        next: rows.length > LOOKUP_PAGE_SIZE && last ? { sku: last.sku, id: last.id } : undefined,
      }
    })
  }

  listCounts(status: DraftStatus = 'active', before?: number): Promise<CountSummary[]> {
    const cursor = before === undefined ? [] : [before]
    return this.database.read((db) =>
      db.getAllAsync<CountSummary>(
        `
        SELECT a.id, count(l.quantity) AS counted, count(*) AS total FROM assignment a
        JOIN count_line l ON l.assignment_id = a.id
        WHERE a.status = ? ${cursor.length ? 'AND a.id < ?' : ''}
        GROUP BY a.id ORDER BY a.id DESC LIMIT ?
        `,
        status,
        ...cursor,
        status === 'active' ? MAX_DRAFTS : DRAFT_HISTORY_PAGE_SIZE + 1,
      ),
    )
  }

  async createAssignment(productIds: number[]): Promise<number> {
    const ids = [...new Set(productIds)]
    if (ids.length === 0 || ids.length > MAX_CATALOG_ITEMS) throw new InventoryError('selectRequired')
    let assignmentId = 0
    await this.database.write(async (db) => {
      const result = await db.runAsync('INSERT INTO assignment DEFAULT VALUES')
      await enforceActiveDraftLimit(db)
      assignmentId = result.lastInsertRowId
      for (const [position, productId] of ids.entries()) {
        await db.runAsync(
          'INSERT INTO count_line (assignment_id, position, product_id) VALUES (?, ?, ?)',
          assignmentId,
          position,
          productId,
        )
      }
    })
    return assignmentId
  }

  async getAssignment(id: number): Promise<Assignment> {
    return this.database.read(async (db) => {
      const assignment = await db.getFirstAsync<Omit<Assignment, 'lines'>>(
        'SELECT id, revision, cursor, status FROM assignment WHERE id = ?',
        id,
      )
      if (!assignment) throw new InventoryError('stale')
      const lines = await db.getAllAsync<CountLine>(
        `
        SELECT l.position, p.sku, p.name, l.quantity, l.note FROM count_line l
        JOIN product p ON p.id = l.product_id WHERE l.assignment_id = ? ORDER BY l.position
      `,
        id,
      )
      return { ...assignment, lines }
    })
  }

  async saveObservation(input: Observation): Promise<WriteReceipt<SavedObservation>> {
    const note = validateObservation(input.quantity, input.note)
    return this.updateCount(input, { quantity: input.quantity, note })
  }

  saveCursor(edit: CountEdit): Promise<WriteReceipt<CountChange>> {
    return this.updateCount(edit, {})
  }

  changeDraftStatus(
    { id, revision, status: previous }: Pick<Assignment, 'id' | 'revision' | 'status'>,
    status: DraftStatus,
  ): Promise<WriteReceipt<Pick<Assignment, 'status' | 'revision'>>> {
    const value = { status, revision: revision + 1 }
    return this.database.writeWithReceipt(
      async (db) => {
        if (previous === 'discarded' || previous === status) throw new InventoryError('stale')
        const result = await db.runAsync(
          'UPDATE assignment SET status = ?, revision = revision + 1 WHERE id = ? AND revision = ? AND status = ?',
          status,
          id,
          revision,
          previous,
        )
        if (result.changes !== 1) throw new InventoryError('stale')
        if (status === 'active') await enforceActiveDraftLimit(db)
        return value
      },
      async (db) =>
        Boolean(
          await db.getFirstAsync(
            'SELECT 1 FROM assignment WHERE id = ? AND revision = ? AND status = ?',
            id,
            value.revision,
            status,
          ),
        ),
    )
  }

  private updateCount<T extends Partial<Pick<Observation, 'quantity' | 'note'>>>(
    { id, revision, position }: CountEdit,
    observation: T,
  ): Promise<WriteReceipt<CountChange & T>> {
    const { quantity, note } = observation
    const receipt = { position, revision: revision + 1, ...observation }
    return this.database.writeWithReceipt(
      async (db) => {
        const result = await db.runAsync(
          `
        UPDATE assignment SET cursor = ?, revision = revision + 1
        WHERE id = ? AND revision = ? AND status = 'active'
        AND EXISTS (SELECT 1 FROM count_line WHERE assignment_id = ? AND position = ?)
      `,
          position,
          id,
          revision,
          id,
          position,
        )
        if (result.changes !== 1) throw new InventoryError('stale')
        if (quantity !== undefined && note !== undefined) {
          await db.runAsync(
            'UPDATE count_line SET quantity = ?, note = ? WHERE assignment_id = ? AND position = ?',
            quantity,
            note,
            id,
            position,
          )
        }
        return receipt
      },
      async (db) => {
        const line = await db.getFirstAsync<Pick<CountLine, 'quantity' | 'note'>>(
          `SELECT l.quantity, l.note FROM assignment a
        JOIN count_line l ON l.assignment_id = a.id AND l.position = a.cursor
        WHERE a.id = ? AND a.revision = ? AND a.cursor = ? AND a.status = 'active'`,
          id,
          receipt.revision,
          position,
        )
        return line !== null && (quantity === undefined || (line.quantity === quantity && line.note === note))
      },
    )
  }
}
