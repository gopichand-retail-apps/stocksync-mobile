import { fireEvent, render, screen } from '@testing-library/react-native'
import { SafeAreaProvider } from 'react-native-safe-area-context'
import { Setup } from '../src/features/setup'

jest.setTimeout(20_000)

const metrics = {
  frame: { x: 0, y: 0, width: 320, height: 700 },
  insets: { left: 0, right: 0, top: 0, bottom: 0 },
}

test('shows the offline privacy policy before creating a workspace and keeps form input', async () => {
  const createWorkspace = jest.fn(async () => undefined)
  await render(
    <SafeAreaProvider initialMetrics={metrics}>
      <Setup repository={{ createWorkspace }} onCreated={jest.fn()} />
    </SafeAreaProvider>,
  )
  await fireEvent.changeText(screen.getByLabelText('Workspace name'), 'Test Supplies')
  const policy = (expanded: boolean) => screen.getByRole('button', { name: 'Privacy policy', expanded })
  await fireEvent.press(policy(false))
  expect(screen.getByRole('header', { name: 'Records on this device' })).toBeOnTheScreen()
  expect(screen.getByRole('header', { name: 'Camera and barcode lookup' })).toBeOnTheScreen()
  await fireEvent.press(policy(true))
  expect(policy(false)).toBeOnTheScreen()
  expect(screen.queryByRole('header', { name: 'Records on this device' })).toBeNull()
  expect(screen.getByDisplayValue('Test Supplies')).toBeOnTheScreen()
  expect(createWorkspace).not.toHaveBeenCalled()
})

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
