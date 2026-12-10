import { useEffect, useRef } from 'react'
import { Animated, StyleSheet, Text, View } from 'react-native'
import { SymbolView, type SymbolViewProps } from 'expo-symbols'
import type { ShiftName } from '@/ajax/documents.ajax'

/*  AVISO CENTRADO EN PANTALLA AL CAMBIAR DE FECHA O TURNO
 *
 *  Aparece brevemente en el centro cuando el usuario desliza de lado sobre el informe o cambia de día/turno,
 *  confirmando la fecha y el turno activos con claridad y sin bloquear la lectura (pointerEvents='none').
 */

export type DateShiftNotice = {
  id: number
  dateLabel: string
  shiftLabel: string
  shift: ShiftName | null
}

const ICON_BY_SHIFT: Record<ShiftName, SymbolViewProps['name']> = {
  day: { ios: 'sun.max.fill', android: 'light_mode', web: 'light_mode' },
  night: { ios: 'moon.fill', android: 'dark_mode', web: 'dark_mode' },
  all: { ios: 'doc.text.fill', android: 'description', web: 'description' },
}

export default function DateShiftToast({ notice }: { notice: DateShiftNotice | null }) {
  const opacity = useRef(new Animated.Value(0)).current
  const scale = useRef(new Animated.Value(0.92)).current

  useEffect(() => {
    if (!notice) return
    opacity.stopAnimation()
    scale.stopAnimation()
    opacity.setValue(0)
    scale.setValue(0.92)

    const anim = Animated.sequence([
      Animated.parallel([
        Animated.timing(opacity, { toValue: 1, duration: 150, useNativeDriver: true }),
        Animated.spring(scale, { toValue: 1, speed: 24, bounciness: 5, useNativeDriver: true }),
      ]),
      Animated.delay(1150),
      Animated.parallel([
        Animated.timing(opacity, { toValue: 0, duration: 260, useNativeDriver: true }),
        Animated.timing(scale, { toValue: 0.96, duration: 260, useNativeDriver: true }),
      ]),
    ])
    anim.start()
    return () => anim.stop()
  }, [notice, opacity, scale])

  if (!notice) return null

  const icon: SymbolViewProps['name'] = notice.shift
    ? ICON_BY_SHIFT[notice.shift]
    : { ios: 'calendar', android: 'calendar_today', web: 'calendar_today' }

  return (
    <View pointerEvents='none' style={[StyleSheet.absoluteFill, styles.overlay]}>
      <Animated.View style={[styles.card, { opacity, transform: [{ scale }] }]}>
        <View style={styles.iconBadge}>
          <SymbolView name={icon} tintColor='#0d2a06' size={18} />
        </View>
        <Text style={styles.dateText}>{notice.dateLabel}</Text>
        <Text style={styles.shiftText}>{notice.shiftLabel}</Text>
      </Animated.View>
    </View>
  )
}

const styles = StyleSheet.create({
  overlay: {
    zIndex: 40,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 32,
  },
  card: {
    backgroundColor: 'rgba(28, 25, 19, 0.92)',
    borderColor: 'rgba(41, 197, 12, 0.65)',
    borderWidth: 1.5,
    borderRadius: 20,
    paddingHorizontal: 22,
    paddingVertical: 16,
    alignItems: 'center',
    gap: 4,
    minWidth: 210,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.4,
    shadowRadius: 18,
    elevation: 8,
  },
  iconBadge: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: '#29c50c',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  dateText: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: '800',
    textAlign: 'center',
    textTransform: 'capitalize',
  },
  shiftText: {
    color: '#8be070',
    fontSize: 13.5,
    fontWeight: '700',
    letterSpacing: 0.3,
  },
})
