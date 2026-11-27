import { useCallback, useState } from 'react'
import { useWorkspace } from '../data/workspace'
import type { ScreenProps } from '../navigation'
import { copy } from '../shared/content'
import { useFocusedData } from '../shared/focused-data'
import { useOperation } from '../shared/operation'
import { Button, Heading, Label, ListPage, Notice, Panel } from '../shared/ui'

const { t } = copy

export function WorkScreen({ navigation }: ScreenProps<'Work'>) {
  const { workspace, repository } = useWorkspace()
  const load = useCallback(
    async () => ({
      counts: await repository.listCounts(),
      products: await repository.listProducts(),
    }),
    [repository],
  )
  const work = useFocusedData(load)
  const [selecting, setSelecting] = useState(false)
  const [selected, setSelected] = useState<number[]>([])
  const op = useOperation()

  function start() {
    void op.run(async () => {
      const id = await repository.createAssignment(selected)
      setSelecting(false)
      setSelected([])
      navigation.navigate('Count', { id })
    })
  }

  if (selecting) {
    return (
      <ListPage
        workspace={workspace}
        header={
          <>
            <Heading title="selectItems" description="workInfo" />
            <Notice message={op.error} />
            <Button label={t(op.busy ? 'busy' : 'startCount')} disabled={op.busy} onPress={start} />
            <Button
              label={t('cancel')}
              variant="subtle"
              disabled={op.busy}
              onPress={() => setSelecting(false)}
            />
          </>
        }
        data={work.data?.products ?? []}
        itemKey={(product) => String(product.id)}
        renderItem={({ item }) => (
          <Button
            label={t('matchChoice', { name: item.name, sku: item.sku })}
            variant="secondary"
            selected={selected.includes(item.id)}
            disabled={op.busy}
            onPress={() =>
              setSelected((ids) =>
                ids.includes(item.id) ? ids.filter((id) => id !== item.id) : [...ids, item.id],
              )
            }
          />
        )}
      />
    )
  }
  return (
    <ListPage
      workspace={workspace}
      header={
        <>
          <Heading title="workTitle" description="workInfo" />
          {work.failed && <Button label={t('retry')} onPress={work.retry} />}
          <Notice message={work.failed ? 'failure' : undefined} />
          {!work.data && !work.failed && <Label tone="muted">{t('loading')}</Label>}
          {work.data && work.data.products.length > 0 && (
            <Button
              label={t('newCount')}
              onPress={() => {
                op.setError(undefined)
                setSelected([])
                setSelecting(true)
              }}
            />
          )}
          {work.data?.counts.length === 0 && (
            <Panel>
              <Label strong heading>
                {t('workEmpty')}
              </Label>
              <Label tone="muted">{t('workEmptyInfo')}</Label>
              {work.data?.products.length === 0 && (
                <Button
                  label={t('catalog')}
                  variant="secondary"
                  onPress={() => navigation.navigate('Catalog')}
                />
              )}
            </Panel>
          )}
          <Label tone="muted" size={14}>
            {t('disabledReceiving')}
          </Label>
        </>
      }
      data={work.data?.counts ?? []}
      itemKey={(summary) => String(summary.id)}
      renderItem={({ item }) => (
        <Panel>
          <Label strong size={20}>
            {t('countLabel', { id: item.id })}
          </Label>
          <Label tone="muted">{t('countProgress', { counted: item.counted, total: item.total })}</Label>
          <Button
            label={t('resume')}
            variant="secondary"
            onPress={() => navigation.navigate('Count', { id: item.id })}
          />
        </Panel>
      )}
    />
  )
}
