import { usePreventRemove } from '@react-navigation/native'
import { useCallback, useRef, useState } from 'react'
import { Alert, Keyboard, View } from 'react-native'
import type { Assignment, CountLine, DraftStatus } from '../data/repository'
import { useWorkspace } from '../data/workspace'
import { InventoryError, MAX_NOTE_LENGTH, MAX_QUANTITY, parseQuantity } from '../domain/inventory'
import type { ScreenProps } from '../navigation'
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
  Page,
  Panel,
} from '../shared/ui'

const { t } = copy

export function CountScreen({ route, navigation }: ScreenProps<'Count'>) {
  const { workspace, repository } = useWorkspace()
  const { id } = route.params
  const load = useCallback(() => repository.getAssignment(id), [repository, id])
  const count = useFocusedData(load)
  const [review, setReview] = useState(route.params.review ?? false)
  const [saved, setSaved] = useState<{ revision: number; observation: boolean }>()
  const lifecycle = useOperation()
  const assignment = count.data

  if (!assignment) {
    return (
      <Page workspace={workspace}>
        <Heading title={count.failed ? 'startupError' : 'loading'} />
        {count.failed && <Button label={t('retry')} onPress={count.retry} />}
      </Page>
    )
  }

  if (review || assignment.status !== 'active') {
    const active = assignment.status === 'active'
    const archived = assignment.status === 'archived'
    const statusMessage = active ? 'reviewInfo' : archived ? 'archivedInfo' : 'discardedInfo'
    const draft = assignment
    const locked = lifecycle.busy || lifecycle.checkingWrite

    function changeStatus(status: DraftStatus) {
      void lifecycle.run(async () => {
        const receipt = await repository.changeDraftStatus(draft, status)
        lifecycle.accept(receipt, (confirmed) => {
          count.setData({ ...draft, ...confirmed })
          if (confirmed.status === 'active') setReview(false)
        })
      })
    }

    function discardDraft() {
      Alert.alert(t('discardDraft'), t('discardDraftInfo'), [
        { text: t('cancel'), style: 'cancel' },
        { text: t('discardDraft'), style: 'destructive', onPress: () => changeStatus('discarded') },
      ])
    }

    return (
      <ListPage
        workspace={workspace}
        header={
          <>
            <Heading title="reviewTitle" description={statusMessage} />
            <Notice message={lifecycle.checkingWrite ? 'unconfirmedWrite' : lifecycle.error} />
            {lifecycle.checkingWrite && (
              <Button label={t('checkSave')} onPress={lifecycle.retryCheck} disabled={lifecycle.busy} />
            )}
            {count.failed && <CountRefresh retry={count.retry} />}
            {lifecycle.error === 'stale' && (
              <Button
                label={t('retry')}
                variant="secondary"
                onPress={() => {
                  lifecycle.setError(undefined)
                  count.retry()
                }}
              />
            )}
            <View style={layout.row}>
              {active && (
                <>
                  <Button label={t('resume')} onPress={() => setReview(false)} disabled={locked} />
                  <Button
                    label={t('archiveDraft')}
                    variant="secondary"
                    onPress={() => changeStatus('archived')}
                    disabled={locked}
                  />
                </>
              )}
              {archived && (
                <Button label={t('restoreDraft')} onPress={() => changeStatus('active')} disabled={locked} />
              )}
              {(active || archived) && (
                <Button label={t('discardDraft')} variant="subtle" onPress={discardDraft} disabled={locked} />
              )}
              <Button
                label={t('backToWork')}
                variant="secondary"
                onPress={() => navigation.goBack()}
                disabled={lifecycle.busy}
              />
            </View>
          </>
        }
        data={assignment.lines}
        itemKey={(item) => String(item.position)}
        renderItem={({ item }) => <SummaryLine item={item} />}
      />
    )
  }

  const line = assignment.lines[assignment.cursor]
  if (!line) throw new Error('Local count cursor is invalid')
  return (
    <CountEditor
      key={`${assignment.id}-${assignment.revision}`}
      assignment={assignment}
      line={line}
      saved={saved?.revision === assignment.revision ? saved : undefined}
      refreshFailed={count.failed}
      updated={(updated, observation) => {
        count.setData(updated)
        setSaved({ revision: updated.revision, observation })
        count.retry()
      }}
      review={() => setReview(true)}
      reload={count.retry}
      dispatch={navigation.dispatch}
    />
  )
}

function CountRefresh({ retry }: { retry: () => void }) {
  return (
    <>
      <Notice message="countRefreshFailed" />
      <Button label={t('refreshCount')} variant="secondary" onPress={retry} />
    </>
  )
}

function SummaryLine({ item }: { item: CountLine }) {
  return (
    <Panel>
      <Label strong size={20}>
        {item.name}
      </Label>
      <Label tone="muted">{t('skuValue', { sku: item.sku })}</Label>
      <Label>
        {item.quantity === null ? t('uncounted') : t('countedValue', { quantity: item.quantity })}
      </Label>
      {item.note.length > 0 && <Label tone="muted">{item.note}</Label>}
    </Panel>
  )
}

function confirmDiscard(dirty: boolean, next: () => void) {
  if (!dirty) {
    next()
    return
  }
  Alert.alert(t('discardTitle'), t('discardInfo'), [
    { text: t('cancel'), style: 'cancel' },
    { text: t('discard'), style: 'destructive', onPress: next },
  ])
}

function CountEditor({
  assignment,
  line,
  saved,
  refreshFailed,
  updated,
  review,
  reload,
  dispatch,
}: {
  assignment: Assignment
  line: CountLine
  saved?: { observation: boolean }
  refreshFailed: boolean
  updated: (assignment: Assignment, observation: boolean) => void
  review: () => void
  reload: () => void
  dispatch: ScreenProps<'Count'>['navigation']['dispatch']
}) {
  const { workspace, repository } = useWorkspace()
  const originalQuantity = line.quantity === null ? '' : String(line.quantity)
  const [quantity, setQuantity] = useState(originalQuantity)
  const [note, setNote] = useState(line.note)
  const qtyRef = useRef<FieldHandle>(null)
  const op = useOperation()
  const dirty = quantity !== originalQuantity || note !== line.note
  const locked = op.busy || op.checkingWrite
  usePreventRemove(dirty || op.busy, ({ data }) => {
    if (!op.busy) confirmDiscard(dirty, () => dispatch(data.action))
  })

  const { id, revision, cursor, lines } = assignment
  const counted = lines.filter((item) => item.quantity !== null).length

  function numberValue() {
    try {
      return parseQuantity(quantity)
    } catch (error) {
      qtyRef.current?.focus()
      throw error
    }
  }

  function save() {
    void op.run(async () => {
      const observed = numberValue()
      const result = await repository.saveObservation({
        id,
        revision,
        position: cursor,
        quantity: observed,
        note,
      })
      op.accept(result, (saved) => {
        Keyboard.dismiss()
        updated(
          {
            ...assignment,
            revision: saved.revision,
            lines: lines.map((item) =>
              item.position === saved.position
                ? { ...item, quantity: saved.quantity, note: saved.note }
                : item,
            ),
          },
          true,
        )
      })
    })
  }

  function advance(position: number) {
    confirmDiscard(dirty, () => {
      void op.run(async () => {
        const result = await repository.saveCursor({ id, revision, position })
        op.accept(result, (saved) => {
          Keyboard.dismiss()
          updated({ ...assignment, revision: saved.revision, cursor: saved.position }, false)
        })
      })
    })
  }

  function step(delta: number) {
    try {
      const value = quantity.trim() ? numberValue() : 0
      setQuantity(String(Math.max(0, Math.min(MAX_QUANTITY, value + delta))))
      op.setError(undefined)
    } catch (error) {
      if (error instanceof InventoryError) op.setError(error.code)
    }
  }

  return (
    <Page workspace={workspace}>
      <Heading title="countTitle" description="countInfo" />
      <Label strong tone="accent" size={14}>
        {t('countProgress', { counted, total: lines.length })}
      </Label>
      <Notice
        message={!dirty && !locked && saved?.observation ? 'observationSaved' : undefined}
        kind="success"
      />
      {refreshFailed && (
        <>
          {!dirty && saved && !saved.observation && <Notice message="cursorSaved" kind="success" />}
          <CountRefresh retry={reload} />
        </>
      )}
      <Panel>
        <Label size={14} tone="muted">
          {t('countLine', { position: cursor + 1, total: lines.length })}
        </Label>
        <Label size={20} heading strong>
          {line.name}
        </Label>
        <Label tone="muted">{t('skuValue', { sku: line.sku })}</Label>
        <Label size={14} tone="muted">
          {t(
            op.checkingWrite
              ? 'unconfirmedWrite'
              : op.busy
                ? 'busy'
                : dirty
                  ? 'unsavedObservation'
                  : line.quantity === null
                    ? 'uncounted'
                    : 'saved',
          )}
        </Label>
        <Field
          ref={qtyRef}
          label={t('observedEach')}
          value={quantity}
          onChangeText={setQuantity}
          keyboardType="number-pad"
          maxLength={6}
          invalid={op.error === 'quantityError'}
          editable={!locked}
          style={{ fontSize: 28, fontVariant: ['tabular-nums'] }}
        />
        <View style={layout.row}>
          <Button variant="secondary" label={t('decrease')} onPress={() => step(-1)} disabled={locked} />
          <Button variant="secondary" label={t('increase')} onPress={() => step(1)} disabled={locked} />
        </View>
        <Field
          label={t('note')}
          value={note}
          onChangeText={setNote}
          maxLength={MAX_NOTE_LENGTH}
          editable={!locked}
          multiline
        />
        <Notice message={op.checkingWrite ? undefined : op.error} />
        {op.error === 'stale' && (
          <Button label={t('retry')} variant="secondary" onPress={() => confirmDiscard(dirty, reload)} />
        )}
        {op.checkingWrite ? (
          <Button label={t('checkSave')} onPress={op.retryCheck} disabled={op.busy} />
        ) : (
          <Button label={t(op.busy ? 'busy' : 'saveObservation')} onPress={save} disabled={op.busy} />
        )}
      </Panel>
      <View style={layout.row}>
        <Button
          label={t('previous')}
          variant="secondary"
          onPress={() => advance(cursor - 1)}
          disabled={cursor === 0 || locked}
        />
        <Button
          label={t('next')}
          variant="secondary"
          onPress={() => advance(cursor + 1)}
          disabled={cursor + 1 === lines.length || locked}
        />
      </View>
      <Button
        label={t('review')}
        variant="subtle"
        onPress={() => confirmDiscard(dirty, review)}
        disabled={locked}
      />
    </Page>
  )
}
