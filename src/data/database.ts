export type SqlValue = string | number | null

export interface SqlConnection {
  execAsync(sql: string): Promise<void>
  runAsync(sql: string, ...params: SqlValue[]): Promise<{ changes: number; lastInsertRowId: number }>
  getFirstAsync<T>(sql: string, ...params: SqlValue[]): Promise<T | null>
  getAllAsync<T>(sql: string, ...params: SqlValue[]): Promise<T[]>
  withTransactionAsync(task: () => Promise<void>): Promise<void>
  isInTransactionAsync(): Promise<boolean>
}

export interface WriteReceipt<T> {
  value: T
  verify?: () => Promise<boolean>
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

  writeWithReceipt<T>(
    task: (connection: SqlConnection) => Promise<T>,
    committed: (connection: SqlConnection, value: T) => Promise<boolean>,
  ): Promise<WriteReceipt<T>> {
    return this.read(async (connection) => {
      let receipt: WriteReceipt<T> | undefined
      try {
        await connection.withTransactionAsync(async () => {
          receipt = { value: await task(connection) }
        })
      } catch (failure) {
        if (!receipt) throw failure
        const { value } = receipt
        const verify = async (db: SqlConnection) => {
          if (await db.isInTransactionAsync()) throw new Error('Transaction is still open')
          return committed(db, value)
        }
        let confirmed: boolean
        try {
          confirmed = await verify(connection)
        } catch {
          return { value, verify: () => this.read(verify) }
        }
        if (!confirmed) throw failure
      }
      if (!receipt) throw new Error('Transaction did not return a receipt')
      return receipt
    })
  }
}
