import { openDatabaseAsync } from 'expo-sqlite'
import { SerialDatabase } from './database'
import { StockFlowRepository } from './repository'

let opening: Promise<StockFlowRepository> | undefined

export function openRepository(): Promise<StockFlowRepository> {
  opening ??= initialize().catch((error: unknown) => {
    opening = undefined
    throw error
  })
  return opening
}

async function initialize(): Promise<StockFlowRepository> {
  const connection = await openDatabaseAsync('stockflow.sqlite')
  try {
    await connection.execAsync(
      'PRAGMA foreign_keys = ON; PRAGMA journal_mode = WAL; PRAGMA busy_timeout = 2500',
    )
    const repository = new StockFlowRepository(new SerialDatabase(connection))
    await repository.initialize()
    return repository
  } catch (error) {
    await connection.closeAsync()
    throw error
  }
}
