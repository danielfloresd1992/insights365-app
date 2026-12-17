import { useEffect } from 'react'
import { StyleSheet, Text, View } from 'react-native'
import Animated, { Easing, useAnimatedStyle, useSharedValue, withDelay, withTiming } from 'react-native-reanimated'
import Colors from '@/constants/Colors'
import { useColorScheme } from '@/components/useColorScheme'
import { useLanguage } from '@/libs/i18n'

/*  GRÁFICA DE BARRAS NATIVA POR DÍA Y TURNO
 *
 *  Usa los mismos colores de serie que insights365 (index.css: --color-chart-day #1f9a08 / #2ea016 y
 *  --color-chart-night #3b5fc4 / #6485d6), validados para daltonismo, con cifras sobre cada barra.
 */

export type BarDayItem = {
  label: string
  day: number
  night?: number
  single?: number
}

type BarChartRNProps = {
  title: string
  note?: string
  items: BarDayItem[]
  dualShift: boolean
}

function AnimatedBar({
  targetHeight,
  color,
  width,
  delay,
}: {
  targetHeight: number
  color: string
  width: number
  delay: number
}) {
  const height = useSharedValue(0)

  useEffect(() => {
    height.value = withDelay(delay, withTiming(targetHeight, { duration: 420, easing: Easing.out(Easing.cubic) }))
  }, [targetHeight, delay, height])

  const barStyle = useAnimatedStyle(() => ({
    height: height.value,
  }))

  return <Animated.View style={[styles.bar, { backgroundColor: color, width }, barStyle]} />
}

export default function BarChartRN({ title, note, items, dualShift }: BarChartRNProps) {
  const scheme = useColorScheme()
  const palette = Colors[scheme]
  const isEn = useLanguage() === 'en'
  const dayColor = scheme === 'dark' ? '#2ea016' : '#1f9a08'
  const nightColor = scheme === 'dark' ? '#6485d6' : '#3b5fc4'

  const maxVal = Math.max(
    1,
    ...items.flatMap(item => (dualShift ? [item.day, item.night ?? 0] : [item.single ?? item.day])),
  )
  const barMaxHeight = 110

  return (
    <View style={[styles.card, { backgroundColor: palette.surface, borderColor: palette.line }]}>
      <View style={styles.header}>
        <Text style={[styles.title, { color: palette.text }]}>{title}</Text>
        {note ? <Text style={[styles.note, { color: palette.muted }]}>{note}</Text> : null}
      </View>

      {dualShift ? (
        <View style={styles.legend}>
          <View style={styles.legendItem}>
            <View style={[styles.legendDot, { backgroundColor: dayColor }]} />
            <Text style={[styles.legendText, { color: palette.muted }]}>{isEn ? 'Day' : 'Diurno'}</Text>
          </View>
          <View style={styles.legendItem}>
            <View style={[styles.legendDot, { backgroundColor: nightColor }]} />
            <Text style={[styles.legendText, { color: palette.muted }]}>{isEn ? 'Night' : 'Nocturno'}</Text>
          </View>
        </View>
      ) : null}

      <View style={[styles.plot, { borderBottomColor: palette.line }]}>
        {items.map((item, idx) => {
          const singleValue = item.single ?? item.day
          const dayHeight = Math.round(((dualShift ? item.day : singleValue) / maxVal) * barMaxHeight)
          const nightHeight = Math.round(((item.night ?? 0) / maxVal) * barMaxHeight)
          const delay = Math.min(idx, 6) * 45

          return (
            <View key={`${item.label}-${idx}`} style={styles.col}>
              <View style={styles.barsGroup}>
                <View style={styles.barWrap}>
                  <Text style={[styles.barValue, { color: palette.muted }]}>
                    {(dualShift ? item.day : singleValue) > 0 ? (dualShift ? item.day : singleValue) : ''}
                  </Text>
                  <AnimatedBar
                    targetHeight={Math.max((dualShift ? item.day : singleValue) > 0 ? 4 : 0, dayHeight)}
                    color={dayColor}
                    width={dualShift ? 12 : 20}
                    delay={delay}
                  />
                </View>
                {dualShift ? (
                  <View style={styles.barWrap}>
                    <Text style={[styles.barValue, { color: palette.muted }]}>
                      {(item.night ?? 0) > 0 ? item.night : ''}
                    </Text>
                    <AnimatedBar
                      targetHeight={Math.max((item.night ?? 0) > 0 ? 4 : 0, nightHeight)}
                      color={nightColor}
                      width={12}
                      delay={delay + 30}
                    />
                  </View>
                ) : null}
              </View>
              <Text style={[styles.dayLabel, { color: palette.muted }]}>{item.label}</Text>
            </View>
          )
        })}
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  card: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 14,
    gap: 10,
  },
  header: {
    gap: 2,
  },
  title: {
    fontSize: 15.5,
    fontWeight: '700',
  },
  note: {
    fontSize: 12.5,
    lineHeight: 17,
  },
  legend: {
    flexDirection: 'row',
    gap: 14,
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  legendDot: {
    width: 10,
    height: 10,
    borderRadius: 3,
  },
  legendText: {
    fontSize: 12,
    fontWeight: '600',
  },
  plot: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    paddingTop: 18,
    paddingBottom: 6,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  col: {
    flex: 1,
    alignItems: 'center',
    gap: 6,
  },
  barsGroup: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 3,
    height: 128,
  },
  barWrap: {
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: 2,
  },
  barValue: {
    fontSize: 9.5,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  bar: {
    borderTopLeftRadius: 4,
    borderTopRightRadius: 4,
  },
  dayLabel: {
    fontSize: 11,
    fontWeight: '700',
  },
})
