import { useCallback, useEffect, useRef, useState } from 'react'
import { useWindowDimensions, View } from 'react-native'
import type { Product } from '../data/repository'
import { useWorkspace } from '../data/workspace'
import type { CameraFormat, LookupIntent } from '../domain/inventory'
import type { ScreenProps } from '../navigation'
import { copy } from '../shared/content'
import { useOperation } from '../shared/operation'
import { Button, Field, type FieldHandle, Heading, Label, layout, Notice, Page, Panel } from '../shared/ui'

const { t } = copy

export function ScanScreen({ navigation, route }: ScreenProps<'Scan'>) {
  const { workspace, repository } = useWorkspace()
  const input = useRef<FieldHandle>(null)
  const consumed = useRef<{ value: string; format: CameraFormat } | undefined>(undefined)
  const [value, setValue] = useState('')
  const [matches, setMatches] = useState<Product[]>()
  const [product, setProduct] = useState<Product>()
  const { width, fontScale } = useWindowDimensions()
  const op = useOperation()
  const { run } = op
  const capture = route.params?.capture

  const lookup = useCallback(
    (intent: LookupIntent) => {
      void run(async () => {
        setMatches(undefined)
        setProduct(undefined)
        const found = await repository.lookup(intent)
        setMatches(found)
        if (found.length === 1) setProduct(found[0])
      })
    },
    [repository, run],
  )

  useEffect(() => {
    if (!capture || consumed.current === capture) return
    consumed.current = capture
    setValue(capture.value)
    lookup({ source: 'camera', ...capture })
  }, [capture, lookup])

  const reset = () => {
    setProduct(undefined)
    setMatches(undefined)
    op.setError(undefined)
    setValue('')
    input.current?.focus()
  }

  return (
    <Page workspace={workspace}>
      <Heading title="scanTitle" description="scanDescription" />
      <View style={[layout.group, width >= 840 && fontScale < 1.5 && { flexDirection: 'row' }]}>
        <View style={[layout.group, layout.stretch]}>
          <Panel>
            <Field
              ref={input}
              label={t('searchField')}
              value={value}
              editable={!op.busy}
              onChangeText={setValue}
              maxLength={130}
              autoCorrect={false}
              autoCapitalize="none"
              returnKeyType="search"
              submitBehavior="submit"
              invalid={op.error === 'invalidCode'}
              onSubmitEditing={(event) => lookup({ source: 'manual', value: event.nativeEvent.text })}
            />
            <View style={layout.row}>
              <View style={layout.stretch}>
                <Button
                  label={t(op.busy ? 'busy' : 'lookup')}
                  disabled={op.busy}
                  onPress={() => lookup({ source: 'manual', value })}
                />
              </View>
              <Button
                label={t('camera')}
                variant="secondary"
                disabled={op.busy}
                onPress={() => navigation.navigate('Camera')}
              />
            </View>
            <Notice message={op.error} />
          </Panel>
          <View style={layout.row}>
            <View style={layout.stretch}>
              <Button label={t('work')} variant="secondary" onPress={() => navigation.navigate('Work')} />
            </View>
            <View style={layout.stretch}>
              <Button
                label={t('catalog')}
                variant="secondary"
                onPress={() => navigation.navigate('Catalog')}
              />
            </View>
          </View>
        </View>
        {matches && (
          <View style={layout.stretch}>
            <LookupResult
              matches={matches}
              product={product}
              select={setProduct}
              reset={reset}
              add={() => navigation.navigate('Catalog')}
            />
          </View>
        )}
      </View>
      <Label tone="muted" size={14}>
        {t('stockDisabled')}
      </Label>
    </Page>
  )
}

function LookupResult({
  matches,
  product,
  select,
  reset,
  add,
}: {
  matches: Product[]
  product?: Product
  select: (product: Product) => void
  reset: () => void
  add: () => void
}) {
  if (product) {
    return (
      <Panel>
        <Notice message="identified" kind="success" />
        <Label size={20} heading strong>
          {product.name}
        </Label>
        <Label tone="muted">{t('skuValue', { sku: product.sku })}</Label>
        <Label tone="muted">{t('barcodeValue', { barcode: product.barcode })}</Label>
        <Label size={14} tone="muted">
          {t('each')}
        </Label>
        <Button label={t('scanAgain')} variant="secondary" onPress={reset} />
      </Panel>
    )
  }
  return (
    <Panel>
      <Label heading strong>
        {t(matches.length ? 'matches' : 'noMatch')}
      </Label>
      <Label tone="muted">{t(matches.length ? 'matchInfo' : 'noMatchInfo')}</Label>
      {matches.map((match) => (
        <Button
          key={match.id}
          label={t('matchChoice', { name: match.name, sku: match.sku })}
          variant="secondary"
          onPress={() => select(match)}
        />
      ))}
      {matches.length === 0 && <Button label={t('catalog')} variant="secondary" onPress={add} />}
    </Panel>
  )
}
