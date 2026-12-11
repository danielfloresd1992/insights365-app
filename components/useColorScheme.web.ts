import { useColorScheme as useColorSchemeCore } from 'react-native'
import { useAppSelector } from '@/store/hooks'

export function useColorScheme(): 'light' | 'dark' {
  const preference = useAppSelector(state => state.preferences.theme)
  const coreScheme = useColorSchemeCore()
  if (preference === 'light' || preference === 'dark') return preference
  return coreScheme === 'dark' ? 'dark' : 'light'
}
