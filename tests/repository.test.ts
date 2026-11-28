import assert from 'node:assert/strict'
import { existsSync, mkdtempSync, rmdirSync, unlinkSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { type TestContext, test } from 'node:test'
import { SerialDatabase, type SqlConnection, type SqlValue } from '../src/data/database.ts'
import { StockFlowRepository } from '../src/data/repository.ts'
import { seedV1DraftCap } from './fixtures/v1-draft-cap.ts'

const first = { name: 'Test Bolt', sku: 'BOLT-01', barcode: '001204100007', format: 'upc_a' } as const
const second = { name: 'Test Nut', sku: 'NUT-01', barcode: '00000023', format: 'ean8' } as const

function openDatabase(path = ':memory:') {
  const native = new DatabaseSync(path, { enableForeignKeyConstraints: true })
  const conn: SqlConnection = {
    async execAsync(sql) {
      native.exec(sql)
    },
    async runAsync(sql, ...params) {
      const { changes, lastInsertRowid } = native.prepare(sql).run(...params)
      return { changes: Number(changes), lastInsertRowId: Number(lastInsertRowid) }
    },
    async getFirstAsync<T>(sql: string, ...params: SqlValue[]) {
      const row = native.prepare(sql).get(...params)
      return row ? ({ ...row } as T) : null
    },
    async getAllAsync<T>(sql: string, ...params: SqlValue[]) {
      return native
        .prepare(sql)
        .all(...params)
        .map((row) => ({ ...row }) as T)
    },
    async withTransactionAsync(task) {
      native.exec('BEGIN')
      try {
        await task()
        native.exec('COMMIT')
      } catch (error) {
        native.exec('ROLLBACK')
        throw error
      }
    },
  }
  return { native, repo: new StockFlowRepository(new SerialDatabase(conn)) }
}

async function createFixture(context: TestContext) {
  const { native, repo } = openDatabase()
  context.after(() => native.close())
  await repo.initialize()
  await repo.createWorkspace({ name: 'Test Supplies', location: 'Aisle 3' })
  return { native, repo }
}

test('an empty database has no seeded business records and initialization preserves created records', async (t) => {
  const { native, repo } = openDatabase()
  t.after(() => native.close())
  await repo.initialize()
  assert.equal(await repo.getWorkspace(), null)
  assert.deepEqual(await repo.listProducts(), [])
  assert.deepEqual(await repo.listCounts(), [])
  await assert.rejects(repo.createWorkspace({ name: 'Test', location: '' }), /nameRequired/)
  await repo.createWorkspace({ name: '  Store  ', location: 'Floor' })
  await assert.rejects(repo.createWorkspace({ name: 'Second', location: 'Elsewhere' }), /UNIQUE/)
  await repo.initialize()
  assert.deepEqual(await repo.getWorkspace(), { name: 'Store', location: 'Floor' })
})

test('looks up exact codes, enforces formats and leaves ambiguous matches for selection', async (t) => {
  const { repo } = await createFixture(t)
  await repo.addProduct(first)
  await repo.addProduct({ ...second, barcode: first.barcode, format: 'code128' })
  assert.deepEqual(
    (await repo.lookup({ source: 'manual', value: `${first.barcode}\r\n` })).map((item) => item.sku),
    ['BOLT-01', 'NUT-01'],
  )
  assert.equal(
    (await repo.lookup({ source: 'camera', value: first.barcode, format: 'upc_a' }))[0]?.sku,
    first.sku,
  )
  assert.equal((await repo.lookup({ source: 'manual', value: 'bolt-01' }))[0]?.barcode, first.barcode)
  assert.equal((await repo.lookup({ source: 'manual', value: ' bolt ' }))[0]?.name, first.name)
  assert.deepEqual(await repo.lookup({ source: 'manual', value: '1204100007' }), [])
  assert.deepEqual(await repo.lookup({ source: 'camera', value: first.barcode, format: 'ean13' }), [])
  assert.deepEqual(await repo.lookup({ source: 'manual', value: "%_' OR 1=1--" }), [])
  await assert.rejects(repo.addProduct({ ...second, sku: 'bolt-01' }), /duplicateSku/)
  await assert.rejects(repo.addProduct({ ...first, sku: 'NEW' }), /duplicateBarcode/)
  await repo.addProduct({ ...second, name: 'CAFÉ Filters', sku: 'FILTER-01' })
  assert.equal((await repo.lookup({ source: 'manual', value: 'cafe\u0301' }))[0]?.name, 'CAFÉ Filters')
  assert.equal((await repo.listProducts()).length, 3)
})

test('count draft survives closing and reopening a real SQLite file with zero, note and cursor intact', async (t) => {
  const folder = mkdtempSync(join(tmpdir(), 'stockflow-test-'))
  const path = join(folder, 'fixture.sqlite')
  let opened = openDatabase(path)
  t.after(() => {
    opened.native.close()
    for (const suffix of ['', '-journal', '-wal', '-shm']) {
      const file = `${path}${suffix}`
      if (existsSync(file)) unlinkSync(file)
    }
    rmdirSync(folder)
  })
  const { repo } = opened
  await repo.initialize()
  await repo.createWorkspace({ name: 'Test Supplies', location: 'Aisle 3' })
  await repo.addProduct(first)
  await repo.addProduct(second)
  const ids = (await repo.listProducts()).map((item) => item.id)
  const countId = await repo.createAssignment([...ids, ...ids])
  await repo.saveObservation({ id: countId, revision: 1, position: 0, quantity: 0, note: 'Empty shelf' })
  await repo.saveCursor({ id: countId, revision: 2, position: 1 })
  opened.native.close()

  opened = openDatabase(path)
  await opened.repo.initialize()
  const assignment = await opened.repo.getAssignment(countId)
  assert.equal(assignment.cursor, 1)
  assert.equal(assignment.revision, 3)
  assert.deepEqual(
    assignment.lines.map(({ quantity, note }) => ({ quantity, note })),
    [
      { quantity: 0, note: 'Empty shelf' },
      { quantity: null, note: '' },
    ],
  )
  assert.deepEqual(await opened.repo.listCounts(), [{ id: countId, counted: 1, total: 2 }])
})

test('upgrades a full v1 draft store and preserves archived, discarded and new drafts after restart', async (t) => {
  const folder = mkdtempSync(join(tmpdir(), 'stockflow-upgrade-'))
  const path = join(folder, 'v1.sqlite')
  let opened = openDatabase(path)
  t.after(() => {
    opened.native.close()
    unlinkSync(path)
    rmdirSync(folder)
  })
  seedV1DraftCap(opened.native)
  const assignments = opened.native.prepare(
    'SELECT id, revision, cursor, created_at FROM assignment ORDER BY id',
  )
  const lines = opened.native.prepare('SELECT * FROM count_line ORDER BY assignment_id, position')
  const legacyAssignments = assignments.all()
  const legacyLines = lines.all()
  assert.equal(legacyAssignments.length, 100)
  assert.equal(legacyLines.length, 200)
  assert.equal(opened.native.prepare('PRAGMA user_version').get()?.user_version, 1)

  const { repo } = opened
  await repo.initialize()
  assert.equal(opened.native.prepare('PRAGMA user_version').get()?.user_version, 2)
  assert.deepEqual(assignments.all(), legacyAssignments)
  assert.deepEqual(lines.all(), legacyLines)
  assert.equal((await repo.listCounts()).length, 100)
  await assert.rejects(repo.createAssignment([1, 2]), /draftLimit/)
  const draft = await repo.getAssignment(100)
  assert.equal(draft.status, 'active')
  await repo.changeDraftStatus(draft, 'archived')
  await assert.rejects(repo.changeDraftStatus(draft, 'discarded'), /stale/)
  const archived = await repo.getAssignment(100)
  assert.deepEqual(archived, { ...draft, status: 'archived', revision: 4 })
  await assert.rejects(repo.saveCursor({ ...archived, position: 0 }), /stale/)
  assert.deepEqual(await repo.listCounts('archived'), [{ id: 100, counted: 1, total: 2 }])
  const id = await repo.createAssignment([1, 2])
  assert.equal(id, 101)
  await assert.rejects(repo.changeDraftStatus(archived, 'active'), /draftLimit/)
  assert.deepEqual(await repo.getAssignment(100), archived)

  await repo.changeDraftStatus(await repo.getAssignment(99), 'discarded')
  await repo.changeDraftStatus(archived, 'active')
  const restored = await repo.getAssignment(100)
  assert.deepEqual(restored, { ...draft, revision: 5 })
  await assert.rejects(repo.changeDraftStatus(restored, 'active'), /stale/)
  await repo.changeDraftStatus(restored, 'archived')
  await repo.saveObservation({ id, revision: 1, position: 0, quantity: 4, note: 'New count' })
  opened.native.close()

  opened = openDatabase(path)
  await opened.repo.initialize()
  assert.equal((await opened.repo.listCounts()).length, 99)
  assert.deepEqual((await opened.repo.listCounts())[0], { id: 101, counted: 1, total: 2 })
  assert.deepEqual(await opened.repo.getAssignment(100), { ...draft, status: 'archived', revision: 6 })
  assert.deepEqual(await opened.repo.listCounts('discarded'), [{ id: 99, counted: 1, total: 2 }])
  const discarded = await opened.repo.getAssignment(99)
  assert.equal(discarded.status, 'discarded')
  await assert.rejects(opened.repo.changeDraftStatus(discarded, 'active'), /stale/)
  assert.deepEqual(
    (await opened.repo.getAssignment(id)).lines.map(({ quantity, note }) => ({ quantity, note })),
    [
      { quantity: 4, note: 'New count' },
      { quantity: null, note: '' },
    ],
  )
  assert.deepEqual(
    opened.native
      .prepare('SELECT * FROM count_line WHERE assignment_id <= 100 ORDER BY assignment_id, position')
      .all(),
    legacyLines,
  )
  assert.deepEqual(opened.native.prepare('PRAGMA foreign_key_check').all(), [])
})

test('aborts an invalid migration and leaves schema and legacy rows intact', async (t) => {
  const { native, repo } = openDatabase()
  t.after(() => native.close())
  seedV1DraftCap(native)
  native.exec('CREATE INDEX assignment_status_id ON assignment (id)')
  await assert.rejects(repo.initialize(), /already exists/)
  assert.equal(native.prepare('PRAGMA user_version').get()?.user_version, 1)
  assert.equal(native.prepare('SELECT count(*) AS total FROM count_line').get()?.total, 200)
  assert.equal(
    native.prepare("SELECT 1 FROM pragma_table_info('assignment') WHERE name = 'status'").get(),
    undefined,
  )
  native.exec('DROP INDEX assignment_status_id')
  await repo.initialize()
  assert.equal((await repo.listCounts()).length, 100)
  native.exec('PRAGMA user_version = 42')
  await assert.rejects(repo.initialize(), /Unsupported local database schema/)
})

test('pages draft history by descending ID without duplicates', async (t) => {
  const { native, repo } = openDatabase()
  t.after(() => native.close())
  seedV1DraftCap(native)
  await repo.initialize()
  native.exec("UPDATE assignment SET status = 'archived'")
  const first = await repo.listCounts('archived')
  const second = await repo.listCounts('archived', first[49]?.id)
  assert.equal(first.length, 51)
  assert.equal(second.length, 50)
  assert.deepEqual(
    [...first.slice(0, 50), ...second].map(({ id }) => id),
    Array.from({ length: 100 }, (_, index) => 100 - index),
  )
  assert.deepEqual(await repo.listCounts(), [])
})

test('failed aliases, missing products and observation storage faults roll back every dependent write', async (t) => {
  const { native, repo } = await createFixture(t)
  native.exec(
    "CREATE TRIGGER alias_fault BEFORE INSERT ON barcode_alias BEGIN SELECT RAISE(ABORT,'storage failure'); END",
  )
  await assert.rejects(repo.addProduct(first), /storage failure/)
  assert.equal(native.prepare('SELECT count(*) AS total FROM product').get()?.total, 0)
  native.exec('DROP TRIGGER alias_fault')
  await repo.addProduct(first)
  const productId = (await repo.listProducts()).map((product) => product.id)
  await assert.rejects(repo.createAssignment([]), /selectRequired/)
  await assert.rejects(repo.createAssignment([...productId, 9001]), /FOREIGN KEY/)
  assert.deepEqual(await repo.listCounts(), [])
  const id = await repo.createAssignment(productId)
  assert.throws(() => native.prepare('UPDATE count_line SET quantity = 1.5').run(), /CHECK/)
  native.exec(
    "CREATE TRIGGER count_fault BEFORE UPDATE ON count_line BEGIN SELECT RAISE(ABORT,'storage failure'); END",
  )
  await assert.rejects(
    repo.saveObservation({ id, revision: 1, position: 0, quantity: 3, note: '' }),
    /storage failure/,
  )
  assert.equal((await repo.getAssignment(id)).revision, 1)
  assert.equal((await repo.getAssignment(id)).lines[0]?.quantity, null)
  native.exec('DROP TRIGGER count_fault')
  await assert.rejects(repo.saveCursor({ id, revision: 1, position: 9 }), /stale/)
  await assert.rejects(repo.getAssignment(9001), /stale/)
  const command = { id, revision: 1, position: 0, quantity: 3, note: '' }
  const outcomes = await Promise.allSettled([repo.saveObservation(command), repo.saveObservation(command)])
  assert.deepEqual(
    outcomes.map((outcome) => outcome.status),
    ['fulfilled', 'rejected'],
  )
  assert.equal((await repo.getAssignment(id)).lines[0]?.quantity, 3)
})

test('bounds catalog and assignment admission and refuses an unknown schema version', async (t) => {
  const { native, repo } = await createFixture(t)
  native.exec(`
    WITH RECURSIVE rows(n) AS (SELECT 1 UNION ALL SELECT n + 1 FROM rows WHERE n < 1000)
    INSERT INTO product (sku, name, lookup_name) SELECT 'S-' || n, 'Test item', 'test item' FROM rows;
    WITH RECURSIVE rows(n) AS (SELECT 1 UNION ALL SELECT n + 1 FROM rows WHERE n < 100)
    INSERT INTO assignment (id) SELECT n FROM rows;
  `)
  await assert.rejects(repo.addProduct(first), /catalogLimit/)
  await assert.rejects(repo.createAssignment([1]), /draftLimit/)
  await assert.rejects(
    repo.createAssignment(Array.from({ length: 1001 }, (_, index) => index + 1)),
    /selectRequired/,
  )
  native.exec('PRAGMA user_version = 99')
  await assert.rejects(repo.initialize(), /Unsupported local database schema/)
  assert.equal(native.prepare('PRAGMA user_version').get()?.user_version, 99)
})
