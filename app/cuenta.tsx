import { useEffect, useState } from 'react'
import { ActivityIndicator, Linking, Platform, Pressable, ScrollView, StyleSheet } from 'react-native'
import { SymbolView } from 'expo-symbols'
import { initialsOf } from '@/components/AccountButton'
import { FadeSlideIn, PressScale } from '@/components/motion/AnimatedPrimitives'
import { Text, View, useThemeColor } from '@/components/Themed'
import { useSignOut } from '@/hooks/useSignOut'
import { hapticLight, hapticSelection } from '@/libs/haptics'
import { getPushState, registerDeviceForPush, subscribePushState, type PushRegistrationState } from '@/libs/pushNotifications'
import { useAppDispatch, useAppSelector } from '@/store/hooks'
import { loadEstablishments } from '@/store/slices/establishments.slice'

/*  LA CUENTA: quién está dentro, qué locales ve y salir
 *
 *  En la web eso va en la barra del portal (PortalHeader: el círculo con las iniciales y «Cerrar sesión»); en el
 *  teléfono no cabe en la cabecera, así que va en esta pantalla, que se abre desde el círculo de arriba a la derecha de
 *  cada pestaña. Los locales son los del store (store/slices/establishments.slice): los que la API dice que ve.
 */

export default function AccountScreen() {
  const user = useAppSelector(state => state.session.user)
  const establishments = useAppSelector(state => state.establishments)
  const dispatch = useAppDispatch()
  const { signOut, signingOut } = useSignOut()
  const [pushState, setPushState] = useState<PushRegistrationState>(() => getPushState())
  const [retryingPush, setRetryingPush] = useState(false)
  const muted = useThemeColor({}, 'muted')
  const tint = useThemeColor({}, 'tint')
  const surface = useThemeColor({}, 'surface')
  const line = useThemeColor({}, 'line')

  useEffect(() => subscribePushState(setPushState), [])

  if (!user) return null

  const pushLabel =
    pushState.status === 'active'
      ? 'Activas en este dispositivo'
      : pushState.status === 'local-only'
        ? 'Activas solo con la app abierta'
        : pushState.status === 'denied'
          ? 'Permiso desactivado'
          : pushState.status === 'unsupported'
            ? 'No aplica en navegador'
            : pushState.status === 'error'
              ? 'No se pudieron activar'
              : 'Comprobando…'

  const handleRetryPush = async () => {
    hapticSelection()
    if (pushState.status === 'denied') {
      void Linking.openSettings()
      return
    }
    setRetryingPush(true)
    await registerDeviceForPush()
    setRetryingPush(false)
  }

  const card = [styles.card, { backgroundColor: surface, borderColor: line }]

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

      <FadeSlideIn index={1}>
        <Text style={[styles.section, { color: muted }]}>TUS ESTABLECIMIENTOS</Text>
        <View style={[card, styles.sectionCard]}>
        {establishments.status === 'loading' || establishments.status === 'idle' ? (
          <View style={styles.row}>
            <ActivityIndicator color={tint} />
            <Text style={{ color: muted }}>Cargando los establecimientos…</Text>
          </View>
        ) : establishments.status === 'failed' ? (
          <View style={styles.stack}>
            <Text style={{ color: muted }}>{establishments.error}</Text>
            <Pressable role='button' onPress={() => void dispatch(loadEstablishments({ force: true }))}>
              <Text style={[styles.link, { color: tint }]}>Reintentar</Text>
            </Pressable>
          </View>
        ) : establishments.items.length === 0 ? (
          <Text style={{ color: muted }}>
            Tu cuenta aún no tiene establecimientos. Cuando tu contacto de Jarvis365 los asocie a la cuenta, aquí los verás.
          </Text>
        ) : (
          <View style={styles.stack}>
            {establishments.scope === 'staff' ? <Text style={{ color: muted }}>Cuenta del equipo de Jarvis365: todos los locales</Text> : null}
            {establishments.items.map(item => (
              <View key={item._id} style={styles.row}>
                <SymbolView name={{ ios: 'storefront', android: 'storefront', web: 'storefront' }} tintColor={muted} size={20} />
                <View style={styles.flex}>
                  <Text style={styles.localName}>
                    {item.name}
                    {item.isActive ? '' : ' · inactivo'}
                  </Text>
                  {item.franchiseName ? <Text style={[styles.franchise, { color: muted }]}>{item.franchiseName}</Text> : null}
                </View>
              </View>
            ))}
          </View>
        )}
        </View>
      </FadeSlideIn>

      <FadeSlideIn index={2}>
        <Text style={[styles.section, { color: muted }]}>NOTIFICACIONES</Text>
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
                  ? 'Activando…'
                  : pushState.status === 'denied'
                    ? 'Abrir ajustes del sistema'
                    : 'Reintentar activación'}
              </Text>
            </Pressable>
          ) : null}
        </View>
      </FadeSlideIn>

      <FadeSlideIn index={3}>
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
          <Text style={styles.signOutText}>{signingOut ? 'Cerrando sesión…' : 'Cerrar sesión'}</Text>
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
