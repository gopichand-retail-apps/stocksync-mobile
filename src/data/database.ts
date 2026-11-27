export type SqlValue = string | number | null

export interface SqlConnection {
  execAsync(sql: string): Promise<void>
  runAsync(sql: string, ...params: SqlValue[]): Promise<{ changes: number; lastInsertRowId: number }>
  getFirstAsync<T>(sql: string, ...params: SqlValue[]): Promise<T | null>
  getAllAsync<T>(sql: string, ...params: SqlValue[]): Promise<T[]>
  withTransactionAsync(task: () => Promise<void>): Promise<void>
}

export class SerialDatabase {
  private pending: Promise<unknown> = Promise.resolve()
  private readonly connection: SqlConnection

  constructor(connection: SqlConnection) {
    this.connection = connection
  }

  read<T>(task: (connection: SqlConnection) => Promise<T>): Promise<T> {
    const next = this.pending.then(() => task(this.connection))
    this.pending = next.catch(() => undefined)
    return next
  }

  write(task: (connection: SqlConnection) => Promise<void>): Promise<void> {
    return this.read((connection) => connection.withTransactionAsync(() => task(connection)))
  }
}
