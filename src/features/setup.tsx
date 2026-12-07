import { useRef, useState } from 'react'
import type { StockFlowRepository, Workspace } from '../data/repository'
import { InventoryError, validateName } from '../domain/inventory'
import { copy } from '../shared/content'
import { useOperation } from '../shared/operation'
import { PrivacyDetails } from '../shared/privacy-details'
import { Button, Field, type FieldHandle, Heading, Label, Notice, Page, Panel } from '../shared/ui'

const { t } = copy

export function Setup({
  repository,
  onCreated,
}: {
  repository: Pick<StockFlowRepository, 'createWorkspace'>
  onCreated: (workspace: Workspace) => void
}) {
  const [name, setName] = useState('')
  const [location, setLocation] = useState('')
  const [invalid, setInvalid] = useState<'name' | 'location'>()
  const nameRef = useRef<FieldHandle>(null)
  const locationRef = useRef<FieldHandle>(null)
  const op = useOperation()

  function create() {
    void op.run(async () => {
      setInvalid(undefined)
      for (const field of ['name', 'location'] as const) {
        try {
          validateName(field === 'name' ? name : location)
        } catch (error) {
          if (!(error instanceof InventoryError)) throw error
          setInvalid(field)
          const input = field === 'name' ? nameRef : locationRef
          input.current?.focus()
          throw error
        }
      }
      await repository.createWorkspace({ name, location })
      onCreated({ name: name.trim(), location: location.trim() })
    })
  }

  return (
    <Page>
      <Label tone="accent" size={18} strong>
        {t('appName')}
      </Label>
      <Heading title="setup" description="setupInfo" />
      <Panel>
        <Field
          ref={nameRef}
          label={t('workspace')}
          value={name}
          onChangeText={setName}
          autoCapitalize="words"
          maxLength={64}
          invalid={invalid === 'name'}
          returnKeyType="next"
          onSubmitEditing={() => locationRef.current?.focus()}
        />
        <Field
          ref={locationRef}
          label={t('location')}
          value={location}
          onChangeText={setLocation}
          autoCapitalize="words"
          maxLength={64}
          invalid={invalid === 'location'}
          returnKeyType="done"
          onSubmitEditing={create}
        />
        <Notice message={op.error} />
        <Button label={t(op.busy ? 'busy' : 'createWorkspace')} onPress={create} disabled={op.busy} />
      </Panel>
      <Label tone="muted" size={14}>
        {t('synthetic')}
      </Label>
      <PrivacyDetails />
    </Page>
  )
}
