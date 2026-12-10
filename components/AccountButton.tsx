import { Pressable, StyleSheet, Text } from 'react-native'
import { useRouter } from 'expo-router'
import { useThemeColor } from '@/components/Themed'
import { useAppSelector } from '@/store/hooks'

/*  EL CÍRCULO DE QUIEN ESTÁ DENTRO, arriba a la derecha de cada pestaña (el de PortalHeader en la web). Lleva sus
 *  iniciales y abre la pantalla de la cuenta (app/cuenta.tsx), donde están sus locales y «Cerrar sesión». */

// initialsOf = «las iniciales del nombre, para el círculo del usuario» (como PortalHeader)
export function initialsOf(name: string) {
  return name
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map(word => word[0]?.toUpperCase() ?? '')
    .join('')
}

export default function AccountButton() {
  const router = useRouter()
  const name = useAppSelector(state => state.session.user?.name ?? '')
  const text = useThemeColor({}, 'text')
  const surface = useThemeColor({}, 'surface')
  const line = useThemeColor({}, 'line')

  return (
    <Pressable
      role='button'
      aria-label={`Tu cuenta: ${name}`}
      onPress={() => router.push('/cuenta')}
      hitSlop={8}
      style={({ pressed }) => [styles.circle, { backgroundColor: surface, borderColor: line }, pressed && styles.pressed]}
    >
      <Text style={[styles.initials, { color: text }]}>{initialsOf(name) || '·'}</Text>
    </Pressable>
  )
}

const styles = StyleSheet.create({
  circle: { width: 34, height: 34, borderRadius: 17, borderWidth: 1, alignItems: 'center', justifyContent: 'center', marginHorizontal: 16 },
  initials: { fontSize: 13, fontWeight: '700' },
  pressed: { opacity: 0.7 },
})
