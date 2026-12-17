import { useState } from 'react'
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { SymbolView } from 'expo-symbols'
import Colors from '@/constants/Colors'
import { useColorScheme } from '@/components/useColorScheme'
import { useLanguage } from '@/libs/i18n'

/*  SELECTOR DE MES EN BOTTOM SHEET
 *
 *  Se abre al tocar la píldora compacta «Dic 2026 ▾» de la Propuesta B. Permite cambiar de año y elegir cualquier
 *  mes hasta el mes en curso.
 */

const MONTHS = {
  es: ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'],
  en: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'],
} as const

type MonthPickerModalProps = {
  visible: boolean
  selectedMonth: string
  maxMonth: string
  onSelect: (month: string) => void
  onClose: () => void
}

export default function MonthPickerModal({
  visible,
  selectedMonth,
  maxMonth,
  onSelect,
  onClose,
}: MonthPickerModalProps) {
  const scheme = useColorScheme()
  const palette = Colors[scheme]
  const insets = useSafeAreaInsets()
  const lang = useLanguage()
  const isEn = lang === 'en'
  const maxYear = Number(maxMonth.slice(0, 4))
  const [year, setYear] = useState(() => Number(selectedMonth.slice(0, 4)))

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
              paddingBottom: Math.max(22, insets.bottom + 14),
            },
          ]}
        >
          <View style={[styles.grabber, { backgroundColor: palette.ring }]} />
          <View style={styles.header}>
            <Text style={[styles.title, { color: palette.text }]}>{isEn ? 'Select month' : 'Elegir mes'}</Text>
            <Pressable accessibilityRole='button' accessibilityLabel={isEn ? 'Close' : 'Cerrar'} onPress={onClose} style={styles.closeBtn}>
              <SymbolView name={{ ios: 'xmark', android: 'close', web: 'close' }} tintColor={palette.muted} size={18} />
            </Pressable>
          </View>

          <View style={[styles.yearBar, { backgroundColor: palette.ctl, borderColor: palette.line }]}>
            <Pressable accessibilityRole='button' onPress={() => setYear(value => value - 1)} style={styles.yearArrow}>
              <SymbolView name={{ ios: 'chevron.left', android: 'chevron_left', web: 'chevron_left' }} tintColor={palette.text} size={17} />
            </Pressable>
            <Text style={[styles.yearText, { color: palette.text }]}>{year}</Text>
            <Pressable
              accessibilityRole='button'
              disabled={year >= maxYear}
              onPress={() => setYear(value => value + 1)}
              style={[styles.yearArrow, year >= maxYear && styles.disabled]}
            >
              <SymbolView name={{ ios: 'chevron.right', android: 'chevron_right', web: 'chevron_right' }} tintColor={palette.text} size={17} />
            </Pressable>
          </View>

          <View style={styles.grid}>
            {MONTHS[lang].map((label, index) => {
              const value = `${year}-${String(index + 1).padStart(2, '0')}`
              const future = value > maxMonth
              const active = value === selectedMonth
              return (
                <Pressable
                  key={value}
                  disabled={future}
                  onPress={() => onSelect(value)}
                  style={[
                    styles.monthCell,
                    active
                      ? { backgroundColor: '#29c50c', borderColor: '#29c50c' }
                      : { backgroundColor: palette.ctl, borderColor: palette.line, opacity: future ? 0.35 : 1 },
                  ]}
                >
                  <Text style={[styles.monthText, { color: active ? '#2f2a1e' : palette.text }]}>{label}</Text>
                </Pressable>
              )
            })}
          </View>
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
    marginBottom: 12,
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
  yearBar: {
    height: 40,
    borderRadius: 12,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 4,
    marginBottom: 12,
  },
  yearArrow: {
    width: 36,
    height: 34,
    alignItems: 'center',
    justifyContent: 'center',
  },
  disabled: {
    opacity: 0.3,
  },
  yearText: {
    fontSize: 15,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  monthCell: {
    width: '23%',
    height: 44,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  monthText: {
    fontSize: 14,
    fontWeight: '700',
  },
})
