import { DarkTheme, DefaultTheme, NavigationContainer } from '@react-navigation/native'
import { createNativeStackNavigator } from '@react-navigation/native-stack'
import Constants from 'expo-constants'
import { applicationId } from 'expo-application'
import { IdentityScreen } from './connected/identity-screen'
import { readConnectedProfile } from './connected/profile'
import { Component, type ReactNode, useEffect, useState } from 'react'
import { AccessibilityInfo, useColorScheme } from 'react-native'
import { SafeAreaProvider } from 'react-native-safe-area-context'
import { openRepository } from './data/native'
import type { StockFlowRepository, Workspace } from './data/repository'
import { WorkspaceContext } from './data/workspace'
import { CameraScreen } from './features/camera'
import { CatalogScreen } from './features/catalog'
import { CountScreen } from './features/count'
import { ScanScreen } from './features/scan'
import { Setup } from './features/setup'
import { WorkScreen } from './features/work'
import type { Routes } from './navigation'
import { copy } from './shared/content'
import { usePalette } from './shared/theme'
import { Button, Heading, Page } from './shared/ui'

const Stack = createNativeStackNavigator<Routes>()
const { t } = copy

class AppBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false }

  static getDerivedStateFromError() {
    return { failed: true }
  }

  render() {
    if (!this.state.failed) return this.props.children
    return (
      <Page>
        <Heading title="startupError" />
        <Button label={t('retry')} onPress={() => this.setState({ failed: false })} />
      </Page>
    )
  }
}

type OpenState =
  | { phase: 'loading' | 'failed' }
  | { phase: 'ready'; repository: StockFlowRepository; workspace: Workspace | null }

function Bootstrap({ retry }: { retry: () => void }) {
  const [state, setState] = useState<OpenState>({ phase: 'loading' })
  useEffect(() => {
    let active = true
    async function load() {
      try {
        const repository = await openRepository()
        const workspace = await repository.getWorkspace()
        if (active) setState({ phase: 'ready', repository, workspace })
      } catch {
        if (active) setState({ phase: 'failed' })
      }
    }
    void load()
    return () => {
      active = false
    }
  }, [])

  if (state.phase !== 'ready') {
    return (
      <Page>
        <Heading title={state.phase === 'failed' ? 'startupError' : 'loading'} />
        {state.phase === 'failed' && <Button label={t('retry')} onPress={retry} />}
      </Page>
    )
  }
  if (!state.workspace) {
    return (
      <Setup repository={state.repository} onCreated={(workspace) => setState({ ...state, workspace })} />
    )
  }
  return (
    <WorkspaceContext.Provider value={{ repository: state.repository, workspace: state.workspace }}>
      <WorkspaceNavigation />
    </WorkspaceContext.Provider>
  )
}

function WorkspaceNavigation() {
  const palette = usePalette()
  const theme = useColorScheme() === 'dark' ? DarkTheme : DefaultTheme
  const [reduceMotion, setReduceMotion] = useState(false)
  useEffect(() => {
    let active = true
    const change = (value: boolean) => {
      if (active) setReduceMotion(value)
    }
    const event = AccessibilityInfo.addEventListener('reduceMotionChanged', change)
    void AccessibilityInfo.isReduceMotionEnabled()
      .then(change)
      .catch(() => undefined)
    return () => {
      active = false
      event.remove()
    }
  }, [])
  return (
    <NavigationContainer
      direction={copy.rtl ? 'rtl' : 'ltr'}
      theme={{
        ...theme,
        colors: {
          ...theme.colors,
          background: palette.background,
          card: palette.surface,
          text: palette.ink,
          primary: palette.accent,
          border: palette.border,
        },
      }}
    >
      <Stack.Navigator
        screenOptions={{
          headerBackButtonDisplayMode: 'minimal',
          animation: reduceMotion ? 'none' : 'default',
        }}
      >
        <Stack.Screen name="Scan" component={ScanScreen} options={{ title: t('appName') }} />
        <Stack.Screen name="Camera" component={CameraScreen} options={{ title: t('cameraTitle') }} />
        <Stack.Screen name="Catalog" component={CatalogScreen} options={{ title: t('catalog') }} />
        <Stack.Screen name="Work" component={WorkScreen} options={{ title: t('work') }} />
        <Stack.Screen name="Count" component={CountScreen} options={{ title: t('countTitle') }} />
      </Stack.Navigator>
    </NavigationContainer>
  )
}

const connectedConfig: unknown = Constants.expoConfig?.extra?.connected

function ConnectedApp() {
  const [profile] = useState(() => {
    try {
      const config = readConnectedProfile(connectedConfig)
      return applicationId === config.packageId ? config : undefined
    } catch {
      return undefined
    }
  })
  return profile ? (
    <IdentityScreen profile={profile} />
  ) : (
    <Page>
      <Heading title="connectedTitle" description="connectedConfigurationError" />
    </Page>
  )
}

export function App() {
  const [attempt, setAttempt] = useState(0)
  const connectedBuild = connectedConfig !== undefined || applicationId?.endsWith('.connected')
  return (
    <SafeAreaProvider>
      <AppBoundary>
        {connectedBuild ? (
          <ConnectedApp />
        ) : (
          <Bootstrap key={attempt} retry={() => setAttempt((count) => count + 1)} />
        )}
      </AppBoundary>
    </SafeAreaProvider>
  )
}
