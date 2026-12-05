"""Rehearse the published StockSync schema on a disposable local PostgreSQL server."""
import argparse
import hashlib
from pathlib import Path
import re
import secrets
import socket
import subprocess
import time

import psycopg
from psycopg import sql

SCHEMA = "src/database/migrations/001_initial_schema.ts"
TABLES = ("schema_migrations", "locations", "users", "skus", "inventory", "stock_ledger",
          "transfers", "reservations", "cycle_counts", "idempotency_records")


def load_schema(producer, revision):
    raw = subprocess.check_output(
        ["git", "-C", producer, "show", f"{revision}:{SCHEMA}"], encoding="utf-8",
    )
    match = re.fullmatch(r"export const initialSchema = `(.*?)`;\s*", raw, re.DOTALL)
    if not match:
        raise ValueError("Reviewed schema wrapper has changed")
    schema = match[1]
    print(f"StockSync {revision} schema SHA-256 {hashlib.sha256(schema.encode()).hexdigest()}")
    return schema


def seed(connection, schema):
    connection.execute(schema)
    connection.execute("""
        INSERT INTO schema_migrations (version) VALUES ('001_initial_schema');
        INSERT INTO locations (id, code, name, region) VALUES
          ('store-a', 'A', 'Store A', 'Synthetic'), ('store-b', 'B', 'Store B', 'Synthetic');
        INSERT INTO users (id, email, display_name, role, password_hash, home_location_id)
          VALUES ('staff-m', 'm@example.invalid', 'Counter M', 'associate', 'fixture', 'store-a');
        INSERT INTO skus VALUES ('sku-42','A-42','00042','Shelf label','Hardware','each',0,'blue');
        INSERT INTO inventory (location_id, sku_id, on_hand, reserved, version)
          VALUES ('store-a','sku-42',7,2,4);
        INSERT INTO stock_ledger (id, location_id, sku_id, movement_type, quantity_delta, actor_id)
          VALUES ('legacy-opening','store-a','sku-42','opening_stock',5,'staff-m'),
                 ('legacy-movement','store-a','sku-42','receipt',2,'staff-m');
        INSERT INTO idempotency_records (scope, idempotency_key, request_hash, response_json)
          VALUES ('fixture:staff-m:store-a','legacy-operation','fixture-hash',
                  '{"id":"legacy-movement","quantity":2,"onHand":7,"version":4}');
    """)


def signature(connection):
    return {
        table: connection.execute(sql.SQL(
            "SELECT count(*), md5(coalesce(string_agg(to_jsonb(t)::text, '' "
            "ORDER BY to_jsonb(t)::text), '')) FROM {} AS t"
        ).format(sql.Identifier(table))).fetchone()
        for table in TABLES
    }


def export_copy(connection, destination):
    with connection.transaction():
        connection.execute("SET TRANSACTION ISOLATION LEVEL REPEATABLE READ, READ ONLY")
        expected = signature(connection)
        for table in TABLES:
            with connection.cursor().copy(
                sql.SQL("COPY {} TO STDOUT").format(sql.Identifier(table))
            ) as export:
                (destination / f"{table}.copy").write_bytes(b"".join(bytes(block) for block in export))
    return expected


def restore_copy(connection, schema, source):
    with connection.transaction():
        connection.execute(schema)
        for table in TABLES:
            with connection.cursor().copy(
                sql.SQL("COPY {} FROM STDIN").format(sql.Identifier(table))
            ) as restore:
                restore.write((source / f"{table}.copy").read_bytes())


def witness_scope(connection, second_connection):
    # Qualification on the real engine. This role and policy exist only in this rehearsal.
    connection.execute("""
        CREATE ROLE rehearsal_inventory_reader NOLOGIN;
        GRANT USAGE ON SCHEMA public TO rehearsal_inventory_reader;
        GRANT SELECT ON inventory TO rehearsal_inventory_reader;
        ALTER TABLE inventory ENABLE ROW LEVEL SECURITY;
        CREATE POLICY rehearsal_site ON inventory TO rehearsal_inventory_reader
          USING (location_id = current_setting('rehearsal.location_id', true));
    """)
    with connection.transaction():
        connection.execute("SET LOCAL ROLE rehearsal_inventory_reader")
        connection.execute("SELECT set_config('rehearsal.location_id', 'store-a', true)")
        assert connection.execute("SELECT location_id FROM inventory").fetchall() == [('store-a',)]
        with second_connection.transaction():
            second_connection.execute("SET LOCAL ROLE rehearsal_inventory_reader")
            second_connection.execute("SELECT set_config('rehearsal.location_id', 'store-b', true)")
            assert second_connection.execute("SELECT location_id FROM inventory").fetchall() == []
    with connection.transaction():
        connection.execute("SET LOCAL ROLE rehearsal_inventory_reader")
        assert connection.execute("SELECT location_id FROM inventory").fetchall() == []


def connect(credential, database="postgres"):
    return psycopg.connect(dbname=database, **credential)


def witness_recovery(credential, schema, workspace):
    with connect(credential) as admin:
        admin.execute("CREATE DATABASE fixture_source")
        admin.execute("CREATE DATABASE fixture_restore")
        print(admin.execute("SHOW server_version").fetchone()[0])

    recovery_dir = workspace / "logical-copy"
    recovery_dir.mkdir()
    with connect(credential, "fixture_source") as source:
        seed(source, schema)
        expected = export_copy(source, recovery_dir)

    start = time.monotonic()
    with connect(credential, "fixture_restore") as target:
        restore_copy(target, schema, recovery_dir)
    with connect(credential, "fixture_restore") as reader, connect(credential, "fixture_restore") as second:
        assert signature(reader) == expected
        assert second.execute("SELECT on_hand, reserved, version FROM inventory").fetchall() == [(7, 2, 4)]
        assert second.execute("SELECT sum(quantity_delta) FROM stock_ledger").fetchone() == (7,)
        assert second.execute("SELECT response_json->>'id' FROM idempotency_records").fetchone() == (
            'legacy-movement',)
        print(f"Restored and independently reconciled {len(expected)} tables in {time.monotonic()-start:.3f}s")
        witness_scope(reader, second)
        print("Two PostgreSQL connections saw only their transaction-local rehearsal site scope")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--bin", type=Path, required=True)
    parser.add_argument("--producer", type=Path, required=True)
    parser.add_argument("--revision", required=True)
    parser.add_argument("--workspace", type=Path, required=True)
    parser.add_argument("--port", type=int, required=True)
    args = parser.parse_args()
    if not re.fullmatch(r"[0-9a-f]{40}", args.revision):
        parser.error("--revision requires an exact reviewed Git SHA")
    if not 49152 <= args.port <= 65535:
        parser.error("--port must be in the private range 49152–65535")
    root = (Path(__file__).resolve().parents[1] / ".local").resolve()
    workspace = args.workspace.resolve()
    if root not in workspace.parents:
        parser.error("--workspace must be a fresh folder inside this repository's .local")
    with socket.socket() as probe:
        probe.bind(("127.0.0.1", args.port))
    workspace.mkdir()
    schema = load_schema(args.producer, args.revision)

    bin_path = args.bin.resolve()
    data = workspace / "pg-data"
    secret = workspace / "pg-init-password"
    password = secrets.token_urlsafe(32)
    secret.write_text(password + "\n", encoding="ascii")
    try:
        subprocess.run([bin_path / "initdb.exe", "-D", data, "-U", "rehearsal_owner",
                        "--auth=scram-sha-256", "--pwfile", secret, "--no-locale",
                        "--encoding=UTF8"], check=True, timeout=55)
    finally:
        secret.unlink()

    credential = dict(host="127.0.0.1", port=args.port, user="rehearsal_owner", password=password,
                      connect_timeout=2, autocommit=True)
    with (workspace / "postgres.log").open("wb") as log:
        process = subprocess.Popen(
            [bin_path / "postgres.exe", "-D", data, "-p", str(args.port), "-h", "127.0.0.1",
             "-c", "shared_buffers=16MB", "-c", "max_connections=8"],
            stdout=log, stderr=subprocess.STDOUT, creationflags=getattr(subprocess, "CREATE_NO_WINDOW", 0),
        )
        try:
            deadline = time.monotonic() + 20
            while True:
                try:
                    connect(credential).close()
                    break
                except psycopg.OperationalError:
                    if process.poll() is not None or time.monotonic() >= deadline:
                        raise
                    time.sleep(0.25)
            witness_recovery(credential, schema, workspace)
        finally:
            if process.poll() is None:
                subprocess.run([bin_path / "pg_ctl.exe", "stop", "-D", data, "-m", "fast", "-t", "15"],
                               check=True, timeout=20)
                process.wait(timeout=5)


if __name__ == "__main__":
    main()
