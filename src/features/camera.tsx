import { useIsFocused } from '@react-navigation/native'
import { type BarcodeScanningResult, CameraView, useCameraPermissions } from 'expo-camera'
import { useEffect, useRef, useState } from 'react'
import { AppState, StyleSheet, View } from 'react-native'
import { useWorkspace } from '../data/workspace'
import { cameraFormats, isCameraFormat } from '../domain/inventory'
import type { ScreenProps } from '../navigation'
import { copy } from '../shared/content'
import { useOperation } from '../shared/operation'
import { Button, Heading, Label, Notice, Page, Panel } from '../shared/ui'

const { t } = copy

export function CameraScreen({ navigation }: ScreenProps<'Camera'>) {
  const { workspace } = useWorkspace()
  const focused = useIsFocused()
  const gate = useRef(false)
  const [failed, setFailed] = useState(false)
  const [ready, setReady] = useState(false)
  const [state, setState] = useState(AppState.currentState)
  const [permission, request] = useCameraPermissions()
  const op = useOperation()

  useEffect(() => {
    const listener = AppState.addEventListener('change', setState)
    return () => listener.remove()
  }, [])

  const active = focused && state === 'active' && Boolean(permission?.granted) && !failed
  useEffect(() => {
    if (!active) {
      setReady(false)
      return
    }
    if (ready) return
    const deadline = setTimeout(() => setFailed(true), 10_000)
    return () => clearTimeout(deadline)
  }, [active, ready])

  function accept({ data, type }: BarcodeScanningResult) {
    if (
      !active ||
      AppState.currentState !== 'active' ||
      !navigation.isFocused() ||
      gate.current ||
      !isCameraFormat(type)
    )
      return
    gate.current = true
    navigation.popTo('Scan', { capture: { value: data, format: type } })
  }

  return (
    <Page workspace={workspace}>
      <Heading
        title="cameraTitle"
        description={active ? (ready ? 'cameraHint' : 'cameraOpening') : undefined}
      />
      {active && (
        <View style={styles.window}>
          <CameraView
            style={StyleSheet.absoluteFill}
            barcodeScannerSettings={{ barcodeTypes: [...cameraFormats] }}
            onBarcodeScanned={accept}
            onCameraReady={() => setReady(true)}
            onMountError={() => setFailed(true)}
          />
          <View pointerEvents="none" style={styles.guide} />
        </View>
      )}
      {(failed || !permission?.granted) && (
        <Panel>
          <Notice
            message={
              failed ? 'cameraError' : permission?.status === 'denied' ? 'cameraPermission' : undefined
            }
          />
          {!failed && permission?.status !== 'denied' && <Label tone="muted">{t('cameraUsage')}</Label>}
          <Notice message={op.error} />
          {!failed && permission?.canAskAgain && (
            <Button
              label={t('camera')}
              disabled={op.busy}
              onPress={() =>
                void op.run(async () => {
                  await request()
                })
              }
            />
          )}
        </Panel>
      )}
      <Button label={t('manual')} variant="secondary" onPress={() => navigation.goBack()} />
    </Page>
  )
}

const styles = StyleSheet.create({
  window: {
    height: 292,
    position: 'relative',
    overflow: 'hidden',
    borderRadius: 14,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#101C24',
  },
  guide: { width: '82%', height: 122, borderColor: '#F3F8FA', borderWidth: 2, borderRadius: 12 },
})
