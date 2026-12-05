import type { NativeStackScreenProps } from '@react-navigation/native-stack'
import type { CameraFormat } from './domain/inventory'

export type Routes = {
  Scan: { capture?: { value: string; format: CameraFormat } } | undefined
  Camera: undefined
  Catalog: undefined
  Work: undefined
  Count: { id: number; review?: boolean }
}

export type ScreenProps<K extends keyof Routes> = NativeStackScreenProps<Routes, K>
