import { useCallback, useRef, useState } from 'react'
import type { WriteReceipt } from '../data/database'
import { InventoryError } from '../domain/inventory'
import type { MessageKey } from './content'

export function useOperation() {
  const lock = useRef(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<MessageKey>()
  const [pendingCheck, setPendingCheck] = useState<() => Promise<void>>()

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

  function accept<T>({ value, verify }: WriteReceipt<T>, saved: (value: T) => void) {
    if (!verify) {
      saved(value)
      return
    }
    setPendingCheck(() => async () => {
      const confirmed = await verify()
      setPendingCheck(undefined)
      if (!confirmed) throw new Error('Write was not committed')
      saved(value)
    })
  }

  return {
    busy,
    error,
    run,
    setError,
    accept,
    checkingWrite: pendingCheck !== undefined,
    retryCheck: () => {
      if (pendingCheck) void run(pendingCheck)
    },
  }
}
