import { type ComponentRef, useEffect, useRef } from 'react'
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native'
import Colors from '@/constants/Colors'
import { useColorScheme } from '@/components/useColorScheme'
import { useLanguage } from '@/libs/i18n'
import type { DayRow } from '../hook/shiftData'

/*  TIRA COMPACTA DE DÍAS DEL MES (Propuesta B)
 *
 *  Muestra cada día del más nuevo al más viejo en chips compactos con puntos verdes por turno entregado.
 *  Al cambiar de día (por ejemplo, deslizando de lado sobre el informe), centra automáticamente el día elegido.
 */

type DayStripProps = {
  rows: DayRow[]
  selectedDate: string | null
  onSelect: (date: string) => void
}

const ITEM_WIDTH = 44
const ITEM_GAP = 6

function shortWeekday(iso: string, lang: 'es' | 'en'): string {
  const date = new Date(`${iso}T12:00:00Z`)
  return new Intl.DateTimeFormat(lang, { weekday: 'short', timeZone: 'UTC' }).format(date).replace('.', '').toUpperCase()
}

export default function DayStrip({ rows, selectedDate, onSelect }: DayStripProps) {
  const scheme = useColorScheme()
  const palette = Colors[scheme]
  const lang = useLanguage()
  const scroller = useRef<ComponentRef<typeof ScrollView>>(null)

  useEffect(() => {
    if (!selectedDate) return
    const index = rows.findIndex(row => row.date === selectedDate)
    if (index < 0) return
    const targetX = Math.max(0, index * (ITEM_WIDTH + ITEM_GAP) - ITEM_WIDTH)
    scroller.current?.scrollTo({ x: targetX, animated: true })
  }, [selectedDate, rows])

  return (
    <ScrollView
      ref={scroller}
      horizontal
      nestedScrollEnabled
      showsHorizontalScrollIndicator={false}
      style={styles.scroll}
      contentContainerStyle={styles.row}
    >
      {rows.map(day => {
        const selected = day.date === selectedDate
        const hasAny = day.shifts.some(slot => slot.document !== null)
        const dayNum = Number(day.date.slice(8, 10))
        return (
          <Pressable
            key={day.date}
            accessibilityRole='button'
            accessibilityState={{ selected }}
            onPress={() => onSelect(day.date)}
            style={[
              styles.pill,
              selected
                ? { backgroundColor: '#29c50c', borderColor: '#29c50c' }
                : {
                    backgroundColor: hasAny ? palette.surface : palette.ctl,
                    borderColor: hasAny ? palette.ring : palette.line,
                    opacity: hasAny ? 1 : 0.55,
                  },
            ]}
          >
            <Text style={[styles.weekday, { color: selected ? '#2f2a1e' : palette.muted }]}>
              {shortWeekday(day.date, lang)}
            </Text>
            <Text style={[styles.dayNum, { color: selected ? '#2f2a1e' : palette.text }]}>{dayNum}</Text>
            <View style={styles.dots}>
              {day.shifts.map(slot => (
                <View
                  key={slot.shift}
                  style={[
                    styles.dot,
                    {
                      backgroundColor: slot.document
                        ? selected
                          ? '#0d2a06'
                          : '#29c50c'
                        : selected
                          ? 'rgba(47, 42, 30, 0.25)'
                          : palette.ring,
                    },
                  ]}
                />
              ))}
            </View>
          </Pressable>
        )
      })}
    </ScrollView>
  )
}

const styles = StyleSheet.create({
  scroll: {
    flex: 1,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: ITEM_GAP,
    paddingVertical: 1,
  },
  pill: {
    width: ITEM_WIDTH,
    paddingVertical: 5,
    borderRadius: 11,
    borderWidth: 1,
    alignItems: 'center',
    gap: 1,
  },
  weekday: {
    fontSize: 9.5,
    fontWeight: '700',
    letterSpacing: 0.3,
  },
  dayNum: {
    fontSize: 15,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
    lineHeight: 18,
  },
  dots: {
    flexDirection: 'row',
    gap: 3,
    marginTop: 1,
  },
  dot: {
    width: 5,
    height: 5,
    borderRadius: 2.5,
  },
})
