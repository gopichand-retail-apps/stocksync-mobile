import { useCallback, useState } from 'react'
import { View } from 'react-native'
import { DRAFT_HISTORY_PAGE_SIZE, type DraftStatus } from '../data/repository'
import { useWorkspace } from '../data/workspace'
import { MAX_DRAFTS } from '../domain/inventory'
import type { ScreenProps } from '../navigation'
import { copy } from '../shared/content'
import { useFocusedData } from '../shared/focused-data'
import { useOperation } from '../shared/operation'
import { Button, Heading, Label, layout, ListPage, Notice, Panel } from '../shared/ui'

const { t } = copy
const views = {
  active: 'activeDrafts',
  archived: 'archivedDrafts',
  discarded: 'discardedDrafts',
} as const
const statuses = ['active', 'archived', 'discarded'] as const

export function WorkScreen({ navigation }: ScreenProps<'Work'>) {
  const { workspace, repository } = useWorkspace()
  const [status, setStatus] = useState<DraftStatus>('active')
  const [before, setBefore] = useState<number>()
  const active = status === 'active'
  const load = useCallback(
    async () => ({
      status,
      before,
      counts: await repository.listCounts(status, before),
      products: active ? await repository.listProducts() : [],
    }),
    [repository, status, before, active],
  )
  const work = useFocusedData(load)
  const data = work.data?.status === status && work.data.before === before ? work.data : undefined
  const rows = active ? data?.counts : data?.counts.slice(0, DRAFT_HISTORY_PAGE_SIZE)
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
        data={data?.products ?? []}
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
      key={`${status}-${before ?? 'latest'}`}
      workspace={workspace}
      header={
        <>
          <Heading title="workTitle" description="workInfo" />
          <View style={layout.row}>
            {statuses.map((value) => (
              <Button
                key={value}
                label={t(views[value])}
                variant="secondary"
                selected={value === status}
                onPress={() => {
                  setStatus(value)
                  setBefore(undefined)
                }}
              />
            ))}
          </View>
          {work.failed && <Button label={t('retry')} onPress={work.retry} />}
          <Notice message={work.failed ? 'failure' : undefined} />
          {!data && !work.failed && <Label tone="muted">{t('loading')}</Label>}
          {active && data?.counts.length === MAX_DRAFTS && <Notice message="draftLimit" />}
          {active && data && data.counts.length < MAX_DRAFTS && data.products.length > 0 && (
            <Button
              label={t('newCount')}
              onPress={() => {
                op.setError(undefined)
                setSelected([])
                setSelecting(true)
              }}
            />
          )}
          {active && data?.counts.length === 0 && (
            <Panel>
              <Label strong heading>
                {t('workEmpty')}
              </Label>
              <Label tone="muted">{t('workEmptyInfo')}</Label>
              {data.products.length === 0 && (
                <Button
                  label={t('catalog')}
                  variant="secondary"
                  onPress={() => navigation.navigate('Catalog')}
                />
              )}
            </Panel>
          )}
          {!active && rows?.length === 0 && <Label tone="muted">{t('historyEmpty')}</Label>}
          {active && (
            <Label tone="muted" size={14}>
              {t('disabledReceiving')}
            </Label>
          )}
        </>
      }
      footer={
        !active && (
          <View style={layout.row}>
            {before !== undefined && (
              <Button label={t('newestDrafts')} variant="secondary" onPress={() => setBefore(undefined)} />
            )}
            {data && data.counts.length > DRAFT_HISTORY_PAGE_SIZE && (
              <Button
                label={t('olderDrafts')}
                variant="secondary"
                onPress={() => setBefore(data.counts[DRAFT_HISTORY_PAGE_SIZE - 1]?.id)}
              />
            )}
          </View>
        )
      }
      data={rows ?? []}
      itemKey={(summary) => String(summary.id)}
      renderItem={({ item }) => (
        <Panel>
          <Label strong size={20}>
            {t('countLabel', { id: item.id })}
          </Label>
          <Label tone="muted">{t('countProgress', { counted: item.counted, total: item.total })}</Label>
          <View style={layout.row}>
            {active && (
              <Button
                label={t('resume')}
                variant="secondary"
                onPress={() => navigation.navigate('Count', { id: item.id })}
              />
            )}
            <Button
              label={t(active ? 'review' : 'viewDraft')}
              variant="subtle"
              onPress={() => navigation.navigate('Count', { id: item.id, review: true })}
            />
          </View>
        </Panel>
      )}
    />
  )
}
