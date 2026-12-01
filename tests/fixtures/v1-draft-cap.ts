import type { DatabaseSync } from 'node:sqlite'
import { initialSchema } from '../../src/data/schema.ts'

export function seedV1DraftCap(db: DatabaseSync) {
  db.exec(`
    BEGIN;
    ${initialSchema}
    INSERT INTO workspace (id, name, location) VALUES (1, 'Test Supplies', 'Aisle 3');
    INSERT INTO product (id, sku, name, lookup_name) VALUES
      (1, 'BOLT-01', 'Test Bolt', 'test bolt'),
      (2, 'NUT-01', 'Test Nut', 'test nut');
    INSERT INTO barcode_alias (id, product_id, value, format) VALUES
      (1, 1, '001204100007', 'unspecified'),
      (2, 2, '001204100007', 'code128');
    WITH RECURSIVE ids(id) AS (SELECT 1 UNION ALL SELECT id + 1 FROM ids WHERE id < 100)
    INSERT INTO assignment (id, revision, cursor) SELECT id, 3, 1 FROM ids;
    INSERT INTO count_line (assignment_id, position, product_id, quantity, note)
      SELECT id, 0, 1, CASE id WHEN 100 THEN 0 ELSE id END,
        CASE id WHEN 100 THEN 'Empty shelf' ELSE 'Saved draft ' || id END
      FROM assignment;
    INSERT INTO count_line (assignment_id, position, product_id)
      SELECT id, 1, 2 FROM assignment;
    COMMIT;
  `)
}

export function seedV1Review(db: DatabaseSync) {
  seedV1DraftCap(db)
  db.exec(`
    BEGIN;
    WITH RECURSIVE ids(id) AS (SELECT 2 UNION ALL SELECT id + 1 FROM ids WHERE id < 25)
    INSERT INTO product (sku, name, lookup_name)
      SELECT printf('BOLT-%02d', id), 'Test Bolt', 'test bolt' FROM ids;
    INSERT INTO barcode_alias (product_id, value, format)
      SELECT id, printf('BOLT-CODE-%02d', id), 'code128' FROM product WHERE id > 2;
    COMMIT;
  `)
}
