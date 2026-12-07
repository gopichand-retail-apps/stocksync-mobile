import { act, fireEvent, render, screen } from '@testing-library/react-native'
import { SafeAreaProvider } from 'react-native-safe-area-context'
import { SerialDatabase, type SqlConnection } from '../src/data/database'
import { type Assignment, type LookupPage, type Product, StockFlowRepository } from '../src/data/repository'
import { WorkspaceContext } from '../src/data/workspace'
import { InventoryError } from '../src/domain/inventory'
import { CatalogScreen } from '../src/features/catalog'
import { CountScreen } from '../src/features/count'
import { ScanScreen } from '../src/features/scan'
import type { ScreenProps } from '../src/navigation'

jest.mock('@react-navigation/native', () => {
  const react = jest.requireActual<typeof import('react')>('react')
  return {
    useFocusEffect: (callback: import('react').EffectCallback) => react.useEffect(callback, [callback]),
    usePreventRemove: jest.fn(),
  }
})

jest.setTimeout(20_000)

const workspace = { name: 'Test Supplies', location: 'Aisle 3' }
const metrics = {
  frame: { x: 0, y: 0, width: 400, height: 800 },
  insets: { left: 0, right: 0, top: 0, bottom: 0 },
}
const bolt = {
  id: 1,
  name: 'Test Bolt',
  sku: 'BOLT-01',
  barcode: '001204100007',
  format: 'unspecified',
} as const

function repository() {
  return new StockFlowRepository(new SerialDatabase({} as SqlConnection))
}

async function show(repo: StockFlowRepository, children: React.ReactNode) {
  return render(
    <SafeAreaProvider initialMetrics={metrics}>
      <WorkspaceContext.Provider value={{ workspace, repository: repo }}>
        {children}
      </WorkspaceContext.Provider>
    </SafeAreaProvider>,
  )
}

const press = (name: string) => fireEvent.press(screen.getByRole('button', { name }))
const change = (label: string, value: string) => fireEvent.changeText(screen.getByLabelText(label), value)

test('offers the offline privacy policy from lookup without clearing the query', async () => {
  const navigation = {} as ScreenProps<'Scan'>['navigation']
  const route: ScreenProps<'Scan'>['route'] = { key: 'scan', name: 'Scan', params: undefined }
  await show(repository(), <ScanScreen navigation={navigation} route={route} />)
  await change('Barcode, SKU or item name', '001204100007')
  await press('Privacy policy')
  expect(screen.getByRole('header', { name: 'Records on this device' })).toBeOnTheScreen()
  expect(screen.getByDisplayValue('001204100007')).toBeOnTheScreen()
})

async function fillItem() {
  await press('Add item')
  await change('Item name', bolt.name)
  await change('SKU', bolt.sku)
  await change('Barcode', bolt.barcode)
}

test('catalog keeps a confirmed save visible when refreshing fails and retries only the list', async () => {
  const repo = repository()
  const items: Product[] = []
  const write = jest.spyOn(repo, 'addProduct').mockImplementation(async () => {
    items.push(bolt)
    return { value: bolt }
  })
  jest
    .spyOn(repo, 'listProducts')
    .mockResolvedValueOnce([])
    .mockRejectedValueOnce(new Error('Read unavailable'))
    .mockImplementation(async () => [...items])
  await show(repo, <CatalogScreen />)
  await fillItem()
  await press('Save item')
  expect(items).toEqual([bolt])
  expect(screen.getByText('Item saved on this device.')).toBeOnTheScreen()
  expect(screen.getByText('The catalog list couldn’t be refreshed.')).toBeOnTheScreen()
  await press('Refresh catalog')
  expect(screen.getAllByText(bolt.name)).toHaveLength(1)
  expect(write).toHaveBeenCalledTimes(1)
})

test('catalog keeps input after a failed write and distinguishes a deliberate duplicate', async () => {
  const repo = repository()
  const list = jest.spyOn(repo, 'listProducts').mockResolvedValue([bolt])
  const write = jest
    .spyOn(repo, 'addProduct')
    .mockRejectedValueOnce(new Error('Disk unavailable'))
    .mockRejectedValueOnce(new InventoryError('duplicateSku'))
  await show(repo, <CatalogScreen />)
  await fillItem()
  await press('Save item')
  expect(screen.getByText('StockFlow couldn’t complete that action. Try again.')).toBeOnTheScreen()
  expect(screen.getByDisplayValue(bolt.sku)).toBeOnTheScreen()
  await press('Save item')
  expect(screen.getByText('This SKU is already in the catalog.')).toBeOnTheScreen()
  expect(screen.queryByText('Item saved on this device.')).toBeNull()
  expect(list).toHaveBeenCalledTimes(1)
  expect(write).toHaveBeenCalledTimes(2)
})

test('catalog checks the original item when the commit acknowledgment cannot be confirmed', async () => {
  const repo = repository()
  const verify = jest.fn().mockRejectedValueOnce(new Error('Read unavailable')).mockResolvedValueOnce(true)
  const write = jest.spyOn(repo, 'addProduct').mockResolvedValueOnce({ value: bolt, verify })
  jest.spyOn(repo, 'listProducts').mockResolvedValueOnce([]).mockResolvedValueOnce([bolt])
  await show(repo, <CatalogScreen />)
  await fillItem()
  await press('Save item')
  expect(screen.queryByRole('button', { name: 'Save item' })).toBeNull()
  await press('Check saved status')
  expect(screen.queryByText('Item saved on this device.')).toBeNull()
  await press('Check saved status')
  expect(screen.getByText('Item saved on this device.')).toBeOnTheScreen()
  expect(verify).toHaveBeenCalledTimes(2)
  expect(write).toHaveBeenCalledTimes(1)
})

test('a full catalog explains how to keep counting and allows the operator to close the form', async () => {
  const repo = repository()
  jest.spyOn(repo, 'listProducts').mockResolvedValue([bolt])
  jest.spyOn(repo, 'addProduct').mockRejectedValueOnce(new InventoryError('catalogLimit'))
  await show(repo, <CatalogScreen />)
  await fillItem()
  await press('Save item')
  expect(
    screen.getByText(
      'The catalog is full at 1,000 items. You can still count existing items. Keep this installation to preserve your count history.',
    ),
  ).toBeOnTheScreen()
  await press('Cancel')
  expect(screen.getByRole('button', { name: 'Add item' })).toBeOnTheScreen()
})

test('count keeps zero and its saved revision visible through a read failure', async () => {
  const repo = repository()
  let draft: Assignment = {
    id: 1,
    cursor: 0,
    revision: 1,
    status: 'active',
    lines: [
      { position: 0, name: 'Test Bolt', sku: 'BOLT-01', quantity: null, note: '' },
      { position: 1, name: 'Test Nut', sku: 'NUT-01', quantity: null, note: '' },
    ],
  }
  const read = jest.spyOn(repo, 'getAssignment').mockImplementation(async () => draft)
  const write = jest.spyOn(repo, 'saveObservation').mockImplementation(async (input) => {
    const { id, revision, position, quantity, note } = input
    expect(id).toBe(draft.id)
    expect(revision).toBe(draft.revision)
    draft = {
      ...draft,
      revision: revision + 1,
      lines: draft.lines.map((line) => (line.position === position ? { ...line, quantity, note } : line)),
    }
    return { value: { revision: draft.revision, position, quantity, note } }
  })
  const nav = { dispatch: jest.fn() } as unknown as ScreenProps<'Count'>['navigation']
  const route: ScreenProps<'Count'>['route'] = { key: 'count', name: 'Count', params: { id: 1 } }
  await show(repo, <CountScreen navigation={nav} route={route} />)
  await change('Observed quantity (each)', '0')
  await change('Note (optional)', 'Empty shelf')
  read.mockRejectedValueOnce(new Error('Read unavailable'))
  await press('Save observation')
  expect(draft.lines[0]?.quantity).toBe(0)
  expect(screen.getByText('Observation saved on this device.')).toBeOnTheScreen()
  expect(screen.getByDisplayValue('0')).toBeOnTheScreen()
  expect(screen.getByText('The count couldn’t be refreshed.')).toBeOnTheScreen()
  await press('Refresh count')
  expect(write).toHaveBeenCalledTimes(1)

  await change('Note (optional)', 'Still empty')
  expect(screen.queryByText('Observation saved on this device.')).toBeNull()
  expect(screen.getByText('Unsaved changes')).toBeOnTheScreen()
  write.mockRejectedValueOnce(new Error('Disk unavailable'))
  await press('Save observation')
  expect(draft.lines[0]?.note).toBe('Empty shelf')
  expect(screen.getByDisplayValue('Still empty')).toBeOnTheScreen()
  expect(screen.getByText('StockFlow couldn’t complete that action. Try again.')).toBeOnTheScreen()
  await press('Save observation')
  expect(draft.lines[0]?.note).toBe('Still empty')
  expect(draft.revision).toBe(3)

  const move = jest.spyOn(repo, 'saveCursor').mockImplementation(async ({ position, revision }) => {
    expect(revision).toBe(draft.revision)
    draft = { ...draft, cursor: position, revision: revision + 1 }
    return { value: { position, revision: draft.revision } }
  })
  read.mockRejectedValueOnce(new Error('Read unavailable'))
  await press('Next item')
  expect(screen.getByText('Count position saved on this device.')).toBeOnTheScreen()
  expect(screen.getByText('Test Nut')).toBeOnTheScreen()
  await press('Refresh count')
  await press('Previous item')
  expect(screen.getByDisplayValue('0')).toBeOnTheScreen()
  expect(screen.getByDisplayValue('Still empty')).toBeOnTheScreen()
  expect(draft.revision).toBe(5)
  expect(move).toHaveBeenCalledTimes(2)
  expect(write).toHaveBeenCalledTimes(3)
})

test('review verifies an uncertain archive without resubmitting or losing the annotation', async () => {
  const repo = repository()
  const draft: Assignment = {
    id: 42,
    cursor: 1,
    revision: 3,
    status: 'active',
    lines: [
      { position: 0, name: 'Test Bolt', sku: 'BOLT-01', quantity: 0, note: 'Empty shelf' },
      { position: 1, name: 'Test Nut', sku: 'NUT-01', quantity: null, note: '' },
    ],
  }
  jest.spyOn(repo, 'getAssignment').mockResolvedValue(draft)
  const verify = jest.fn().mockRejectedValueOnce(new Error('Read unavailable')).mockResolvedValueOnce(true)
  const changeStatus = jest.spyOn(repo, 'changeDraftStatus').mockResolvedValue({
    value: { status: 'archived', revision: 4 },
    verify,
  })
  const navigation = {} as ScreenProps<'Count'>['navigation']
  const route: ScreenProps<'Count'>['route'] = {
    key: 'count',
    name: 'Count',
    params: { id: 42, review: true },
  }
  await show(repo, <CountScreen navigation={navigation} route={route} />)
  await press('Archive draft')
  expect(screen.getByRole('button', { name: 'Archive draft' })).toBeDisabled()
  await press('Check saved status')
  expect(screen.queryByRole('button', { name: 'Restore draft' })).toBeNull()
  await press('Check saved status')
  expect(screen.getByRole('button', { name: 'Restore draft' })).toBeOnTheScreen()
  expect(screen.getByText('0 each')).toBeOnTheScreen()
  expect(screen.getByText('Empty shelf')).toBeOnTheScreen()
  expect(screen.getByText('Uncounted')).toBeOnTheScreen()
  expect(changeStatus).toHaveBeenCalledWith(draft, 'archived')
  expect(changeStatus).toHaveBeenCalledTimes(1)
})

test('scan browses name pages and selects the twenty-fifth match without an exact code', async () => {
  const repo = repository()
  const items = Array.from({ length: 25 }, (_, index) => ({
    ...bolt,
    id: index + 1,
    sku: `BOLT-${String(index + 1).padStart(2, '0')}`,
  }))
  const next = { sku: 'BOLT-20', id: 20 }
  const lookup = jest
    .spyOn(repo, 'lookup')
    .mockResolvedValueOnce({ items: items.slice(0, 20), next })
    .mockRejectedValueOnce(new Error('Read unavailable'))
    .mockResolvedValueOnce({ items: items.slice(20) })
    .mockResolvedValueOnce({ items: items.slice(0, 20), next })
    .mockResolvedValueOnce({ items: items.slice(20) })
  const navigation = { navigate: jest.fn() } as unknown as ScreenProps<'Scan'>['navigation']
  const route: ScreenProps<'Scan'>['route'] = { key: 'scan', name: 'Scan', params: undefined }
  await show(repo, <ScanScreen navigation={navigation} route={route} />)
  await change('Barcode, SKU or item name', 'Test Bolt')
  await press('Look up')
  expect(screen.queryByRole('button', { name: 'Test Bolt · BOLT-25' })).toBeNull()
  await press('Next results')
  expect(screen.getByRole('button', { name: 'Test Bolt · BOLT-20' })).toBeOnTheScreen()
  await press('Next results')
  expect(screen.queryByRole('button', { name: 'Test Bolt · BOLT-20' })).toBeNull()
  await press('Previous results')
  expect(screen.getByRole('button', { name: 'Test Bolt · BOLT-20' })).toBeOnTheScreen()
  await press('Next results')
  await press('Test Bolt · BOLT-25')
  expect(screen.getByText('SKU BOLT-25')).toBeOnTheScreen()
  expect(lookup.mock.calls.map(([intent]) => intent.value)).toEqual(Array(5).fill('Test Bolt'))
})

test('a replaced manual query and a later camera capture discard obsolete lookup responses', async () => {
  const repo = repository()
  let resolveFirst: (page: LookupPage) => void = () => undefined
  const lookup = jest
    .spyOn(repo, 'lookup')
    .mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          resolveFirst = resolve
        }),
    )
    .mockResolvedValueOnce({ items: [] })
    .mockResolvedValueOnce({ items: [bolt] })
  const navigation = { navigate: jest.fn() } as unknown as ScreenProps<'Scan'>['navigation']
  const route: ScreenProps<'Scan'>['route'] = { key: 'scan', name: 'Scan', params: undefined }
  const { rerender } = await show(repo, <ScanScreen navigation={navigation} route={route} />)
  await change('Barcode, SKU or item name', 'Earlier query')
  await press('Look up')
  await change('Barcode, SKU or item name', 'Later query')
  await press('Look up')
  expect(screen.getByText('No matching item')).toBeOnTheScreen()
  await act(async () => {
    resolveFirst({ items: [bolt] })
  })
  expect(screen.queryByText(bolt.name)).toBeNull()
  const capture = { value: bolt.barcode, format: 'code128' } as const
  await rerender(
    <SafeAreaProvider initialMetrics={metrics}>
      <WorkspaceContext.Provider value={{ workspace, repository: repo }}>
        <ScanScreen navigation={navigation} route={{ ...route, params: { capture } }} />
      </WorkspaceContext.Provider>
    </SafeAreaProvider>,
  )
  expect(screen.getByText(bolt.name)).toBeOnTheScreen()
  expect(screen.getByDisplayValue(bolt.barcode)).toBeOnTheScreen()
  expect(lookup).toHaveBeenLastCalledWith({ source: 'camera', ...capture }, undefined)
})
