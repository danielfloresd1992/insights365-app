import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native'
import { SymbolView } from 'expo-symbols'
import Colors from '@/constants/Colors'
import { useColorScheme } from '@/components/useColorScheme'

/*  LOS ESTADOS DEL MURO SIN ALERTAS QUE ENSEÑAR: cargando, vacío, sin establecimientos, error y pie de lista. */

export function WallLoading() {
  const scheme = useColorScheme()
  const palette = Colors[scheme]
  return (
    <View style={styles.skeletonWrap}>
      {[0, 1, 2].map(slot => (
        <View key={slot} style={styles.skeletonRow}>
          <View style={styles.railSlot}>
            <View style={[styles.railLine, { backgroundColor: palette.line }]} />
          </View>
          <View style={[styles.skeletonCard, { backgroundColor: palette.surface, borderColor: palette.line }]}>
            <View style={[styles.skeletonMedia, { backgroundColor: palette.soft }]} />
            <View style={styles.skeletonBody}>
              <View style={[styles.skeletonBar, { width: '42%', backgroundColor: palette.soft }]} />
              <View style={[styles.skeletonBar, { width: '78%', height: 15, backgroundColor: palette.soft }]} />
              <View style={[styles.skeletonBar, { width: '32%', backgroundColor: palette.soft }]} />
            </View>
          </View>
        </View>
      ))}
    </View>
  )
}

function WallNotice({ title, text }: { title: string; text: string }) {
  const scheme = useColorScheme()
  const palette = Colors[scheme]
  return (
    <View style={[styles.notice, { backgroundColor: palette.ctl, borderColor: palette.line }]}>
      <Text style={[styles.noticeTitle, { color: palette.text }]}>{title}</Text>
      <Text style={[styles.noticeText, { color: palette.muted }]}>{text}</Text>
    </View>
  )
}

export function WallEmpty({ several }: { several: boolean }) {
  return (
    <WallNotice
      title={several ? 'Todavía no hay alertas de estos establecimientos' : 'Todavía no hay alertas de este establecimiento'}
      text='Aquí salen las alertas que ya se validaron y se enviaron al grupo. Cuando llegue una, aparecerá sola.'
    />
  )
}

export function WallNoEstablishments() {
  return (
    <WallNotice
      title='Tu cuenta aún no tiene establecimientos'
      text='Cuando tu contacto de Jarvis365 asocie tus establecimientos a la cuenta, sus alertas aparecerán aquí.'
    />
  )
}

export function WallError({ title, onRetry }: { title?: string; onRetry: () => void }) {
  const scheme = useColorScheme()
  const palette = Colors[scheme]
  return (
    <View style={[styles.errorBox, { backgroundColor: palette.dangerBg }]}>
      <Text style={[styles.errorTitle, { color: palette.danger }]}>{title ?? 'No se pudieron traer las alertas.'}</Text>
      <Text style={[styles.errorHint, { color: palette.text }]}>Puede ser la conexión o el servidor.</Text>
      <Pressable
        accessibilityRole='button'
        onPress={onRetry}
        style={[styles.retryBtn, { backgroundColor: palette.surface, borderColor: palette.ring }]}
      >
        <Text style={[styles.retryText, { color: palette.text }]}>Intentar de nuevo</Text>
      </Pressable>
    </View>
  )
}

export function WallMoreLoading({ day }: { day: string }) {
  const scheme = useColorScheme()
  const palette = Colors[scheme]
  return (
    <View style={styles.tailRow}>
      <View style={styles.railSlot}>
        <View style={[styles.railLine, { backgroundColor: palette.line }]} />
      </View>
      <View style={[styles.tailCard, { backgroundColor: palette.surface, borderColor: palette.line }]}>
        <ActivityIndicator size='small' color={palette.tint} />
        <Text style={[styles.tailTitle, { color: palette.text }]}>
          {day ? `Trayendo lo anterior al ${day}…` : 'Trayendo alertas más antiguas…'}
        </Text>
      </View>
    </View>
  )
}

export function WallMoreFailed({ onRetry }: { onRetry: () => void }) {
  const scheme = useColorScheme()
  const palette = Colors[scheme]
  return (
    <View style={styles.tailRow}>
      <View style={styles.railSlot}>
        <View style={[styles.railLine, { backgroundColor: palette.line }]} />
      </View>
      <View style={[styles.tailError, { backgroundColor: palette.dangerBg }]}>
        <Text style={[styles.errorTitle, { color: palette.danger }]}>No se pudieron traer las alertas más antiguas.</Text>
        <Pressable
          accessibilityRole='button'
          onPress={onRetry}
          style={[styles.retryBtn, { backgroundColor: palette.surface, borderColor: palette.ring, alignSelf: 'flex-start' }]}
        >
          <Text style={[styles.retryText, { color: palette.text }]}>Reintentar</Text>
        </Pressable>
      </View>
    </View>
  )
}

export function WallEnd({ day }: { day: string }) {
  const scheme = useColorScheme()
  const palette = Colors[scheme]
  return (
    <View style={styles.tailRow}>
      <View style={styles.railSlot}>
        <View style={[styles.railLine, { backgroundColor: palette.line }]} />
      </View>
      <View style={[styles.endCard, { backgroundColor: palette.surface, borderColor: palette.line }]}>
        <View style={styles.endCheck}>
          <SymbolView name={{ ios: 'checkmark', android: 'check', web: 'check' }} tintColor='#0d2a06' size={15} />
        </View>
        <View style={styles.endBody}>
          <Text style={[styles.tailTitle, { color: palette.text }]}>Llegaste al principio</Text>
          {day ? <Text style={[styles.endText, { color: palette.muted }]}>No hay alertas antes del {day}.</Text> : null}
        </View>
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  skeletonWrap: {
    paddingHorizontal: 12,
    paddingTop: 12,
  },
  skeletonRow: {
    flexDirection: 'row',
    alignItems: 'stretch',
  },
  railSlot: {
    width: 30,
    alignItems: 'center',
  },
  railLine: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    width: 2,
  },
  skeletonCard: {
    flex: 1,
    marginLeft: 6,
    marginBottom: 14,
    borderRadius: 16,
    borderWidth: 1,
    overflow: 'hidden',
  },
  skeletonMedia: {
    width: '100%',
    aspectRatio: 16 / 9,
  },
  skeletonBody: {
    padding: 14,
    gap: 10,
  },
  skeletonBar: {
    height: 12,
    borderRadius: 6,
  },
  notice: {
    marginHorizontal: 16,
    marginTop: 12,
    borderRadius: 16,
    borderWidth: 1,
    paddingHorizontal: 20,
    paddingVertical: 32,
    alignItems: 'center',
    gap: 8,
  },
  noticeTitle: {
    fontSize: 16,
    fontWeight: '700',
    textAlign: 'center',
  },
  noticeText: {
    fontSize: 14,
    lineHeight: 20,
    textAlign: 'center',
  },
  errorBox: {
    marginHorizontal: 16,
    marginTop: 12,
    borderRadius: 16,
    paddingHorizontal: 20,
    paddingVertical: 24,
    alignItems: 'center',
    gap: 6,
  },
  errorTitle: {
    fontSize: 14.5,
    fontWeight: '700',
    textAlign: 'center',
  },
  errorHint: {
    fontSize: 13.5,
    textAlign: 'center',
  },
  retryBtn: {
    marginTop: 10,
    height: 40,
    paddingHorizontal: 18,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  retryText: {
    fontSize: 13.5,
    fontWeight: '600',
  },
  tailRow: {
    flexDirection: 'row',
    alignItems: 'stretch',
    paddingHorizontal: 12,
  },
  tailCard: {
    flex: 1,
    marginLeft: 6,
    marginBottom: 18,
    borderRadius: 16,
    borderWidth: 1,
    padding: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  tailError: {
    flex: 1,
    marginLeft: 6,
    marginBottom: 18,
    borderRadius: 16,
    padding: 14,
    gap: 6,
  },
  tailTitle: {
    fontSize: 14,
    fontWeight: '600',
    flexShrink: 1,
  },
  endCard: {
    flex: 1,
    marginLeft: 6,
    marginBottom: 18,
    borderRadius: 16,
    borderWidth: 1,
    padding: 14,
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
  },
  endCheck: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: '#29c50c',
    alignItems: 'center',
    justifyContent: 'center',
  },
  endBody: {
    flex: 1,
    gap: 2,
  },
  endText: {
    fontSize: 13,
    lineHeight: 18,
  },
})
