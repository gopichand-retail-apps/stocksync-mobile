import { useColorScheme } from 'react-native'

const light = {
  background: '#F3F8FA',
  surface: '#FFFFFF',
  ink: '#102A43',
  muted: '#37536A',
  border: '#6C8798',
  accent: '#075985',
  onAccent: '#FFFFFF',
  accentSoft: '#DBEEF8',
  warning: '#763D0A',
  warningSoft: '#FFF1D6',
  success: '#146149',
  successSoft: '#DFEFE8',
}

const dark = {
  background: '#101C24',
  surface: '#172A36',
  ink: '#E8F4FA',
  muted: '#B4CCD7',
  border: '#7D9EAE',
  accent: '#83CEF7',
  onAccent: '#101C24',
  accentSoft: '#173C53',
  warning: '#FFCB81',
  warningSoft: '#3F2B19',
  success: '#A7F4D9',
  successSoft: '#15372F',
}

export function usePalette() {
  return useColorScheme() === 'dark' ? dark : light
}
