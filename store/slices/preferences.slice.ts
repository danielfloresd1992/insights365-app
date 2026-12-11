import { createAsyncThunk, createSlice, type PayloadAction } from '@reduxjs/toolkit'
import { Platform } from 'react-native'
import * as SecureStore from 'expo-secure-store'

/*  PREFERENCIAS DEL USUARIO EN LA APP (Apariencia e Idioma)
 *
 *  - theme: 'system' | 'light' | 'dark' (por defecto sigue al sistema).
 *  - language: 'es' | 'en' (por defecto español).
 *  Se persisten en SecureStore (móvil) o localStorage (web) y se hidratan al abrir la app.
 */

export type ThemePreference = 'system' | 'light' | 'dark'
export type LanguagePreference = 'es' | 'en'

const THEME_KEY = 'insights365_pref_theme'
const LANG_KEY = 'insights365_pref_lang'

async function readItem(key: string): Promise<string | null> {
  try {
    if (Platform.OS === 'web') {
      return typeof window !== 'undefined' ? window.localStorage.getItem(key) : null
    }
    return await SecureStore.getItemAsync(key)
  } catch {
    return null
  }
}

export async function persistPreference(key: 'theme' | 'language', value: string): Promise<void> {
  const storageKey = key === 'theme' ? THEME_KEY : LANG_KEY
  try {
    if (Platform.OS === 'web') {
      if (typeof window !== 'undefined') window.localStorage.setItem(storageKey, value)
      return
    }
    await SecureStore.setItemAsync(storageKey, value)
  } catch {
    // Un fallo de almacenamiento local no debe interrumpir la UI
  }
}

export const loadPreferences = createAsyncThunk('preferences/load', async () => {
  const [rawTheme, rawLang] = await Promise.all([readItem(THEME_KEY), readItem(LANG_KEY)])
  const theme: ThemePreference = rawTheme === 'light' || rawTheme === 'dark' || rawTheme === 'system' ? rawTheme : 'system'
  const language: LanguagePreference = rawLang === 'en' ? 'en' : 'es'
  return { theme, language }
})

type PreferencesState = {
  theme: ThemePreference
  language: LanguagePreference
  loaded: boolean
}

const initialState: PreferencesState = {
  theme: 'system',
  language: 'es',
  loaded: false,
}

export const preferencesSlice = createSlice({
  name: 'preferences',
  initialState,
  reducers: {
    themeChanged(state, action: PayloadAction<ThemePreference>) {
      state.theme = action.payload
    },
    languageChanged(state, action: PayloadAction<LanguagePreference>) {
      state.language = action.payload
    },
  },
  extraReducers: builder => {
    builder.addCase(loadPreferences.fulfilled, (state, action) => {
      state.theme = action.payload.theme
      state.language = action.payload.language
      state.loaded = true
    })
  },
})

export const { themeChanged, languageChanged } = preferencesSlice.actions
