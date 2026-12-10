import { ActivityIndicator, Pressable, StyleSheet } from 'react-native'
import { Text, View, useThemeColor } from '@/components/Themed'

/*  MIENTRAS SE COMPRUEBA LA SESIÓN (el «Comprobando la sesión…» de PortalLayout en la web). Solo pinta.
 *
 *  En el teléfono casi no se ve: la splash la tapa hasta que la API contesta (app/_layout.tsx). Se ve en la web y
 *  cuando la API no contesta, que entonces dice por qué y deja intentarlo de nuevo sin perder la sesión guardada.
 */
export default function SessionPending({ offline, onRetry }: { offline: boolean; onRetry: () => void }) {
  const muted = useThemeColor({}, 'muted')
  const tint = useThemeColor({}, 'tint')
  const line = useThemeColor({}, 'line')

  if (!offline) {
    return (
      <View style={styles.page} role='status'>
        <ActivityIndicator color={tint} />
        <Text style={[styles.text, { color: muted }]}>Comprobando la sesión…</Text>
      </View>
    )
  }

  return (
    <View style={styles.page} role='alert'>
      <Text style={styles.title}>Sin conexión con la API</Text>
      <Text style={[styles.text, { color: muted }]}>No se pudo hablar con la API. Revisa la conexión e inténtalo de nuevo.</Text>
      <Pressable role='button' onPress={onRetry} style={({ pressed }) => [styles.button, { borderColor: line }, pressed && styles.pressed]}>
        <Text style={[styles.buttonText, { color: tint }]}>Intentar de nuevo</Text>
      </Pressable>
    </View>
  )
}

const styles = StyleSheet.create({
  page: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24, gap: 12 },
  title: { fontSize: 20, fontWeight: '600' },
  text: { fontSize: 15, lineHeight: 22, textAlign: 'center', maxWidth: 320 },
  button: { marginTop: 8, borderWidth: 1, borderRadius: 12, paddingHorizontal: 20, paddingVertical: 12 },
  buttonText: { fontSize: 15, fontWeight: '600' },
  pressed: { opacity: 0.7 },
})
