import { createContext, useContext } from 'react'
import type { StockFlowRepository, Workspace } from './repository'

export const WorkspaceContext = createContext<{
  repository: StockFlowRepository
  workspace: Workspace
} | null>(null)

export function useWorkspace() {
  const value = useContext(WorkspaceContext)
  if (!value) throw new Error('StockFlow workspace required')
  return value
}
