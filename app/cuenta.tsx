import { useEffect, useState } from 'react'
import { ActivityIndicator, Linking, Platform, Pressable, ScrollView, StyleSheet } from 'react-native'
import { SymbolView } from 'expo-symbols'
import { Globe, Moon, Smartphone, Sun } from 'lucide-react-native'
import { initialsOf } from '@/components/AccountButton'
import { FadeSlideIn, PressScale } from '@/components/motion/AnimatedPrimitives'
import { Text, View, useThemeColor } from '@/components/Themed'
import { useSignOut } from '@/hooks/useSignOut'
import { hapticLight, hapticSelection } from '@/libs/haptics'
import { useCopy } from '@/libs/i18n'
import { getPushState, registerDeviceForPush, subscribePushState, type PushRegistrationState } from '@/libs/pushNotifications'
import { useAppDispatch, useAppSelector } from '@/store/hooks'
import { loadEstablishments } from '@/store/slices/establishments.slice'
import {
  languageChanged,
  themeChanged,
  type LanguagePreference,
  type ThemePreference,
} from '@/store/slices/preferences.slice'

/*  LA CUENTA / MENÚ: perfil, preferencias (modo claro/oscuro e idioma), locales, notificaciones y cerrar sesión. */

export default function AccountScreen() {
  const user = useAppSelector(state => state.session.user)
  const establishments = useAppSelector(state => state.establishments)
  const themePref = useAppSelector(state => state.preferences.theme)
  const dispatch = useAppDispatch()
  const { language, text } = useCopy()
  const copy = text.account
  const { signOut, signingOut } = useSignOut()
  const [pushState, setPushState] = useState<PushRegistrationState>(() => getPushState())
  const [retryingPush, setRetryingPush] = useState(false)

  const ink = useThemeColor({}, 'text')
  const muted = useThemeColor({}, 'muted')
  const tint = useThemeColor({}, 'tint')
  const surface = useThemeColor({}, 'surface')
  const ctl = useThemeColor({}, 'ctl')
  const line = useThemeColor({}, 'line')

  useEffect(() => subscribePushState(setPushState), [])

  if (!user) return null

  const card = [styles.card, { backgroundColor: surface, borderColor: line }]

  const themeOptions: { id: ThemePreference; label: string; icon: typeof Sun }[] = [
    { id: 'system', label: copy.themeSystem, icon: Smartphone },
    { id: 'light', label: copy.themeLight, icon: Sun },
    { id: 'dark', label: copy.themeDark, icon: Moon },
  ]

  const langOptions: { id: LanguagePreference; label: string }[] = [
    { id: 'es', label: 'Español' },
    { id: 'en', label: 'English' },
  ]

  const handleSelectTheme = (next: ThemePreference) => {
    if (next !== themePref) hapticSelection()
    dispatch(themeChanged(next))
  }

  const handleSelectLanguage = (next: LanguagePreference) => {
    if (next !== language) hapticSelection()
    dispatch(languageChanged(next))
    if (Platform.OS !== 'web' && pushState.status === 'active') {
      void registerDeviceForPush(next)
    }
  }

  const pushLabel =
    pushState.status === 'active'
      ? copy.pushActive
      : pushState.status === 'local-only'
        ? copy.pushLocalOnly
        : pushState.status === 'denied'
          ? copy.pushDenied
          : pushState.status === 'unsupported'
            ? copy.pushUnsupported
            : pushState.status === 'error'
              ? copy.pushError
              : copy.pushChecking

  const handleRetryPush = async () => {
    hapticSelection()
    if (pushState.status === 'denied') {
      void Linking.openSettings()
      return
    }
    setRetryingPush(true)
    await registerDeviceForPush(language)
    setRetryingPush(false)
  }

  return (
    <ScrollView contentContainerStyle={styles.page}>
      <FadeSlideIn index={0}>
        <View style={card}>
          <View style={[styles.avatar, { borderColor: line }]}>
            <Text style={styles.avatarText}>{initialsOf(user.name)}</Text>
          </View>
          <Text style={styles.name}>{user.name}</Text>
          {user.email ? <Text style={[styles.email, { color: muted }]}>{user.email}</Text> : null}
        </View>
      </FadeSlideIn>

      {/* Apariencia (Claro / Oscuro / Sistema) e Idioma */}
      <FadeSlideIn index={1}>
        <Text style={[styles.section, { color: muted }]}>{copy.preferences}</Text>
        <View style={[card, styles.sectionCard, styles.prefsCard]}>
          <View style={styles.prefBlock}>
            <Text style={[styles.prefLabel, { color: muted }]}>{copy.appearance}</Text>
            <View style={[styles.segmented, { backgroundColor: ctl, borderColor: line }]}>
              {themeOptions.map(option => {
                const active = themePref === option.id
                const Icon = option.icon
                return (
                  <View key={option.id} style={styles.segSlot}>
                    <PressScale
                      accessibilityRole='button'
                      accessibilityState={{ selected: active }}
                      onPress={() => handleSelectTheme(option.id)}
                      style={[
                        styles.segItem,
                        active && { backgroundColor: '#29c50c' },
                      ]}
                    >
                      <Icon size={14} color={active ? '#2f2a1e' : muted} strokeWidth={2.2} />
                      <Text style={[styles.segText, { color: active ? '#2f2a1e' : ink }]} numberOfLines={1}>
                        {option.label}
                      </Text>
                    </PressScale>
                  </View>
                )
              })}
            </View>
          </View>

          <View style={[styles.prefDivider, { backgroundColor: line }]} />

          <View style={styles.prefBlock}>
            <View style={styles.prefHeaderRow}>
              <Globe size={14} color={muted} strokeWidth={2.1} />
              <Text style={[styles.prefLabel, { color: muted }]}>{copy.language}</Text>
            </View>
            <View style={[styles.segmented, { backgroundColor: ctl, borderColor: line }]}>
              {langOptions.map(option => {
                const active = language === option.id
                return (
                  <View key={option.id} style={styles.segSlot}>
                    <PressScale
                      accessibilityRole='button'
                      accessibilityState={{ selected: active }}
                      onPress={() => handleSelectLanguage(option.id)}
                      style={[
                        styles.segItem,
                        active && { backgroundColor: '#29c50c' },
                      ]}
                    >
                      <Text style={[styles.segText, { color: active ? '#2f2a1e' : ink }]}>{option.label}</Text>
                    </PressScale>
                  </View>
                )
              })}
            </View>
          </View>
        </View>
      </FadeSlideIn>

      <FadeSlideIn index={2}>
        <Text style={[styles.section, { color: muted }]}>{copy.establishments}</Text>
        <View style={[card, styles.sectionCard]}>
          {establishments.status === 'loading' || establishments.status === 'idle' ? (
            <View style={styles.row}>
              <ActivityIndicator color={tint} />
              <Text style={{ color: muted }}>{copy.loadingEstablishments}</Text>
            </View>
          ) : establishments.status === 'failed' ? (
            <View style={styles.stack}>
              <Text style={{ color: muted }}>{establishments.error}</Text>
              <Pressable role='button' onPress={() => void dispatch(loadEstablishments({ force: true }))}>
                <Text style={[styles.link, { color: tint }]}>{copy.retry}</Text>
              </Pressable>
            </View>
          ) : establishments.items.length === 0 ? (
            <Text style={{ color: muted }}>{copy.noEstablishments}</Text>
          ) : (
            <View style={styles.stack}>
              {establishments.scope === 'staff' ? <Text style={{ color: muted }}>{copy.staffScope}</Text> : null}
              {establishments.items.map(item => (
                <View key={item._id} style={styles.row}>
                  <SymbolView name={{ ios: 'storefront', android: 'storefront', web: 'storefront' }} tintColor={muted} size={20} />
                  <View style={styles.flex}>
                    <Text style={styles.localName}>
                      {item.name}
                      {item.isActive ? '' : copy.inactiveSuffix}
                    </Text>
                    {item.franchiseName ? <Text style={[styles.franchise, { color: muted }]}>{item.franchiseName}</Text> : null}
                  </View>
                </View>
              ))}
            </View>
          )}
        </View>
      </FadeSlideIn>

      <FadeSlideIn index={3}>
        <Text style={[styles.section, { color: muted }]}>{copy.notifications}</Text>
        <View style={[card, styles.sectionCard]}>
          <View style={styles.row}>
            <SymbolView
              name={{ ios: 'bell.badge', android: 'notifications_active', web: 'notifications_active' }}
              tintColor={pushState.status === 'active' ? tint : muted}
              size={20}
            />
            <View style={styles.flex}>
              <Text style={styles.localName}>{pushLabel}</Text>
              {pushState.note ? <Text style={[styles.franchise, { color: muted }]}>{pushState.note}</Text> : null}
            </View>
          </View>
          {Platform.OS !== 'web' && (pushState.status === 'denied' || pushState.status === 'error' || pushState.status === 'idle') ? (
            <Pressable
              accessibilityRole='button'
              disabled={retryingPush}
              onPress={() => void handleRetryPush()}
              style={styles.pushAction}
            >
              <Text style={[styles.link, { color: tint }]}>
                {retryingPush
                  ? copy.pushActivating
                  : pushState.status === 'denied'
                    ? copy.pushOpenSettings
                    : copy.pushRetry}
              </Text>
            </Pressable>
          ) : null}
        </View>
      </FadeSlideIn>

      <FadeSlideIn index={4}>
        <PressScale
          accessibilityRole='button'
          onPress={() => {
            hapticLight()
            signOut()
          }}
          disabled={signingOut}
          style={[styles.signOut, { borderColor: line, backgroundColor: surface }, signingOut && styles.pressed]}
        >
          {signingOut ? (
            <ActivityIndicator color='#bf3330' />
          ) : (
            <SymbolView name={{ ios: 'rectangle.portrait.and.arrow.right', android: 'logout', web: 'logout' }} tintColor='#bf3330' size={20} />
          )}
          <Text style={styles.signOutText}>{signingOut ? copy.signingOut : copy.signOut}</Text>
        </PressScale>
      </FadeSlideIn>
    </ScrollView>
  )
}

const styles = StyleSheet.create({
  page: { padding: 16, gap: 12 },
  card: { borderRadius: 20, borderWidth: 1, padding: 20 },
  avatar: { width: 56, height: 56, borderRadius: 28, borderWidth: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: 'transparent' },
  avatarText: { fontSize: 20, fontWeight: '600' },
  name: { marginTop: 12, fontSize: 22, fontWeight: '600' },
  email: { marginTop: 2, fontSize: 15 },
  section: { marginTop: 12, marginLeft: 4, fontSize: 12, fontWeight: '700', letterSpacing: 1 },
  sectionCard: { marginTop: 8 },
  prefsCard: { padding: 16, gap: 14 },
  prefBlock: { gap: 8, backgroundColor: 'transparent' },
  prefHeaderRow: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: 'transparent' },
  prefLabel: { fontSize: 13, fontWeight: '600' },
  prefDivider: { height: StyleSheet.hairlineWidth },
  segmented: { flexDirection: 'row', borderRadius: 12, borderWidth: 1, padding: 3, gap: 4 },
  segSlot: { flex: 1, backgroundColor: 'transparent' },
  segItem: {
    height: 36,
    borderRadius: 9,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingHorizontal: 8,
  },
  segText: { fontSize: 13, fontWeight: '700' },
  stack: { gap: 14, backgroundColor: 'transparent' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: 'transparent' },
  flex: { flex: 1, backgroundColor: 'transparent' },
  localName: { fontSize: 16, fontWeight: '500' },
  franchise: { fontSize: 13, marginTop: 1 },
  link: { fontSize: 15, fontWeight: '600' },
  pushAction: { marginTop: 12 },
  signOut: { marginTop: 12, height: 52, borderRadius: 16, borderWidth: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10 },
  signOutText: { color: '#bf3330', fontSize: 16, fontWeight: '600' },
  pressed: { opacity: 0.7 },
})
