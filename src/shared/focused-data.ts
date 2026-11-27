import { useFocusEffect } from '@react-navigation/native'
import { useCallback, useRef, useState } from 'react'

export function useFocusedData<T>(load: () => Promise<T>) {
  const [data, setData] = useState<T>()
  const [failed, setFailed] = useState(false)
  const generation = useRef(0)
  const refresh = useCallback(() => {
    const request = ++generation.current
    setFailed(false)
    void load().then(
      (value) => {
        if (generation.current === request) setData(value)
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

  return {
    data,
    failed,
    setData,
    retry: refresh,
  }
}
