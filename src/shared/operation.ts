import { useCallback, useRef, useState } from 'react'
import { InventoryError } from '../domain/inventory'
import type { MessageKey } from './content'

export function useOperation() {
  const lock = useRef(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<MessageKey>()

  const run = useCallback(async (task: () => Promise<void>): Promise<void> => {
    if (lock.current) return
    lock.current = true
    setBusy(true)
    setError(undefined)
    try {
      await task()
    } catch (failure) {
      setError(failure instanceof InventoryError ? failure.code : 'failure')
    } finally {
      lock.current = false
      setBusy(false)
    }
  }, [])

  return { busy, error, run, setError }
}
