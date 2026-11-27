import { fireEvent, render, screen } from '@testing-library/react-native'
import { SafeAreaProvider } from 'react-native-safe-area-context'
import { Setup } from '../src/features/setup'

const metrics = {
  frame: { x: 0, y: 0, width: 320, height: 700 },
  insets: { left: 0, right: 0, top: 0, bottom: 0 },
}

test('requires both workspace fields and keeps input available after a local save error', async () => {
  const createWorkspace = jest.fn(async () => undefined).mockRejectedValueOnce(new Error('Disk unavailable'))
  const onCreated = jest.fn()
  await render(
    <SafeAreaProvider initialMetrics={metrics}>
      <Setup repository={{ createWorkspace }} onCreated={onCreated} />
    </SafeAreaProvider>,
  )
  const create = () => fireEvent.press(screen.getByRole('button', { name: 'Create workspace' }))
  await create()
  expect(screen.getByText('Enter a name from 1 to 64 characters.')).toBeOnTheScreen()
  expect(createWorkspace).not.toHaveBeenCalled()
  await fireEvent.changeText(screen.getByLabelText('Workspace name'), 'Test Supplies')
  await fireEvent.changeText(screen.getByLabelText('Location name'), 'Aisle 3')
  await create()
  expect(onCreated).not.toHaveBeenCalled()
  expect(screen.getByDisplayValue('Test Supplies')).toBeOnTheScreen()
  await create()
  expect(createWorkspace).toHaveBeenLastCalledWith({ name: 'Test Supplies', location: 'Aisle 3' })
  expect(onCreated).toHaveBeenCalledWith({ name: 'Test Supplies', location: 'Aisle 3' })
}, 20_000)
