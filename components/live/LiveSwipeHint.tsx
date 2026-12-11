import { useEffect, useMemo, useRef } from 'react'
import { PanResponder, Platform, Pressable, StyleSheet, Text, View } from 'react-native'
import * as SecureStore from 'expo-secure-store'
import Animated, {
  Easing,
  FadeIn,
  FadeOut,
  interpolate,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated'
import { ChevronLeft, Hand } from 'lucide-react-native'
import { hapticLight, hapticSelection } from '@/libs/haptics'

/*  GUÍA TRANSPARENTE CON EFECTO VIENTO (Alertas en vivo → Croquis)
 *
 *  Sin tarjeta ni fondos sólidos: iconos translúcidos animados, estelas de viento deslizándose de derecha a izquierda
 *  y ola de flechas. Aparece una sola vez y se descarta al deslizar o tocar con el dedo.
 */

const HINT_STORAGE_KEY = 'insights365_live_swipe_hint_v2'

export async function hasSeenLiveSwipeHint(): Promise<boolean> {
  try {
    if (Platform.OS === 'web') {
      return typeof window !== 'undefined' && window.localStorage.getItem(HINT_STORAGE_KEY) === '1'
    }
    return (await SecureStore.getItemAsync(HINT_STORAGE_KEY)) === '1'
  } catch {
    return false
  }
}

export async function markLiveSwipeHintSeen(): Promise<void> {
  try {
    if (Platform.OS === 'web') {
      if (typeof window !== 'undefined') window.localStorage.setItem(HINT_STORAGE_KEY, '1')
      return
    }
    await SecureStore.setItemAsync(HINT_STORAGE_KEY, '1')
  } catch {
    // Nunca debe bloquear la app si falla el almacenamiento local
  }
}

function WindStreak({ top, width, delay }: { top: number; width: number; delay: number }) {
  const progress = useSharedValue(0)

  useEffect(() => {
    progress.value = withDelay(
      delay,
      withRepeat(
        withSequence(
          withTiming(0, { duration: 0 }),
          withTiming(1, { duration: 1050, easing: Easing.out(Easing.cubic) }),
          withTiming(1, { duration: 280 }),
        ),
        -1,
        false,
      ),
    )
  }, [delay, progress])

  const streakStyle = useAnimatedStyle(() => ({
    transform: [
      { translateX: interpolate(progress.value, [0, 1], [64, -76]) },
      { scaleX: interpolate(progress.value, [0, 0.35, 1], [0.4, 1.15, 0.25]) },
    ],
    opacity: interpolate(progress.value, [0, 0.2, 0.75, 1], [0, 0.55, 0.28, 0]),
  }))

  return <Animated.View pointerEvents='none' style={[styles.windStreak, { top, width }, streakStyle]} />
}

function WaveChevron({ delay }: { delay: number }) {
  const pulse = useSharedValue(0)

  useEffect(() => {
    pulse.value = withDelay(
      delay,
      withRepeat(
        withSequence(
          withTiming(1, { duration: 420, easing: Easing.inOut(Easing.ease) }),
          withTiming(0, { duration: 540, easing: Easing.inOut(Easing.ease) }),
          withTiming(0, { duration: 370 }),
        ),
        -1,
        false,
      ),
    )
  }, [delay, pulse])

  const chevronStyle = useAnimatedStyle(() => ({
    opacity: interpolate(pulse.value, [0, 1], [0.16, 0.85]),
    transform: [{ translateX: interpolate(pulse.value, [0, 1], [3, -4]) }],
  }))

  return (
    <Animated.View style={chevronStyle}>
      <ChevronLeft size={24} color='rgba(255, 255, 255, 0.92)' strokeWidth={1.8} />
    </Animated.View>
  )
}

type LiveSwipeHintProps = {
  onDismiss: (openCroquis: boolean) => void
}

export default function LiveSwipeHint({ onDismiss }: LiveSwipeHintProps) {
  const handProgress = useSharedValue(0)
  const dragX = useSharedValue(0)

  const onDismissRef = useRef(onDismiss)
  useEffect(() => {
    onDismissRef.current = onDismiss
  }, [onDismiss])

  useEffect(() => {
    handProgress.value = withRepeat(
      withSequence(
        withTiming(0, { duration: 0 }),
        withTiming(1, { duration: 1050, easing: Easing.inOut(Easing.cubic) }),
        withTiming(1, { duration: 280 }),
      ),
      -1,
      false,
    )
  }, [handProgress])

  const handStyle = useAnimatedStyle(() => ({
    transform: [
      { translateX: interpolate(handProgress.value, [0, 1], [48, -48]) },
      { rotate: `${interpolate(handProgress.value, [0, 0.5, 1], [-8, -18, -10])}deg` },
      { scale: interpolate(handProgress.value, [0, 0.2, 0.8, 1], [0.9, 1.04, 1, 0.88]) },
    ],
    opacity: interpolate(handProgress.value, [0, 0.15, 0.78, 1], [0, 0.88, 0.82, 0]),
  }))

  const stageStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: dragX.value }],
    opacity: Math.max(0.25, 1 - Math.abs(dragX.value) / 140),
  }))

  const dismiss = (openCroquis: boolean) => {
    void markLiveSwipeHintSeen()
    if (openCroquis) hapticLight()
    else hapticSelection()
    onDismissRef.current(openCroquis)
  }

  const panResponder = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => false,
        onMoveShouldSetPanResponder: (_event, gesture) => Math.abs(gesture.dx) > 8 || Math.abs(gesture.dy) > 12,
        onPanResponderMove: (_event, gesture) => {
          dragX.value = Math.max(-130, Math.min(130, gesture.dx))
        },
        onPanResponderRelease: (_event, gesture) => {
          if (gesture.dx < -28) {
            dismiss(true)
            return
          }
          if (gesture.dx > 28 || Math.abs(gesture.dy) > 32) {
            dismiss(false)
            return
          }
          dragX.value = withSpring(0, { damping: 16, stiffness: 260 })
        },
        onPanResponderTerminate: () => {
          dragX.value = withSpring(0, { damping: 16, stiffness: 260 })
        },
      }),
    [dragX],
  )

  return (
    <Animated.View
      entering={FadeIn.duration(280)}
      exiting={FadeOut.duration(220)}
      style={[StyleSheet.absoluteFill, styles.backdrop]}
      {...panResponder.panHandlers}
    >
      <Pressable
        accessibilityRole='button'
        accessibilityLabel='Desliza con el dedo para ver los croquis. Toca o desliza para continuar.'
        onPress={() => dismiss(false)}
        style={styles.backdropPress}
      >
        <Animated.View style={[styles.floatingStage, stageStyle]}>
          {/* Zona transparente con estelas de viento, ola de flechas e icono de mano translúcido */}
          <View style={styles.windZone}>
            <WindStreak top={16} width={74} delay={0} />
            <WindStreak top={34} width={96} delay={130} />
            <WindStreak top={52} width={60} delay={250} />

            <View style={styles.chevronsRow}>
              <WaveChevron delay={240} />
              <WaveChevron delay={120} />
              <WaveChevron delay={0} />
            </View>

            <Animated.View style={[styles.handHalo, handStyle]}>
              <Hand size={32} color='rgba(255, 255, 255, 0.92)' strokeWidth={1.6} />
            </Animated.View>
          </View>

          <Text style={styles.title}>Desliza hacia Croquis</Text>
          <Text style={styles.subtitle}>Arrastra con el dedo o toca para quitar</Text>
        </Animated.View>
      </Pressable>
    </Animated.View>
  )
}

const styles = StyleSheet.create({
  backdrop: {
    backgroundColor: 'rgba(12, 11, 8, 0.34)',
    zIndex: 40,
  },
  backdropPress: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
  },
  floatingStage: {
    alignItems: 'center',
    gap: 8,
  },
  windZone: {
    width: 220,
    height: 74,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  windStreak: {
    position: 'absolute',
    height: 2,
    borderRadius: 999,
    backgroundColor: 'rgba(139, 224, 112, 0.72)',
  },
  chevronsRow: {
    position: 'absolute',
    left: 16,
    flexDirection: 'row',
    alignItems: 'center',
    marginLeft: -4,
  },
  handHalo: {
    width: 54,
    height: 54,
    borderRadius: 27,
    borderWidth: 1.5,
    borderColor: 'rgba(255, 255, 255, 0.42)',
    backgroundColor: 'rgba(41, 197, 12, 0.14)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    color: 'rgba(255, 255, 255, 0.94)',
    fontSize: 16,
    fontWeight: '700',
    letterSpacing: 0.2,
    textAlign: 'center',
    textShadowColor: 'rgba(0, 0, 0, 0.75)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 8,
  },
  subtitle: {
    color: 'rgba(245, 240, 227, 0.76)',
    fontSize: 12.5,
    fontWeight: '500',
    textAlign: 'center',
    textShadowColor: 'rgba(0, 0, 0, 0.75)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 6,
  },
})
