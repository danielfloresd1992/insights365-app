import { useMemo, useState } from 'react'
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { SymbolView } from 'expo-symbols'
import Colors from '@/constants/Colors'
import { useColorScheme } from '@/components/useColorScheme'
import { useLanguage } from '@/libs/i18n'
import { addWeeks, isoWeekOf, mondayOf, weekRangeLabel, weeksOfYear } from '../hook/weekData'

/*  SELECTOR DE SEMANA ISO DEL AÑO
 *
 *  Permite saltar rápido a «Última semana cerrada» o «Semana en curso» y recorrer las semanas del año.
 *  La semana en curso lleva borde ocre (#d9a441), como en insights365.
 */

type WeekPickerModalProps = {
  visible: boolean
  selectedMonday: string
  onSelect: (monday: string) => void
  onClose: () => void
}

export default function WeekPickerModal({ visible, selectedMonday, onSelect, onClose }: WeekPickerModalProps) {
  const scheme = useColorScheme()
  const palette = Colors[scheme]
  const insets = useSafeAreaInsets()
  const lang = useLanguage()
  const isEn = lang === 'en'
  const currentMonday = useMemo(() => mondayOf(new Date()), [])
  const lastClosedMonday = useMemo(() => addWeeks(currentMonday, -1), [currentMonday])
  const currentYear = isoWeekOf(currentMonday).year

  const [year, setYear] = useState(() => isoWeekOf(selectedMonday).year)

  const weeks = useMemo(
    () => weeksOfYear(year).filter(monday => monday <= currentMonday).reverse(),
    [year, currentMonday],
  )

  return (
    <Modal visible={visible} animationType='slide' transparent onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose}>
        <Pressable
          onPress={() => undefined}
          style={[
            styles.sheet,
            {
              backgroundColor: palette.surface,
              borderColor: palette.ring,
              paddingBottom: Math.max(20, insets.bottom + 12),
            },
          ]}
        >
          <View style={[styles.grabber, { backgroundColor: palette.ring }]} />
          <View style={styles.header}>
            <Text style={[styles.title, { color: palette.text }]}>{isEn ? 'Select week' : 'Elegir semana'}</Text>
            <Pressable accessibilityRole='button' accessibilityLabel={isEn ? 'Close' : 'Cerrar'} onPress={onClose} style={styles.closeBtn}>
              <SymbolView name={{ ios: 'xmark', android: 'close', web: 'close' }} tintColor={palette.muted} size={18} />
            </Pressable>
          </View>

          <View style={styles.quickRow}>
            <Pressable
              onPress={() => onSelect(lastClosedMonday)}
              style={[styles.quickBtn, { backgroundColor: palette.ctl, borderColor: palette.line }]}
            >
              <Text style={[styles.quickText, { color: palette.text }]}>
                {isEn ? 'Last closed' : 'Última cerrada'}
              </Text>
            </Pressable>
            <Pressable
              onPress={() => onSelect(currentMonday)}
              style={[styles.quickBtn, { backgroundColor: palette.ctl, borderColor: '#d9a441' }]}
            >
              <Text style={[styles.quickText, { color: palette.text }]}>
                {isEn ? 'Current week' : 'Semana en curso'}
              </Text>
            </Pressable>
          </View>

          <View style={[styles.yearBar, { backgroundColor: palette.ctl, borderColor: palette.line }]}>
            <Pressable onPress={() => setYear(value => value - 1)} style={styles.yearArrow}>
              <SymbolView name={{ ios: 'chevron.left', android: 'chevron_left', web: 'chevron_left' }} tintColor={palette.text} size={17} />
            </Pressable>
            <Text style={[styles.yearText, { color: palette.text }]}>{year}</Text>
            <Pressable
              disabled={year >= currentYear}
              onPress={() => setYear(value => value + 1)}
              style={[styles.yearArrow, year >= currentYear && styles.disabled]}
            >
              <SymbolView name={{ ios: 'chevron.right', android: 'chevron_right', web: 'chevron_right' }} tintColor={palette.text} size={17} />
            </Pressable>
          </View>

          <ScrollView style={styles.list} contentContainerStyle={styles.listContent}>
            {weeks.map(monday => {
              const info = isoWeekOf(monday)
              const active = monday === selectedMonday
              const isCurrent = monday === currentMonday
              return (
                <Pressable
                  key={monday}
                  onPress={() => onSelect(monday)}
                  style={[
                    styles.weekItem,
                    {
                      backgroundColor: active ? palette.soft : palette.surface,
                      borderColor: active ? '#29c50c' : isCurrent ? '#d9a441' : palette.line,
                      borderWidth: active || isCurrent ? 1.5 : 1,
                    },
                  ]}
                >
                  <Text style={[styles.weekNum, { color: palette.text }]}>
                    {isEn ? `Week ${info.week}` : `Semana ${info.week}`}
                  </Text>
                  <Text style={[styles.weekRange, { color: palette.muted }]}>
                    {weekRangeLabel(monday, lang)}
                    {isCurrent ? (isEn ? ' · in progress' : ' · en curso') : ''}
                  </Text>
                </Pressable>
              )
            })}
          </ScrollView>
        </Pressable>
      </Pressable>
    </Modal>
  )
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(18, 16, 12, 0.55)',
    justifyContent: 'flex-end',
  },
  sheet: {
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
    borderTopWidth: 1,
    paddingHorizontal: 16,
    paddingTop: 10,
    maxHeight: '78%',
  },
  grabber: {
    width: 38,
    height: 4,
    borderRadius: 2,
    alignSelf: 'center',
    marginBottom: 10,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  title: {
    fontSize: 17,
    fontWeight: '700',
  },
  closeBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
  quickRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 10,
  },
  quickBtn: {
    flex: 1,
    height: 38,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  quickText: {
    fontSize: 13,
    fontWeight: '600',
  },
  yearBar: {
    height: 40,
    borderRadius: 10,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 4,
    marginBottom: 10,
  },
  yearArrow: {
    width: 34,
    height: 32,
    alignItems: 'center',
    justifyContent: 'center',
  },
  disabled: {
    opacity: 0.3,
  },
  yearText: {
    fontSize: 15,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  list: {
    maxHeight: 360,
  },
  listContent: {
    gap: 6,
    paddingBottom: 10,
  },
  weekItem: {
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 11,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  weekNum: {
    fontSize: 14.5,
    fontWeight: '700',
  },
  weekRange: {
    fontSize: 12.5,
  },
})
