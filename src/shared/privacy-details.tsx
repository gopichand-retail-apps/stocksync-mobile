import { useState } from 'react'
import { Platform } from 'react-native'
import { copy } from './content'
import { Button, Label, Panel } from './ui'

const { t } = copy

export function PrivacyDetails() {
  const [expanded, setExpanded] = useState(false)
  return (
    <>
      <Button
        label={t('privacyPolicy')}
        variant="subtle"
        expanded={expanded}
        onPress={() => setExpanded((open) => !open)}
      />
      {expanded && (
        <Panel>
          <Label heading strong>
            {t('privacyStorageHeading')}
          </Label>
          <Label>{t('privacyStorage')}</Label>
          <Label heading strong>
            {t('privacyCameraHeading')}
          </Label>
          <Label>{t('privacyCamera')}</Label>
          {Platform.OS === 'android' && (
            <>
              <Label>{t('privacyAndroidSdk')}</Label>
              <Label heading strong>
                {t('privacyAndroidRetentionHeading')}
              </Label>
              <Label>{t('privacyAndroidRetention')}</Label>
            </>
          )}
        </Panel>
      )}
    </>
  )
}
