import { useCallback, useRef, useState } from 'react'
import { View } from 'react-native'
import type { Product } from '../data/repository'
import { useWorkspace } from '../data/workspace'
import { type BarcodeFormat, cameraFormats, InventoryError } from '../domain/inventory'
import { copy } from '../shared/content'
import { useFocusedData } from '../shared/focused-data'
import { useOperation } from '../shared/operation'
import {
  Button,
  Field,
  type FieldHandle,
  Heading,
  Label,
  layout,
  ListPage,
  Notice,
  Panel,
} from '../shared/ui'

const { t } = copy
const formats = ['unspecified', ...cameraFormats] as const

export function CatalogScreen() {
  const { workspace, repository } = useWorkspace()
  const load = useCallback(() => repository.listProducts(), [repository])
  const catalog = useFocusedData(load)
  const [editor, setEditor] = useState(false)
  const [saved, setSaved] = useState(false)

  return (
    <ListPage
      workspace={workspace}
      header={
        <>
          <Heading title="catalogTitle" />
          {catalog.failed && <Button label={t('retry')} onPress={catalog.retry} />}
          <Notice message={catalog.failed ? 'failure' : undefined} />
          <Notice message={saved ? 'itemSaved' : undefined} kind="success" />
          {editor ? (
            <ItemForm
              cancel={() => setEditor(false)}
              saved={(items) => {
                catalog.setData(items)
                setEditor(false)
                setSaved(true)
              }}
            />
          ) : (
            <Button
              label={t('addItem')}
              onPress={() => {
                setSaved(false)
                setEditor(true)
              }}
            />
          )}
          {!catalog.failed && catalog.data?.length === 0 && !editor && (
            <Panel>
              <Label heading strong>
                {t('catalogEmpty')}
              </Label>
              <Label tone="muted">{t('catalogEmptyInfo')}</Label>
            </Panel>
          )}
          {!catalog.data && !catalog.failed && <Label tone="muted">{t('loading')}</Label>}
        </>
      }
      data={catalog.data ?? []}
      itemKey={(product) => String(product.id)}
      renderItem={({ item }) => (
        <Panel>
          <Label size={20} strong>
            {item.name}
          </Label>
          <Label tone="muted">{t('skuValue', { sku: item.sku })}</Label>
          <Label tone="muted">{t('barcodeValue', { barcode: item.barcode })}</Label>
          <Label size={14} tone="muted">
            {t(item.format === 'unspecified' ? 'generic' : item.format)}
          </Label>
        </Panel>
      )}
    />
  )
}

function ItemForm({ cancel, saved }: { cancel: () => void; saved: (products: Product[]) => void }) {
  const { repository } = useWorkspace()
  const [name, setName] = useState('')
  const [sku, setSku] = useState('')
  const [barcode, setBarcode] = useState('')
  const [format, setFormat] = useState<BarcodeFormat>('unspecified')
  const references = {
    name: useRef<FieldHandle>(null),
    sku: useRef<FieldHandle>(null),
    barcode: useRef<FieldHandle>(null),
  }
  const op = useOperation()

  function save() {
    void op.run(async () => {
      try {
        await repository.addProduct({ name, sku, barcode, format })
      } catch (error) {
        if (error instanceof InventoryError) {
          if (error.code === 'nameRequired') references.name.current?.focus()
          if (error.code === 'invalidSku' || error.code === 'duplicateSku') references.sku.current?.focus()
          if (error.code === 'invalidBarcode' || error.code === 'duplicateBarcode')
            references.barcode.current?.focus()
        }
        throw error
      }
      saved(await repository.listProducts())
    })
  }

  return (
    <Panel>
      <Label size={20} heading strong>
        {t('addItem')}
      </Label>
      <Field
        ref={references.name}
        label={t('productName')}
        value={name}
        onChangeText={setName}
        maxLength={64}
        invalid={op.error === 'nameRequired'}
      />
      <Field
        ref={references.sku}
        label={t('sku')}
        value={sku}
        onChangeText={setSku}
        maxLength={64}
        autoCorrect={false}
        autoCapitalize="none"
        invalid={op.error === 'invalidSku' || op.error === 'duplicateSku'}
      />
      <Field
        ref={references.barcode}
        label={t('barcode')}
        value={barcode}
        onChangeText={setBarcode}
        maxLength={129}
        autoCorrect={false}
        autoCapitalize="none"
        invalid={op.error === 'invalidBarcode' || op.error === 'duplicateBarcode'}
      />
      <Label size={14} strong>
        {t('format')}
      </Label>
      <View style={layout.row}>
        {formats.map((option) => (
          <Button
            key={option}
            label={t(option === 'unspecified' ? 'generic' : option)}
            variant="secondary"
            selected={format === option}
            onPress={() => setFormat(option)}
          />
        ))}
      </View>
      <Notice message={op.error} />
      <Button label={t(op.busy ? 'busy' : 'saveItem')} onPress={save} disabled={op.busy} />
      <Button label={t('cancel')} variant="subtle" onPress={cancel} disabled={op.busy} />
    </Panel>
  )
}
