import { useFocusEffect } from '@react-navigation/native'
import { type SetStateAction, useCallback, useRef, useState } from 'react'

export function useFocusedData<T>(load: () => Promise<T>) {
  const [data, setSnapshot] = useState<T>()
  const [failed, setFailed] = useState(false)
  const generation = useRef(0)
  const refresh = useCallback(() => {
    const request = ++generation.current
    setFailed(false)
    void load().then(
      (value) => {
        if (generation.current === request) setSnapshot(value)
      },
      () => {
        if (generation.current === request) setFailed(true)
      },
    )
  }, [load])

  useFocusEffect(
    useCallback(() => {
      refresh()
      return () => {
        generation.current += 1
      }
    }, [refresh]),
  )

  const setData = useCallback((value: SetStateAction<T | undefined>) => {
    generation.current += 1
    setFailed(false)
    setSnapshot(value)
  }, [])

  return {
    data,
    failed,
    setData,
    retry: refresh,
  }
}
