import { useEffect, useMemo, useState, useSyncExternalStore } from 'react'
import { AppState, Keyboard } from 'react-native'
import { copy, type MessageKey } from '../shared/content'
import { Button, Field, Heading, Label, Notice, Page, Panel } from '../shared/ui'
import type { ReadAuthorization } from './auth'
import { isFresh, type InventoryClock } from './inventory'
import type { StockSyncInventoryClient } from './inventory-client'
import { LookupSession } from './lookup-session'

const { t } = copy
const notices = {
  denied: 'stockAccessRemoved',
  invalid: 'stockInvalid',
  loading: 'loading',
  stale: 'stockStale',
  unavailable: 'stockUnavailable',
  unknown: 'stockUnknown',
  unmapped: 'stockUnmapped',
} as const satisfies Record<string, MessageKey>

export function LookupScreen({
  client,
  authorize,
  clock,
  onSignOut,
}: {
  client: StockSyncInventoryClient
  authorize: () => Promise<ReadAuthorization>
  clock: InventoryClock
  onSignOut: () => void
}) {
  const session = useMemo(() => new LookupSession(client, authorize, clock), [client, authorize, clock])
  const { active, sites, site, grants, result } = useSyncExternalStore(session.subscribe, session.getSnapshot)
  const [code, setCode] = useState('')
  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') session.resume()
      else session.pause()
    })
    if (AppState.currentState !== 'inactive' && AppState.currentState !== 'background') session.resume()
    const refresh = setInterval(() => {
      if (session.getSnapshot().grants !== 'denied') void session.refreshGrants()
    }, 30_000)
    return () => {
      subscription.remove()
      clearInterval(refresh)
      session.stop()
    }
  }, [session])

  const submit = () => {
    Keyboard.dismiss()
    void session.lookup(code.trim())
  }
  const signOut = () => {
    session.stop()
    onSignOut()
  }
  return (
    <Page>
      <Heading title="stockLookupTitle" description="stockLookupInfo" />
      {active && grants !== 'ready' && (
        <>
          <Notice message={notices[grants]} />
          {grants !== 'loading' && (
            <Button label={t('retry')} onPress={() => void session.refreshGrants(true)} />
          )}
        </>
      )}
      {active && grants === 'ready' && !sites.length && (
        <>
          <Notice message="stockNoSites" />
          <Button
            label={t('stockCheckAccess')}
            variant="secondary"
            onPress={() => void session.refreshGrants()}
          />
        </>
      )}
      {active && grants === 'ready' && !site && sites.length > 0 && (
        <>
          <Label strong heading>
            {t('stockChooseSite')}
          </Label>
          {sites.map((option) => (
            <Button
              key={option.locationId}
              label={option.locationName}
              variant="secondary"
              onPress={() => {
                setCode('')
                session.choose(option)
              }}
            />
          ))}
        </>
      )}
      {active && grants === 'ready' && site && (
        <>
          <Panel>
            <Label tone="muted" size={14}>
              {t('stockSiteLabel')}
            </Label>
            <Label strong>{site.locationName}</Label>
            {sites.length > 1 && (
              <Button label={t('stockChangeSite')} variant="secondary" onPress={() => session.choose()} />
            )}
          </Panel>
          <Field
            label={t('stockLookupCode')}
            value={code}
            autoCapitalize="none"
            autoCorrect={false}
            maxLength={80}
            returnKeyType="search"
            onSubmitEditing={submit}
            onChangeText={(value) => {
              session.edit()
              setCode(value)
            }}
          />
          <Button
            label={t('lookup')}
            onPress={submit}
            disabled={!code.trim() || result?.kind === 'loading'}
          />
          {result?.kind === 'observed' ? (
            isFresh(result.observation, clock) ? (
              <Balance result={result} />
            ) : (
              <Notice message="stockStale" />
            )
          ) : (
            result && <Notice message={notices[result.kind]} />
          )}
          <Button
            label={t('stockCheckAccess')}
            variant="subtle"
            onPress={() => void session.refreshGrants()}
          />
        </>
      )}
      <Button label={t('signOut')} variant="secondary" onPress={signOut} />
    </Page>
  )
}

function Balance({
  result,
}: {
  result: Extract<NonNullable<ReturnType<LookupSession['getSnapshot']>['result']>, { kind: 'observed' }>
}) {
  const { item, observation } = result
  return (
    <Panel>
      <Label size={20} strong heading>
        {item.name}
      </Label>
      <Label size={14} tone="muted">
        {t('stockItemCodes', { sku: item.sku, barcode: item.barcode })}
      </Label>
      <Label size={24} strong tone="accent">
        {t('stockAvailable', { count: observation.available })}
      </Label>
      <Label>{t('stockOnHand', { count: observation.onHand })}</Label>
      <Label>{t('stockReserved', { count: observation.reserved })}</Label>
      <Label size={14} tone="muted">
        {t('stockRevision', { revision: observation.version })}
      </Label>
      <Label size={14} tone="muted">
        {t('stockObserved', { time: observation.updatedAt })}
      </Label>
    </Panel>
  )
}
