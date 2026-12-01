import type { ComponentRef, ReactNode, Ref } from 'react'
import {
  FlatList,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  type TextInputProps,
  type TextStyle,
  View,
  type ListRenderItem,
} from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import type { Workspace } from '../data/repository'
import { copy, type MessageKey } from './content'
import { usePalette } from './theme'

const { t } = copy
export type FieldHandle = ComponentRef<typeof TextInput>

export function Label({
  children,
  tone = 'ink',
  size = 16,
  strong = false,
  heading = false,
  style,
}: {
  children: ReactNode
  tone?: 'ink' | 'muted' | 'accent' | 'warning' | 'success'
  size?: number
  strong?: boolean
  heading?: boolean
  style?: TextStyle
}) {
  const color = usePalette()[tone]
  return (
    <Text
      accessibilityRole={heading ? 'header' : undefined}
      style={[styles.text, { color, fontSize: size, fontWeight: strong ? '700' : '400' }, style]}
    >
      {children}
    </Text>
  )
}

export function Button({
  label,
  onPress,
  variant = 'primary',
  disabled,
  selected,
  expanded,
}: {
  label: string
  onPress: () => void
  variant?: 'primary' | 'secondary' | 'subtle'
  disabled?: boolean
  selected?: boolean
  expanded?: boolean
}) {
  const palette = usePalette()
  const primary = variant === 'primary'
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled, selected, expanded }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        {
          backgroundColor: primary ? palette.accent : selected ? palette.accentSoft : palette.surface,
          borderColor: variant === 'subtle' ? 'transparent' : primary ? palette.accent : palette.border,
          opacity: disabled ? 0.55 : pressed ? 0.76 : 1,
        },
      ]}
    >
      <Text style={[styles.buttonText, { color: primary ? palette.onAccent : palette.ink }]}>{label}</Text>
    </Pressable>
  )
}

export function Field({
  label,
  ref,
  invalid,
  ...props
}: TextInputProps & {
  label: string
  ref?: Ref<FieldHandle>
  invalid?: boolean
}) {
  const palette = usePalette()
  return (
    <View style={styles.field}>
      <Label size={14} strong>
        {label}
      </Label>
      <TextInput
        {...props}
        ref={ref}
        accessibilityLabel={label}
        placeholderTextColor={palette.muted}
        style={[
          styles.input,
          {
            color: palette.ink,
            backgroundColor: palette.surface,
            borderColor: invalid ? palette.warning : palette.border,
            textAlign: copy.rtl ? 'right' : 'left',
          },
          props.style,
        ]}
      />
    </View>
  )
}

export function Panel({ children }: { children: ReactNode }) {
  const palette = usePalette()
  return (
    <View style={[styles.panel, { backgroundColor: palette.surface, borderColor: palette.border }]}>
      {children}
    </View>
  )
}

export function Notice({
  message,
  kind = 'warning',
}: {
  message?: MessageKey
  kind?: 'warning' | 'success'
}) {
  const palette = usePalette()
  if (!message) return null
  return (
    <View
      accessibilityLiveRegion="polite"
      style={[
        styles.notice,
        { backgroundColor: kind === 'warning' ? palette.warningSoft : palette.successSoft },
      ]}
    >
      <Label tone={kind} size={14} strong>
        {t(message)}
      </Label>
    </View>
  )
}

export function Heading({ title, description }: { title: MessageKey; description?: MessageKey }) {
  return (
    <View style={styles.heading}>
      <Label size={32} heading strong>
        {t(title)}
      </Label>
      {description && <Label tone="muted">{t(description)}</Label>}
    </View>
  )
}

function ScopeHeader({ workspace }: { workspace: Workspace }) {
  const palette = usePalette()
  return (
    <View style={[styles.scope, { backgroundColor: palette.surface, borderColor: palette.border }]}>
      <View style={styles.location}>
        <Label size={12} tone="muted" strong>
          {workspace.name}
        </Label>
        <Label size={18} strong>
          {workspace.location}
        </Label>
      </View>
      <View style={[styles.status, { backgroundColor: palette.accentSoft }]}>
        <Label size={13} tone="accent" strong>
          {t('offline')}
        </Label>
      </View>
    </View>
  )
}

function Frame({ children, workspace }: { children: ReactNode; workspace?: Workspace }) {
  const palette = usePalette()
  return (
    <SafeAreaView
      edges={workspace ? ['left', 'right', 'bottom'] : ['top', 'left', 'right', 'bottom']}
      style={[styles.frame, { backgroundColor: palette.background, direction: copy.rtl ? 'rtl' : 'ltr' }]}
    >
      {workspace && <ScopeHeader workspace={workspace} />}
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.frame}>
        {children}
      </KeyboardAvoidingView>
    </SafeAreaView>
  )
}

export function Page({ children, workspace }: { children: ReactNode; workspace?: Workspace }) {
  return (
    <Frame workspace={workspace}>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.body}>
        {children}
      </ScrollView>
    </Frame>
  )
}

export function ListPage<T>({
  workspace,
  header,
  footer,
  data,
  renderItem,
  itemKey,
}: {
  workspace: Workspace
  header: ReactNode
  footer?: ReactNode
  data: T[]
  renderItem: ListRenderItem<T>
  itemKey: (item: T) => string
}) {
  return (
    <Frame workspace={workspace}>
      <FlatList
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={styles.body}
        ListHeaderComponent={<View style={styles.group}>{header}</View>}
        ListFooterComponent={footer ? <View style={styles.group}>{footer}</View> : undefined}
        data={data}
        renderItem={renderItem}
        keyExtractor={itemKey}
      />
    </Frame>
  )
}

export const layout = StyleSheet.create({
  group: { gap: 12 },
  row: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8 },
  stretch: { flexGrow: 1, flexShrink: 1, minWidth: 0 },
})

const styles = StyleSheet.create({
  frame: { flex: 1 },
  body: { width: '100%', maxWidth: 1080, alignSelf: 'center', padding: 16, paddingBottom: 32, gap: 16 },
  text: { writingDirection: copy.rtl ? 'rtl' : 'ltr' },
  heading: { gap: 4, paddingVertical: 8 },
  field: { gap: 8 },
  input: {
    borderWidth: 1,
    minHeight: 52,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
    fontSize: 17,
  },
  button: {
    borderRadius: 10,
    minHeight: 48,
    minWidth: 48,
    borderWidth: 1,
    paddingHorizontal: 16,
    paddingVertical: 10,
    justifyContent: 'center',
    alignItems: 'center',
  },
  buttonText: { fontSize: 16, fontWeight: '700', textAlign: 'center' },
  panel: { padding: 16, gap: 12, borderWidth: StyleSheet.hairlineWidth, borderRadius: 14 },
  notice: { borderRadius: 10, padding: 12 },
  scope: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  location: { flexShrink: 1, gap: 2 },
  status: { borderRadius: 16, paddingHorizontal: 12, paddingVertical: 6, flexShrink: 1 },
  group: { gap: 12 },
})
