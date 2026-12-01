import { useCallback, useEffect, useRef, useState } from 'react'
import { useWindowDimensions, View } from 'react-native'
import type { LookupCursor, LookupPage, Product } from '../data/repository'
import { useWorkspace } from '../data/workspace'
import { type CameraFormat, InventoryError, type LookupIntent } from '../domain/inventory'
import type { ScreenProps } from '../navigation'
import { copy, type MessageKey } from '../shared/content'
import { PrivacyDetails } from '../shared/privacy-details'
import { Button, Field, type FieldHandle, Heading, Label, layout, Notice, Page, Panel } from '../shared/ui'

const { t } = copy

interface SearchResults {
  intent: LookupIntent
  page: LookupPage
  cursors: (LookupCursor | undefined)[]
}

export function ScanScreen({ navigation, route }: ScreenProps<'Scan'>) {
  const { workspace, repository } = useWorkspace()
  const input = useRef<FieldHandle>(null)
  const consumed = useRef<{ value: string; format: CameraFormat } | undefined>(undefined)
  const [value, setValue] = useState('')
  const [results, setResults] = useState<SearchResults>()
  const [product, setProduct] = useState<Product>()
  const { width, fontScale } = useWindowDimensions()
  const request = useRef(0)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<MessageKey>()
  const capture = route.params?.capture

  const lookup = useCallback(
    async (intent: LookupIntent, previousCursors?: SearchResults['cursors']) => {
      const cursors = previousCursors ?? [undefined]
      const current = ++request.current
      setLoading(true)
      setError(undefined)
      setProduct(undefined)
      if (!previousCursors) setResults(undefined)
      try {
        const page = await repository.lookup(intent, cursors.at(-1))
        if (current !== request.current) return
        setResults({ intent, page, cursors })
        if (!previousCursors && page.items.length === 1 && !page.next) setProduct(page.items[0])
      } catch (failure) {
        if (current === request.current)
          setError(failure instanceof InventoryError ? failure.code : 'failure')
      } finally {
        if (current === request.current) setLoading(false)
      }
    },
    [repository],
  )

  useEffect(() => {
    if (!capture || consumed.current === capture) return
    consumed.current = capture
    setValue(capture.value)
    void lookup({ source: 'camera', ...capture })
  }, [capture, lookup])

  function changeValue(next: string) {
    request.current += 1
    setLoading(false)
    setProduct(undefined)
    setResults(undefined)
    setError(undefined)
    setValue(next)
  }

  const reset = () => {
    changeValue('')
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
              onChangeText={changeValue}
              maxLength={130}
              autoCorrect={false}
              autoCapitalize="none"
              returnKeyType="search"
              submitBehavior="submit"
              invalid={error === 'invalidCode'}
              onSubmitEditing={(event) => void lookup({ source: 'manual', value: event.nativeEvent.text })}
            />
            <View style={layout.row}>
              <View style={layout.stretch}>
                <Button label={t('lookup')} onPress={() => void lookup({ source: 'manual', value })} />
              </View>
              <Button label={t('camera')} variant="secondary" onPress={() => navigation.navigate('Camera')} />
            </View>
            {loading && <Notice message="loading" />}
            <Notice message={error} />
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
        {results && (
          <View style={layout.stretch}>
            <LookupResult
              results={results}
              product={product}
              loading={loading}
              lookup={lookup}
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
      <PrivacyDetails />
    </Page>
  )
}

function LookupResult({
  results,
  product,
  loading,
  lookup,
  select,
  reset,
  add,
}: {
  results: SearchResults
  product?: Product
  loading: boolean
  lookup: (intent: LookupIntent, cursors: SearchResults['cursors']) => Promise<void>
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
  const { page, intent, cursors } = results
  const { items: matches, next } = page
  const hasPrevious = cursors.length > 1
  return (
    <Panel>
      <Label heading strong>
        {t(matches.length ? 'matches' : 'noMatch')}
      </Label>
      <Label tone="muted">
        {t(!matches.length ? 'noMatchInfo' : next || hasPrevious ? 'pagedMatches' : 'matchInfo')}
      </Label>
      <View style={layout.row}>
        {hasPrevious && (
          <Button
            label={t('previousResults')}
            variant="secondary"
            disabled={loading}
            onPress={() => void lookup(intent, cursors.slice(0, -1))}
          />
        )}
        {next && (
          <Button
            label={t('nextResults')}
            variant="secondary"
            disabled={loading}
            onPress={() => void lookup(intent, [...cursors, next])}
          />
        )}
      </View>
      {matches.map((match) => (
        <Button
          key={match.id}
          label={t('matchChoice', { name: match.name, sku: match.sku })}
          variant="secondary"
          onPress={() => select(match)}
          disabled={loading}
        />
      ))}
      {matches.length === 0 && <Button label={t('catalog')} variant="secondary" onPress={add} />}
    </Panel>
  )
}
