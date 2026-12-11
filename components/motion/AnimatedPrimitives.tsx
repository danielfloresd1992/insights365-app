import type { ReactNode } from 'react'
import { Pressable, type PressableProps, type StyleProp, type ViewStyle } from 'react-native'
import Animated, { FadeInDown, useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated'

/*  PIEZAS DE MOVIMIENTO COMPARTIDAS (react-native-reanimated)
 *
 *  - PressScale: respuesta elástica sutil al pulsar tarjetas, chips o botones flotantes (escala a 0.97 con resorte).
 *  - FadeSlideIn: entrada suave desde abajo con retardo escalonado corto (tope de 5 pasos para no frenar listas).
 */

type PressScaleProps = PressableProps & {
  scaleTo?: number
  style?: StyleProp<ViewStyle>
  children: ReactNode
}

export function PressScale({
  scaleTo = 0.97,
  onPressIn,
  onPressOut,
  style,
  children,
  ...rest
}: PressScaleProps) {
  const scale = useSharedValue(1)
  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }))

  return (
    <Pressable
      {...rest}
      onPressIn={event => {
        scale.value = withSpring(scaleTo, { damping: 18, stiffness: 360 })
        onPressIn?.(event)
      }}
      onPressOut={event => {
        scale.value = withSpring(1, { damping: 16, stiffness: 320 })
        onPressOut?.(event)
      }}
    >
      <Animated.View style={[style, animatedStyle]}>{children}</Animated.View>
    </Pressable>
  )
}

export function FadeSlideIn({
  index = 0,
  style,
  children,
}: {
  index?: number
  style?: StyleProp<ViewStyle>
  children: ReactNode
}) {
  const delay = Math.min(index, 5) * 35
  return (
    <Animated.View entering={FadeInDown.duration(240).delay(delay).springify()} style={style}>
      {children}
    </Animated.View>
  )
}
