import { StyleSheet } from 'react-native'
import { useRouter } from 'expo-router'
import { Menu } from 'lucide-react-native'
import { PressScale } from '@/components/motion/AnimatedPrimitives'
import { useThemeColor } from '@/components/Themed'
import { hapticSelection } from '@/libs/haptics'
import { useAppSelector } from '@/store/hooks'

/*  BOTÓN DE MENÚ (hamburguesa) arriba a la derecha de cada pestaña.
 *  Abre la pantalla de la cuenta / menú (app/cuenta.tsx), donde están los datos del usuario, sus locales, estado de
 *  notificaciones y «Cerrar sesión». `initialsOf` se exporta para el avatar dentro de app/cuenta.tsx. */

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
    <PressScale
      accessibilityRole='button'
      accessibilityLabel={name ? `Menú y cuenta: ${name}` : 'Abrir menú'}
      onPress={() => {
        hapticSelection()
        router.push('/cuenta')
      }}
      hitSlop={8}
      style={[styles.button, { backgroundColor: surface, borderColor: line }]}
    >
      <Menu size={19} color={text} strokeWidth={2.1} />
    </PressScale>
  )
}

const styles = StyleSheet.create({
  button: {
    width: 36,
    height: 36,
    borderRadius: 11,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    marginHorizontal: 14,
  },
})
