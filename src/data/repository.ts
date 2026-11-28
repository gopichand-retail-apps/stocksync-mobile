import {
  type BarcodeFormat,
  type CatalogInput,
  InventoryError,
  type LookupIntent,
  MAX_CATALOG_ITEMS,
  MAX_DRAFTS,
  MAX_MATCHES,
  normalizeLookup,
  validateCatalogInput,
  validateName,
  validateObservation,
} from '../domain/inventory.ts'
import type { SerialDatabase, SqlConnection } from './database.ts'
import { draftLifecycleMigration, initialSchema, SCHEMA_VERSION } from './schema.ts'

export interface Workspace {
  name: string
  location: string
}

export interface Product extends CatalogInput {
  id: number
  format: BarcodeFormat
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

  async addProduct(input: CatalogInput): Promise<void> {
    const { name, sku, barcode, format } = validateCatalogInput(input)
    await this.database.write(async (db) => {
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
    })
  }

  async lookup(intent: LookupIntent): Promise<Product[]> {
    const value = normalizeLookup(intent)
    return this.database.read(async (db) => {
      if (intent.source === 'camera') {
        return db.getAllAsync<Product>(
          `${products} WHERE a.value = ? AND a.format IN (?, 'unspecified') ORDER BY p.sku LIMIT ?`,
          value,
          intent.format,
          MAX_MATCHES,
        )
      }
      const exact = await db.getAllAsync<Product>(
        `${products} WHERE a.value = ? OR p.sku = ? ORDER BY p.sku LIMIT ?`,
        value,
        value.trim(),
        MAX_MATCHES,
      )
      if (exact.length > 0) return exact
      return db.getAllAsync<Product>(
        `${products} WHERE instr(p.lookup_name, ?) > 0 ORDER BY p.sku LIMIT ?`,
        nameKey(value),
        MAX_MATCHES,
      )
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

  async saveObservation(input: Observation): Promise<void> {
    const note = validateObservation(input.quantity, input.note)
    await this.updateCount(input, { quantity: input.quantity, note })
  }

  async saveCursor(edit: CountEdit): Promise<void> {
    await this.updateCount(edit)
  }

  changeDraftStatus(
    { id, revision, status: previous }: Pick<Assignment, 'id' | 'revision' | 'status'>,
    status: DraftStatus,
  ): Promise<void> {
    return this.database.write(async (db) => {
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
    })
  }

  private async updateCount(
    { id, revision, position }: CountEdit,
    observation?: { quantity: number; note: string },
  ): Promise<void> {
    await this.database.write(async (db) => {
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
      if (observation) {
        await db.runAsync(
          'UPDATE count_line SET quantity = ?, note = ? WHERE assignment_id = ? AND position = ?',
          observation.quantity,
          observation.note,
          id,
          position,
        )
      }
    })
  }
}
